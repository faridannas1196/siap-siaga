const db = require('../config/db');
const AlertModel = require('../models/alertModel');
const ReportModel = require('../models/reportModel');
const { getForecast } = require('./weatherService');
const { getLocationHazards } = require('./magmaService');

const RADIAN_FACTOR = Math.PI / 180;

function distanceKm(aLat, aLon, bLat, bLon) {
  const dLat = (bLat - aLat) * RADIAN_FACTOR;
  const dLon = (bLon - aLon) * RADIAN_FACTOR;
  const lat1 = aLat * RADIAN_FACTOR;
  const lat2 = bLat * RADIAN_FACTOR;
  const value =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

function alertAreas(alert) {
  if (Array.isArray(alert.target_areas)) return alert.target_areas;
  if (typeof alert.target_areas === 'string') {
    try {
      const parsed = JSON.parse(alert.target_areas);
      return Array.isArray(parsed) ? parsed : [alert.target_areas];
    } catch {
      return [alert.target_areas];
    }
  }
  return ['Semua Wilayah'];
}

function isAlertRelevant(alert, magmaLocation) {
  const areas = alertAreas(alert).map((area) => String(area).toLowerCase());
  if (areas.includes('semua wilayah') || areas.includes('semua indonesia')) return true;

  const locationNames = [
    magmaLocation.kab_kota,
    magmaLocation.kota,
    magmaLocation.provinsi,
  ].filter(Boolean).map((value) => String(value).toLowerCase());

  return areas.some((area) =>
    locationNames.some((location) =>
      location.includes(area) || area.includes(location)
    )
  );
}

function getLevel(score) {
  if (score >= 75) return 'bahaya';
  if (score >= 45) return 'siaga';
  if (score >= 20) return 'waspada';
  return 'aman';
}

function levelLabel(level) {
  return {
    bahaya: 'Bahaya',
    siaga: 'Siaga',
    waspada: 'Waspada',
    aman: 'Aman',
  }[level];
}

async function calculateLocationRisk({ latitude, longitude }) {
  const [weather, magmaLocation, reports, alerts] = await Promise.all([
    getForecast(latitude, longitude),
    getLocationHazards(latitude, longitude)
      .then((result) => result.data?.data || result.data)
      .catch(() => null),
    ReportModel.getValidatedReports({}),
    AlertModel.getRecentAlerts(30),
  ]);

  let score = 0;
  const factors = [];
  const recommendations = [];

  const current = weather.current || {};
  const hourly = weather.hourly || [];
  const nextHours = hourly.slice(0, 12);
  const rainProbabilityMax = Math.max(
    0,
    ...nextHours.map((hour) => Number(hour.precipitationProbability || 0))
  );
  const rainNext12h = nextHours.reduce(
    (total, hour) => total + Number(hour.precipitation || 0),
    0
  );

  if (rainProbabilityMax >= 80 || rainNext12h >= 20) {
    score += 25;
    factors.push('Potensi hujan tinggi dalam 12 jam ke depan');
  } else if (rainProbabilityMax >= 60 || rainNext12h >= 10) {
    score += 15;
    factors.push('Potensi hujan sedang hingga tinggi');
  }

  if (Number(current.windSpeed || 0) >= 40) {
    score += 20;
    factors.push('Angin kencang terdeteksi');
  } else if (Number(current.windSpeed || 0) >= 25) {
    score += 10;
    factors.push('Angin cukup kuat terdeteksi');
  }

  const nearbyReports = reports.filter((report) =>
    report.latitude != null &&
    report.longitude != null &&
    distanceKm(
      latitude,
      longitude,
      Number(report.latitude),
      Number(report.longitude)
    ) <= 25
  );

  const recentNearbyReports = nearbyReports.filter((report) => {
    const createdAt = new Date(report.validated_at || report.created_at);
    return !Number.isNaN(createdAt.getTime()) &&
      Date.now() - createdAt.getTime() <= 12 * 60 * 60 * 1000;
  });

  if (recentNearbyReports.some((report) => report.disaster_type === 'banjir')) {
    score += 30;
    factors.push('Ada laporan banjir terverifikasi dalam radius 25 km');
  } else if (recentNearbyReports.length > 0) {
    score += 20;
    factors.push('Ada laporan bencana terverifikasi di sekitar lokasi');
  }

  if (magmaLocation?.volcano || magmaLocation?.volcano_advisory) {
    score += magmaLocation.volcano_advisory ? 25 : 20;
    factors.push('Lokasi berada dalam konteks bahaya gunungapi MAGMA');
  }
  if (magmaLocation?.ground_movement) {
    score += 15;
    factors.push('Lokasi berada dalam zona gerakan tanah MAGMA');
  }
  if (magmaLocation?.tsunami) {
    score += 15;
    factors.push('Lokasi berada dalam konteks zona/kerentanan tsunami');
  }
  if (magmaLocation?.earthquake) {
    score += 10;
    factors.push('Lokasi berada dalam konteks zona rawan gempa MAGMA');
  }

  const relevantAlerts = alerts.filter((alert) => isAlertRelevant(alert, magmaLocation || {}));
  for (const alert of relevantAlerts) {
    if (alert.level === 'bahaya') score += 35;
    else if (alert.level === 'peringatan') score += 20;
  }
  if (relevantAlerts.length > 0) {
    factors.push(`${relevantAlerts.length} peringatan aktif relevan dengan wilayah Anda`);
  }

  score = Math.min(100, score);
  const level = getLevel(score);

  if (rainProbabilityMax >= 60) {
    recommendations.push('Hindari perjalanan ke area genangan dan cek rute alternatif.');
  }
  if (nearbyReports.some((report) => report.disaster_type === 'banjir')) {
    recommendations.push('Jauhi aliran air dan jangan menerobos jalan yang tergenang.');
  }
  if (magmaLocation?.volcano || magmaLocation?.volcano_advisory) {
    recommendations.push('Ikuti arahan resmi PVMBG dan jalur evakuasi setempat.');
  }
  if (magmaLocation?.ground_movement) {
    recommendations.push('Hindari tebing, lereng, dan dinding retak saat hujan.');
  }
  if (level === 'aman') {
    recommendations.push('Tetap pantau cuaca dan perbarui lokasi secara berkala.');
  }

  const summary =
    level === 'bahaya'
      ? 'Status lokasi berisiko tinggi. Patuhi peringatan aktif dan siapkan tindakan evakuasi bila diminta.'
      : level === 'siaga'
        ? 'Status lokasi perlu siaga. Potensi bahaya cukup tinggi dan harus dipantau terus-menerus.'
        : level === 'waspada'
          ? 'Status lokasi dalam kondisi waspada. Kurangi aktivitas berisiko dan pantau perkembangan cuaca.'
          : 'Tidak ada indikator bahaya dominan pada lokasi Anda saat ini.';

  const warnings = [];
  if (relevantAlerts.length > 0) {
    warnings.push(...relevantAlerts.slice(0, 3).map((alert) => ({
      id: alert.id,
      level: alert.level,
      title: alert.title || `Peringatan ${levelLabel(alert.level)}`,
      message: alert.message,
      targetAreas: alertAreas(alert),
      sentAt: alert.sent_at,
      source: 'Admin Siap Siaga',
    })));
  }
  if (recentNearbyReports.length > 0) {
    warnings.push(...recentNearbyReports.slice(0, 3).map((report) => ({
      id: `report-${report.id}`,
      level: report.disaster_type === 'banjir' ? 'bahaya' : 'peringatan',
      title: `Laporan ${report.disaster_type.replace(/_/g, ' ')} terverifikasi`,
      message: report.description || `Insiden dilaporkan di ${report.location_text}.`,
      targetAreas: [report.location_text],
      sentAt: report.validated_at || report.created_at,
      source: 'Laporan pengguna terverifikasi',
    })));
  }
  if (rainProbabilityMax >= 80) {
    warnings.unshift({
      id: 'weather-rain',
      level: 'peringatan',
      title: 'Potensi hujan tinggi',
      message: `Probabilitas hujan mencapai ${rainProbabilityMax}% dalam 12 jam ke depan.`,
      targetAreas: [magmaLocation?.kab_kota || magmaLocation?.provinsi || 'Lokasi Anda'],
      sentAt: new Date().toISOString(),
      source: 'Prakiraan cuaca Open-Meteo',
    });
  }

  return {
    level,
    levelLabel: levelLabel(level),
    score,
    summary,
    factors,
    recommendations,
    warnings,
    weather: {
      current,
      rainProbabilityMax,
      rainNext12h,
    },
    magmaLocation,
    nearbyReportsCount: recentNearbyReports.length,
  };
}

module.exports = { calculateLocationRisk };

import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  AlertTriangle,
  Thermometer,
  Droplets,
  CloudRain,
  Cloud,
  CloudLightning,
  CloudSun,
  MapPin,
  X,
  ExternalLink,
  ShieldCheck,
  Radio,
  Clock3,
  Loader2,
  Sun
} from 'lucide-react';
import DashboardNavbar from '../components/DashboardNavbar';
import DisasterMap from '../components/DisasterMap';
import MagmaForecastLegend from '../components/MagmaForecastLegend';
import { useAuth } from '../context/AuthContext';
import { reportService } from '../services/reportService';
import { alertService } from '../services/alertService';
import { getLocationRisk } from '../services/riskService';
import { getWeatherDescription } from '../services/weatherService';
import useWeatherForecast from '../hooks/useWeatherForecast';
import WeatherLocationButton from '../components/WeatherLocationButton';

function getWeatherIcon(code) {
  if ([95, 96, 99].includes(Number(code))) return CloudLightning;
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(Number(code))) return CloudRain;
  if ([0, 1].includes(Number(code))) return Sun;
  if ([2, 3].includes(Number(code))) return CloudSun;
  return Cloud;
}

function formatForecastTime(datetime, timezone) {
  if (!datetime) return 'Waktu tidak tersedia';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: timezone || 'Asia/Jakarta'
  }).format(new Date(datetime));
}

export default function DashboardUser() {
  const { user } = useAuth();
  const {
    location: weatherLocation,
    weather,
    loading: weatherLoading,
    locating,
    error: weatherError,
    locateUser
  } = useWeatherForecast();
  const [validatedReports, setValidatedReports] = useState([]);
  const [selectedReportPreview, setSelectedReportPreview] = useState(null);
  const [activeAlerts, setActiveAlerts] = useState([]);
  const [alertsLoading, setAlertsLoading] = useState(true);
  const [alertsError, setAlertsError] = useState(false);
  const [locationRisk, setLocationRisk] = useState(null);
  const [locationRiskLoading, setLocationRiskLoading] = useState(false);
  const userName = user?.name ? user.name.split(' ')[0] : 'Pengguna';
  const currentForecast = weather?.current;
  const WeatherIcon = currentForecast ? getWeatherIcon(currentForecast.weatherCode) : null;
  const upcomingHours = weather?.hourly?.filter(
    (item) => Date.parse(item.datetime) >= Date.now()
  ) || [];
  const hourlyForecasts = (upcomingHours.length ? upcomingHours : weather?.hourly || []).slice(0, 3);

  const location = useLocation();
  useEffect(() => {
    if (!location.hash) return;
    document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [location.hash, location.key]);

  useEffect(() => {
    async function loadReports() {
      try {
        const data = await reportService.getPublicReports();
        setValidatedReports(data || []);
      } catch (err) {
        console.warn('Failed to load validated reports:', err);
      }
    }
    loadReports();
  }, []);

  useEffect(() => {
    let mounted = true;

    async function loadAlerts() {
      try {
        const data = await alertService.getRecentAlerts(10);
        if (mounted) {
          setActiveAlerts(data || []);
          setAlertsError(false);
        }
      } catch (err) {
        console.warn('Failed to load active alerts:', err);
        if (mounted) setAlertsError(true);
      } finally {
        if (mounted) setAlertsLoading(false);
      }
    }

    loadAlerts();
    const refreshInterval = window.setInterval(loadAlerts, 60000);
    return () => {
      mounted = false;
      window.clearInterval(refreshInterval);
    };
  }, []);

  useEffect(() => {
    if (!weatherLocation) {
      setLocationRisk(null);
      return undefined;
    }

    let cancelled = false;
    setLocationRiskLoading(true);
    getLocationRisk(weatherLocation.latitude, weatherLocation.longitude)
      .then((result) => {
        if (!cancelled) setLocationRisk(result);
      })
      .catch((error) => {
        console.warn('Failed to calculate location risk:', error);
        if (!cancelled) setLocationRisk(null);
      })
      .finally(() => {
        if (!cancelled) setLocationRiskLoading(false);
      });

    const refreshInterval = window.setInterval(() => {
      getLocationRisk(weatherLocation.latitude, weatherLocation.longitude)
        .then((result) => {
          if (!cancelled) setLocationRisk(result);
        })
        .catch((error) => console.warn('Failed to refresh location risk:', error));
    }, 5 * 60 * 1000);

    return () => {
      cancelled = true;
      window.clearInterval(refreshInterval);
    };
  }, [weatherLocation]);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <DashboardNavbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8">
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          Selamat Datang Kembali, {userName} <span>👋</span>
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Berikut informasi cuaca dan laporan insiden terkini di sekitar Anda.
        </p>

        <div className="grid lg:grid-cols-3 gap-5 mt-6">
          {/* Interactive Disaster Map */}
          <div className="lg:col-span-2">
            <DisasterMap
              mode="user"
              height="480px"
              hideSourceNote
              onSelectReport={(report) => setSelectedReportPreview(report)}
            />
            <MagmaForecastLegend />
          </div>

          {/* Right column: Risk & Weather Info */}
          <div className="flex flex-col gap-5">
            {/* Status Risiko Card */}
            <div className={`bg-white rounded-xl border shadow-sm p-5 ${
              locationRisk?.level === 'bahaya'
                ? 'border-red-200'
                : locationRisk?.level === 'siaga'
                  ? 'border-amber-200'
                  : locationRisk?.level === 'waspada'
                    ? 'border-yellow-200'
                    : 'border-emerald-100'
            }`}>
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-gray-800">Status Risiko Lingkungan</p>
                <AlertTriangle size={16} className={
                  locationRisk?.level === 'bahaya'
                    ? 'text-red-600'
                    : locationRisk?.level === 'siaga'
                      ? 'text-amber-600'
                      : locationRisk?.level === 'waspada'
                        ? 'text-yellow-600'
                        : 'text-emerald-600'
                } />
              </div>
              {locationRiskLoading ? (
                <p className="text-xs text-gray-500 mt-4 flex items-center gap-2">
                  <Loader2 size={14} className="animate-spin" /> Menghitung risiko lokasi...
                </p>
              ) : locationRisk ? (
                <>
                  <p className={`text-2xl font-extrabold mt-1 ${
                    locationRisk.level === 'bahaya'
                      ? 'text-red-600'
                      : locationRisk.level === 'siaga'
                        ? 'text-amber-600'
                        : locationRisk.level === 'waspada'
                          ? 'text-yellow-600'
                          : 'text-emerald-600'
                  }`}>
                    {locationRisk.levelLabel} · {locationRisk.score}/100
                  </p>
                  <p className="text-xs text-gray-500 mt-2 leading-relaxed">{locationRisk.summary}</p>
                  {locationRisk.recommendations?.[0] && (
                    <p className="text-xs text-gray-700 mt-2 leading-relaxed">
                      <strong>Rekomendasi:</strong> {locationRisk.recommendations[0]}
                    </p>
                  )}
                </>
              ) : (
                <>
                  <p className="text-2xl font-extrabold text-gray-700 mt-1">Belum Tersedia</p>
                  <p className="text-xs text-gray-500 mt-2 leading-relaxed">
                    Izinkan lokasi untuk menghitung risiko berdasarkan cuaca, laporan, dan data MAGMA.
                  </p>
                </>
              )}
              <Link to="/edukasi" className="text-xs text-primary-700 font-semibold hover:underline mt-2 inline-block">
                Lihat Panduan Mitigasi →
              </Link>
            </div>

            {/* Weather Overview */}
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-gray-800">Cuaca sekitar Anda</p>
                  {weatherLocation && (
                    <p className="text-xs text-gray-500 mt-1">
                      Lokasi perangkat · koordinat dibulatkan
                    </p>
                  )}
                </div>
                {WeatherIcon && <WeatherIcon size={24} className="text-primary-600" />}
              </div>
              {weatherLoading ? (
                <p className="text-xs text-gray-500 mt-4 flex items-center gap-2">
                  <Loader2 size={14} className="animate-spin" /> Memuat cuaca lokasi Anda...
                </p>
              ) : weatherError ? (
                <p className="text-xs text-amber-700 mt-4">
                  {weatherError}
                </p>
              ) : currentForecast ? (
                <>
                  <p className="text-sm font-medium text-gray-700 mt-3">
                    {getWeatherDescription(currentForecast.weatherCode)}
                  </p>
                  <div className="grid grid-cols-2 gap-4 mt-3">
                    <div>
                      <p className="text-xs text-gray-400 flex items-center gap-1">
                        <Thermometer size={13} /> SUHU
                      </p>
                      <p className="text-lg font-bold text-gray-900 mt-1">{currentForecast.temperature}°C</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-400 flex items-center gap-1">
                        <Droplets size={13} /> KELEMBAPAN
                      </p>
                      <p className="text-lg font-bold text-gray-900 mt-1">{currentForecast.humidity}%</p>
                    </div>
                  </div>
        
                </>
              ) : (
                <p className="text-xs text-gray-500 mt-3">
                  Izinkan akses lokasi untuk melihat cuaca di sekitar Anda.
                </p>
              )}
              <div className="mt-4">
                <WeatherLocationButton
                  onLocate={locateUser}
                  locating={locating}
                  hasLocation={Boolean(weatherLocation)}
                />
              </div>
            </div>

            {/* Prediksi Cuaca Mini */}
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-semibold text-gray-800">Prakiraan Cuaca</p>
                <Link to="/prediksi-cuaca" className="text-xs text-primary-700 font-medium hover:underline">
                  Detail →
                </Link>
              </div>
              {hourlyForecasts.length > 0 ? (
                <div className="grid grid-cols-3 gap-2 text-center">
                  {hourlyForecasts.map((item) => {
                    const WeatherIcon = getWeatherIcon(item.weatherCode);
                    return (
                      <div key={item.datetime}>
                        <p className="text-[11px] text-gray-400">
                          {formatForecastTime(item.datetime, weather.location.timezone)}
                        </p>
                        <WeatherIcon size={22} className="mx-auto my-1.5 text-primary-600" />
                        <p className="text-[11px] text-gray-600">{getWeatherDescription(item.weatherCode)}</p>
                        <p className="text-[11px] font-semibold text-gray-700">{item.temperature}°C</p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-gray-500">
                  Prakiraan tampil setelah lokasi perangkat diizinkan.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Peringatan Aktif & Laporan Insiden Terkini */}
<div className="mt-8">
  <div className="flex items-center justify-between mb-3">
    <h2 className="text-sm font-bold text-gray-800 flex items-center gap-2">
      <AlertTriangle size={16} className="text-brand-red" /> Peringatan Aktif
    </h2>
  </div>

  {locationRisk?.warnings?.length > 0 && (
    <div className="grid sm:grid-cols-2 gap-4 mb-4">
      {locationRisk.warnings.slice(0, 4).map((warning) => {
        const cardClass =
          warning.level === 'bahaya'
            ? 'border-red-200 bg-red-50'
            : warning.level === 'siaga'
              ? 'border-amber-200 bg-amber-50'
              : 'border-yellow-200 bg-yellow-50';
        const label =
          warning.level === 'bahaya'
            ? 'Bahaya Aktif'
            : warning.level === 'siaga'
              ? 'Siaga Aktif'
              : 'Waspada Aktif';
        const sentAt = warning.sentAt ? new Date(warning.sentAt) : null;

        return (
          <article key={warning.id} className={`rounded-2xl border p-4 ${cardClass}`}>
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-bold text-gray-800">{warning.title}</span>
              <span className="text-[10px] font-bold uppercase text-gray-600 shrink-0">{label}</span>
            </div>
            <p className="mt-2 text-xs sm:text-sm text-gray-700 leading-relaxed">{warning.message}</p>
            <p className="mt-3 border-t border-black/5 pt-2 text-[11px] text-gray-500">
              {warning.targetAreas?.join(', ') || 'Lokasi Anda'}
              {sentAt && !Number.isNaN(sentAt.getTime())
                ? ` · ${sentAt.toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`
                : ''}
            </p>
            <p className="mt-1 text-[10px] font-medium text-gray-400">Sumber: {warning.source}</p>
          </article>
        );
      })}
    </div>
  )}

  {alertsLoading ? (
    <div className="bg-white rounded-2xl border border-gray-100 p-8 flex items-center justify-center gap-2 text-sm text-gray-500">
      <Loader2 size={17} className="animate-spin text-brand-red" />
      Memuat peringatan terbaru...
    </div>
  ) : alertsError ? (
    <div className="bg-white rounded-2xl border border-amber-100 p-5 text-sm text-amber-800">
      Peringatan terbaru belum dapat dimuat. Silakan muat ulang halaman beberapa saat lagi.
    </div>
  ) : (activeAlerts.length > 0 || locationRisk?.warnings?.length > 0) ? (
    <div className="w-full">
      {activeAlerts.slice(0, 1).map((alert) => {
        const isDanger = alert.level === 'bahaya';
        const isWarning = alert.level === 'peringatan';

        const cardBg = isDanger
          ? 'bg-[#C92A2A]'
          : isWarning
          ? 'bg-amber-600'
          : 'bg-blue-600';

        const badgeTextColor = isDanger
          ? 'text-[#C92A2A]'
          : isWarning
          ? 'text-amber-700'
          : 'text-blue-700';

        const levelLabel = isDanger
          ? 'Bahaya · Aktif'
          : isWarning
          ? 'Siaga · Aktif'
          : 'Info · Aktif';

        // Judul utama: pakai alert.title jika ada, jika tidak pakai judul default berdasarkan level
        const alertTitle =
          alert.title ||
          (isDanger
            ? 'Peringatan Bahaya Darurat'
            : isWarning
            ? 'Peringatan Status Siaga'
            : 'Informasi Terkini');

        const targetAreas = Array.isArray(alert.target_areas)
          ? alert.target_areas.join(', ')
          : alert.target_areas || 'Semua Wilayah';

        const sentAt = alert.sent_at ? new Date(alert.sent_at) : null;
        const formattedDate =
          sentAt && !Number.isNaN(sentAt.getTime())
            ? sentAt.toLocaleString('id-ID', {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })
            : 'Waktu tidak tersedia';

        return (
          <article
            key={alert.id}
            className={`w-full ${cardBg} text-white rounded-2xl p-5 sm:p-6 shadow-sm`}
          >
            {/* Baris 1: ID Peringatan & Pill Badge Status */}
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-bold uppercase tracking-wider text-white/90">
                {alert.code || `ALT-${alert.id}`}
              </span>
              <span
                className={`px-3 py-1 rounded-full bg-white/95 ${badgeTextColor} text-[11px] font-bold tracking-tight shrink-0 shadow-xs`}
              >
                {levelLabel}
              </span>
            </div>

            {/* Baris 2: Judul Utama */}
            <h3 className="mt-2.5 text-lg sm:text-xl font-bold leading-snug text-white">
              {alertTitle}
            </h3>

            {/* Baris 3: Wilayah & Waktu */}
            <p className="mt-1 text-xs text-white/80 font-medium">
              {targetAreas} &bull; Terdeteksi {formattedDate}
            </p>

            {/* Baris 4: Penjelasan / Isi Peringatan (Selalu Tampil) */}
            {alert.message && (
              <p className="mt-3 text-xs sm:text-sm text-white/95 leading-relaxed whitespace-pre-line">
                {alert.message}
              </p>
            )}
          </article>
        );
      })}
    </div>
  ) : (
    <div className="bg-white rounded-2xl border border-emerald-100 p-6 flex items-center gap-3 text-sm text-gray-600">
      <ShieldCheck size={20} className="text-emerald-600 shrink-0" />
      Saat ini tidak ada peringatan aktif. Informasi terbaru akan muncul di sini.
    </div>
  )}
</div>

        
      </main>

      {/* Modal Preview Detail Laporan dari Peta */}
      {selectedReportPreview && (
        <div
          onClick={() => setSelectedReportPreview(null)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl animate-in fade-in zoom-in-95"
          >
            <div className="px-5 py-3.5 bg-gray-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-brand-red uppercase">
                  {selectedReportPreview.disaster_type?.replace('_', ' ')}
                </span>
                <span className="text-xs text-gray-200 truncate max-w-xs">
                  {selectedReportPreview.location_text}
                </span>
              </div>
              <button
                onClick={() => setSelectedReportPreview(null)}
                className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 space-y-3.5 max-h-[80vh] overflow-y-auto">
              {selectedReportPreview.photo_url && (
                <div className="rounded-xl overflow-hidden bg-gray-100 max-h-56">
                  <img
                    src={selectedReportPreview.photo_url}
                    alt="Bukti Kejadian"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div>
                <h3 className="text-sm font-bold text-gray-900">{selectedReportPreview.location_text}</h3>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  Dilaporkan pada{' '}
                  {new Date(selectedReportPreview.created_at).toLocaleString('id-ID', {
                    dateStyle: 'medium',
                    timeStyle: 'short'
                  })}{' '}
                  WIB
                </p>
              </div>

              {selectedReportPreview.latitude && selectedReportPreview.longitude && (
                <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-xs">
                  <span className="font-mono text-emerald-800 text-[11px]">
                    Lat: {parseFloat(selectedReportPreview.latitude).toFixed(5)}, Lng: {parseFloat(selectedReportPreview.longitude).toFixed(5)}
                  </span>
                  <a
                    href={`https://www.google.com/maps?q=${selectedReportPreview.latitude},${selectedReportPreview.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-emerald-700 font-bold hover:underline flex items-center gap-1 text-[11px]"
                  >
                    Google Maps <ExternalLink size={11} />
                  </a>
                </div>
              )}

              <div className="text-xs text-gray-700 leading-relaxed whitespace-pre-line p-3 bg-gray-50 rounded-xl border border-gray-100">
                {selectedReportPreview.description || 'Tidak ada deskripsi detail tambahan.'}
              </div>
            </div>

            <div className="px-5 py-3 bg-gray-50 border-t border-gray-100 flex justify-end">
              <button
                onClick={() => setSelectedReportPreview(null)}
                className="px-4 py-1.5 text-xs font-semibold text-gray-700 bg-white border border-gray-200 rounded-xl hover:bg-gray-100 transition"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      <footer className="bg-white border-t border-gray-100 mt-auto">
        <div className="max-w-7xl mx-auto px-6 py-6 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-gray-400">
          <div>
            <p className="font-bold text-brand-red text-sm">Siap Siaga</p>
            <p>© 2026 Siap Siaga - Sistem Informasi Mitigasi Bencana Indonesia</p>
          </div>
          <div className="flex gap-5">
            <a href='tes'>Kontak Darurat</a>
            <span>Peta Risiko</span>
            <span>Tentang Kami</span>
            <span>Kebijakan Privasi</span>
          </div>
        </div>
      </footer>

    </div>
  );
}

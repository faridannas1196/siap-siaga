import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  MapPin,
  Crosshair,
  Layers,
  Globe,
  Droplets,
  Flame,
  Mountain,
  Wind,
  Waves,
  Activity,
  ShieldAlert,
  Loader2,
  ExternalLink,
  Info,
  Eye,
  CheckCircle2,
  Clock
} from 'lucide-react';
import { reportService } from '../services/reportService';
import { magmaService } from '../services/magmaService';

import { API_URL } from '../config';

// Pilihan peta dasar menggunakan layanan yang tidak memerlukan API key.
const BASE_LAYERS = {
  default: {
    label: 'Default',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    options: {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }
  },
  satelit: {
    label: 'Satelit',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    options: { maxZoom: 19, attribution: 'Citra &copy; Esri' },
    labels: 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'
  },
  terrain: {
    label: 'Terrain',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    options: { maxZoom: 19, attribution: 'Topografi &copy; Esri' }
  }
};

const DEFAULT_BASE_LAYER = 'satelit';

const MAGMA_MAP_LAYERS = [
  { id: 'KRB_GA_2023_KSP', label: 'KRB Gunungapi', group: 'Gunung api' },
  { id: 'ga_rek', label: 'Zona rekomendasi Gunungapi', group: 'Gunung api' },
  { id: 'zkgt_indonesia', label: 'Zona kerentanan gerakan tanah', group: 'Gerakan tanah' },
  { id: 'krb_gempa_bumi_indonesia', label: 'KRB Gempa bumi', group: 'Gempa bumi' },
  { id: 'krb_tsunami_indonesia', label: 'KRB Tsunami', group: 'Tsunami' },
  { id: 'peta_potensi_tsunami_indonesia', label: 'Potensi Tsunami', group: 'Tsunami' },
  {
    id: `prakiraan_${new Date().getFullYear()}_${new Date().getMonth() + 1}`,
    label: 'Prakiraan bulan ini',
    group: 'Gerakan tanah',
  },
];

function formatHazardValue(kind, hazard) {
  if (!hazard) return 'Tidak tercakup pada layer zona yang tersedia';
  if (kind === 'volcano') {
    const level = hazard.indga ? ` · KRB ${hazard.indga}` : '';
    return `${hazard.namobj || 'Zona Gunungapi'}${level}`;
  }
  if (kind === 'volcano_advisory') {
    return hazard.remark || 'Pemodelan tambahan MAGMA; bukan tingkat KRB resmi.';
  }
  if (kind === 'ground_movement') {
    return [hazard.unsur, hazard.wilayah || hazard.zona].filter(Boolean).join(' · ') || 'Zona gerakan tanah';
  }
  if (kind === 'earthquake') return hazard.kelas || hazard.namobj || 'Zona rawan gempa bumi';
  if (kind === 'tsunami') {
    return [hazard.unsur, hazard.wilayah, hazard.tahun].filter(Boolean).join(' · ') || 'Zona rawan tsunami';
  }
  return 'Informasi tersedia';
}

function createBaseLayer(key) {
  const config = BASE_LAYERS[key] || BASE_LAYERS[DEFAULT_BASE_LAYER];
  const tiles = [L.tileLayer(config.url, config.options)];

  if (config.labels) {
    tiles.push(L.tileLayer(config.labels, {
      maxZoom: 19,
      attribution: '&copy; Esri',
      pane: 'overlayPane'
    }));
  }

  return L.layerGroup(tiles);
}

// Koordinat BMKG berformat "lat,lon"
function parseBmkgCoordinates(coordinates) {
  const [lat, lng] = String(coordinates || '').split(',').map(Number);
  return Number.isFinite(lat) && Number.isFinite(lng) ? [lat, lng] : null;
}

function escapeHtml(text = '') {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// SVG Icons generator untuk Leaflet DivIcon
const DISASTER_COLORS = {
  banjir: { bg: '#2563EB', light: '#EFF6FF', border: '#93C5FD', label: 'Banjir' },
  gempa_bumi: { bg: '#DC2626', light: '#FEF2F2', border: '#FCA5A5', label: 'Gempa Bumi' },
  tsunami: { bg: '#4F46E5', light: '#EEF2FF', border: '#C7D2FE', label: 'Tsunami' },
  kebakaran: { bg: '#EA580C', light: '#FFF7ED', border: '#FDBA74', label: 'Kebakaran' },
  longsor: { bg: '#B45309', light: '#FEF3C7', border: '#FDE68A', label: 'Longsor' },
  angin_kencang: { bg: '#0891B2', light: '#ECFEFF', border: '#A5F3FC', label: 'Angin Kencang' },
  lainnya: { bg: '#C81E2C', light: '#FEF2F2', border: '#FECACA', label: 'Darurat Lain' },
};

function getDisasterSvg(type) {
  switch (type) {
    case 'banjir':
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>`;
    case 'gempa_bumi':
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>`;
    case 'tsunami':
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/></svg>`;
    case 'kebakaran':
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>`;
    case 'longsor':
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m8 3 4 8 5-5 5 15H2L8 3z"/></svg>`;
    case 'angin_kencang':
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2"/><path d="M9.6 4.6A2 2 0 1 1 11 8H2"/><path d="M12.6 19.4A2 2 0 1 0 14 16H2"/></svg>`;
    default:
      return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`;
  }
}

export default function DisasterMap({
  mode = 'user', // 'user' | 'admin'
  height = '340px',
  onSelectReport = null,
  focusLocation = null,
  className = '',
  hideSourceNote = false
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersLayerRef = useRef(null);
  const baseLayerRef = useRef(null);

  // States
  const [reports, setReports] = useState([]);
  const [userLocation, setUserLocation] = useState(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState(null);
  const [showReports, setShowReports] = useState(true);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [baseLayer, setBaseLayer] = useState(DEFAULT_BASE_LAYER);
  const [showLayerMenu, setShowLayerMenu] = useState(false);
  const [showMagmaMenu, setShowMagmaMenu] = useState(false);
  const [activeMagmaLayer, setActiveMagmaLayer] = useState(null);
  const magmaLayerRef = useRef(null);
  const [volcanoStatus, setVolcanoStatus] = useState(null);
  const [volcanoStatusError, setVolcanoStatusError] = useState('');
  const [volcanoStatusCheckedAt, setVolcanoStatusCheckedAt] = useState(null);
  const [locationHazards, setLocationHazards] = useState(null);
  const [locationHazardError, setLocationHazardError] = useState('');
  const [locationHazardLoading, setLocationHazardLoading] = useState(false);
  const [earthquake, setEarthquake] = useState(null);
  const [showEarthquake, setShowEarthquake] = useState(true);

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      // Default center: Cekungan Bandung / Jabar
      const defaultCenter = [-6.9175, 107.6191];

      const map = L.map(mapContainerRef.current, {
        center: defaultCenter,
        zoom: 12,
        zoomControl: false,
        attributionControl: false,
        zoomAnimation: true,
        fadeAnimation: true,
        markerZoomAnimation: true
      });

      // Custom Zoom Control top-right
      L.control.zoom({ position: 'topright' }).addTo(map);

      // Atribusi penyedia peta (ringkas) & skala jarak
      L.control.attribution({ position: 'bottomleft', prefix: false }).addTo(map);
      L.control.scale({ position: 'bottomleft', imperial: false, maxWidth: 90 }).addTo(map);

      baseLayerRef.current = createBaseLayer(baseLayer).addTo(map);
      map.on('click', () => setShowLayerMenu(false));

      const markersGroup = L.layerGroup().addTo(map);
      markersLayerRef.current = markersGroup;
      mapInstanceRef.current = map;
      setMapLoaded(true);
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Ganti peta dasar (Standar / Satelit / Gelap)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const group = createBaseLayer(baseLayer).addTo(map);
    baseLayerRef.current?.remove();
    baseLayerRef.current = group;
  }, [baseLayer]);

  useEffect(() => {
    let cancelled = false;
    magmaService.getVolcanoStatus()
      .then((result) => {
        if (!cancelled) {
          setVolcanoStatus(result.data?.latest || result.data?.gunung_api?.original || null);
          setVolcanoStatusCheckedAt(result.checkedAt || null);
          setVolcanoStatusError('');
        }
      })
      .catch((error) => {
        if (!cancelled) setVolcanoStatusError(error.message);
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    magmaLayerRef.current?.remove();
    magmaLayerRef.current = null;
    if (activeMagmaLayer) {
      magmaLayerRef.current = L.tileLayer.wms(`${API_URL}/magma/map-layer/wms`, {
        layers: `pmbgi:${activeMagmaLayer}`,
        format: 'image/png',
        transparent: true,
        version: '1.1.1',
        srs: 'EPSG:3857',
        tiled: true,
        opacity: 0.68,
        zIndex: 450,
        attribution: 'MAGMA Indonesia, PVMBG',
      }).addTo(map);
    }

    return () => {
      magmaLayerRef.current?.remove();
      magmaLayerRef.current = null;
    };
  }, [activeMagmaLayer, mapLoaded]);

  // Gempa bumi terkini dari BMKG
  useEffect(() => {
    let cancelled = false;

    fetch(`${API_URL}/bmkg/earthquake`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json?.data) setEarthquake(json.data);
      })
      .catch((err) => console.warn('Failed to load BMKG earthquake for map:', err));

    return () => {
      cancelled = true;
    };
  }, []);

  // Fetch Reports
  const loadReports = async () => {
    try {
      if (mode === 'admin') {
        const res = await reportService.getAdminReports();
        setReports(res.items || []);
      } else {
        const res = await reportService.getPublicReports();
        setReports(res || []);
      }
    } catch (err) {
      console.error('Failed to load reports for map:', err);
    }
  };

  useEffect(() => {
    loadReports();
  }, [mode]);

  // Request User Location GPS
  const loadLocationHazards = async (coordinates) => {
    setLocationHazardLoading(true);
    setLocationHazardError('');
    try {
      const result = await magmaService.checkLocation(coordinates[0], coordinates[1]);
          setLocationHazards(result.data ? { ...result.data, checkedAt: result.checkedAt } : null);
    } catch (error) {
      setLocationHazards(null);
      setLocationHazardError(error.message);
    } finally {
      setLocationHazardLoading(false);
    }
  };

  const handleGetLocation = (checkHazards = false) => {
    if (!navigator.geolocation) {
      setGpsError('Browser tidak mendukung fitur GPS.');
      if (checkHazards) setLocationHazardError('Browser tidak mendukung fitur lokasi.');
      return;
    }

    setGpsLoading(true);
    setGpsError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        const userPos = [latitude, longitude];
        setUserLocation(userPos);
        setGpsLoading(false);
        if (checkHazards) loadLocationHazards(userPos);

        if (mapInstanceRef.current) {
          mapInstanceRef.current.flyTo(userPos, 14, { duration: 1.2 });
        }
      },
      (error) => {
        console.warn('GPS location error:', error);
        setGpsLoading(false);
        setGpsError('Akses lokasi GPS ditolak/tidak aktif.');
        if (checkHazards) setLocationHazardError('Akses lokasi ditolak atau tidak aktif. Izinkan lokasi, lalu coba lagi.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleCheckLocationHazards = () => {
    if (userLocation) {
      loadLocationHazards(userLocation);
    } else {
      handleGetLocation(true);
    }
  };

  // Otomatis minta lokasi saat komponen pertama kali terpasang
  useEffect(() => {
    handleGetLocation();
  }, []);

  // Render Markers on Map
  useEffect(() => {
    if (!mapInstanceRef.current || !markersLayerRef.current) return;

    const layer = markersLayerRef.current;
    layer.clearLayers();

    // 1. Render User GPS Marker
    if (userLocation) {
      const userBeaconHtml = `
        <div class="user-gps-beacon">
          <div class="user-gps-ring"></div>
          <div class="user-gps-dot"></div>
        </div>
      `;

      const userIcon = L.divIcon({
        html: userBeaconHtml,
        className: 'custom-user-beacon',
        iconSize: [24, 24],
        iconAnchor: [12, 12]
      });

      const userMarker = L.marker(userLocation, { icon: userIcon });
      userMarker.bindPopup(`
        <div class="p-3 text-xs">
          <p class="font-bold text-blue-600 flex items-center gap-1.5 mb-1">
            <span class="w-2 h-2 rounded-full bg-blue-600"></span> Lokasi Anda Saat Ini
          </p>
          <p class="text-gray-500 font-mono text-[11px]">${userLocation[0].toFixed(5)}, ${userLocation[1].toFixed(5)}</p>
        </div>
      `, { className: 'custom-leaflet-popup' });

      layer.addLayer(userMarker);
    }

    // 2. Render Incident Report Markers
    if (showReports) {
      reports.forEach((r) => {
        if (!r.latitude || !r.longitude) return;

        const dType = r.disaster_type || 'lainnya';
        const colorConfig = DISASTER_COLORS[dType] || DISASTER_COLORS.lainnya;
        const iconSvg = getDisasterSvg(dType);

        const markerHtml = `
          <button class="relative flex items-center justify-center w-8 h-8 rounded-full shadow-lg transition-transform hover:scale-125 focus:outline-none" style="background-color: ${colorConfig.bg}; border: 2.5px solid #ffffff;">
            ${iconSvg}
            ${mode === 'admin' && r.status === 'menunggu' ? '<span class="absolute -top-1 -right-1 w-2.5 h-2.5 bg-amber-400 border-2 border-white rounded-full animate-pulse"></span>' : ''}
          </button>
        `;

        const reportIcon = L.divIcon({
          html: markerHtml,
          className: 'incident-marker-pin',
          iconSize: [32, 32],
          iconAnchor: [16, 16],
          popupAnchor: [0, -16]
        });

        const marker = L.marker([parseFloat(r.latitude), parseFloat(r.longitude)], { icon: reportIcon });

        const formattedDate = new Date(r.created_at).toLocaleDateString('id-ID', {
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit'
        });

        const popupContent = document.createElement('div');
        popupContent.className = 'p-3.5 text-xs max-w-xs';
        popupContent.innerHTML = `
          <div class="flex items-center justify-between gap-2 mb-2">
            <span class="text-[10px] font-bold px-2 py-0.5 rounded uppercase" style="background-color: ${colorConfig.light}; color: ${colorConfig.bg}; border: 1px solid ${colorConfig.border};">
              ${colorConfig.label}
            </span>
            <span class="text-[10px] text-gray-400">${formattedDate}</span>
          </div>

          <p class="font-bold text-gray-900 text-sm leading-snug mb-1">${r.location_text}</p>
          
          ${r.photo_url ? `<div class="my-2 rounded-lg overflow-hidden h-24 bg-gray-100"><img src="${r.photo_url}" class="w-full h-full object-cover" /></div>` : ''}

          <p class="text-gray-600 text-xs line-clamp-2 leading-relaxed mb-3">${r.description || 'Laporan insiden masyarakat.'}</p>
          
          <div class="pt-2 border-t border-gray-100 flex items-center justify-between">
            <span class="text-[10px] font-mono text-gray-400">${parseFloat(r.latitude).toFixed(4)}, ${parseFloat(r.longitude).toFixed(4)}</span>
            <button id="btn-view-report-${r.id}" class="text-xs font-bold text-brand-red hover:underline flex items-center gap-1">
              Lihat Detail →
            </button>
          </div>
        `;

        marker.bindPopup(popupContent, { className: 'custom-leaflet-popup', minWidth: 240 });

        marker.on('popupopen', () => {
          const btn = document.getElementById(`btn-view-report-${r.id}`);
          if (btn && onSelectReport) {
            btn.onclick = () => onSelectReport(r);
          }
        });

        layer.addLayer(marker);
      });
    }

    // 4. Render Gempa Terkini BMKG
    const quakePos = earthquake && parseBmkgCoordinates(earthquake.coordinates);
    if (showEarthquake && quakePos) {
      const quakeHtml = `
        <div class="quake-beacon">
          <div class="quake-ring"></div>
          <div class="quake-ring quake-ring-delay"></div>
          <div class="quake-core">${escapeHtml(earthquake.magnitude)}</div>
        </div>
      `;

      const quakeIcon = L.divIcon({
        html: quakeHtml,
        className: 'quake-marker-pin',
        iconSize: [36, 36],
        iconAnchor: [18, 18],
        popupAnchor: [0, -18]
      });

      const quakeMarker = L.marker(quakePos, { icon: quakeIcon, zIndexOffset: 1000 });

      quakeMarker.bindPopup(`
        <div class="p-3.5 text-xs max-w-xs">
          <div class="flex items-center justify-between gap-2 mb-2">
            <span class="text-[10px] font-bold px-2 py-0.5 rounded uppercase" style="background-color: #FEF2F2; color: #DC2626; border: 1px solid #FCA5A5;">
              Gempa Terkini BMKG
            </span>
            <span class="text-[10px] text-gray-400">${escapeHtml(earthquake.date)} ${escapeHtml(earthquake.time)}</span>
          </div>

          <p class="font-bold text-gray-900 text-sm leading-snug mb-1">${escapeHtml(earthquake.location)}</p>

          <div class="grid grid-cols-2 gap-2 my-2.5 p-2 rounded-lg bg-gray-50 text-[11px]">
            <div>
              <p class="text-gray-400">Magnitudo</p>
              <p class="font-semibold text-gray-800">M ${escapeHtml(earthquake.magnitude)}</p>
            </div>
            <div>
              <p class="text-gray-400">Kedalaman</p>
              <p class="font-semibold text-gray-800">${escapeHtml(earthquake.depth)}</p>
            </div>
          </div>

          ${earthquake.potential ? `<p class="text-[11px] font-semibold text-red-600">${escapeHtml(earthquake.potential)}</p>` : ''}
          ${earthquake.felt ? `<p class="text-[11px] text-gray-500 mt-1">Dirasakan: ${escapeHtml(earthquake.felt)}</p>` : ''}
        </div>
      `, { className: 'custom-leaflet-popup', minWidth: 240 });

      layer.addLayer(quakeMarker);
    }

  }, [reports, showReports, showEarthquake, earthquake, userLocation, mode]);

  // Focus to specific station if prop changes
  useEffect(() => {
    if (focusLocation && mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([focusLocation.lat, focusLocation.lng], 15, { duration: 1 });
    }
  }, [focusLocation]);

  return (
    <div className={`relative rounded-2xl overflow-hidden border border-gray-200 shadow-sm ${className}`} style={{ height }}>
      {/* Map Element Container */}
      <div ref={mapContainerRef} className="w-full h-full z-0" />

      {/* MAGMA hazard layers and location awareness */}
      <div className="absolute top-3 left-3 right-14 z-20 flex flex-wrap items-start gap-1.5 pointer-events-none [&>*]:pointer-events-auto">
        {mode !== 'public' && (
          <>
            <button
              onClick={() => setShowReports(!showReports)}
              className={`px-2.5 py-1.5 rounded-xl border shadow-md text-xs font-semibold flex items-center gap-1.5 transition ${
                showReports ? 'bg-brand-red text-white border-brand-red hover:bg-red-700' : 'bg-white/95 text-gray-600 border-gray-200 hover:bg-white'
              }`}
              title="Tampilkan/Sembunyikan Laporan Warga"
            >
              <Droplets size={13} />
              <span className="hidden sm:inline">Laporan</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${showReports ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-600 font-bold'}`}>
                {reports.length}
              </span>
            </button>
            {earthquake && (
              <button
                onClick={() => setShowEarthquake(!showEarthquake)}
                className={`px-2.5 py-1.5 rounded-xl border shadow-md text-xs font-semibold flex items-center gap-1.5 transition ${
                  showEarthquake ? 'bg-red-600 text-white border-red-600 hover:bg-red-700' : 'bg-white/95 text-gray-600 border-gray-200 hover:bg-white'
                }`}
                title="Tampilkan/Sembunyikan Gempa Terkini BMKG"
              >
                <Activity size={13} />
                <span className="hidden sm:inline">Gempa</span>
              </button>
            )}
          </>
        )}

        <div className="relative">
          <button
            type="button"
            onClick={() => setShowMagmaMenu((visible) => !visible)}
            className={`px-2.5 py-1.5 rounded-xl border shadow-md text-xs font-semibold flex items-center gap-1.5 transition ${
              activeMagmaLayer ? 'bg-blue-600 text-white border-blue-600' : 'bg-white/95 text-gray-700 border-gray-200 hover:bg-white'
            }`}
            aria-expanded={showMagmaMenu}
            title="Pilih layer bahaya geologi MAGMA"
          >
            <Layers size={14} />
            <span>Layer MAGMA</span>
          </button>

          {showMagmaMenu && (
            <div className="absolute top-11 left-0 w-72 max-h-[min(70vh,440px)] overflow-y-auto rounded-2xl border border-gray-200 bg-white/95 p-2 shadow-2xl backdrop-blur-md">
              <div className="flex items-center justify-between px-2 py-1.5">
                <div>
                  <p className="text-xs font-bold text-gray-900">Layer Aktif</p>
                  <p className="text-[10px] text-gray-500">Peta kerawanan MAGMA</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveMagmaLayer(null)}
                  className="rounded-lg px-2 py-1 text-[10px] font-semibold text-blue-700 hover:bg-blue-50"
                >
                  Matikan layer
                </button>
              </div>

              {volcanoStatus && (
                <div className="my-1 rounded-xl bg-blue-50 px-3 py-2">
                  <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-blue-800">Aktivitas gunung api</p>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                    {volcanoStatus.map((item) => (
                      <p key={item.level} className="text-[10px] text-gray-700">
                        {item.status}: <strong>{item.jumlah}</strong>
                      </p>
                    ))}
                  </div>
                </div>
              )}
              {volcanoStatusError && (
                <p className="my-1 rounded-lg bg-amber-50 px-2.5 py-2 text-[10px] text-amber-800">{volcanoStatusError}</p>
              )}

              <div className="space-y-1">
                {MAGMA_MAP_LAYERS.map((layer) => {
                  const isActive = activeMagmaLayer === layer.id;
                  return (
                    <button
                      key={layer.id}
                      type="button"
                      onClick={() => {
                        setActiveMagmaLayer(isActive ? null : layer.id);
                        setShowMagmaMenu(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition ${isActive ? 'bg-blue-50 text-blue-800' : 'text-gray-700 hover:bg-gray-100'}`}
                    >
                      <span>
                        <span className="block text-xs font-semibold">{layer.label}</span>
                        <span className="block text-[10px] text-gray-500">{layer.group}</span>
                      </span>
                      {isActive && <CheckCircle2 size={15} className="text-blue-600" />}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 border-t border-gray-100 px-2 pt-2 text-[9px] leading-relaxed text-gray-500">
                Sumber: MAGMA Indonesia, PVMBG. Peta mengikuti pembaruan pada sumber MAGMA.
              </p>
            </div>
          )}
<<<<<<< HEAD

=======
>>>>>>> 207f745 (Update Progress Reza. Tampilan, penarikan api dll)
        </div>

        <button
          type="button"
          onClick={handleCheckLocationHazards}
          disabled={gpsLoading || locationHazardLoading}
          className="px-2.5 py-1.5 rounded-xl border border-gray-200 bg-white/95 shadow-md text-xs font-semibold text-gray-700 flex items-center gap-1.5 transition hover:bg-white disabled:opacity-60"
          title="Periksa zona bahaya geologi di lokasi Anda"
        >
          {(gpsLoading || locationHazardLoading)
            ? <Loader2 size={13} className="animate-spin text-blue-600" />
            : <Crosshair size={13} className="text-blue-600" />}
          <span>Cek lokasi</span>
        </button>

        {mode !== 'public' && (
          <button
            type="button"
            onClick={handleGetLocation}
            disabled={gpsLoading}
            className={`px-2.5 py-1.5 rounded-xl border shadow-md text-xs font-semibold flex items-center gap-1.5 transition active:scale-95 disabled:opacity-50 ${
              userLocation
                ? 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100'
                : 'bg-white/95 text-gray-700 border-gray-200 hover:bg-white'
            }`}
            title="Pusatkan ke Posisi Saya"
          >
            {gpsLoading ? <Loader2 size={13} className="animate-spin text-blue-600" /> : <Crosshair size={13} className={userLocation ? 'text-blue-600' : 'text-gray-500'} />}
            <span>Lokasi Saya</span>
          </button>
        )}
      </div>

      {(locationHazards || locationHazardError) && (
        <div className="absolute bottom-[76px] left-3 z-20 w-[min(19rem,calc(100%-1.5rem))] rounded-2xl border border-gray-200 bg-white/95 p-3 shadow-xl backdrop-blur-md">
          <div className="mb-2 flex items-start justify-between gap-2">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-bold text-gray-900">
                <ShieldAlert size={14} className="text-blue-600" /> Geohazard Location Awareness
              </p>
              {locationHazards && (
                <p className="mt-0.5 text-[10px] text-gray-500">
                  {[locationHazards.kab_kota, locationHazards.provinsi].filter(Boolean).join(', ')}
                </p>
              )}
            </div>
            <button type="button" onClick={() => { setLocationHazards(null); setLocationHazardError(''); }} className="text-xs text-gray-400 hover:text-gray-700" aria-label="Tutup hasil lokasi">✕</button>
          </div>
          {locationHazardError ? (
            <p className="rounded-lg bg-amber-50 px-2 py-1.5 text-[10px] text-amber-800">{locationHazardError}</p>
          ) : (
            <div className="grid grid-cols-2 gap-1.5">
              {[
                ['Gunungapi', 'volcano'],
                ['Gerakan tanah', 'ground_movement'],
                ['Gempa bumi', 'earthquake'],
                ['Tsunami', 'tsunami'],
              ].map(([label, key]) => (
                <div key={key} className="rounded-lg bg-gray-50 px-2 py-1.5">
                  <p className="text-[9px] font-semibold uppercase tracking-wide text-gray-500">{label}</p>
                  <p className="mt-0.5 line-clamp-2 text-[10px] font-medium text-gray-800">{formatHazardValue(key, locationHazards[key])}</p>
                </div>
              ))}
              {locationHazards.volcano_advisory && (
                <p className="col-span-2 rounded-lg bg-amber-50 px-2 py-1.5 text-[10px] text-amber-900">
                  Pemodelan gunungapi: {formatHazardValue('volcano_advisory', locationHazards.volcano_advisory)}
                </p>
              )}
            </div>
          )}
          <p className="mt-2 border-t border-gray-100 pt-1.5 text-[9px] leading-relaxed text-gray-500">
            MAGMA Indonesia, PVMBG{locationHazards?.checkedAt ? ` · Dicek ${new Date(locationHazards.checkedAt).toLocaleString('id-ID')}` : ''}. Aplikasi ini bukan kanal peringatan resmi PVMBG.
          </p>
        </div>
      )}

      {/* Tombol Layer Peta (Ujung Kiri Bawah - seperti Google Maps) */}
      <div className="absolute bottom-8 left-3 z-20 pointer-events-auto">
        <div className="relative">
          {/* Popup Pilihan 3 Mode Peta (Muncul ke atas saat tombol diklik) */}
          {showLayerMenu && (
            <div className="absolute bottom-11 left-0 w-44 bg-white/95 backdrop-blur-md border border-gray-200/90 rounded-2xl shadow-xl p-1.5 z-30 map-menu-in">
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider px-2 py-1">Tipe Peta</p>
              <div className="space-y-1">
                {Object.entries(BASE_LAYERS).map(([key, cfg]) => {
                  const isActive = baseLayer === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setBaseLayer(key);
                        setShowLayerMenu(false);
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold transition active:scale-98 ${
                        isActive
                          ? 'bg-red-50 text-brand-red font-bold'
                          : 'text-gray-700 hover:bg-gray-100/80'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {key === 'default' && <Layers size={14} className={isActive ? 'text-brand-red' : 'text-gray-500'} />}
                        {key === 'satelit' && <Globe size={14} className={isActive ? 'text-brand-red' : 'text-gray-500'} />}
                        {key === 'terrain' && <Mountain size={14} className={isActive ? 'text-brand-red' : 'text-gray-500'} />}
                        <span>{cfg.label}</span>
                      </div>
                      {isActive && <CheckCircle2 size={13} className="text-brand-red" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Tombol Kotak Icon Layer (Ujung Kiri Bawah) */}
          <button
            type="button"
            onClick={() => setShowLayerMenu((v) => !v)}
            className={`w-9 h-9 rounded-xl border shadow-md flex items-center justify-center transition active:scale-95 ${
              showLayerMenu
                ? 'bg-brand-red text-white border-brand-red hover:bg-red-700 shadow-red-200'
                : 'bg-white/95 hover:bg-white text-gray-700 border-gray-200/90'
            }`}
            title="Pilih Tipe Peta (Default, Satelit, Terrain)"
          >
            <Layers size={18} strokeWidth={2.2} />
          </button>
        </div>
      </div>

      {/* Bottom-Right Legend Overlay */}
      <div className="absolute bottom-3 right-3 z-10 bg-white/95 backdrop-blur-sm border border-gray-200 px-3 py-2 rounded-xl shadow-md flex items-center gap-3 text-[10px] text-gray-600 hidden sm:flex">
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span> Banjir
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-orange-600"></span> Kebakaran
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-red-600"></span> Gempa
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-600"></span> Longsor
        </span>
        {earthquake && (
          <span className="flex items-center gap-1 font-semibold text-gray-800">
            <span className="w-2.5 h-2.5 rounded-full border-2 border-red-600 bg-red-100"></span> BMKG
          </span>
        )}
      </div>
      {!hideSourceNote && (
        <div className="absolute bottom-1 left-1/2 z-10 max-w-[64%] -translate-x-1/2 rounded-md bg-white/90 px-2 py-1 text-center text-[8px] leading-tight text-gray-600 shadow-sm">
          MAGMA Indonesia, PVMBG{volcanoStatusCheckedAt ? ` · Data status diambil ${new Date(volcanoStatusCheckedAt).toLocaleString('id-ID')}` : ''} · Bukan kanal peringatan resmi PVMBG
        </div>
      )}
    </div>
  );
}

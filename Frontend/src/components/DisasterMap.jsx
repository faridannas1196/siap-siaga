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
  Clock,
  Search,
  X
} from 'lucide-react';
import { reportService } from '../services/reportService';
import { getMagmaReports, getMagmaVolcanoes } from '../services/magmaService';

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

function getVolcanoStatusColor(statusLevel) {
  const level = String(statusLevel || '').toUpperCase();
  const colors = {
    '1': '#16A34A',
    I: '#16A34A',
    '2': '#EAB308',
    II: '#EAB308',
    '3': '#F97316',
    III: '#F97316',
    '4': '#DC2626',
    IV: '#DC2626'
  };
  return colors[level] || '#475569';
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
  className = ''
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
  const [earthquake, setEarthquake] = useState(null);
  const [showEarthquake, setShowEarthquake] = useState(true);
  const [volcanoes, setVolcanoes] = useState([]);
  const [showVolcanoes, setShowVolcanoes] = useState(true);
  const [magmaLoading, setMagmaLoading] = useState(true);
  const [magmaError, setMagmaError] = useState(null);
  const [showReportLookup, setShowReportLookup] = useState(false);
  const [volcanoCode, setVolcanoCode] = useState('');
  const [noticeNumber, setNoticeNumber] = useState('');
  const [reportQuery, setReportQuery] = useState(null);
  const [magmaReports, setMagmaReports] = useState([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [reportsError, setReportsError] = useState(null);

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

  useEffect(() => {
    let cancelled = false;

    getMagmaVolcanoes()
      .then((data) => {
        if (!cancelled) {
          setVolcanoes(data);
          setMagmaError(null);
        }
      })
      .catch((error) => {
        if (!cancelled) setMagmaError(error.message);
      })
      .finally(() => {
        if (!cancelled) setMagmaLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!reportQuery) return undefined;

    let cancelled = false;
    setReportsLoading(true);
    setReportsError(null);
    setMagmaReports([]);

    getMagmaReports(reportQuery)
      .then((data) => {
        if (!cancelled) setMagmaReports(data);
      })
      .catch((error) => {
        if (!cancelled) setReportsError(error.message);
      })
      .finally(() => {
        if (!cancelled) setReportsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reportQuery]);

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
  const handleGetLocation = () => {
    if (!navigator.geolocation) {
      setGpsError('Browser tidak mendukung fitur GPS.');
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

        if (mapInstanceRef.current) {
          mapInstanceRef.current.flyTo(userPos, 14, { duration: 1.2 });
        }
      },
      (error) => {
        console.warn('GPS location error:', error);
        setGpsLoading(false);
        setGpsError('Akses lokasi GPS ditolak/tidak aktif.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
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

    // 3. Render status gunung api MAGMA
    if (showVolcanoes) {
      volcanoes.forEach((volcano) => {
        const statusColor = getVolcanoStatusColor(volcano.statusLevel);
        const levelText = escapeHtml(volcano.statusLevel);
        const volcanoHtml = `
          <div style="position:relative;width:38px;height:40px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 2px 3px rgba(0,0,0,.4))">
            <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
              <path d="M4 26 14 8l4 7 3-4 8 15H4Z" fill="${statusColor}" stroke="#111827" stroke-width="2" stroke-linejoin="round"/>
              <path d="m11 13 3-5 3 5M19 14l2-3 2 4" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
            </svg>
            <span style="position:absolute;right:-3px;top:-2px;min-width:16px;height:16px;padding:0 3px;border:1px solid white;border-radius:999px;background:#111827;color:white;font:700 9px/14px sans-serif;text-align:center">${levelText}</span>
          </div>
        `;
        const volcanoIcon = L.divIcon({
          html: volcanoHtml,
          className: 'magma-volcano-marker',
          iconSize: [38, 40],
          iconAnchor: [19, 38],
          popupAnchor: [0, -36]
        });
        const marker = L.marker([volcano.latitude, volcano.longitude], {
          icon: volcanoIcon,
          zIndexOffset: 500
        });

        const popup = document.createElement('div');
        popup.className = 'p-3.5 text-xs max-w-xs';
        const title = document.createElement('p');
        title.className = 'font-bold text-gray-900 text-sm mb-2';
        title.textContent = volcano.name;
        popup.appendChild(title);

        const level = document.createElement('p');
        level.className = 'font-semibold text-gray-800';
        level.textContent = `Level ${volcano.statusLevel}`;
        popup.appendChild(level);

        const status = document.createElement('p');
        status.className = 'text-gray-700 mt-1';
        status.textContent = volcano.status;
        popup.appendChild(status);

        const code = document.createElement('p');
        code.className = 'text-gray-500 mt-1';
        code.textContent = `Kode gunung: ${volcano.code}`;
        popup.appendChild(code);

        if (volcano.noticeNumber) {
          const notice = document.createElement('p');
          notice.className = 'text-gray-500 mt-1';
          notice.textContent = `Notice: ${volcano.noticeNumber}`;
          popup.appendChild(notice);
        }

        const updated = document.createElement('p');
        updated.className = 'text-gray-500 mt-1';
        updated.textContent = `Diperbarui: ${volcano.updatedAt}`;
        popup.appendChild(updated);

        const source = document.createElement('p');
        source.className = 'text-gray-600 font-medium mt-2';
        source.textContent = 'Sumber: MAGMA Indonesia, PVMBG';
        popup.appendChild(source);

        const disclaimer = document.createElement('p');
        disclaimer.className = 'text-gray-500 mt-1';
        disclaimer.textContent = 'Aplikasi ini bukan kanal peringatan resmi PVMBG.';
        popup.appendChild(disclaimer);

        const reportsButton = document.createElement('button');
        reportsButton.type = 'button';
        reportsButton.className = 'mt-3 text-primary-700 font-bold hover:underline';
        reportsButton.textContent = 'Lihat laporan gunung ini';
        reportsButton.addEventListener('click', () => {
          setVolcanoCode(volcano.code);
          setNoticeNumber('');
          setReportQuery({ volcanoCode: volcano.code, noticeNumber: '' });
          setShowReportLookup(true);
        });
        popup.appendChild(reportsButton);

        marker.bindPopup(popup, { className: 'custom-leaflet-popup', minWidth: 250 });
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

  }, [reports, showReports, showEarthquake, earthquake, userLocation, mode, volcanoes, showVolcanoes]);

  const handleReportSearch = (event) => {
    event.preventDefault();
    const query = {
      volcanoCode: volcanoCode.trim(),
      noticeNumber: noticeNumber.trim()
    };

    if (!query.volcanoCode && !query.noticeNumber) {
      setReportsError('Masukkan kode gunung api atau nomor notice.');
      setShowReportLookup(true);
      return;
    }

    setReportQuery(query);
    setShowReportLookup(true);
  };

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

      {/* Top bar for report and earthquake layers */}
      <div className="absolute top-3 left-3 right-14 z-10 flex items-center justify-between gap-2 pointer-events-none [&>*]:pointer-events-auto">
        {/* Ujung Kanan: Filter Layer & Pilihan Peta (Hanya untuk mode login / non-public) */}
        {mode !== 'public' && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          {/* Toggle Reports Layer */}
          <button
            onClick={() => setShowReports(!showReports)}
            className={`px-2.5 py-1.5 rounded-xl border shadow-md text-xs font-semibold flex items-center gap-1.5 transition shrink-0 ${
              showReports
                ? 'bg-brand-red text-white border-brand-red hover:bg-red-700'
                : 'bg-white/95 text-gray-600 border-gray-200 hover:bg-white'
            }`}
            title="Tampilkan/Sembunyikan Laporan Warga"
          >
            <Droplets size={13} />
            <span className="hidden sm:inline">Laporan</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
              showReports ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-600 font-bold'
            }`}>
              {reports.length}
            </span>
          </button>

          {/* Toggle Gempa BMKG Layer */}
          {earthquake && (
            <button
              onClick={() => setShowEarthquake(!showEarthquake)}
              className={`px-2.5 py-1.5 rounded-xl border shadow-md text-xs font-semibold flex items-center gap-1.5 transition shrink-0 ${
                showEarthquake
                  ? 'bg-red-600 text-white border-red-600 hover:bg-red-700'
                  : 'bg-white/95 text-gray-600 border-gray-200 hover:bg-white'
              }`}
              title="Tampilkan/Sembunyikan Gempa Terkini BMKG"
            >
              <Activity size={13} />
              <span className="hidden sm:inline">Gempa</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowVolcanoes((visible) => !visible)}
            className={`px-2.5 py-1.5 rounded-xl border shadow-md text-xs font-semibold flex items-center gap-1.5 transition shrink-0 ${
              showVolcanoes
                ? 'bg-emerald-700 text-white border-emerald-700 hover:bg-emerald-800'
                : 'bg-white/95 text-gray-600 border-gray-200 hover:bg-white'
            }`}
            title="Tampilkan/Sembunyikan status gunung MAGMA"
          >
            <Mountain size={13} />
            <span className="hidden sm:inline">Gunung MAGMA</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20">
              {volcanoes.length}
            </span>
          </button>

        </div>
        )}
      </div>

      {magmaLoading && (
        <div className="absolute bottom-14 left-3 z-10 rounded-xl bg-white/95 border border-gray-200 px-3 py-2 shadow-md text-xs text-gray-600 flex items-center gap-2">
          <Loader2 size={14} className="animate-spin text-emerald-700" />
          Memuat status gunung MAGMA...
        </div>
      )}
      {!magmaLoading && magmaError && (
        <div role="status" className="absolute bottom-14 left-3 z-10 max-w-[min(90%,24rem)] rounded-xl bg-white/95 border border-amber-200 px-3 py-2 shadow-md text-xs text-amber-900">
          Status gunung belum tersedia: {magmaError}
        </div>
      )}
      {!magmaLoading && !magmaError && volcanoes.length === 0 && (
        <div className="absolute bottom-14 left-3 z-10 rounded-xl bg-white/95 border border-gray-200 px-3 py-2 shadow-md text-xs text-gray-600">
          Belum ada data gunung api dari MAGMA.
        </div>
      )}

      {mode !== 'public' && (
        <>
          <button
            type="button"
            onClick={() => setShowReportLookup((visible) => !visible)}
            className="absolute top-[88px] right-3 z-20 rounded-xl border border-gray-200 bg-white/95 px-3 py-2 shadow-md text-xs font-semibold text-gray-700 flex items-center gap-1.5 hover:bg-white"
          >
            <Search size={14} />
            Laporan MAGMA
          </button>

          {showReportLookup && (
            <section className="absolute top-[126px] right-3 z-30 w-[min(20rem,calc(100%-1.5rem))] max-h-[calc(100%-9rem)] overflow-y-auto rounded-xl border border-gray-200 bg-white/95 shadow-xl backdrop-blur-sm">
              <div className="sticky top-0 flex items-center justify-between border-b border-gray-100 bg-white/95 px-3 py-2.5">
                <h3 className="text-xs font-bold text-gray-800">Cari laporan gunung api</h3>
                <button
                  type="button"
                  onClick={() => setShowReportLookup(false)}
                  aria-label="Tutup pencarian laporan MAGMA"
                  className="rounded-md p-1 text-gray-500 hover:bg-gray-100"
                >
                  <X size={15} />
                </button>
              </div>
              <form onSubmit={handleReportSearch} className="space-y-2.5 p-3">
                <label className="block text-[11px] font-medium text-gray-600">
                  Kode gunung api
                  <input
                    value={volcanoCode}
                    onChange={(event) => setVolcanoCode(event.target.value)}
                    maxLength={100}
                    className="mt-1 w-full rounded-lg border border-gray-200 px-2.5 py-2 text-xs text-gray-800 outline-none focus:border-primary-600"
                    placeholder="Masukkan kode gunung"
                  />
                </label>
                <label className="block text-[11px] font-medium text-gray-600">
                  Nomor notice
                  <input
                    value={noticeNumber}
                    onChange={(event) => setNoticeNumber(event.target.value)}
                    maxLength={100}
                    className="mt-1 w-full rounded-lg border border-gray-200 px-2.5 py-2 text-xs text-gray-800 outline-none focus:border-primary-600"
                    placeholder="Opsional"
                  />
                </label>
                <button
                  type="submit"
                  disabled={reportsLoading}
                  className="w-full rounded-lg bg-primary-700 px-3 py-2 text-xs font-semibold text-white hover:bg-primary-800 disabled:opacity-60 flex items-center justify-center gap-1.5"
                >
                  {reportsLoading
                    ? <Loader2 size={13} className="animate-spin" />
                    : <Search size={13} />}
                  Cari laporan
                </button>
              </form>

              {reportsError && (
                <p role="alert" className="mx-3 mb-3 rounded-lg bg-amber-50 p-2 text-[11px] text-amber-800">
                  {reportsError}
                </p>
              )}
              {!reportsLoading && !reportsError && reportQuery && magmaReports.length === 0 && (
                <p className="mx-3 mb-3 text-[11px] text-gray-500">Tidak ada laporan untuk pencarian ini.</p>
              )}
              {magmaReports.map((report, index) => (
                <article key={`${report.noticeNumber}-${index}`} className="mx-3 mb-3 rounded-lg border border-gray-100 p-3">
                  <p className="text-xs font-semibold text-gray-900">{report.title}</p>
                  <p className="mt-1 text-[11px] text-gray-600">Notice: {report.noticeNumber}</p>
                  {report.issuedAt && (
                    <p className="mt-1 text-[11px] text-gray-500">Diterbitkan: {report.issuedAt}</p>
                  )}
                  {report.summary && (
                    <p className="mt-2 whitespace-pre-wrap text-[11px] leading-relaxed text-gray-700">{report.summary}</p>
                  )}
                  {report.content && (
                    <p className="mt-2 whitespace-pre-wrap text-[11px] leading-relaxed text-gray-700">{report.content}</p>
                  )}
                  <p className="mt-2 border-t border-gray-100 pt-2 text-[10px] font-medium text-gray-600">
                    Sumber: MAGMA Indonesia, PVMBG
                  </p>
                  <p className="mt-1 text-[10px] text-gray-500">
                    Aplikasi ini bukan kanal peringatan resmi PVMBG.
                  </p>
                </article>
              ))}
            </section>
          )}
        </>
      )}

      {/* Lokasi Saya Button: Hanya untuk mode login / non-public */}
      {mode !== 'public' && (
        <div className="absolute top-[50px] right-14 z-10 pointer-events-auto">
        <button
          onClick={handleGetLocation}
          disabled={gpsLoading}
          className={`px-2.5 py-1.5 rounded-xl border shadow-md text-xs font-semibold flex items-center gap-1.5 transition active:scale-95 disabled:opacity-50 ${
            userLocation
              ? 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100 shadow-blue-50'
              : 'bg-white/95 hover:bg-white text-gray-700 border-gray-200'
          }`}
          title="Pusatkan ke Posisi Saya"
        >
          {gpsLoading ? (
            <Loader2 size={13} className="animate-spin text-brand-red" />
          ) : (
            <Crosshair size={13} className={userLocation ? 'text-blue-600' : 'text-gray-500'} />
          )}
          <span>Lokasi Saya</span>
        </button>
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
        <span className="flex items-center gap-1 font-semibold text-gray-800" title="Warna menunjukkan level status dari data MAGMA">
          Gunung:
          <span className="w-2.5 h-2.5 rounded-full bg-green-600"></span>I
          <span className="w-2.5 h-2.5 rounded-full bg-yellow-500"></span>II
          <span className="w-2.5 h-2.5 rounded-full bg-orange-500"></span>III
          <span className="w-2.5 h-2.5 rounded-full bg-red-600"></span>IV
        </span>
        {earthquake && (
          <span className="flex items-center gap-1 font-semibold text-gray-800">
            <span className="w-2.5 h-2.5 rounded-full border-2 border-red-600 bg-red-100"></span> BMKG
          </span>
        )}
      </div>
    </div>
  );
}

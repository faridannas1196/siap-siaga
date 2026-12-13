const fs = require('fs');
const path = require('path');

const API_ROOT = 'https://vsi.esdm.go.id/data';
const TOKEN_FILE = path.join(__dirname, '..', '.magma-token.json');
const TOKEN_SKEW_MS = 5 * 60 * 1000;
const STATUS_CACHE_MS = 5 * 60 * 1000;
const LOCATION_CACHE_MS = 5 * 60 * 1000;
const PRESS_RELEASE_CACHE_MS = 10 * 60 * 1000;

const allowedLayers = new Set([
  'KRB_GA_2023_KSP',
  'ga_rek',
  'zkgt_indonesia',
  'krb_gempa_bumi_indonesia',
  'krb_tsunami_indonesia',
  'peta_potensi_tsunami_indonesia',
]);

let tokenCache = null;
let tokenRequest = null;
let statusCache = null;
let pressReleaseCache = null;
const locationCache = new Map();

function parseExpiry(expiredAt) {
  const match = String(expiredAt || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;

  // MAGMA expires the token at midnight UTC after the stated expiry date.
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + 1);
}

function readSavedToken() {
  if (tokenCache) return tokenCache;

  try {
    const saved = JSON.parse(fs.readFileSync(TOKEN_FILE, 'utf8'));
    if (saved.token && Number(saved.expiresAt) - TOKEN_SKEW_MS > Date.now()) {
      tokenCache = saved;
    }
  } catch {
    // A missing or invalid local token cache is expected on first run.
  }

  return tokenCache;
}

function saveToken(token) {
  tokenCache = token;
  try {
    fs.writeFileSync(TOKEN_FILE, JSON.stringify(token), { encoding: 'utf8', mode: 0o600 });
  } catch {
    // Keep the token in memory if the local cache cannot be written.
  }
}

async function getToken() {
  const saved = readSavedToken();
  if (saved && saved.expiresAt - TOKEN_SKEW_MS > Date.now()) return saved.token;
  if (tokenRequest) return tokenRequest;

  const appId = process.env.MAGMA_APP_ID;
  const secretKey = process.env.MAGMA_SECRET_KEY;
  if (!appId || !secretKey) {
    const error = new Error('Kredensial MAGMA belum dikonfigurasi di environment backend.');
    error.status = 503;
    throw error;
  }

  tokenRequest = (async () => {
    const url = new URL('/data/api/login/stakeholder', 'https://vsi.esdm.go.id');
    url.searchParams.set('app_id', appId);
    url.searchParams.set('secret_key', secretKey);

    let response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(15000),
      });
    } catch {
      const error = new Error('Layanan autentikasi MAGMA tidak dapat dijangkau.');
      error.status = 502;
      throw error;
    }

    const body = await response.json().catch(() => ({}));
    if (!response.ok || !body.token) {
      const error = new Error(
        response.status === 429
          ? 'Batas login MAGMA tercapai. Token yang tersimpan akan digunakan kembali.'
          : response.status === 403
            ? 'Akses MAGMA sudah kedaluwarsa atau dinonaktifkan.'
            : 'Autentikasi MAGMA gagal. Periksa kredensial backend.'
      );
      error.status = response.status === 429 ? 429 : response.status === 403 ? 403 : 502;
      throw error;
    }

    const expiresAt = parseExpiry(body.expired_at) || Date.now() + 12 * 60 * 60 * 1000;
    saveToken({ token: body.token, expiresAt, expiredAt: body.expired_at || null });
    return body.token;
  })().finally(() => {
    tokenRequest = null;
  });

  return tokenRequest;
}

async function getVolcanoStatus() {
  if (statusCache && statusCache.expiresAt > Date.now()) return statusCache;

  const token = await getToken();
  let response;
  try {
    response = await fetch(`${API_ROOT}/api/v2/geohazard-dashboard/gunung-api`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    const error = new Error('Data status gunung api MAGMA tidak dapat dijangkau.');
    error.status = 502;
    throw error;
  }

  if (!response.ok) {
    const error = new Error(
      response.status === 401
        ? 'Token MAGMA ditolak. Login ulang tidak dilakukan otomatis karena batas login satu kali per jam.'
        : 'MAGMA gagal mengirim data status gunung api.'
    );
    error.status = response.status === 401 ? 502 : response.status;
    throw error;
  }

  const data = await response.json();
  statusCache = {
    data,
    checkedAt: new Date().toISOString(),
    expiresAt: Date.now() + STATUS_CACHE_MS,
  };
  return statusCache;
}

function validLayer(layer) {
  if (allowedLayers.has(layer)) return true;
  return /^prakiraan_\d{4}_(?:[1-9]|1[0-2])$/.test(layer || '');
}

function validateWmsQuery(query) {
  const layer = String(query.layers || query.LAYERS || '');
  const bbox = String(query.bbox || query.BBOX || '');
  const width = String(query.width || query.WIDTH || '256');
  const height = String(query.height || query.HEIGHT || '256');
  const values = bbox.split(',').map(Number);

  if (!layer.startsWith('pmbgi:') || !validLayer(layer.slice('pmbgi:'.length))) {
    const error = new Error('Layer MAGMA tidak termasuk daftar layer hackathon.');
    error.status = 400;
    throw error;
  }
  if (values.length !== 4 || values.some((value) => !Number.isFinite(value))) {
    const error = new Error('Parameter bbox WMS tidak valid.');
    error.status = 400;
    throw error;
  }
  if (values.some((value) => Math.abs(value) > 20037508.35)) {
    const error = new Error('Batas bbox WMS berada di luar peta Web Mercator.');
    error.status = 400;
    throw error;
  }
  if (!/^(?:256|512)$/.test(width) || !/^(?:256|512)$/.test(height)) {
    const error = new Error('Ukuran tile WMS tidak valid.');
    error.status = 400;
    throw error;
  }

  return { layer, bbox, width, height };
}

async function getWmsTile(query) {
  const { layer, bbox, width, height } = validateWmsQuery(query);
  const url = new URL(`${API_ROOT}/api/public/geohazard/map-layer/wms`);
  const params = {
    service: 'WMS',
    request: 'GetMap',
    layers: layer,
    styles: '',
    format: 'image/png',
    transparent: 'true',
    version: '1.1.1',
    tiled: 'true',
    width,
    height,
    srs: 'EPSG:3857',
    bbox,
  };
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));

  let response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(20000) });
  } catch {
    const error = new Error('Layanan peta MAGMA tidak dapat dijangkau.');
    error.status = 502;
    throw error;
  }

  const body = Buffer.from(await response.arrayBuffer());
  return {
    status: response.status,
    contentType: response.headers.get('content-type') || 'image/png',
    cacheControl: response.headers.get('cache-control') || 'public, max-age=3600',
    body,
  };
}

async function getLocationHazards(latitude, longitude) {
  const key = `${latitude.toFixed(4)},${longitude.toFixed(4)}`;
  const cached = locationCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached;

  const url = new URL(`${API_ROOT}/api/public/geohazard/my-location`);
  url.searchParams.set('lat', String(latitude));
  url.searchParams.set('lng', String(longitude));

  let response;
  try {
    response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    const error = new Error('Layanan analisis lokasi MAGMA tidak dapat dijangkau.');
    error.status = 502;
    throw error;
  }

  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const error = new Error(data?.message || 'Analisis lokasi MAGMA gagal.');
    error.status = response.status || 502;
    throw error;
  }

  if (locationCache.size >= 1000) locationCache.clear();
  const result = { data, checkedAt: new Date().toISOString() };
  locationCache.set(key, { ...result, expiresAt: Date.now() + LOCATION_CACHE_MS });
  return result;
}

async function getPressReleases({ limit = 10, page = 1 } = {}) {
  if (
    pressReleaseCache &&
    pressReleaseCache.expiresAt > Date.now()
  ) {
    return pressReleaseCache;
  }

  const token = await getToken();
  const url = new URL(`${API_ROOT}/api/v2/press-release`);
  url.searchParams.set('page', String(page));
  url.searchParams.set('limit', String(Math.min(Math.max(Number(limit) || 10, 1), 50)));

  let response;
  try {
    response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    const error = new Error('Berita resmi MAGMA tidak dapat dijangkau.');
    error.status = 502;
    throw error;
  }

  const body = await response.json().catch(() => null);
  if (!response.ok || !body) {
    const error = new Error(body?.message || 'Berita resmi MAGMA gagal dimuat.');
    error.status = response.status || 502;
    throw error;
  }

  const result = {
    data: Array.isArray(body.data) ? body.data : [],
    meta: body.meta || null,
    checkedAt: new Date().toISOString(),
    expiresAt: Date.now() + PRESS_RELEASE_CACHE_MS,
  };
  pressReleaseCache = result;
  return result;
}

module.exports = {
  getVolcanoStatus,
  getLocationHazards,
  getWmsTile,
  getPressReleases,
};

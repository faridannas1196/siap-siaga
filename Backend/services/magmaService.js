const DEFAULT_BASE_URL = 'https://vsi.esdm.go.id';
const DEFAULT_LOGIN_PATH = '/api/login/stakeholder';
const DEFAULT_VOLCANOES_PATH = '/api/v2/volcano/list';
const DEFAULT_REPORTS_PATH = '/api/v2/volcano/var';
const CACHE_TTL = 5 * 60 * 1000;

let volcanoCache = null;
let authToken = process.env.MAGMA_BEARER_TOKEN || '';
let authTokenExpiresAt = authToken ? Number.MAX_SAFE_INTEGER : 0;

function apiNotConfigured() {
  const error = new Error(
    'API MAGMA belum dikonfigurasi: isi MAGMA_APP_ID dan MAGMA_SECRET_KEY pada backend dengan credential yang diterbitkan PVMBG.'
  );
  error.code = 'MAGMA_NOT_CONFIGURED';
  error.statusCode = 503;
  throw error;
}

function apiUpstreamError(message, statusCode = 502) {
  const error = new Error(message);
  error.code = 'MAGMA_UPSTREAM_ERROR';
  error.statusCode = statusCode;
  return error;
}

function normalizeBaseUrl() {
  const configured = process.env.MAGMA_API_BASE_URL || DEFAULT_BASE_URL;
  if (/^https?:\/\/(?:documenter\.getpostman\.com|documenter\.gw\.postman\.com)/i.test(configured)) {
    return DEFAULT_BASE_URL;
  }
  return configured.replace(/\/+$/, '');
}

function resolvePath(configuredPath, fallbackPath) {
  if (!configuredPath) return fallbackPath;
  if (/^https?:\/\//i.test(configuredPath)) {
    try {
      return new URL(configuredPath).pathname;
    } catch {
      return fallbackPath;
    }
  }
  return configuredPath.startsWith('/') ? configuredPath : `/${configuredPath}`;
}

async function fetchMagma(url, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15 * 1000);
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal
    });
    const contentType = response.headers.get('content-type') || '';
    const body = contentType.includes('application/json')
      ? await response.json()
      : await response.text();

    if (!response.ok) {
      const detail = typeof body === 'object' && body
        ? body.message || body.error
        : body;
      throw apiUpstreamError(detail || `MAGMA mengembalikan HTTP ${response.status}`, response.status);
    }
    return body;
  } catch (error) {
    if (error.name === 'AbortError') {
      throw apiUpstreamError('Koneksi ke API MAGMA timeout.');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

async function getAuthToken() {
  if (authToken && authTokenExpiresAt > Date.now()) return authToken;

  const appId = String(process.env.MAGMA_APP_ID || '').trim();
  const secretKey = String(process.env.MAGMA_SECRET_KEY || '').trim();
  if (
    !appId
    || !secretKey
    || appId.includes('{{')
    || secretKey.includes('{{')
    || secretKey.toLowerCase().startsWith('curl ')
  ) {
    return apiNotConfigured();
  }

  const baseUrl = normalizeBaseUrl();
  const loginPath = resolvePath(process.env.MAGMA_LOGIN_PATH, DEFAULT_LOGIN_PATH);
  const params = new URLSearchParams({ app_id: appId, secret_key: secretKey });
  const loginUrl = `${baseUrl}${loginPath}?${params.toString()}`;
  const body = await fetchMagma(loginUrl, { method: 'POST' });

  if (!body?.token) {
    throw apiUpstreamError('Respons login MAGMA tidak mengandung token.');
  }

  authToken = body.token;
  authTokenExpiresAt = body.expired_at
    ? new Date(`${body.expired_at}Z`.replace(' 00:00:00Z', 'T00:00:00Z')).getTime()
    : Date.now() + 23 * 60 * 60 * 1000;
  if (!authTokenExpiresAt || authTokenExpiresAt <= Date.now()) {
    authTokenExpiresAt = Date.now() + 23 * 60 * 60 * 1000;
  }
  return authToken;
}

async function magmaGet(path) {
  const token = await getAuthToken();
  const baseUrl = normalizeBaseUrl();
  return fetchMagma(`${baseUrl}${path}`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`
    }
  });
}

function statusLevelRoman(level) {
  return ({ 1: 'I', 2: 'II', 3: 'III', 4: 'IV' })[Number(level)] || String(level || '').toUpperCase();
}

function statusName(level) {
  return ({
    1: 'Normal',
    2: 'Waspada',
    3: 'Siaga',
    4: 'Awas'
  })[Number(level)] || 'Tidak diketahui';
}

async function getVolcanoes() {
  if (volcanoCache && volcanoCache.expiresAt > Date.now()) {
    return volcanoCache.data;
  }

  const volcanoesPath = resolvePath(
    process.env.MAGMA_VOLCANOES_PATH,
    DEFAULT_VOLCANOES_PATH
  );
  const body = await magmaGet(volcanoesPath);
  const rows = Array.isArray(body) ? body : body?.data;
  if (!Array.isArray(rows)) {
    throw apiUpstreamError('Format respons daftar gunung MAGMA tidak sesuai.');
  }

  const mapped = rows.map((row) => ({
    code: String(row.ga_code || row.code || '').trim(),
    name: String(row.ga_nama_gapi || row.name || '').trim(),
    latitude: Number(row.ga_lat_gapi ?? row.latitude),
    longitude: Number(row.ga_lon_gapi ?? row.longitude),
    statusLevel: statusLevelRoman(row.ga_status ?? row.status),
    status: `Level ${statusLevelRoman(row.ga_status ?? row.status)} (${statusName(row.ga_status ?? row.status)})`,
    updatedAt: String(
      row.since?.date
      || row.updated_at
      || row.updatedAt
      || row.date
      || ''
    ).trim()
  })).filter((volcano) =>
    volcano.code
    && volcano.name
    && Number.isFinite(volcano.latitude)
    && Number.isFinite(volcano.longitude)
    && ['I', 'II', 'III', 'IV'].includes(volcano.statusLevel)
  );

  volcanoCache = {
    data: mapped,
    expiresAt: Date.now() + CACHE_TTL
  };
  return mapped;
}

function firstText(row, keys) {
  for (const key of keys) {
    if (row?.[key] !== undefined && row?.[key] !== null && String(row[key]).trim()) {
      return String(row[key]).trim();
    }
  }
  return '';
}

async function getReports({ volcanoCode, noticeNumber }) {
  const configuredPath = process.env.MAGMA_REPORTS_PATH || DEFAULT_REPORTS_PATH;
  let reportsPath;
  if (/^https?:\/\//i.test(configuredPath)) {
    try {
      reportsPath = new URL(configuredPath).pathname;
    } catch {
      reportsPath = DEFAULT_REPORTS_PATH;
    }
  } else {
    reportsPath = configuredPath.startsWith('/') ? configuredPath : `/${configuredPath}`;
  }

  if (volcanoCode) reportsPath += `/${encodeURIComponent(volcanoCode)}`;
  if (noticeNumber) reportsPath += `/${encodeURIComponent(noticeNumber)}`;

  const body = await magmaGet(reportsPath);
  const rows = Array.isArray(body) ? body : body?.data;
  if (!Array.isArray(rows)) {
    throw apiUpstreamError('Format respons laporan MAGMA tidak sesuai.');
  }

  return rows.map((row) => ({
    noticeNumber: firstText(row, ['notice_number', 'noticeNumber', 'noticenumber', 'notice', 'number']),
    title: firstText(row, ['title', 'subject', 'report_title', 'name', 'description']),
    ...row
  }));
}

module.exports = {
  getVolcanoes,
  getReports
};

import { API_URL } from '../config';

const MAGMA_URL = `${API_URL}/magma`;
const VALID_STATUS_LEVELS = new Set(['1', '2', '3', '4', 'I', 'II', 'III', 'IV']);

async function getData(url) {
  const response = await fetch(url);
  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Gagal mengambil data MAGMA.');
  }

  return result.data;
}

function isValidVolcano(volcano) {
  const latitude = Number(volcano?.latitude);
  const longitude = Number(volcano?.longitude);
  const statusLevel = String(volcano?.statusLevel || '').toUpperCase();

  return Boolean(
    volcano
    && typeof volcano.code === 'string'
    && volcano.code.trim()
    && typeof volcano.name === 'string'
    && volcano.name.trim()
    && Number.isFinite(latitude)
    && latitude >= -90
    && latitude <= 90
    && Number.isFinite(longitude)
    && longitude >= -180
    && longitude <= 180
    && VALID_STATUS_LEVELS.has(statusLevel)
    && typeof volcano.status === 'string'
    && volcano.status.trim()
    && typeof volcano.updatedAt === 'string'
    && volcano.updatedAt.trim()
  );
}

export async function getMagmaVolcanoes() {
  const volcanoes = await getData(`${MAGMA_URL}/volcanoes`);

  if (!Array.isArray(volcanoes) || !volcanoes.every(isValidVolcano)) {
    throw new Error('Format respons status gunung MAGMA belum sesuai kontrak backend.');
  }

  return volcanoes.map((volcano) => ({
    ...volcano,
    latitude: Number(volcano.latitude),
    longitude: Number(volcano.longitude),
    statusLevel: String(volcano.statusLevel).toUpperCase()
  }));
}

export async function getMagmaReports({ volcanoCode = '', noticeNumber = '' }) {
  const query = new URLSearchParams();
  if (volcanoCode.trim()) query.set('volcanoCode', volcanoCode.trim());
  if (noticeNumber.trim()) query.set('noticeNumber', noticeNumber.trim());

  if (!volcanoCode.trim() && !noticeNumber.trim()) {
    throw new Error('Masukkan kode gunung api atau nomor notice.');
  }

  const reports = await getData(`${MAGMA_URL}/reports?${query.toString()}`);
  if (
    !Array.isArray(reports)
    || reports.some((report) => (
      !report
      || typeof report.noticeNumber !== 'string'
      || !report.noticeNumber.trim()
      || typeof report.title !== 'string'
      || !report.title.trim()
    ))
  ) {
    throw new Error('Format respons laporan MAGMA belum sesuai kontrak backend.');
  }

  return reports;
}

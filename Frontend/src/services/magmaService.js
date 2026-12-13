import { API_URL } from '../config';

async function getJson(path) {
  const response = await fetch(`${API_URL}/magma/${path}`);
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.success === false) {
    throw new Error(result.message || 'Data MAGMA belum dapat dimuat.');
  }
  return result;
}

export const magmaService = {
  getVolcanoStatus: () => getJson('volcano-status'),
  getNews: async (limit = 10) => {
    const result = await getJson(`news?limit=${encodeURIComponent(limit)}`);
    return result.data || [];
  },
  checkLocation: (latitude, longitude) => {
    const params = new URLSearchParams({ lat: String(latitude), lng: String(longitude) });
    return getJson(`location?${params.toString()}`);
  },
};

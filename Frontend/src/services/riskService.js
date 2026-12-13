import { API_URL } from '../config';

export async function getLocationRisk(latitude, longitude) {
  const params = new URLSearchParams({
    lat: String(latitude),
    lng: String(longitude),
  });
  const response = await fetch(`${API_URL}/risk/location?${params.toString()}`);
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.success === false) {
    throw new Error(result.message || 'Status risiko lokasi tidak dapat dimuat.');
  }
  return result.data;
}

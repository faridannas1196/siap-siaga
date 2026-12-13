import { API_URL } from '../config';

const WEATHER_URL = `${API_URL}/weather/forecast`;
const LOCATION_STORAGE_KEY = 'siapsiaga_weather_location';
const WEATHER_DESCRIPTIONS = new Map([
  [0, 'Cerah'],
  [1, 'Mayoritas cerah'],
  [2, 'Cerah berawan'],
  [3, 'Berawan'],
  [45, 'Berkabut'],
  [48, 'Kabut tebal'],
  [51, 'Gerimis ringan'],
  [53, 'Gerimis sedang'],
  [55, 'Gerimis lebat'],
  [56, 'Gerimis beku ringan'],
  [57, 'Gerimis beku lebat'],
  [61, 'Hujan ringan'],
  [63, 'Hujan sedang'],
  [65, 'Hujan lebat'],
  [66, 'Hujan beku ringan'],
  [67, 'Hujan beku lebat'],
  [71, 'Salju ringan'],
  [73, 'Salju sedang'],
  [75, 'Salju lebat'],
  [77, 'Butiran salju'],
  [80, 'Hujan lokal ringan'],
  [81, 'Hujan lokal sedang'],
  [82, 'Hujan lokal lebat'],
  [85, 'Hujan salju ringan'],
  [86, 'Hujan salju lebat'],
  [95, 'Badai petir'],
  [96, 'Badai petir dan hujan es'],
  [99, 'Badai petir dan hujan es lebat']
]);

export function getWeatherDescription(code) {
  return WEATHER_DESCRIPTIONS.get(Number(code)) || 'Kondisi cuaca tidak diketahui';
}

export function getSavedWeatherLocation() {
  try {
    const savedLocation = sessionStorage.getItem(LOCATION_STORAGE_KEY);
    if (!savedLocation) return null;

    const location = JSON.parse(savedLocation);
    if (
      Number.isFinite(location.latitude)
      && Number.isFinite(location.longitude)
      && location.latitude >= -90
      && location.latitude <= 90
      && location.longitude >= -180
      && location.longitude <= 180
    ) {
      return location;
    }
  } catch (error) {
    console.warn('Could not read saved weather location:', error);
  }

  return null;
}

export function saveWeatherLocation(location) {
  sessionStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(location));
}

export function requestWeatherLocation() {
  if (!window.isSecureContext) {
    return Promise.reject(new Error('Akses lokasi memerlukan HTTPS (atau localhost).'));
  }
  if (!navigator.geolocation) {
    return Promise.reject(new Error('Browser ini tidak mendukung akses lokasi.'));
  }

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        resolve({
          latitude: Number(coords.latitude.toFixed(2)),
          longitude: Number(coords.longitude.toFixed(2))
        });
      },
      (error) => {
        const messages = {
          1: 'Izin lokasi ditolak. Aktifkan izin lokasi untuk situs ini di browser.',
          2: 'Lokasi tidak dapat dideteksi. Periksa pengaturan lokasi perangkat.',
          3: 'Permintaan lokasi melewati batas waktu. Silakan coba lagi.'
        };
        reject(new Error(messages[error.code] || 'Gagal mendapatkan lokasi perangkat.'));
      },
      {
        enableHighAccuracy: false,
        maximumAge: 15 * 60 * 1000,
        timeout: 15 * 1000
      }
    );
  });
}

export async function getWeatherForecast(location, signal) {
  const query = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude)
  });
  const response = await fetch(`${WEATHER_URL}?${query.toString()}`, { signal });
  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Gagal memuat prakiraan cuaca.');
  }

  return result.data;
}

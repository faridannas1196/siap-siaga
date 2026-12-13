const OPEN_METEO_URL = 'https://api.open-meteo.com/v1/forecast';
const CACHE_TTL = 15 * 60 * 1000;
const MAX_CACHE_ENTRIES = 1000;
const forecastCache = new Map();

function withUtcZone(datetime) {
  return /[zZ]|[+-]\d{2}:\d{2}$/.test(datetime) ? datetime : `${datetime}Z`;
}

async function getForecast(latitude, longitude) {
  const lat = Number(latitude.toFixed(2));
  const lon = Number(longitude.toFixed(2));
  const cacheKey = `${lat},${lon}`;
  const cached = forecastCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }
  if (cached) forecastCache.delete(cacheKey);

  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: [
      'temperature_2m',
      'relative_humidity_2m',
      'apparent_temperature',
      'precipitation',
      'weather_code',
      'wind_speed_10m'
    ].join(','),
    hourly: [
      'temperature_2m',
      'relative_humidity_2m',
      'precipitation_probability',
      'precipitation',
      'weather_code',
      'wind_speed_10m'
    ].join(','),
    daily: [
      'weather_code',
      'temperature_2m_max',
      'temperature_2m_min',
      'precipitation_probability_max',
      'wind_speed_10m_max'
    ].join(','),
    timezone: 'UTC',
    forecast_days: '7'
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10 * 1000);
  let response;
  try {
    response = await fetch(`${OPEN_METEO_URL}?${params.toString()}`, {
      signal: controller.signal
    });
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    throw new Error(`Open-Meteo Error ${response.status}`);
  }

  const payload = await response.json();
  if (
    !payload.current
    || typeof payload.current.time !== 'string'
    || !Array.isArray(payload.hourly?.time)
    || !Array.isArray(payload.daily?.time)
    || !payload.timezone
  ) {
    throw new Error('Format prakiraan Open-Meteo tidak sesuai');
  }

  const hourly = payload.hourly.time.map((time, index) => ({
    datetime: withUtcZone(time),
    temperature: payload.hourly.temperature_2m[index],
    humidity: payload.hourly.relative_humidity_2m[index],
    precipitationProbability: payload.hourly.precipitation_probability[index],
    precipitation: payload.hourly.precipitation[index],
    weatherCode: payload.hourly.weather_code[index],
    windSpeed: payload.hourly.wind_speed_10m[index]
  }));
  const daily = payload.daily.time.map((date, index) => ({
    date,
    weatherCode: payload.daily.weather_code[index],
    temperatureMax: payload.daily.temperature_2m_max[index],
    temperatureMin: payload.daily.temperature_2m_min[index],
    precipitationProbability: payload.daily.precipitation_probability_max[index],
    windSpeed: payload.daily.wind_speed_10m_max[index]
  }));

  const data = {
    source: 'Open-Meteo',
    location: {
      timezone: payload.timezone
    },
    current: {
      datetime: withUtcZone(payload.current.time),
      temperature: payload.current.temperature_2m,
      humidity: payload.current.relative_humidity_2m,
      apparentTemperature: payload.current.apparent_temperature,
      precipitation: payload.current.precipitation,
      weatherCode: payload.current.weather_code,
      windSpeed: payload.current.wind_speed_10m
    },
    hourly,
    daily
  };

  if (forecastCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = forecastCache.keys().next().value;
    if (oldestKey) forecastCache.delete(oldestKey);
  }

  forecastCache.set(cacheKey, {
    data,
    expiresAt: Date.now() + CACHE_TTL
  });

  return data;
}

module.exports = {
  getForecast
};

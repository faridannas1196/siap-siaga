import { useCallback, useEffect, useState } from 'react';
import {
  getSavedWeatherLocation,
  getWeatherForecast,
  requestWeatherLocation,
  saveWeatherLocation
} from '../services/weatherService';

export default function useWeatherForecast() {
  const [location, setLocation] = useState(getSavedWeatherLocation);
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!location) {
      setWeather(null);
      setLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    let mounted = true;
    setWeather(null);
    setError('');

    const loadWeather = async () => {
      setLoading(true);
      try {
        const data = await getWeatherForecast(location, controller.signal);
        if (mounted) {
          setWeather(data);
          setError('');
        }
      } catch (requestError) {
        if (mounted && !controller.signal.aborted) {
          setError(requestError.message || 'Gagal memuat prakiraan cuaca.');
        }
      } finally {
        if (mounted && !controller.signal.aborted) setLoading(false);
      }
    };

    loadWeather();
    const refreshInterval = window.setInterval(loadWeather, 15 * 60 * 1000);
    return () => {
      mounted = false;
      controller.abort();
      window.clearInterval(refreshInterval);
    };
  }, [location]);

  const locateUser = useCallback(async () => {
    setLocating(true);
    setError('');
    try {
      const currentLocation = await requestWeatherLocation();
      saveWeatherLocation(currentLocation);
      setLocation(currentLocation);
      return true;
    } catch (locationError) {
      setError(locationError.message);
      return false;
    } finally {
      setLocating(false);
    }
  }, []);

  return { location, weather, loading, locating, error, locateUser };
}

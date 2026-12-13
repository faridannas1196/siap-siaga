import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudLightning,
  CloudRain,
  CloudSun,
  Droplets,
  Loader2,
  Sun,
  Thermometer,
  Wind
} from 'lucide-react';
import DashboardNavbar from '../components/DashboardNavbar';
import DashboardFooter from '../components/DashboardFooter';
import PageWithChatbot from '../components/PageWithChatbot';
import WeatherLocationButton from '../components/WeatherLocationButton';
import useWeatherForecast from '../hooks/useWeatherForecast';
import { getWeatherDescription } from '../services/weatherService';

function getWeatherIcon(code) {
  if ([95, 96, 99].includes(Number(code))) return CloudLightning;
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(Number(code))) return CloudRain;
  if ([0, 1].includes(Number(code))) return Sun;
  if ([2, 3].includes(Number(code))) return CloudSun;
  return Cloud;
}

function formatWeatherTime(datetime, timezone, format = 'dateTime') {
  if (!datetime) return 'Waktu tidak tersedia';
  const options = { timeZone: timezone || 'UTC' };
  if (format !== 'time') {
    options.day = 'numeric';
    options.month = 'short';
  }
  if (format !== 'date') {
    options.hour = '2-digit';
    options.minute = '2-digit';
  }
  return new Intl.DateTimeFormat('id-ID', options).format(new Date(datetime));
}

function formatForecastDate(date, timezone) {
  return formatWeatherTime(`${date}T12:00:00Z`, timezone, 'date');
}

export default function WeatherForecastPage() {
  const {
    location,
    weather,
    loading,
    locating,
    error,
    locateUser
  } = useWeatherForecast();
  const [expanded, setExpanded] = useState('');
  const timezone = weather?.location?.timezone || 'UTC';
  const nextHours = weather?.hourly?.filter(
    (item) => Date.parse(item.datetime) >= Date.now()
  );
  const hourlyForecasts = (nextHours?.length ? nextHours : weather?.hourly || []).slice(0, 24);

  return (
    <PageWithChatbot>
      <div className="min-h-screen bg-gray-50 flex flex-col">
        <DashboardNavbar />

        <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8">
          <div className="text-xs text-gray-400 mb-4">
            <Link to="/dashboard" className="hover:underline">Dashboard</Link>
            <span className="mx-1.5">›</span>
            <span className="text-gray-600">Prakiraan Cuaca</span>
          </div>

          <div className="mb-6">
            <h1 className="text-2xl font-bold text-gray-900">Cuaca di Lokasi Anda</h1>
            <p className="text-sm text-gray-500 mt-1">
              Gunakan izin lokasi perangkat untuk melihat kondisi sekarang dan prakiraan 7 hari.
            </p>
            <div className="mt-4">
              <WeatherLocationButton
                onLocate={locateUser}
                locating={locating}
                hasLocation={Boolean(location)}
              />
            </div>
          </div>

          {loading && (
            <div className="bg-white rounded-xl border border-gray-100 p-6 flex items-center gap-2 text-sm text-gray-500">
              <Loader2 size={17} className="animate-spin text-primary-700" />
              Memuat cuaca di lokasi Anda...
            </div>
          )}

          {error && (
            <div role="alert" className="mt-4 bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800">
              {error}
            </div>
          )}

          {!location && !error && (
            <div className="bg-blue-50 border border-blue-100 rounded-xl p-5 text-sm text-blue-800">
              Tekan “Gunakan lokasi saya”, lalu izinkan akses lokasi di browser. Lokasi hanya digunakan untuk
              mengambil cuaca dan disimpan sementara di sesi browser.
            </div>
          )}

          {weather && (
            <>
              <section className="mt-5 bg-white rounded-xl border border-gray-100 shadow-sm p-5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <p className="text-xs uppercase tracking-wide text-gray-400">Kondisi saat ini</p>
                    <p className="text-sm text-gray-500 mt-1">Area sekitar lokasi perangkat</p>
                    <p className="text-sm font-medium text-gray-700 mt-2">
                      {getWeatherDescription(weather.current.weatherCode)}
                    </p>
                    <p className="text-xs text-gray-400 mt-2">
                      {formatWeatherTime(weather.current.datetime, timezone)}
                    </p>
                  </div>
                  {(() => {
                    const WeatherIcon = getWeatherIcon(weather.current.weatherCode);
                    return <WeatherIcon size={48} className="text-primary-600" />;
                  })()}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-5 pt-4 border-t border-gray-100">
                  <div>
                    <p className="text-xs text-gray-400 flex items-center gap-1">
                      <Thermometer size={13} /> SUHU
                    </p>
                    <p className="text-lg font-bold text-gray-900 mt-1">{weather.current.temperature}°C</p>
                    <p className="text-xs text-gray-500">Terasa {weather.current.apparentTemperature}°C</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400 flex items-center gap-1">
                      <Droplets size={13} /> KELEMBAPAN
                    </p>
                    <p className="text-lg font-bold text-gray-900 mt-1">{weather.current.humidity}%</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400 flex items-center gap-1">
                      <Wind size={13} /> ANGIN
                    </p>
                    <p className="text-lg font-bold text-gray-900 mt-1">{weather.current.windSpeed} km/j</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400 flex items-center gap-1">
                      <Droplets size={13} /> HUJAN
                    </p>
                    <p className="text-lg font-bold text-gray-900 mt-1">{weather.current.precipitation} mm</p>
                  </div>
                </div>
              </section>

              <section className="mt-8">
                <h2 className="text-sm font-semibold text-gray-800 mb-3">Prakiraan Per Jam</h2>
                <div className="flex gap-3 overflow-x-auto pb-2">
                  {hourlyForecasts.map((forecast) => {
                    const WeatherIcon = getWeatherIcon(forecast.weatherCode);
                    return (
                      <article key={forecast.datetime} className="shrink-0 w-28 rounded-lg border border-gray-100 bg-white p-3 text-center">
                        <p className="text-[11px] text-gray-500">
                          {formatWeatherTime(forecast.datetime, timezone, 'time')}
                        </p>
                        <WeatherIcon size={22} className="mx-auto my-2 text-primary-600" />
                        <p className="text-sm font-bold text-gray-900">{forecast.temperature}°C</p>
                        <p className="text-[10px] text-gray-500 mt-1 flex items-center justify-center gap-1">
                          <Droplets size={10} /> {forecast.humidity}%
                        </p>
                        <p className="text-[10px] text-gray-500 mt-1">
                          Hujan {forecast.precipitationProbability}%
                        </p>
                      </article>
                    );
                  })}
                </div>
              </section>

              <section className="mt-8">
                <h2 className="text-sm font-semibold text-gray-800 mb-3">Prakiraan 7 Hari</h2>
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm divide-y divide-gray-100">
                  {weather.daily.map((day) => {
                    const isOpen = expanded === day.date;
                    const WeatherIcon = getWeatherIcon(day.weatherCode);
                    return (
                      <div key={day.date}>
                        <button
                          onClick={() => setExpanded(isOpen ? '' : day.date)}
                          className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left"
                        >
                          <span className="flex items-center gap-3 min-w-0">
                            <span className="text-sm font-semibold text-gray-800 w-20">
                              {formatForecastDate(day.date, timezone)}
                            </span>
                            <WeatherIcon size={18} className="text-primary-600 shrink-0" />
                            <span className="text-xs text-gray-500 truncate">
                              {getWeatherDescription(day.weatherCode)}
                            </span>
                          </span>
                          <span className="flex items-center gap-3 shrink-0">
                            <span className="text-sm text-gray-600">
                              {day.temperatureMin}° - {day.temperatureMax}°C
                            </span>
                            {isOpen
                              ? <ChevronUp size={16} className="text-gray-400" />
                              : <ChevronDown size={16} className="text-gray-400" />}
                          </span>
                        </button>
                        {isOpen && (
                          <div className="px-5 pb-4 flex flex-wrap items-center gap-4 text-xs text-gray-500">
                            <span className="flex items-center gap-1.5">
                              <Droplets size={13} className="text-primary-600" />
                              Peluang hujan: {day.precipitationProbability}%
                            </span>
                            <span className="flex items-center gap-1.5">
                              <Wind size={13} className="text-primary-600" />
                              Angin: {day.windSpeed} km/j
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            </>
          )}
        </main>

        <DashboardFooter />
      </div>
    </PageWithChatbot>
  );
}

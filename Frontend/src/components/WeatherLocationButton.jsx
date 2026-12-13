import { Loader2, MapPin } from 'lucide-react';

export default function WeatherLocationButton({ onLocate, locating, hasLocation }) {
  return (
    <div>
      <button
        type="button"
        onClick={onLocate}
        disabled={locating}
        className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary-700 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {locating ? <Loader2 size={16} className="animate-spin" /> : <MapPin size={16} />}
        {locating ? 'Mendeteksi lokasi...' : hasLocation ? 'Perbarui lokasi' : 'Gunakan lokasi saya'}
      </button>
    </div>
  );
}

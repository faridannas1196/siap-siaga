import { MapPin } from 'lucide-react';
import DisasterMap from '../../components/DisasterMap';

export default function AdminLokasi() {
  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Peta Laporan Bencana</h1>
          <p className="text-sm text-gray-500 mt-1">Pantau sebaran laporan kejadian dari masyarakat.</p>
        </div>
      </div>

      {/* Interactive Leaflet Map */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <MapPin size={16} className="text-brand-red" />
            <span className="text-xs font-bold text-gray-800">
              Peta sebaran laporan
            </span>
          </div>
        </div>

        <DisasterMap
          mode="admin"
          height="380px"
        />
      </div>
    </div>
  );
}

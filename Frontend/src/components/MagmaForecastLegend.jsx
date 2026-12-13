const legendItems = [
  { label: 'Rendah', className: 'bg-green-500' },
  { label: 'Menengah', className: 'bg-yellow-400' },
  { label: 'Tinggi', className: 'bg-fuchsia-500' },
  { label: 'Danau', className: 'bg-blue-700' },
  {
    label: 'Potensi banjir bandang / aliran bahan rombakan',
    className: 'border border-gray-500 bg-[repeating-linear-gradient(135deg,#111_0_2px,#fff_2px_4px)]',
  },
];

export default function MagmaForecastLegend() {
  return (
    <div className="mt-3 space-y-2 rounded-xl border border-gray-100 bg-gray-50 px-3 py-2.5">
      <div>
        <p className="text-[11px] font-semibold text-gray-700">Legenda layer prakiraan gerakan tanah MAGMA</p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-[10px] text-gray-600">
          {legendItems.map(({ label, className }) => (
            <span key={label} className="flex items-center gap-1.5">
              <span className={`h-3 w-3 shrink-0 rounded-sm ${className}`} />
              {label}
            </span>
          ))}
        </div>
      </div>
      <p className="text-[10px] leading-relaxed text-gray-500">
        Warna menunjukkan kelas pada layer prakiraan; layer MAGMA lain memiliki legenda berbeda. Sumber: MAGMA Indonesia, PVMBG. Bukan kanal peringatan resmi.
      </p>
    </div>
  );
}

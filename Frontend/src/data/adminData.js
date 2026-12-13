// Dummy data for the Siap Siaga Admin panel. Swap these for real API calls
// against the Node.js backend once it's ready.

export const dashboardStats = [
  { label: 'Total Pengguna', value: '3', badge: '100%', badgeType: 'up', color: 'bg-brand-red' },
  { label: 'Laporan Pengguna (Tertunda)', value: '8', suffix: '40 tervalidasi', color: 'bg-gray-700' },
  { label: 'Peringatan Aktif', value: '3', color: 'bg-brand-red', highlight: true },
];

export const recentActivity = [
  {
    id: 1,
    color: 'bg-red-100 text-red-600',
    title: 'Peringatan Sistem:',
    desc: 'Laporan kenaikan tinggi muka air diterima dari warga.',
    time: '2 menit lalu',
  },
  {
    id: 2,
    color: 'bg-blue-100 text-blue-600',
    title: 'Laporan Pengguna:',
    desc: 'Insiden banjir dilaporkan di Kemang, divalidasi oleh Admin B.',
    time: '15 menit lalu',
  },
  {
    id: 3,
    color: 'bg-purple-100 text-purple-600',
    title: 'Pembaruan Sistem:',
    desc: 'Pemeriksaan sistem berkala selesai.',
    time: '1 jam lalu',
  },
  {
    id: 4,
    color: 'bg-red-100 text-red-600',
    title: 'Pengguna Baru:',
    desc: '45 pendaftaran pengguna baru dalam satu jam terakhir.',
    time: '2 jam lalu',
  },
];

export const adminUsers = [
  {
    id: 1,
    name: 'Farid Annas',
    email: 'farid.annas@gmail.com',
    initials: 'FA',
    avatarColor: 'bg-blue-500',
    status: 'Aktif',
  },
  {
    id: 2,
    name: 'Reza Adi Wijaya',
    email: 'reza@gmail.com',
    initials: 'RA',
    avatarColor: 'bg-emerald-500',
    status: 'Tidak Aktif',
  },
  {
    id: 3,
    name: 'Dyka Hatawa',
    email: 'dyka.hatawa@gmail.com',
    initials: 'DH',
    avatarColor: 'bg-gray-400',
    status: 'Aktif',
  }
];

export const alertTargetAreas = ['Jakarta Pusat', 'Jakarta Selatan', 'Jawa Barat', 'Banten'];

export const alertLevels = [
  { key: 'info', label: 'Info' },
  { key: 'peringatan', label: 'Peringatan' },
  { key: 'bahaya', label: 'Bahaya' },
];

export const recentBroadcasts = [
  {
    id: 1,
    level: 'BAHAYA',
    levelColor: 'bg-brand-red text-white',
    title: 'Peringatan Tsunami: Pantai S...',
    desc: 'Segera evakuasi ke tempat yan...',
    time: '10 menit yang lalu',
  },
  {
    id: 2,
    level: 'PERINGATAN',
    levelColor: 'bg-yellow-400 text-gray-900',
    title: 'Hujan Deras: Jakarta',
    desc: 'Waspadai potensi banjir di banda...',
    time: '2 jam yang lalu',
  },
  {
    id: 3,
    level: 'INFO',
    levelColor: 'bg-primary-700 text-white',
    title: 'Pemberitahuan Pemeliharaan ...',
    desc: 'Sirene peringatan dini akan diu...',
    time: 'Kemarin',
  },
];

export const contentItems = [
  {
    id: 1,
    status: 'DISTRIBUSIKAN',
    category: 'Keamanan Gempa Bumi',
    categoryColor: 'text-red-600',
    title: 'Prosedur Operasi Standar untuk Gempa...',
    updated: 'Diperbarui: 24 Okt',
    type: 'article',
  },
  {
    id: 2,
    status: 'DRAF',
    category: 'Kesadaran Tsunami',
    categoryColor: 'text-primary-700',
    title: 'Mengenali Protokol Sirine Peringatan Dini',
    updated: 'Dibuat: 26 Okt',
    type: 'video',
  },
  {
    id: 3,
    status: 'DISTRIBUSIKAN',
    category: 'Mitigasi Banjir',
    categoryColor: 'text-emerald-600',
    title: 'Menavigasi Rute Evakuasi Pinggiran Kota',
    updated: 'Diperbarui: 20 Okt',
    type: 'article',
  },
];

export const contentTabs = ['Semua Konten', 'Panduan Edukasi', 'Koleksi Video'];

export const logEntries = [
  { id: 1, actor: 'Admin B.', action: 'Memvalidasi laporan banjir #1023', time: '2 menit lalu' },
  { id: 2, actor: 'Sistem', action: 'Pemeriksaan sistem berkala selesai', time: '1 jam lalu' },
  { id: 3, actor: 'Admin A.', action: 'Mengirim peringatan darurat ke wilayah Jakarta Selatan', time: '3 jam lalu' },
  { id: 4, actor: 'Sistem', action: 'Backup basis data harian selesai', time: 'Kemarin' },
];

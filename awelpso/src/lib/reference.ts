// Referensi terpusat frontend — fallback bila /api/db/ref tidak terjangkau.
// Nilai utama dikelola di DB via menu Referensi Data (ref_prodi, ref_*, app_settings).
export type RiskLevel = 'High Risk' | 'Medium Risk' | 'Low Risk';

export const DEFAULT_RISK_THRESHOLDS = { high: 70, medium: 40 };

export const FALLBACK_PRODI: Record<number, string> = {
  1: 'Teknik Informatika', 2: 'Teknik Elektro', 3: 'Teknik Mesin',
  4: 'Akuntansi', 5: 'Manajemen Bisnis', 6: 'Teknik Sipil',
  7: 'Administrasi Niaga', 8: 'Teknik Komputer', 9: 'Sistem Informasi',
  10: 'Desain Grafis', 11: 'Teknologi Rekayasa', 12: 'Logistik Terapan',
  13: 'Manajemen Informatika', 14: 'Teknik Kimia Terapan', 15: 'Mekatronika',
  16: 'Pemasaran Digital', 17: 'Perhotelan',
};

export const FALLBACK_RECOMMENDED_ACTIONS: Record<RiskLevel, { title: string; actions: string[] }> = {
  'High Risk': {
    title: 'Prioritas Tinggi — intervensi segera (≤ 7 hari)',
    actions: [
      'Konseling akademik segera dengan dosen wali',
      'Monitoring intensif dosen wali — minimal 2x per bulan',
      'Koordinasi dengan bagian kemahasiswaan untuk evaluasi UKT / beasiswa',
      'Pendampingan psikologis oleh konselor kampus',
      'Review beban SKS dan pertimbangkan pengurangan semester ini',
    ],
  },
  'Medium Risk': {
    title: 'Prioritas Sedang — monitoring berkala (≤ 30 hari)',
    actions: [
      'Konseling terjadwal dengan dosen wali 1x per bulan',
      'Tutoring / pendampingan akademik untuk MK bermasalah',
      'Evaluasi motivasi belajar dan manajemen waktu',
      'Pantau pembayaran UKT dan kehadiran kuliah',
    ],
  },
  'Low Risk': {
    title: 'Pertahankan — monitoring rutin tiap semester',
    actions: [
      'Monitoring rutin tiap semester oleh dosen wali',
      'Dorong ikut MBKM / asisten lab / kompetisi',
      'Pertahankan konsistensi akademik dan kehadiran',
    ],
  },
};

export const FALLBACK_INTERVENTION_TYPES = [
  'Konseling Akademik',
  'Monitoring UKT & Keuangan',
  'Pendampingan Psikologis',
  'Tutoring Akademik',
  'Monitoring Rutin Semester',
  'Pembinaan Motivasi Belajar',
  'Koordinasi Orang Tua / Wali',
  'Lainnya',
];

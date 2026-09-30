-- Migration: tabel referensi yang dikelola dari menu (bukan dari code)
-- ref_prodi, ref_intervention_types, ref_recommendations, app_settings

-- 1. Program studi
CREATE TABLE IF NOT EXISTS public.ref_prodi (
  code INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 2. Jenis intervensi / tindak lanjut
CREATE TABLE IF NOT EXISTS public.ref_intervention_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nama TEXT NOT NULL UNIQUE,
  deskripsi TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 3. Rekomendasi tindakan per tingkat risiko
CREATE TABLE IF NOT EXISTS public.ref_recommendations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  risk_level TEXT NOT NULL UNIQUE CHECK (risk_level IN ('High Risk', 'Medium Risk', 'Low Risk')),
  title TEXT NOT NULL DEFAULT '',
  actions TEXT[] NOT NULL DEFAULT '{}',
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 4. Pengaturan aplikasi (threshold risiko, identitas institusi, dll)
CREATE TABLE IF NOT EXISTS public.app_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}',
  description TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE public.ref_prodi ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ref_intervention_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ref_recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

-- Kebijakan: baca terbuka (anon + authenticated), tulis untuk authenticated
-- (disamakan dengan pola tabel student_dataset yang sudah ada)
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['ref_prodi', 'ref_intervention_types', 'ref_recommendations', 'app_settings']
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "anon_read_%s" ON public.%I', t, t);
    EXECUTE format('CREATE POLICY "anon_read_%s" ON public.%I FOR SELECT TO anon USING (true)', t, t);
    EXECUTE format('DROP POLICY IF EXISTS "authenticated_read_%s" ON public.%I', t, t);
    EXECUTE format('CREATE POLICY "authenticated_read_%s" ON public.%I FOR SELECT TO authenticated USING (true)', t, t);
    EXECUTE format('DROP POLICY IF EXISTS "authenticated_write_%s" ON public.%I', t, t);
    EXECUTE format('CREATE POLICY "authenticated_write_%s" ON public.%I FOR ALL TO authenticated USING (true) WITH CHECK (true)', t, t);
  END LOOP;
END
$$;

-- Seed: program studi (selaras dengan PRODI_MAP di kode)
INSERT INTO public.ref_prodi (code, name)
VALUES
  (1, 'Teknik Informatika'),
  (2, 'Teknik Elektro'),
  (3, 'Teknik Mesin'),
  (4, 'Akuntansi'),
  (5, 'Manajemen Bisnis'),
  (6, 'Teknik Sipil'),
  (7, 'Administrasi Niaga'),
  (8, 'Teknik Komputer'),
  (9, 'Sistem Informasi'),
  (10, 'Desain Grafis'),
  (11, 'Teknologi Rekayasa'),
  (12, 'Logistik Terapan'),
  (13, 'Manajemen Informatika'),
  (14, 'Teknik Kimia Terapan'),
  (15, 'Mekatronika'),
  (16, 'Pemasaran Digital'),
  (17, 'Perhotelan')
ON CONFLICT (code) DO NOTHING;

-- Seed: jenis intervensi (selaras dengan INTERVENTION_TYPES di kode)
INSERT INTO public.ref_intervention_types (nama, deskripsi)
VALUES
  ('Konseling Akademik', 'Sesi konseling dengan dosen wali terkait performa akademik'),
  ('Monitoring UKT & Keuangan', 'Evaluasi tunggakan UKT, pengajuan keringanan / beasiswa'),
  ('Pendampingan Psikologis', 'Pendampingan oleh konselor kampus untuk stres / motivasi'),
  ('Tutoring Akademik', 'Pendampingan belajar untuk mata kuliah bermasalah'),
  ('Monitoring Rutin Semester', 'Pemantauan berkala tiap semester oleh dosen wali'),
  ('Pembinaan Motivasi Belajar', 'Pembinaan motivasi dan manajemen waktu belajar'),
  ('Koordinasi Orang Tua / Wali', 'Komunikasi dengan orang tua terkait kondisi mahasiswa'),
  ('Lainnya', 'Tindak lanjut lain yang disesuaikan kebutuhan')
ON CONFLICT (nama) DO NOTHING;

-- Seed: rekomendasi per risiko (selaras dengan RECOMMENDED_ACTIONS di kode)
INSERT INTO public.ref_recommendations (risk_level, title, actions)
VALUES
  ('High Risk', 'Prioritas Tinggi — intervensi segera (≤ 7 hari)', ARRAY[
    'Konseling akademik segera dengan dosen wali',
    'Monitoring intensif dosen wali — minimal 2x per bulan',
    'Koordinasi dengan bagian kemahasiswaan untuk evaluasi UKT / beasiswa',
    'Pendampingan psikologis oleh konselor kampus',
    'Review beban SKS dan pertimbangkan pengurangan semester ini'
  ]),
  ('Medium Risk', 'Prioritas Sedang — monitoring berkala (≤ 30 hari)', ARRAY[
    'Konseling terjadwal dengan dosen wali 1x per bulan',
    'Tutoring / pendampingan akademik untuk MK bermasalah',
    'Evaluasi motivasi belajar dan manajemen waktu',
    'Pantau pembayaran UKT dan kehadiran kuliah'
  ]),
  ('Low Risk', 'Pertahankan — monitoring rutin tiap semester', ARRAY[
    'Monitoring rutin tiap semester oleh dosen wali',
    'Dorong ikut MBKM / asisten lab / kompetisi',
    'Pertahankan konsistensi akademik dan kehadiran'
  ])
ON CONFLICT (risk_level) DO NOTHING;

-- Seed: pengaturan default
INSERT INTO public.app_settings (key, value, description)
VALUES
  ('risk_thresholds', '{"high": 70, "medium": 40}', 'Batas probabilitas (%) penentu High Risk dan Medium Risk'),
  ('institusi', '{"nama": "Politeknik Negeri", "singkatan": "AWEL-PSO"}', 'Identitas institusi yang tampil di aplikasi')
ON CONFLICT (key) DO NOTHING;

-- ============================================================
-- AWEL-PSO: Students, Predictions, Interventions Tables
-- ============================================================

-- 1. ENUM TYPES
DROP TYPE IF EXISTS public.risk_level_enum CASCADE;
CREATE TYPE public.risk_level_enum AS ENUM ('High Risk', 'Medium Risk', 'Low Risk');

DROP TYPE IF EXISTS public.gender_enum CASCADE;
CREATE TYPE public.gender_enum AS ENUM ('L', 'P');

DROP TYPE IF EXISTS public.intervention_status_enum CASCADE;
CREATE TYPE public.intervention_status_enum AS ENUM ('Belum Dilakukan', 'Proses', 'Selesai');

-- 2. CORE TABLES

-- Students table
CREATE TABLE IF NOT EXISTS public.students (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nim TEXT NOT NULL UNIQUE,
    nama TEXT NOT NULL,
    program_studi TEXT NOT NULL,
    angkatan TEXT NOT NULL,
    gender public.gender_enum NOT NULL DEFAULT 'L',
    risk_level public.risk_level_enum NOT NULL DEFAULT 'Low Risk',
    probability NUMERIC(5,2) NOT NULL DEFAULT 0,
    last_prediction DATE,
    intervention_status public.intervention_status_enum NOT NULL DEFAULT 'Belum Dilakukan',
    ipk NUMERIC(3,2) NOT NULL DEFAULT 0,
    semester INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Predictions table
CREATE TABLE IF NOT EXISTS public.predictions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    tanggal DATE NOT NULL DEFAULT CURRENT_DATE,
    probability NUMERIC(5,2) NOT NULL DEFAULT 0,
    risk_level public.risk_level_enum NOT NULL DEFAULT 'Low Risk',
    prediction TEXT NOT NULL DEFAULT 'Tidak Dropout',
    model_version TEXT NOT NULL DEFAULT 'AWEL-PSO-v1.0',
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Interventions table
CREATE TABLE IF NOT EXISTS public.interventions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    jenis TEXT NOT NULL,
    tanggal DATE NOT NULL DEFAULT CURRENT_DATE,
    status public.intervention_status_enum NOT NULL DEFAULT 'Belum Dilakukan',
    dosen TEXT NOT NULL,
    catatan TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 3. INDEXES
CREATE INDEX IF NOT EXISTS idx_students_nim ON public.students(nim);
CREATE INDEX IF NOT EXISTS idx_students_risk_level ON public.students(risk_level);
CREATE INDEX IF NOT EXISTS idx_students_program_studi ON public.students(program_studi);
CREATE INDEX IF NOT EXISTS idx_predictions_student_id ON public.predictions(student_id);
CREATE INDEX IF NOT EXISTS idx_predictions_tanggal ON public.predictions(tanggal);
CREATE INDEX IF NOT EXISTS idx_interventions_student_id ON public.interventions(student_id);

-- 4. ENABLE RLS
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interventions ENABLE ROW LEVEL SECURITY;

-- 5. RLS POLICIES (open read for authenticated users, full access for all authenticated)
DROP POLICY IF EXISTS "authenticated_read_students" ON public.students;
CREATE POLICY "authenticated_read_students" ON public.students
FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "authenticated_write_students" ON public.students;
CREATE POLICY "authenticated_write_students" ON public.students
FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "authenticated_read_predictions" ON public.predictions;
CREATE POLICY "authenticated_read_predictions" ON public.predictions
FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "authenticated_write_predictions" ON public.predictions;
CREATE POLICY "authenticated_write_predictions" ON public.predictions
FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "authenticated_read_interventions" ON public.interventions;
CREATE POLICY "authenticated_read_interventions" ON public.interventions
FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "authenticated_write_interventions" ON public.interventions;
CREATE POLICY "authenticated_write_interventions" ON public.interventions
FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 6. SEED DATA
DO $$
DECLARE
    s1 UUID := gen_random_uuid();
    s2 UUID := gen_random_uuid();
    s3 UUID := gen_random_uuid();
    s4 UUID := gen_random_uuid();
    s5 UUID := gen_random_uuid();
    s6 UUID := gen_random_uuid();
    s7 UUID := gen_random_uuid();
    s8 UUID := gen_random_uuid();
    s9 UUID := gen_random_uuid();
    s10 UUID := gen_random_uuid();
    s11 UUID := gen_random_uuid();
    s12 UUID := gen_random_uuid();
BEGIN
    -- Insert students
    INSERT INTO public.students (id, nim, nama, program_studi, angkatan, gender, risk_level, probability, last_prediction, intervention_status, ipk, semester)
    VALUES
        (s1, '2021310001', 'Rizky Firmansyah', 'Teknik Informatika', '2021', 'L', 'High Risk', 88.39, '2026-09-20', 'Proses', 1.85, 6),
        (s2, '2022310045', 'Siti Nurhaliza', 'Akuntansi', '2022', 'P', 'High Risk', 79.12, '2026-09-21', 'Belum Dilakukan', 2.10, 4),
        (s3, '2020310088', 'Ahmad Fauzi', 'Teknik Mesin', '2020', 'L', 'High Risk', 91.05, '2026-09-19', 'Selesai', 1.60, 8),
        (s4, '2023310012', 'Dewi Rahmawati', 'Manajemen Bisnis', '2023', 'P', 'Medium Risk', 58.74, '2026-09-22', 'Proses', 2.65, 2),
        (s5, '2021310034', 'Budi Santoso', 'Teknik Elektro', '2021', 'L', 'Medium Risk', 62.30, '2026-09-18', 'Belum Dilakukan', 2.45, 6),
        (s6, '2022310067', 'Putri Handayani', 'Teknik Informatika', '2022', 'P', 'Medium Risk', 47.88, '2026-09-17', 'Selesai', 2.80, 4),
        (s7, '2023310056', 'Muhammad Iqbal', 'Akuntansi', '2023', 'L', 'Low Risk', 18.22, '2026-09-16', 'Selesai', 3.45, 2),
        (s8, '2021310078', 'Ayu Lestari', 'Manajemen Bisnis', '2021', 'P', 'Low Risk', 12.50, '2026-09-15', 'Selesai', 3.72, 6),
        (s9, '2020310023', 'Hendra Wijaya', 'Teknik Mesin', '2020', 'L', 'Low Risk', 9.75, '2026-09-14', 'Selesai', 3.88, 8),
        (s10, '2022310091', 'Nurul Hidayah', 'Teknik Elektro', '2022', 'P', 'High Risk', 83.67, '2026-09-23', 'Belum Dilakukan', 1.95, 4),
        (s11, '2023310034', 'Fajar Nugroho', 'Teknik Informatika', '2023', 'L', 'Medium Risk', 55.12, '2026-09-22', 'Proses', 2.55, 2),
        (s12, '2021310055', 'Indah Permatasari', 'Akuntansi', '2021', 'P', 'Low Risk', 24.38, '2026-09-21', 'Selesai', 3.25, 6)
    ON CONFLICT (nim) DO NOTHING;

    -- Insert predictions for Rizky Firmansyah (s1)
    INSERT INTO public.predictions (student_id, tanggal, probability, risk_level, prediction, model_version)
    VALUES
        (s1, '2026-09-20', 88.39, 'High Risk', 'Dropout', 'AWEL-PSO-v1.0'),
        (s1, '2026-07-15', 74.21, 'High Risk', 'Dropout', 'AWEL-PSO-v1.0'),
        (s1, '2026-04-10', 61.05, 'Medium Risk', 'Dropout', 'AWEL-PSO-v1.0'),
        (s1, '2026-01-08', 45.88, 'Medium Risk', 'Tidak Dropout', 'AWEL-PSO-v1.0'),
        (s2, '2026-09-21', 79.12, 'High Risk', 'Dropout', 'AWEL-PSO-v1.0'),
        (s3, '2026-09-19', 91.05, 'High Risk', 'Dropout', 'AWEL-PSO-v1.0'),
        (s4, '2026-09-22', 58.74, 'Medium Risk', 'Dropout', 'AWEL-PSO-v1.0'),
        (s5, '2026-09-18', 62.30, 'Medium Risk', 'Dropout', 'AWEL-PSO-v1.0'),
        (s6, '2026-09-17', 47.88, 'Medium Risk', 'Tidak Dropout', 'AWEL-PSO-v1.0'),
        (s7, '2026-09-16', 18.22, 'Low Risk', 'Tidak Dropout', 'AWEL-PSO-v1.0'),
        (s8, '2026-09-15', 12.50, 'Low Risk', 'Tidak Dropout', 'AWEL-PSO-v1.0'),
        (s9, '2026-09-14', 9.75, 'Low Risk', 'Tidak Dropout', 'AWEL-PSO-v1.0'),
        (s10, '2026-09-23', 83.67, 'High Risk', 'Dropout', 'AWEL-PSO-v1.0'),
        (s11, '2026-09-22', 55.12, 'Medium Risk', 'Dropout', 'AWEL-PSO-v1.0'),
        (s12, '2026-09-21', 24.38, 'Low Risk', 'Tidak Dropout', 'AWEL-PSO-v1.0')
    ON CONFLICT (id) DO NOTHING;

    -- Insert interventions for Rizky Firmansyah (s1)
    INSERT INTO public.interventions (student_id, jenis, tanggal, status, dosen, catatan)
    VALUES
        (s1, 'Konseling Akademik', '2026-09-21', 'Proses', 'Dr. Bambang Supriyanto, M.T.', 'Mahasiswa menunjukkan kesulitan pada mata kuliah pemrograman lanjut. Dijadwalkan pertemuan rutin setiap minggu.'),
        (s1, 'Monitoring Dosen Wali', '2026-09-22', 'Proses', 'Dr. Bambang Supriyanto, M.T.', 'Pemantauan kehadiran dan nilai harian. Koordinasi dengan orang tua dijadwalkan bulan depan.'),
        (s1, 'Evaluasi Faktor Ekonomi', '2026-09-20', 'Belum Dilakukan', 'Hj. Sari Dewi, S.E., M.M.', 'Perlu koordinasi dengan bagian kemahasiswaan untuk evaluasi kondisi ekonomi keluarga.')
    ON CONFLICT (id) DO NOTHING;

EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Seed data insertion failed: %', SQLERRM;
END $$;

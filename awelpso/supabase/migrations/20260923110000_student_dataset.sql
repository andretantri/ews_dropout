-- Migration: student_dataset table
-- Stores raw PKL dataset (Dropout/Graduate prediction data)
-- 75 columns matching dataset_terbaru_Dropout_Graduate CSV

CREATE TABLE IF NOT EXISTS public.student_dataset (
  id                                              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Demographics & Enrollment
  status_perkawinan                               INTEGER,
  jalur_masuk_perguruan_tinggi                    INTEGER,
  prioritas_pilihan_program_studi                 INTEGER,
  program_studi                                   INTEGER,
  waktu_perkuliahan                               INTEGER,
  pendidikan_terakhir                             INTEGER,
  kewarganegaraan                                 INTEGER,
  pendidikan_ibu                                  INTEGER,
  pendidikan_ayah                                 INTEGER,
  pekerjaan_ibu                                   INTEGER,
  pekerjaan_ayah                                  INTEGER,
  stabilitas_tempat_tinggal                       INTEGER,
  kebutuhan_dukungan_akademik_khusus              INTEGER,
  riwayat_tunggakan_ukt                           INTEGER,
  kelancaran_pembayaran_ukt                       INTEGER,
  jenis_kelamin                                   INTEGER,
  status_beasiswa                                 INTEGER,
  usia_saat_masuk_kuliah                          INTEGER,
  mahasiswa_internasional                         INTEGER,
  -- Semester 1 Academic
  sks_rekognisi_semester_1                        NUMERIC(10,4),
  mata_kuliah_diambil_semester_1                  NUMERIC(10,4),
  aktivitas_evaluasi_semester_1                   NUMERIC(10,4),
  mata_kuliah_lulus_semester_1                    NUMERIC(10,4),
  nilai_akademik_semester_1                       NUMERIC(10,6),
  mata_kuliah_tanpa_evaluasi_semester_1           NUMERIC(10,4),
  -- Semester 2 Academic
  sks_rekognisi_semester_2                        NUMERIC(10,4),
  mata_kuliah_diambil_semester_2                  NUMERIC(10,4),
  aktivitas_evaluasi_semester_2                   NUMERIC(10,4),
  mata_kuliah_lulus_semester_2                    NUMERIC(10,4),
  nilai_akademik_semester_2                       NUMERIC(10,6),
  mata_kuliah_tanpa_evaluasi_semester_2           NUMERIC(10,4),
  -- Psychological Scores (aggregated)
  motivasi_belajar                                NUMERIC(6,4),
  stres_akademik                                  NUMERIC(6,4),
  niat_berhenti_kuliah                            NUMERIC(6,4),
  -- Target Variable
  status_mahasiswa                                TEXT NOT NULL CHECK (status_mahasiswa IN ('Dropout', 'Graduate')),
  -- Psychometric Items (Likert scale)
  mb1                                             NUMERIC(6,4),
  mb2                                             NUMERIC(6,4),
  mb3                                             NUMERIC(6,4),
  mb4                                             NUMERIC(6,4),
  sa1                                             NUMERIC(6,4),
  sa2                                             NUMERIC(6,4),
  sa3                                             NUMERIC(6,4),
  sa4                                             NUMERIC(6,4),
  nbk1                                            NUMERIC(6,4),
  nbk2                                            NUMERIC(6,4),
  nbk3                                            NUMERIC(6,4),
  nbk4                                            NUMERIC(6,4),
  rk1                                             NUMERIC(6,4),
  rk2                                             NUMERIC(6,4),
  rk3                                             NUMERIC(6,4),
  rk4                                             NUMERIC(6,4),
  pm1                                             NUMERIC(6,4),
  pm2                                             NUMERIC(6,4),
  pm3                                             NUMERIC(6,4),
  pm4                                             NUMERIC(6,4),
  bp1                                             NUMERIC(6,4),
  bp2                                             NUMERIC(6,4),
  bp3                                             NUMERIC(6,4),
  bp4                                             NUMERIC(6,4),
  ei1                                             NUMERIC(6,4),
  ei2                                             NUMERIC(6,4),
  ei3                                             NUMERIC(6,4),
  ei4                                             NUMERIC(6,4),
  bg1                                             NUMERIC(6,4),
  bg2                                             NUMERIC(6,4),
  bg3                                             NUMERIC(6,4),
  bg4                                             NUMERIC(6,4),
  -- Composite Questionnaire Scores
  skor_motivasi_belajar_kuesioner                 NUMERIC(8,4),
  skor_stres_akademik_kuesioner                   NUMERIC(8,4),
  skor_niat_berhenti_kuliah_kuesioner             NUMERIC(8,4),
  skor_rutinitas_kerja_dan_konflik_peran          NUMERIC(8,4),
  skor_pragmatisme_masa_depan                     NUMERIC(8,4),
  skor_persepsi_lapangan_kerja_dan_branding_program_studi NUMERIC(8,4),
  skor_ekosistem_industri                         NUMERIC(8,4),
  skor_budaya_gender_dan_norma_sosial             NUMERIC(8,4),
  -- Metadata
  created_at                                      TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for common query patterns
CREATE INDEX IF NOT EXISTS idx_student_dataset_status ON public.student_dataset(status_mahasiswa);
CREATE INDEX IF NOT EXISTS idx_student_dataset_program_studi ON public.student_dataset(program_studi);
CREATE INDEX IF NOT EXISTS idx_student_dataset_jenis_kelamin ON public.student_dataset(jenis_kelamin);

-- Enable RLS
ALTER TABLE public.student_dataset ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to read all dataset rows
DROP POLICY IF EXISTS "authenticated_read_student_dataset" ON public.student_dataset;
CREATE POLICY "authenticated_read_student_dataset"
  ON public.student_dataset
  FOR SELECT
  TO authenticated
  USING (true);

-- Allow authenticated users to insert (for CSV import)
DROP POLICY IF EXISTS "authenticated_insert_student_dataset" ON public.student_dataset;
CREATE POLICY "authenticated_insert_student_dataset"
  ON public.student_dataset
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Allow authenticated users to delete (for re-import)
DROP POLICY IF EXISTS "authenticated_delete_student_dataset" ON public.student_dataset;
CREATE POLICY "authenticated_delete_student_dataset"
  ON public.student_dataset
  FOR DELETE
  TO authenticated
  USING (true);

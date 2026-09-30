-- Migration: izinkan anon menyimpan hasil prediksi (mode demo tanpa Supabase Auth)
-- Tanpa ini, History Prediksi tetap kosong karena INSERT ditolak RLS.
-- Catatan: student_dataset sudah punya kebijakan anon; yang ini khusus students + predictions.

DROP POLICY IF EXISTS "anon_insert_students" ON public.students;
CREATE POLICY "anon_insert_students"
  ON public.students
  FOR INSERT
  TO anon
  WITH CHECK (true);

DROP POLICY IF EXISTS "anon_update_students" ON public.students;
CREATE POLICY "anon_update_students"
  ON public.students
  FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "anon_read_students" ON public.students;
CREATE POLICY "anon_read_students"
  ON public.students
  FOR SELECT
  TO anon
  USING (true);

DROP POLICY IF EXISTS "anon_insert_predictions" ON public.predictions;
CREATE POLICY "anon_insert_predictions"
  ON public.predictions
  FOR INSERT
  TO anon
  WITH CHECK (true);

DROP POLICY IF EXISTS "anon_read_predictions" ON public.predictions;
CREATE POLICY "anon_read_predictions"
  ON public.predictions
  FOR SELECT
  TO anon
  USING (true);

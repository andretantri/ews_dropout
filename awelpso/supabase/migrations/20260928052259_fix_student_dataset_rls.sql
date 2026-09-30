-- Migration: Fix student_dataset RLS to allow anon inserts
-- The import API uses anon key without auth session, so we need to allow anon role to insert

-- Allow anon users to insert (for CSV import via API route)
DROP POLICY IF EXISTS "anon_insert_student_dataset" ON public.student_dataset;
CREATE POLICY "anon_insert_student_dataset"
  ON public.student_dataset
  FOR INSERT
  TO anon
  WITH CHECK (true);

-- Allow anon users to delete (for clear-existing before re-import)
DROP POLICY IF EXISTS "anon_delete_student_dataset" ON public.student_dataset;
CREATE POLICY "anon_delete_student_dataset"
  ON public.student_dataset
  FOR DELETE
  TO anon
  USING (true);

-- Allow anon users to read (for dashboard KPI counts)
DROP POLICY IF EXISTS "anon_read_student_dataset" ON public.student_dataset;
CREATE POLICY "anon_read_student_dataset"
  ON public.student_dataset
  FOR SELECT
  TO anon
  USING (true);

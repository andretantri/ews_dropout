-- Migration: user_profiles untuk Manajemen User AWEL-PSO
-- Roles: Admin, Dosen Wali, Program Studi

CREATE TABLE IF NOT EXISTS public.user_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'Dosen Wali' CHECK (role IN ('Admin', 'Dosen Wali', 'Program Studi')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_user_profiles_email ON public.user_profiles(email);
CREATE INDEX IF NOT EXISTS idx_user_profiles_role ON public.user_profiles(role);

ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "authenticated_read_user_profiles" ON public.user_profiles;
CREATE POLICY "authenticated_read_user_profiles" ON public.user_profiles
FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "authenticated_write_user_profiles" ON public.user_profiles;
CREATE POLICY "authenticated_write_user_profiles" ON public.user_profiles
FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "anon_read_user_profiles" ON public.user_profiles;
CREATE POLICY "anon_read_user_profiles" ON public.user_profiles
FOR SELECT TO anon USING (true);

-- Seed akun demo agar selaras dengan LoginForm
INSERT INTO public.user_profiles (email, full_name, role)
VALUES
  ('admin@politeknik.ac.id', 'Admin Politeknik', 'Admin'),
  ('dosenwall@politeknik.ac.id', 'Dr. Bambang Supriyanto, M.T.', 'Dosen Wali'),
  ('prodi@politeknik.ac.id', 'Kaprodi Informatika', 'Program Studi')
ON CONFLICT (email) DO NOTHING;

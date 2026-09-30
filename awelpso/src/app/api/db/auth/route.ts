import { NextRequest } from 'next/server';
import bcrypt from 'bcryptjs';
import { q, ok, fail } from '@/lib/db';
import { getSessionUser, logAudit } from '@/lib/auth';

// POST /api/db/auth {email,password} -> verifikasi ke user_profiles
export async function POST(request: NextRequest) {
  try {
    const { email, password } = await request.json();
    if (!email || !password) return fail('Email dan password wajib diisi', 400);
    const rows = await q<any[]>('SELECT * FROM user_profiles WHERE email = ?', [email]);
    const u = rows[0];
    if (!u || !u.is_active) return fail('Email atau password salah', 401);
    if (!u.password_hash) return fail('Email atau password salah', 401);
    const valid = await bcrypt.compare(String(password), u.password_hash);
    if (!valid) return fail('Email atau password salah', 401);
    const name: string = u.full_name || email.split('@')[0];
    await logAudit(
      { id: u.id, email: u.email, role: u.role, student_nim: u.student_nim || null },
      'login',
      { detail: `Login sebagai ${u.role}` }
    );
    const res = ok({
      id: u.id,
      email: u.email,
      name,
      role: u.role,
      initials: name.slice(0, 2).toUpperCase(),
      student_nim: u.student_nim || null,
      isDemo: false,
    });
    // Cookie sesi httpOnly — dibaca middleware + semua /api/db/* routes.
    res.headers.append(
      'Set-Cookie',
      `awelpso_user=${encodeURIComponent(u.id)}; Max-Age=${60 * 60 * 24 * 7}; Path=/; SameSite=Lax`
    );
    return res;
  } catch (e: any) {
    return fail(e?.message || 'Login gagal');
  }
}

// DELETE /api/db/auth -> logout (hapus cookie sesi)
export async function DELETE() {
  const res = ok({ success: true });
  res.headers.append('Set-Cookie', 'awelpso_user=; Max-Age=0; Path=/; SameSite=Lax');
  return res;
}

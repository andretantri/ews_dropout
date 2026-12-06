import { NextRequest } from 'next/server';
import bcrypt from 'bcryptjs';
import { q, ok, fail } from '@/lib/db';
import {
  buildClearSessionCookie,
  buildSessionCookie,
  getSessionUser,
  logAudit,
} from '@/lib/auth';
import { isValidRole } from '@/lib/rbac';

// GET /api/db/auth -> ambil profil user aktif dari cookie sesi server
export async function GET(request: NextRequest) {
  const me = await getSessionUser(request);
  if (!me) return fail('Belum login', 401);
  return ok({ ...me, isDemo: false });
}

// POST /api/db/auth {email/identifier, password, role} -> verifikasi ke user_profiles + cocokkan role
export async function POST(request: NextRequest) {
  try {
    const { email, identifier, password, role } = await request.json();
    const loginRaw = String(identifier ?? email ?? '').trim();
    if (!loginRaw || !password) return fail('Email/NIM dan password wajib diisi', 400);
    if (!role || !isValidRole(role)) return fail('Role pengguna tidak valid', 400);

    const cleanLogin = loginRaw.toLowerCase();
    const rows =
      role === 'Mahasiswa'
        ? await q<any[]>(
            'SELECT * FROM user_profiles WHERE LOWER(TRIM(email)) = ? OR (role = ? AND TRIM(student_nim) = ?) LIMIT 1',
            [cleanLogin, 'Mahasiswa', loginRaw]
          )
        : await q<any[]>('SELECT * FROM user_profiles WHERE LOWER(TRIM(email)) = ?', [cleanLogin]);
    const u = rows[0];
    if (!u || !u.is_active) return fail('Email atau password salah', 401);
    if (!u.password_hash) return fail('Email atau password salah', 401);

    const valid = await bcrypt.compare(String(password), u.password_hash);
    if (!valid) return fail('Email atau password salah', 401);

    if (u.role !== role) {
      return fail(`Akun ini terdaftar sebagai ${u.role}, bukan ${role}`, 403);
    }

    const name: string = u.full_name || String(u.email || cleanLogin).split('@')[0];
    await logAudit(
      { id: u.id, email: u.email, role: u.role },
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
      program_studi: u.program_studi || null,
      isDemo: false,
    });
    res.headers.append('Set-Cookie', buildSessionCookie(u.id));
    return res;
  } catch (e: any) {
    return fail(e?.message || 'Login gagal');
  }
}

// DELETE /api/db/auth -> logout (hapus cookie sesi)
export async function DELETE() {
  const res = ok({ success: true });
  res.headers.append('Set-Cookie', buildClearSessionCookie());
  return res;
}

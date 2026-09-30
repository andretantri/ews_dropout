import { NextRequest } from 'next/server';
import bcrypt from 'bcryptjs';
import { q, ok, fail } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

function mapUser(r: any) {
  return {
    id: r.id,
    email: r.email,
    full_name: r.full_name,
    role: r.role,
    student_nim: r.student_nim || null,
    is_active: !!r.is_active,
    created_at: r.created_at,
  };
}

async function requireAdmin(request: NextRequest) {
  const me = await getSessionUser(request);
  if (!me || me.role !== 'Admin') return null;
  return me;
}

// GET /api/db/users -> daftar user (Admin saja)
export async function GET(request: NextRequest) {
  try {
    if (!(await requireAdmin(request))) return fail('Hanya Admin', 403);
    const rows = await q<any[]>('SELECT * FROM user_profiles ORDER BY created_at DESC');
    return ok(rows.map(mapUser));
  } catch (e: any) {
    return fail(e?.message || 'Gagal memuat user');
  }
}

// POST /api/db/users {email,full_name,role,password,student_nim?} -> tambah user (Admin saja)
export async function POST(request: NextRequest) {
  try {
    if (!(await requireAdmin(request))) return fail('Hanya Admin', 403);
    const b = await request.json();
    if (!b.email || !b.full_name) return fail('Email dan nama wajib diisi', 400);
    if (!b.password || String(b.password).length < 6) return fail('Password minimal 6 karakter', 400);
    const hash = await bcrypt.hash(String(b.password), 10);
    await q(
      'INSERT INTO user_profiles (email, full_name, password_hash, role, student_nim) VALUES (?,?,?,?,?)',
      [b.email, b.full_name, hash, b.role || 'Dosen Wali', b.student_nim || null]
    );
    return ok({ success: true });
  } catch (e: any) {
    const msg = String(e?.message || '');
    if (msg.includes('Duplicate entry')) return fail('Email sudah terdaftar', 400);
    return fail(msg || 'Gagal menambah user');
  }
}

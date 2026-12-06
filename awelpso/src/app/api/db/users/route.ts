import { NextRequest } from 'next/server';
import bcrypt from 'bcryptjs';
import { q, ok, fail } from '@/lib/db';
import { getSessionUser, logAudit } from '@/lib/auth';
import { hasPermission, isValidRole } from '@/lib/rbac';

function mapUser(r: any) {
  return {
    id: r.id,
    email: r.email,
    full_name: r.full_name,
    role: r.role,
    student_nim: r.student_nim || null,
    program_studi: r.program_studi || null,
    is_active: !!r.is_active,
    created_at: r.created_at,
  };
}

// GET /api/db/users -> daftar user (Admin) atau daftar Dosen Wali (Admin & Program Studi)
export async function GET(request: NextRequest) {
  try {
    const me = await getSessionUser(request);
    if (!me) return fail('Belum login', 401);

    const roleFilter = new URL(request.url).searchParams.get('role');
    if (roleFilter === 'Dosen Wali') {
      if (!hasPermission(me.role, 'users:read_dosen')) return fail('Akses ditolak', 403);
      const rows = await q<any[]>(
        'SELECT id, email, full_name, role, is_active FROM user_profiles WHERE role = ? AND is_active = 1 ORDER BY full_name ASC',
        ['Dosen Wali']
      );
      return ok(rows.map(r => ({
        id: r.id,
        email: r.email,
        full_name: r.full_name,
        role: r.role,
        is_active: !!r.is_active,
      })));
    }

    if (!hasPermission(me.role, 'users:manage')) return fail('Hanya Admin', 403);
    const rows = await q<any[]>('SELECT * FROM user_profiles ORDER BY created_at DESC');
    return ok(rows.map(mapUser));
  } catch (e: any) {
    return fail(e?.message || 'Gagal memuat user');
  }
}

// POST /api/db/users {email,full_name,role,password,student_nim?,program_studi?} -> tambah user (Admin saja)
export async function POST(request: NextRequest) {
  try {
    const me = await getSessionUser(request);
    if (!me || !hasPermission(me.role, 'users:manage')) return fail('Hanya Admin', 403);
    const b = await request.json();
    if (!b.email || !b.full_name) return fail('Email dan nama wajib diisi', 400);
    if (!b.password || String(b.password).length < 6) return fail('Password minimal 6 karakter', 400);
    const role = b.role || 'Dosen Wali';
    if (!isValidRole(role)) return fail('Role tidak valid', 400);

    const hash = await bcrypt.hash(String(b.password), 10);
    const studentNim = role === 'Mahasiswa' ? (b.student_nim || null) : null;
    const programStudi = role === 'Program Studi' ? (b.program_studi || null) : null;

    await q(
      'INSERT INTO user_profiles (email, full_name, password_hash, role, student_nim, program_studi) VALUES (?,?,?,?,?,?)',
      [b.email, b.full_name, hash, role, studentNim, programStudi]
    );
    await logAudit(me, 'create_user', { detail: `Tambah user ${b.email} (${role})` });
    return ok({ success: true });
  } catch (e: any) {
    const msg = String(e?.message || '');
    if (msg.includes('Duplicate entry')) return fail('Email sudah terdaftar', 400);
    return fail(msg || 'Gagal menambah user');
  }
}

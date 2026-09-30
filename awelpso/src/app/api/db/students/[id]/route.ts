import { NextRequest } from 'next/server';
import { q, num, ok, fail } from '@/lib/db';
import { getSessionUser, isPrivileged } from '@/lib/auth';

function mapStudent(r: any) {
  if (!r) return null;
  return {
    ...r,
    probability: num(r.probability),
    ipk: num(r.ipk),
    semester: num(r.semester),
    last_prediction: r.last_prediction ? String(r.last_prediction).slice(0, 10) : null,
  };
}

/** Batasi baris student sesuai role. null = boleh; string = alasan penolakan. */
function scopeDenied(me: Awaited<ReturnType<typeof getSessionUser>>, nim: string, dosenId: string | null): string | null {
  if (!me || isPrivileged(me)) return null;
  if (me.role === 'Mahasiswa') {
    return me.student_nim && me.student_nim === nim ? null : 'Akses ditolak: bukan data Anda';
  }
  // Dosen Wali: hanya mahasiswa bimbingannya
  return dosenId && dosenId === me.id ? null : 'Akses ditolak: bukan mahasiswa bimbingan Anda';
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const me = await getSessionUser(request);
    if (!me) return fail('Belum login', 401);
    const { id } = await params;
    const rows = await q<any[]>('SELECT * FROM students WHERE id = ?', [id]);
    const std = mapStudent(rows[0] || null);
    if (!std) return ok(null);
    const denied = scopeDenied(me, std.nim, std.dosen_id || null);
    if (denied) return fail(denied, 403);
    return ok(std);
  } catch (e: any) {
    return fail(e?.message || 'Gagal memuat mahasiswa');
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const me = await getSessionUser(request);
    if (!me || !isPrivileged(me)) return fail('Hanya Admin/Prodi', 403);
    const { id } = await params;
    await q('DELETE FROM students WHERE id = ?', [id]);
    return ok({ success: true });
  } catch (e: any) {
    return fail(e?.message || 'Gagal menghapus mahasiswa');
  }
}

// PATCH /api/db/students/[id] {dosen_id?} -> tugaskan dosen wali (Admin saja)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const me = await getSessionUser(request);
    if (!me || me.role !== 'Admin') return fail('Hanya Admin', 403);
    const { id } = await params;
    const b = await request.json().catch(() => ({}));
    if (b.dosen_id !== undefined && b.dosen_id !== null && b.dosen_id !== '') {
      const d = await q<any[]>('SELECT id FROM user_profiles WHERE id = ?', [b.dosen_id]);
      if (!d[0]) return fail('Dosen tidak ditemukan', 400);
    }
    await q('UPDATE students SET dosen_id = ? WHERE id = ?', [b.dosen_id || null, id]);
    return ok({ success: true });
  } catch (e: any) {
    return fail(e?.message || 'Gagal menugaskan dosen');
  }
}

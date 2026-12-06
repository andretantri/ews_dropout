import { NextRequest } from 'next/server';
import bcrypt from 'bcryptjs';
import { q, ok, fail } from '@/lib/db';
import { getSessionUser, logAudit } from '@/lib/auth';
import { hasPermission, isValidRole } from '@/lib/rbac';

// PATCH /api/db/users/[id] {full_name?,role?,is_active?,password?,student_nim?,program_studi?} (Admin saja)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const me = await getSessionUser(request);
    if (!me || !hasPermission(me.role, 'users:manage')) return fail('Hanya Admin', 403);
    const { id } = await params;
    const b = await request.json();
    const sets: string[] = [];
    const vals: any[] = [];
    if (b.full_name !== undefined) { sets.push('full_name = ?'); vals.push(b.full_name); }
    if (b.role !== undefined) {
      if (!isValidRole(b.role)) return fail('Role tidak valid', 400);
      sets.push('role = ?');
      vals.push(b.role);
    }
    if (b.is_active !== undefined) { sets.push('is_active = ?'); vals.push(b.is_active ? 1 : 0); }
    if (b.student_nim !== undefined) { sets.push('student_nim = ?'); vals.push(b.student_nim || null); }
    if (b.program_studi !== undefined) { sets.push('program_studi = ?'); vals.push(b.program_studi || null); }
    if (b.password) {
      if (String(b.password).length < 6) return fail('Password minimal 6 karakter', 400);
      sets.push('password_hash = ?');
      vals.push(await bcrypt.hash(String(b.password), 10));
    }
    if (!sets.length) return fail('Tidak ada perubahan', 400);
    await q(`UPDATE user_profiles SET ${sets.join(', ')} WHERE id = ?`, [...vals, id]);
    await logAudit(me, 'update_user', { detail: `Update user ${id}${b.role ? ` -> role ${b.role}` : ''}` });
    return ok({ success: true });
  } catch (e: any) {
    return fail(e?.message || 'Gagal memperbarui user');
  }
}

// DELETE /api/db/users/[id] -> hapus user (Admin saja, tidak bisa hapus diri sendiri)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const me = await getSessionUser(request);
    if (!me || !hasPermission(me.role, 'users:manage')) return fail('Hanya Admin', 403);
    const { id } = await params;
    if (me.id === id) {
      return fail('Tidak dapat menghapus akun Anda sendiri yang sedang login', 400);
    }

    const rows = await q<any[]>('SELECT id, email, role FROM user_profiles WHERE id = ?', [id]);
    const target = rows[0];
    if (!target) return fail('User tidak ditemukan', 404);

    // Lepaskan penugasan dosen wali pada tabel students bila ada
    await q('UPDATE students SET dosen_id = NULL WHERE dosen_id = ?', [id]);
    await q('DELETE FROM user_profiles WHERE id = ?', [id]);
    await logAudit(me, 'delete_user', { detail: `Hapus user ${target.email} (${target.role})` });
    return ok({ success: true });
  } catch (e: any) {
    return fail(e?.message || 'Gagal menghapus user');
  }
}

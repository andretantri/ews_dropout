import { NextRequest } from 'next/server';
import bcrypt from 'bcryptjs';
import { q, ok, fail } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

// PATCH /api/db/users/[id] {full_name?,role?,is_active?,password?,student_nim?} (Admin saja)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const me = await getSessionUser(request);
    if (!me || me.role !== 'Admin') return fail('Hanya Admin', 403);
    const { id } = await params;
    const b = await request.json();
    const sets: string[] = [];
    const vals: any[] = [];
    if (b.full_name !== undefined) { sets.push('full_name = ?'); vals.push(b.full_name); }
    if (b.role !== undefined) { sets.push('role = ?'); vals.push(b.role); }
    if (b.is_active !== undefined) { sets.push('is_active = ?'); vals.push(b.is_active ? 1 : 0); }
    if (b.student_nim !== undefined) { sets.push('student_nim = ?'); vals.push(b.student_nim || null); }
    if (b.password) {
      if (String(b.password).length < 6) return fail('Password minimal 6 karakter', 400);
      sets.push('password_hash = ?');
      vals.push(await bcrypt.hash(String(b.password), 10));
    }
    if (!sets.length) return fail('Tidak ada perubahan', 400);
    await q(`UPDATE user_profiles SET ${sets.join(', ')} WHERE id = ?`, [...vals, id]);
    return ok({ success: true });
  } catch (e: any) {
    return fail(e?.message || 'Gagal memperbarui user');
  }
}

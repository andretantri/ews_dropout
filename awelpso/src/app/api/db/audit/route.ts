import { NextRequest } from 'next/server';
import { q, num, ok, fail } from '@/lib/db';
import { getSessionUser, logAudit } from '@/lib/auth';

// GET /api/db/audit?page&pageSize&action&search -> riwayat aktivitas (Admin saja)
export async function GET(request: NextRequest) {
  try {
    const me = await getSessionUser(request);
    if (!me || me.role !== 'Admin') return fail('Hanya Admin', 403);

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, num(searchParams.get('page'), 1));
    const pageSize = Math.min(100, Math.max(1, num(searchParams.get('pageSize'), 20)));
    const action = searchParams.get('action') || 'all';
    const search = (searchParams.get('search') || '').toLowerCase();

    const where: string[] = [];
    const params: any[] = [];
    if (action !== 'all') {
      where.push('action = ?');
      params.push(action);
    }
    if (search) {
      where.push('(email LIKE ? OR nim LIKE ? OR detail LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const countRows = await q<any[]>(`SELECT COUNT(*) AS c FROM audit_log ${whereSql}`, params);
    const rows = await q<any[]>(
      `SELECT * FROM audit_log ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, pageSize, (page - 1) * pageSize]
    );
    return ok({ rows, count: num(countRows[0]?.c) });
  } catch (e: any) {
    return fail(e?.message || 'Gagal memuat audit');
  }
}

// POST /api/db/audit {action, student_id?, nim?, detail?} -> catat aktivitas user login
export async function POST(request: NextRequest) {
  try {
    const me = await getSessionUser(request);
    if (!me) return fail('Belum login', 401);
    const b = await request.json().catch(() => ({}));
    if (!b.action) return fail('action wajib diisi', 400);
    await logAudit(me, String(b.action), {
      student_id: b.student_id || null,
      nim: b.nim || null,
      detail: b.detail || null,
    });
    return ok({ success: true });
  } catch (e: any) {
    return fail(e?.message || 'Gagal mencatat audit');
  }
}

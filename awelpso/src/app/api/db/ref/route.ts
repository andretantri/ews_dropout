import { NextRequest } from 'next/server';
import { q, ok, fail } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';

const TABLES: Record<string, { key: string; cols: string[] }> = {
  ref_prodi: { key: 'code', cols: ['code', 'name', 'is_active'] },
  ref_intervention_types: { key: 'id', cols: ['nama', 'deskripsi', 'is_active'] },
  ref_recommendations: { key: 'risk_level', cols: ['risk_level', 'title', 'actions'] },
  app_settings: { key: 'key', cols: ['key', 'value', 'description'] },
};

function serialize(table: string, row: any) {
  if (table === 'ref_recommendations' && typeof row.actions === 'string') {
    try { row.actions = JSON.parse(row.actions); } catch { row.actions = []; }
  }
  if (table === 'app_settings' && typeof row.value === 'string') {
    try { row.value = JSON.parse(row.value); } catch { row.value = {}; }
  }
  if ('is_active' in row) row.is_active = !!row.is_active;
  return row;
}

// GET /api/db/ref -> semua tabel referensi sekaligus
export async function GET() {
  try {
    const [prodi, types, recs, settings] = await Promise.all([
      q<any[]>('SELECT * FROM ref_prodi ORDER BY code'),
      q<any[]>('SELECT * FROM ref_intervention_types ORDER BY nama'),
      q<any[]>('SELECT * FROM ref_recommendations ORDER BY risk_level'),
      q<any[]>('SELECT * FROM app_settings ORDER BY `key`'),
    ]);
    return ok({
      prodi: prodi.map(r => serialize('ref_prodi', r)),
      types: types.map(r => serialize('ref_intervention_types', r)),
      recommendations: recs.map(r => serialize('ref_recommendations', r)),
      settings: settings.map(r => serialize('app_settings', r)),
    });
  } catch (e: any) {
    return fail(e?.message || 'Gagal memuat referensi');
  }
}

// POST /api/db/ref {table, data} -> insert (login wajib)
export async function POST(request: NextRequest) {
  try {
    if (!(await getSessionUser(request))) return fail('Belum login', 401);
    const { table, data } = await request.json();
    const def = TABLES[table];
    if (!def) return fail('Tabel tidak dikenal', 400);
    const cols = def.cols.filter(c => data[c] !== undefined);
    if (!cols.length) return fail('Tidak ada data', 400);
    const vals = cols.map(c => {
      const v = data[c];
      if ((table === 'ref_recommendations' && c === 'actions') || (table === 'app_settings' && c === 'value')) {
        return typeof v === 'string' ? v : JSON.stringify(v);
      }
      return v;
    });
    await q(
      `INSERT INTO \`${table}\` (${cols.map(c => `\`${c}\``).join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
      vals
    );
    return ok({ success: true });
  } catch (e: any) {
    return fail(e?.message || 'Gagal menyimpan');
  }
}

// PATCH /api/db/ref {table, key, data} -> update by key (login wajib)
export async function PATCH(request: NextRequest) {
  try {
    if (!(await getSessionUser(request))) return fail('Belum login', 401);
    const { table, key, data } = await request.json();
    const def = TABLES[table];
    if (!def) return fail('Tabel tidak dikenal', 400);
    const cols = def.cols.filter(c => c !== def.key && data[c] !== undefined);
    if (!cols.length) return fail('Tidak ada perubahan', 400);
    const vals = cols.map(c => {
      const v = data[c];
      if ((table === 'ref_recommendations' && c === 'actions') || (table === 'app_settings' && c === 'value')) {
        return typeof v === 'string' ? v : JSON.stringify(v);
      }
      return v;
    });
    await q(
      `UPDATE \`${table}\` SET ${cols.map(c => `\`${c}\` = ?`).join(', ')} WHERE \`${def.key}\` = ?`,
      [...vals, key]
    );
    return ok({ success: true });
  } catch (e: any) {
    return fail(e?.message || 'Gagal memperbarui');
  }
}

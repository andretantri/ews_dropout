import { NextRequest } from 'next/server';
import { db, fail, ok } from '@/lib/db';
import { canAccessStudent, getSessionUser } from '@/lib/auth';
import { hasPermission } from '@/lib/rbac';

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  let connection: Awaited<ReturnType<typeof db.getConnection>> | undefined;
  let transactionStarted = false;

  try {
    const me = await getSessionUser(request);
    if (!me) return fail('Belum login', 401);
    if (!hasPermission(me.role, 'predictions:create')) {
      return fail('Role tidak diizinkan menghapus riwayat prediksi', 403);
    }

    const { id } = await params;
    connection = await db.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;

    const [rows] = await connection.query<any[]>(
      `SELECT p.id, p.student_id, s.nim, s.dosen_id, s.program_studi
       FROM predictions p
       JOIN students s ON s.id = p.student_id
       WHERE p.id = ?
       FOR UPDATE`,
      [id]
    );
    const prediction = rows[0];
    if (!prediction) {
      await connection.rollback();
      transactionStarted = false;
      return fail('Riwayat prediksi tidak ditemukan', 404);
    }
    const denied = canAccessStudent(me, {
      nim: prediction.nim,
      dosen_id: prediction.dosen_id || null,
      program_studi: prediction.program_studi || null,
    });
    if (denied) {
      await connection.rollback();
      transactionStarted = false;
      return fail(denied, 403);
    }

    await connection.query('DELETE FROM predictions WHERE id = ?', [id]);

    const [latestRows] = await connection.query<any[]>(
      `SELECT tanggal, probability, risk_level
       FROM predictions
       WHERE student_id = ?
       ORDER BY created_at DESC, id DESC
       LIMIT 1`,
      [prediction.student_id]
    );
    const latest = latestRows[0];

    if (latest) {
      await connection.query(
        `UPDATE students SET last_prediction = ?, probability = ?, risk_level = ?,
         updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [latest.tanggal, latest.probability, latest.risk_level, prediction.student_id]
      );
    } else {
      await connection.query(
        `UPDATE students SET last_prediction = NULL, probability = 0, risk_level = 'Low Risk',
         updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [prediction.student_id]
      );
    }

    await connection.query(
      `INSERT INTO audit_log (user_id, email, role, action, student_id, nim, detail)
       VALUES (?, ?, ?, 'delete_prediction', ?, ?, ?)`,
      [
        me.id,
        me.email,
        me.role,
        prediction.student_id,
        prediction.nim,
        `Menghapus riwayat prediksi ${id}`,
      ]
    );

    await connection.commit();
    transactionStarted = false;
    return ok({ success: true });
  } catch (error: unknown) {
    if (connection && transactionStarted) await connection.rollback();
    const err = error as Error;
    return fail(err.message || 'Gagal menghapus riwayat prediksi');
  } finally {
    connection?.release();
  }
}

import { NextRequest } from 'next/server';
import { db, fail, ok } from '@/lib/db';
import { canAccessStudent, getSessionUser } from '@/lib/auth';
import { hasPermission } from '@/lib/rbac';
import { ensureStudentAccount, loadStudentAccountConfig } from '@/lib/studentAccount';

type BatchPredictionRecord = {
  nim: string;
  nama: string;
  programStudi?: string;
  angkatan?: string;
  gender?: string;
  ipk?: number;
  probability: number;
  riskLevel: string;
  prediction: string;
  modelVersion?: string;
};

function httpError(message: string, status: number) {
  return Object.assign(new Error(message), { status });
}

export async function POST(request: NextRequest) {
  let connection: Awaited<ReturnType<typeof db.getConnection>> | undefined;
  let transactionStarted = false;

  try {
    const me = await getSessionUser(request);
    if (!me) return fail('Belum login', 401);
    if (!hasPermission(me.role, 'predictions:create')) {
      return fail('Role tidak diizinkan menyimpan prediksi batch', 403);
    }

    const body = await request.json();
    const records = body?.records as BatchPredictionRecord[] | undefined;
    if (!Array.isArray(records) || records.length === 0 || records.length > 500) {
      return fail('Batch harus berisi 1 sampai 500 hasil prediksi', 400);
    }

    for (const [index, record] of records.entries()) {
      if (
        typeof record?.nim !== 'string' ||
        !record.nim.trim() ||
        typeof record.nama !== 'string' ||
        !record.nama.trim()
      ) {
        return fail(`NIM dan nama wajib diisi pada baris ${index + 1}`, 400);
      }
      if (
        !Number.isFinite(Number(record.probability)) ||
        Number(record.probability) < 0 ||
        Number(record.probability) > 1
      ) {
        return fail(`Probabilitas tidak valid pada baris ${index + 1}`, 400);
      }
      if (!['High Risk', 'Medium Risk', 'Low Risk'].includes(record.riskLevel)) {
        return fail(`Tingkat risiko tidak valid pada baris ${index + 1}`, 400);
      }
      if (!['Dropout', 'Graduate'].includes(record.prediction)) {
        return fail(`Hasil prediksi tidak valid pada baris ${index + 1}`, 400);
      }
    }

    connection = await db.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;

    const accountConfig = await loadStudentAccountConfig();
    let accountsCreated = 0;
    const studentIds = new Map<string, string>();
    for (const record of records) {
      const nim = record.nim.trim();
      const [existingRows] = await connection.query<any[]>(
        'SELECT id, dosen_id, program_studi, angkatan, gender FROM students WHERE nim = ? FOR UPDATE',
        [nim]
      );
      const existing = existingRows[0];
      if (existing) {
        const denied = canAccessStudent(me, {
          nim,
          dosen_id: existing.dosen_id || null,
          program_studi: existing.program_studi || null,
        });
        if (denied) throw httpError(denied, 403);
      } else if (me.role === 'Program Studi' && me.program_studi && record.programStudi?.trim() && record.programStudi.trim() !== me.program_studi) {
        throw httpError(`Mahasiswa NIM ${nim} di luar program studi Anda`, 403);
      }

      const probability = Math.round(Number(record.probability) * 10000) / 100;
      const programStudi = record.programStudi?.trim() || existing?.program_studi || '';
      const angkatan = record.angkatan?.trim() || existing?.angkatan || '';
      const gender =
        record.gender === 'P' || Number(record.gender) === 0
          ? 'P'
          : record.gender === 'L' || Number(record.gender) === 1
            ? 'L'
            : existing?.gender || 'L';
      const inputIpk = Number(record.ipk);
      const ipk =
        Number.isFinite(inputIpk) && inputIpk >= 0 && inputIpk <= 4
          ? inputIpk
          : (existing?.ipk ?? 0);
      let studentId = studentIds.get(nim) || existing?.id;

      if (studentId) {
        await connection.query(
          `UPDATE students SET nama = ?, program_studi = ?, angkatan = ?, gender = ?,
            risk_level = ?, probability = ?, last_prediction = CURRENT_DATE, ipk = ?,
            dosen_id = COALESCE(dosen_id, ?), updated_at = CURRENT_TIMESTAMP
           WHERE id = ?`,
          [
            record.nama.trim(),
            programStudi,
            angkatan,
            gender,
            record.riskLevel,
            probability,
            ipk,
            me.role === 'Dosen Wali' ? me.id : null,
            studentId,
          ]
        );
      } else {
        await connection.query(
          `INSERT INTO students
            (nim, nama, program_studi, angkatan, gender, risk_level, probability,
             last_prediction, intervention_status, ipk, semester, dosen_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_DATE, 'Belum Dilakukan', ?, 1, ?)`,
          [
            nim,
            record.nama.trim(),
            programStudi,
            angkatan,
            gender,
            record.riskLevel,
            probability,
            ipk,
            me.role === 'Dosen Wali' ? me.id : null,
          ]
        );
        const [createdRows] = await connection.query<any[]>(
          'SELECT id FROM students WHERE nim = ?',
          [nim]
        );
        studentId = createdRows[0]?.id;
      }

      if (!studentId) throw new Error(`Gagal mendapatkan ID mahasiswa dengan NIM ${nim}`);
      studentIds.set(nim, studentId);

      // Pastikan mahasiswa punya akun login (jika sudah terdaftar, skip)
      const acc = await ensureStudentAccount(connection, {
        nim,
        nama: record.nama.trim(),
        config: accountConfig,
      });
      if (acc.created) accountsCreated++;

      await connection.query(
        `INSERT INTO predictions (student_id, tanggal, probability, risk_level, prediction, model_version)
         VALUES (?, CURRENT_DATE, ?, ?, ?, ?)`,
        [
          studentId,
          probability,
          record.riskLevel,
          record.prediction,
          record.modelVersion || 'AWEL-PSO-v1.0',
        ]
      );
      await connection.query(
        `INSERT INTO audit_log (user_id, email, role, action, student_id, nim, detail)
         VALUES (?, ?, ?, 'predict', ?, ?, ?)`,
        [
          me.id,
          me.email,
          me.role,
          studentId,
          nim,
          `${record.prediction} ${probability.toFixed(2)}% via ${record.modelVersion || 'AWEL-PSO-v1.0'} (batch)`,
        ]
      );
    }

    await connection.commit();
    transactionStarted = false;
    return ok({ saved: records.length, accountsCreated });
  } catch (error: unknown) {
    if (connection && transactionStarted) await connection.rollback();
    const err = error as Error & { status?: number };
    return fail(err.message || 'Gagal menyimpan riwayat prediksi batch', err.status || 500);
  } finally {
    connection?.release();
  }
}

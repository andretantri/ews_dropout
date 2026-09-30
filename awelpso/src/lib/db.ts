// Server-only MySQL pool (jangan diimpor dari client components).
import mysql from 'mysql2/promise';

function requiredEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} belum di-set di environment`);
  return v;
}

const pool = mysql.createPool({
  host: requiredEnv('DB_HOST'),
  port: Number(requiredEnv('DB_PORT')),
  user: requiredEnv('DB_USER'),
  password: requiredEnv('DB_PASSWORD'),
  database: requiredEnv('DB_NAME'),
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  dateStrings: true,
});

export const db = pool;

export async function q<T = any>(sql: string, params?: any[]): Promise<T> {
  const [rows] = await pool.query(sql, params);
  return rows as T;
}

export const num = (v: unknown, fallback = 0): number => {
  const n = Number(v);
  return isNaN(n) ? fallback : n;
};

export const ok = (data: unknown) => Response.json(data);
export const fail = (message: string, status = 500) =>
  Response.json({ error: message }, { status });

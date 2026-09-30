// Single source untuk base URL backend FastAPI.
// Wajib set NEXT_PUBLIC_API_URL di production. Fallback localhost
// hanya diizinkan saat development agar prod tidak diam-diam menembak localhost.

export function getApiBaseUrl(): string {
  const env = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (env) return env.replace(/\/$/, '');
  if (process.env.NODE_ENV === 'production') {
    throw new Error('NEXT_PUBLIC_API_URL belum di-set di production');
  }
  return 'http://localhost:8005';
}

export const API_BASE_URL = getApiBaseUrl();
export const ACTIVE_MODEL_FALLBACK = 'AWEL-PSO-v1.0';

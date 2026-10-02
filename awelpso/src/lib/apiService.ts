// Backend integration point — base URL terpusat di lib/apiConfig.
import { ACTIVE_MODEL_FALLBACK, API_BASE_URL } from './apiConfig';
import { FALLBACK_PRODI } from './reference';

const BASE_URL = API_BASE_URL;

// Nama prodi → kode (sinkron dengan ref_prodi / FALLBACK_PRODI).
const PRODI_NAME_TO_CODE: Record<string, number> = Object.fromEntries(
  Object.entries(FALLBACK_PRODI).map(([code, name]) => [name, Number(code)])
);

/** Angka dari input form; kosong/invalid → undefined (BE imputasi median, bukan 0). */
function toNum(v: unknown): number | undefined {
  if (v === undefined || v === null || v === '') return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

export interface HealthResponse {
  status: string;
  model_loaded: boolean;
  model_version: string;
}

export interface ModelInfoResponse {
  feature_count: number;
  features: string[];
  weights: {
    NB: number;
    KNN: number;
    DT: number;
  };
  threshold: number;
}

export interface PredictionRequest {
  // 74 features — mapped from multi-step form
  Status_Perkawinan: number;
  Jalur_Masuk_Perguruan_Tinggi: number;
  Mode_Aplikasi_sebelumnya: number;
  Urutan_Aplikasi: number;
  Kursus: number;
  Kehadiran_Siang_Malam: number;
  Kualifikasi_Sebelumnya: number;
  Nilai_Kualifikasi_Sebelumnya: number;
  Kewarganegaraan: number;
  Kualifikasi_Ibu: number;
  Kualifikasi_Ayah: number;
  Pekerjaan_Ibu: number;
  Pekerjaan_Ayah: number;
  Pengungsi: number;
  Kebutuhan_Pendidikan_Khusus: number;
  Debitur: number;
  Biaya_Kuliah_Terkini: number;
  Gender: number;
  Penerima_Beasiswa: number;
  Usia_saat_Pendaftaran: number;
  Internasional: number;
  Unit_Kurikuler_Sem1_Dikreditkan: number;
  Unit_Kurikuler_Sem1_Terdaftar: number;
  Unit_Kurikuler_Sem1_Evaluasi: number;
  Unit_Kurikuler_Sem1_Disetujui: number;
  Unit_Kurikuler_Sem1_Grade: number;
  Unit_Kurikuler_Sem1_Tanpa_Evaluasi: number;
  Unit_Kurikuler_Sem2_Dikreditkan: number;
  Unit_Kurikuler_Sem2_Terdaftar: number;
  Unit_Kurikuler_Sem2_Evaluasi: number;
  Unit_Kurikuler_Sem2_Disetujui: number;
  Unit_Kurikuler_Sem2_Grade: number;
  Unit_Kurikuler_Sem2_Tanpa_Evaluasi: number;
  Pengangguran: number;
  Inflasi: number;
  GDP: number;
  [key: string]: number | string;
}

export interface PredictionResponse {
  prediction: string;
  probability_dropout: number;
  risk_level: string;
  recommendation: string[];
  model_version: string;
}

async function fetchWithRetry(url: string, options?: RequestInit, retries = 2): Promise<Response> {
  // Backend API call — replace BASE_URL with actual FastAPI Replit endpoint
  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options?.headers,
      },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response;
  } catch (error) {
    if (retries > 0) {
      await new Promise(r => setTimeout(r, 1000));
      return fetchWithRetry(url, options, retries - 1);
    }
    throw error;
  }
}

export interface ModelMetricsResponse {
  version: string;
  source: string;
  metrics: {
    accuracy: number;
    weighted_f1: number;
    precision_dropout: number;
    recall_dropout: number;
    f1_dropout: number;
    precision_graduate: number;
    recall_graduate: number;
    f1_graduate: number;
    macro_f1: number;
    auc_roc: number | null;
    fnr: number;
    fpr: number;
    confusion_matrix: {
      tn: number;
      fp: number;
      fn: number;
      tp: number;
    };
    dataset?: {
      total: number;
      graduate: number;
      dropout: number;
    };
  };
}

export interface TrainingTriggerResponse {
  job_id: string;
  status: string;
  message: string;
  version_name: string;
}

export interface TrainingStatusResponse {
  job_id: string;
  version_name?: string;
  status: 'queued' | 'running' | 'completed' | 'failed';
  progress: number;
  message: string;
  metrics?: ModelMetricsResponse['metrics'];
  weights?: {
    NB: number;
    KNN: number;
    DT: number;
    raw: { NB: number; KNN: number; DT: number };
  };
  error?: string;
  elapsed_seconds?: number;
}

export async function checkHealth(): Promise<HealthResponse> {
  const response = await fetchWithRetry(`${BASE_URL}/api/health`);
  return response.json();
}

export async function getModelInfo(): Promise<any> {
  const response = await fetchWithRetry(`${BASE_URL}/api/model/info`);
  return response.json();
}

export async function getModelMetrics(version = ACTIVE_MODEL_FALLBACK): Promise<ModelMetricsResponse> {
  const response = await fetchWithRetry(`${BASE_URL}/api/model/${version}/metrics`);
  return response.json();
}

export async function triggerTraining(params?: {
  version_name?: string;
  notes?: string;
  pso_particles?: number;
  pso_iterations?: number;
  knn_k?: number;
  dt_max_depth?: number;
  dt_min_samples_leaf?: number;
  threshold_strategy?: string;
  run_pso?: boolean;
  custom_weights?: { NB: number; KNN: number; DT: number };
  evaluation_dataset?: 'benchmark_726' | 'split_random';
}): Promise<TrainingTriggerResponse> {
  const response = await fetchWithRetry(`${BASE_URL}/api/train`, {
    method: 'POST',
    body: JSON.stringify(params || {}),
  });
  return response.json();
}

/**
 * Training dari datasheet MySQL lokal (via /api/db/train).
 * Dipakai karena BE tidak bisa membaca Supabase bila key belum dirotasi.
 */
export async function triggerTrainingFromDataset(params?: {
  version_name?: string;
  notes?: string;
  pso_particles?: number;
  pso_iterations?: number;
  knn_k?: number;
  dt_max_depth?: number;
  dt_min_samples_leaf?: number;
  threshold_strategy?: string;
  run_pso?: boolean;
  custom_weights?: { NB: number; KNN: number; DT: number };
  evaluation_dataset?: 'benchmark_726' | 'split_random';
}): Promise<TrainingTriggerResponse & { rows?: number }> {
  const res = await fetch('/api/db/train', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params || {}),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.error) throw new Error(json?.error || `HTTP ${res.status}`);
  return json;
}

export async function getTrainingStatus(jobId: string): Promise<TrainingStatusResponse> {
  const response = await fetchWithRetry(`${BASE_URL}/api/train/${jobId}`);
  return response.json();
}

export interface ModelVersionEntry {
  version: string;
  filename: string;
  size_kb: number;
  modified: number;
  is_active: boolean;
  is_fitted?: boolean;
  threshold?: number;
  weights?: { NB: number; KNN: number; DT: number };
  metrics?: ModelMetricsResponse['metrics'] | null;
  load_error?: string;
}

export async function listModelVersions(): Promise<{ versions: ModelVersionEntry[]; count: number; active_version: string | null }> {
  const response = await fetchWithRetry(`${BASE_URL}/api/model/versions`);
  return response.json();
}

export async function activateModelVersion(version: string): Promise<{ activated: string }> {
  const response = await fetchWithRetry(`${BASE_URL}/api/model/activate`, {
    method: 'POST',
    body: JSON.stringify({ version }),
  });
  return response.json();
}

export async function deleteModelVersion(version: string): Promise<{ message: string; deleted_version: string }> {
  const response = await fetchWithRetry(`${BASE_URL}/api/model/${version}`, {
    method: 'DELETE',
  });
  return response.json();
}

export async function predictStudent(data: any): Promise<PredictionResponse> {
  // Petakan SEMUA field form (camelCase) ke skema backend (snake_case).
  // Field yang tidak diisi → undefined → backend imputasi median training.
  // SKS (satuan kredit) TIDAK dipetakan ke fitur model yang bersatuan
  // jumlah mata kuliah — keduanya konsep berbeda (perbaikan c).
  const ev1 = toNum(data.evaluasiSem1);
  const te1 = toNum(data.tanpaEvaluasiSem1);
  const ev2 = toNum(data.evaluasiSem2);
  const te2 = toNum(data.tanpaEvaluasiSem2);
  const diambil1 = ev1 !== undefined || te1 !== undefined ? (ev1 ?? 0) + (te1 ?? 0) : undefined;
  const diambil2 = ev2 !== undefined || te2 !== undefined ? (ev2 ?? 0) + (te2 ?? 0) : undefined;

  const payload = {
    student_nim: data.nim || data.student_nim || '',
    student_nama: data.nama || data.student_nama || '',
    // Demografi & pendaftaran
    status_perkawinan: toNum(data.statusPerkawinan),
    jalur_masuk_perguruan_tinggi: toNum(data.jalurMasuk),
    program_studi: data.programStudi ? PRODI_NAME_TO_CODE[data.programStudi] : undefined,
    waktu_perkuliahan: toNum(data.kehadiranSiangMalam),
    kewarganegaraan: toNum(data.kewarganegaraan),
    jenis_kelamin: data.gender === 'L' ? 1 : data.gender === 'P' ? 0 : toNum(data.gender),
    usia_saat_masuk_kuliah: toNum(data.usia),
    mahasiswa_internasional: toNum(data.internasional),
    // Sosial ekonomi
    pendidikan_ibu: toNum(data.pendidikanIbu),
    pendidikan_ayah: toNum(data.pendidikanAyah),
    pekerjaan_ibu: toNum(data.pekerjaanIbu),
    pekerjaan_ayah: toNum(data.pekerjaanAyah),
    stabilitas_tempat_tinggal: toNum(data.stabilitas),
    kebutuhan_dukungan_akademik_khusus: toNum(data.kebutuhanKhusus),
    riwayat_tunggakan_ukt: toNum(data.tunggakanUkt ?? data.debitur),
    kelancaran_pembayaran_ukt: toNum(data.biayaKuliahTerkini),
    status_beasiswa: toNum(data.beasiswa),
    // Akademik semester 1 (satuan jumlah MK, bukan SKS)
    mata_kuliah_diambil_semester_1: diambil1,
    aktivitas_evaluasi_semester_1: ev1,
    mata_kuliah_lulus_semester_1: toNum(data.mkLulusSem1),
    nilai_akademik_semester_1: toNum(data.ipSem1 ?? data.nilai_akademik_semester_1),
    mata_kuliah_tanpa_evaluasi_semester_1: te1,
    // Akademik semester 2
    mata_kuliah_diambil_semester_2: diambil2,
    aktivitas_evaluasi_semester_2: ev2,
    mata_kuliah_lulus_semester_2: toNum(data.mkLulusSem2),
    nilai_akademik_semester_2: toNum(data.ipSem2 ?? data.nilai_akademik_semester_2),
    mata_kuliah_tanpa_evaluasi_semester_2: te2,
    // Psikologis (skala form: motivasi/stres 1–5, niat 1–3)
    motivasi_belajar: toNum(data.motivasiBelajar),
    stres_akademik: toNum(data.stresAkademik),
    niat_berhenti_kuliah: toNum(data.niatBerhenti),
  };

  const response = await fetchWithRetry(`${BASE_URL}/api/predict`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return await response.json();
}
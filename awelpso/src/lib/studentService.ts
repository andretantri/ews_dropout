'use client';

import {
  DEFAULT_RISK_THRESHOLDS,
  FALLBACK_INTERVENTION_TYPES,
  FALLBACK_PRODI,
  FALLBACK_RECOMMENDED_ACTIONS,
} from './reference';

export type RiskLevel = 'High Risk' | 'Medium Risk' | 'Low Risk';

export interface StudentRow {
  id: string;
  nim: string;
  nama: string;
  program_studi: string;
  angkatan: string;
  gender: 'L' | 'P';
  risk_level: RiskLevel;
  probability: number;
  last_prediction: string | null;
  intervention_status: 'Belum Dilakukan' | 'Proses' | 'Selesai';
  ipk: number;
  semester: number;
  dosen_id?: string | null;
  dosen_nama?: string | null;
  created_at: string;
  updated_at: string;
}

export interface PredictionRow {
  id: string;
  student_id: string;
  tanggal: string;
  probability: number;
  risk_level: RiskLevel;
  prediction: string;
  model_version: string;
  created_at: string;
}

export interface InterventionRow {
  id: string;
  student_id: string;
  jenis: string;
  tanggal: string;
  status: 'Belum Dilakukan' | 'Proses' | 'Selesai';
  dosen: string;
  catatan: string;
  created_at: string;
  updated_at: string;
}

export interface DashboardStats {
  totalMahasiswa: number;
  highRisk: number;
  mediumRisk: number;
  lowRisk: number;
  datasetTotal?: number;
  byProdi?: { prodi: string; highRisk: number; mediumRisk: number; lowRisk: number }[];
  trend?: { semester: string; dropout: number; berisiko: number }[];
}

// Dataset row dari tabel student_dataset (data mentah)
export interface DatasetRow {
  id: string;
  status_perkawinan: number | null;
  jalur_masuk_perguruan_tinggi: number | null;
  prioritas_pilihan_program_studi: number | null;
  program_studi: number | null;
  waktu_perkuliahan: number | null;
  pendidikan_terakhir: number | null;
  kewarganegaraan: number | null;
  pendidikan_ibu: number | null;
  pendidikan_ayah: number | null;
  pekerjaan_ibu: number | null;
  pekerjaan_ayah: number | null;
  stabilitas_tempat_tinggal: number | null;
  kebutuhan_dukungan_akademik_khusus: number | null;
  riwayat_tunggakan_ukt: number | null;
  kelancaran_pembayaran_ukt: number | null;
  jenis_kelamin: number | null;
  status_beasiswa: number | null;
  usia_saat_masuk_kuliah: number | null;
  mahasiswa_internasional: number | null;
  sks_rekognisi_semester_1: number | null;
  mata_kuliah_diambil_semester_1: number | null;
  aktivitas_evaluasi_semester_1: number | null;
  mata_kuliah_lulus_semester_1: number | null;
  nilai_akademik_semester_1: number | null;
  mata_kuliah_tanpa_evaluasi_semester_1: number | null;
  sks_rekognisi_semester_2: number | null;
  mata_kuliah_diambil_semester_2: number | null;
  aktivitas_evaluasi_semester_2: number | null;
  mata_kuliah_lulus_semester_2: number | null;
  nilai_akademik_semester_2: number | null;
  mata_kuliah_tanpa_evaluasi_semester_2: number | null;
  motivasi_belajar: number | null;
  stres_akademik: number | null;
  niat_berhenti_kuliah: number | null;
  status_mahasiswa: 'Dropout' | 'Graduate';
  mb1: number | null; mb2: number | null; mb3: number | null; mb4: number | null;
  sa1: number | null; sa2: number | null; sa3: number | null; sa4: number | null;
  nbk1: number | null; nbk2: number | null; nbk3: number | null; nbk4: number | null;
  rk1: number | null; rk2: number | null; rk3: number | null; rk4: number | null;
  pm1: number | null; pm2: number | null; pm3: number | null; pm4: number | null;
  bp1: number | null; bp2: number | null; bp3: number | null; bp4: number | null;
  ei1: number | null; ei2: number | null; ei3: number | null; ei4: number | null;
  bg1: number | null; bg2: number | null; bg3: number | null; bg4: number | null;
  skor_motivasi_belajar_kuesioner: number | null;
  skor_stres_akademik_kuesioner: number | null;
  skor_niat_berhenti_kuliah_kuesioner: number | null;
  skor_rutinitas_kerja_dan_konflik_peran: number | null;
  skor_pragmatisme_masa_depan: number | null;
  skor_persepsi_lapangan_kerja_dan_branding_program_studi: number | null;
  skor_ekosistem_industri: number | null;
  skor_budaya_gender_dan_norma_sosial: number | null;
  created_at: string;
}

export interface DatasetStats {
  total: number;
  dropout: number;
  graduate: number;
  byProdi: Record<number, { dropout: number; graduate: number }>;
}

/**
 * Rekomendasi tindak lanjut per tingkat risiko.
 * Nilai utama dari DB via /api/db/ref; konstanta di bawah hanya fallback terpusat.
 */
export const RECOMMENDED_ACTIONS = FALLBACK_RECOMMENDED_ACTIONS;

export const INTERVENTION_TYPES = FALLBACK_INTERVENTION_TYPES;

// Cache referensi client (di-invalidasi via refreshReferenceCache setelah CRUD dari menu)
let _prodiCache: Record<number, string> | null = null;
let _interventionTypesCache: string[] | null = null;
let _recommendationsCache: Record<RiskLevel, { title: string; actions: string[] }> | null = null;
let _thresholdsCache: { high: number; medium: number } | null = null;

export function refreshReferenceCache() {
  _prodiCache = null;
  _interventionTypesCache = null;
  _recommendationsCache = null;
  _thresholdsCache = null;
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || (json as any)?.error) {
    throw new Error((json as any)?.error || `HTTP ${res.status}`);
  }
  return json as T;
}

export const studentService = {
  async getDashboardStats(): Promise<DashboardStats> {
    try {
      return await api<DashboardStats>('/api/db/dashboard-stats');
    } catch (e: any) {
      console.log('getDashboardStats error:', e.message);
      return { totalMahasiswa: 0, highRisk: 0, mediumRisk: 0, lowRisk: 0, byProdi: [], trend: [] };
    }
  },

  async getDatasetStats(): Promise<DatasetStats> {
    try {
      const s = await api<{ total: number; dropout: number; graduate: number }>('/api/db/dataset?view=stats');
      return { ...s, byProdi: {} };
    } catch (e: any) {
      console.log('getDatasetStats error:', e.message);
      return { total: 0, dropout: 0, graduate: 0, byProdi: {} };
    }
  },

  async getDatasetRows(page: number = 1, pageSize: number = 50, statusFilter?: string): Promise<{ rows: DatasetRow[]; count: number }> {
    try {
      const q = new URLSearchParams({
        view: 'rows', page: String(page), pageSize: String(pageSize),
        status: statusFilter || 'all',
      });
      return await api<{ rows: DatasetRow[]; count: number }>(`/api/db/dataset?${q}`);
    } catch (e: any) {
      console.log('getDatasetRows error:', e.message);
      return { rows: [], count: 0 };
    }
  },

  async getDatasetCount(): Promise<number> {
    try {
      const r = await api<{ count: number }>('/api/db/dataset?view=count');
      return r.count ?? 0;
    } catch {
      return 0;
    }
  },

  async getAllStudents(): Promise<StudentRow[]> {
    try {
      return await api<StudentRow[]>('/api/db/students');
    } catch (e: any) {
      console.log('getAllStudents error:', e.message);
      return [];
    }
  },

  async getStudentById(id: string): Promise<StudentRow | null> {
    try {
      return await api<StudentRow | null>(`/api/db/students/${id}`);
    } catch (e: any) {
      console.log('getStudentById error:', e.message);
      return null;
    }
  },

  async getFirstStudent(): Promise<StudentRow | null> {
    const all = await this.getAllStudents();
    return all[0] || null;
  },

  async getPredictionsByStudentId(studentId: string): Promise<PredictionRow[]> {
    const profile = await this.getStudentProfile(studentId);
    return profile?.predictions || [];
  },

  async getInterventionsByStudentId(studentId: string): Promise<InterventionRow[]> {
    try {
      return await api<InterventionRow[]>(`/api/db/interventions?studentId=${encodeURIComponent(studentId)}`);
    } catch (e: any) {
      console.log('getInterventionsByStudentId error:', e.message);
      return [];
    }
  },

  async deleteStudent(id: string): Promise<boolean> {
    try {
      const res = await fetch(`/api/db/students/${id}`, { method: 'DELETE' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || (json as any)?.error) {
        console.log('deleteStudent error:', (json as any)?.error || `HTTP ${res.status}`);
        return false;
      }
      return true;
    } catch (e: any) {
      console.log('deleteStudent error:', e.message);
      return false;
    }
  },

  /**
   * Profil lengkap mahasiswa (students nyata atau mapping baris student_dataset).
   */
  async getStudentProfile(idOrNim?: string | null): Promise<{
    student: StudentRow | null;
    datasetRow?: DatasetRow;
    predictions: PredictionRow[];
    interventions: InterventionRow[];
    isDatasetRow?: boolean;
    message?: string;
  } | null> {
    try {
      const q = idOrNim ? `?id=${encodeURIComponent(idOrNim)}` : '';
      return await api(`/api/db/profile${q}`);
    } catch (e: any) {
      console.log('getStudentProfile error:', e.message);
      return null;
    }
  },

  /**
   * Riwayat prediksi global (join students) untuk halaman History Prediksi.
   */
  async getPredictionHistory(
    page: number = 1,
    pageSize: number = 20,
    riskFilter: string = 'all',
    search: string = ''
  ): Promise<{ rows: (PredictionRow & { student_nim?: string; student_nama?: string; program_studi?: string })[]; count: number }> {
    try {
      const q = new URLSearchParams({
        page: String(page), pageSize: String(pageSize), risk: riskFilter, search,
      });
      return await api(`/api/db/predictions?${q}`);
    } catch (e: any) {
      console.log('getPredictionHistory error:', e.message);
      return { rows: [], count: 0 };
    }
  },

  /**
   * Simpan hasil prediksi form ke MySQL (upsert student + insert prediction).
   */
  async savePredictionResult(input: {
    nim: string;
    nama: string;
    programStudi: string;
    angkatan: string;
    gender?: string;
    ipk?: number;
    semester?: number;
    probability: number;
    riskLevel: RiskLevel;
    prediction: string;
    modelVersion?: string;
  }): Promise<{ studentId: string | null }> {
    try {
      return await api<{ studentId: string | null }>('/api/db/predictions', {
        method: 'POST',
        body: JSON.stringify(input),
      });
    } catch (e: any) {
      console.log('savePredictionResult error:', e.message);
      return { studentId: null };
    }
  },

  /**
   * Pastikan profil dataset punya baris students sebelum intervensi disimpan.
   */
  async ensureStudentRow(profile: StudentRow): Promise<string | null> {
    try {
      const r = await api<{ studentId: string | null }>('/api/db/profile', {
        method: 'POST',
        body: JSON.stringify(profile),
      });
      return r.studentId;
    } catch (e: any) {
      console.log('ensureStudentRow error:', e.message);
      return null;
    }
  },

  async createIntervention(input: {
    student_id: string;
    jenis: string;
    tanggal: string;
    status: InterventionRow['status'];
    dosen: string;
    catatan: string;
  }): Promise<InterventionRow | null> {
    return api<InterventionRow>('/api/db/interventions', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async updateInterventionStatus(id: string, status: InterventionRow['status'], studentId?: string): Promise<boolean> {
    try {
      await api(`/api/db/interventions/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, studentId }),
      });
      return true;
    } catch (e: any) {
      console.log('updateInterventionStatus error:', e.message);
      return false;
    }
  },

  /**
   * Referensi dari database (dikelola via menu Referensi Data).
   * Selalu ada fallback ke konstanta bila API tidak terjangkau.
   */
  async getProdiMap(): Promise<Record<number, string>> {
    if (_prodiCache) return _prodiCache;
    try {
      const r = await api<{ prodi: { code: number; name: string }[] }>('/api/db/ref');
      if (r.prodi?.length) {
        _prodiCache = Object.fromEntries(r.prodi.map(p => [p.code, p.name]));
        return _prodiCache!;
      }
    } catch (e) {
      console.log('getProdiMap fallback');
    }
    return { ...FALLBACK_PRODI };
  },

  async getInterventionTypes(): Promise<string[]> {
    if (_interventionTypesCache) return _interventionTypesCache;
    try {
      const r = await api<{ types: { nama: string }[] }>('/api/db/ref');
      const names = (r.types || []).map(t => t.nama);
      if (names.length) {
        _interventionTypesCache = names;
        return names;
      }
    } catch {
      console.log('getInterventionTypes fallback');
    }
    return [...INTERVENTION_TYPES];
  },

  async getRecommendedActions(): Promise<Record<RiskLevel, { title: string; actions: string[] }>> {
    if (_recommendationsCache) return _recommendationsCache;
    try {
      const r = await api<{ recommendations: { risk_level: string; title: string; actions: any }[] }>('/api/db/ref');
      if (r.recommendations?.length) {
        const merged = { ...RECOMMENDED_ACTIONS };
        for (const rec of r.recommendations) {
          merged[rec.risk_level as RiskLevel] = { title: rec.title, actions: rec.actions || [] };
        }
        _recommendationsCache = merged;
        return merged;
      }
    } catch {
      console.log('getRecommendedActions fallback');
    }
    return { ...RECOMMENDED_ACTIONS };
  },

  async getRiskThresholds(): Promise<{ high: number; medium: number }> {
    if (_thresholdsCache) return _thresholdsCache;
    try {
      const r = await api<{ settings: { key: string; value: any }[] }>('/api/db/ref');
      const v = r.settings?.find(s => s.key === 'risk_thresholds')?.value || {};
      if (typeof v.high === 'number' && typeof v.medium === 'number') {
        _thresholdsCache = { high: v.high, medium: v.medium };
        return _thresholdsCache!;
      }
    } catch {
      console.log('getRiskThresholds fallback');
    }
    return { ...DEFAULT_RISK_THRESHOLDS };
  },

  /**
   * Mengosongkan seluruh dataset dan data mahasiswa untuk re-import.
   */
  async clearAllDataset(): Promise<{ success: boolean; message: string }> {
    try {
      const r = await api<{ success: boolean; message: string }>('/api/db/dataset', { method: 'DELETE' });
      return r;
    } catch (err: any) {
      return { success: false, message: err?.message || 'Gagal mengosongkan database' };
    }
  },
};

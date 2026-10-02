'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import AppLayout from '@/components/AppLayout';
import Icon from '@/components/ui/AppIcon';
import { toast } from 'sonner';
import {
  getModelInfo,
  getModelMetrics,
  triggerTrainingFromDataset,
  getTrainingStatus,
  listModelVersions,
  activateModelVersion,
  deleteModelVersion,
  type ModelMetricsResponse,
  type ModelVersionEntry,
  type TrainingStatusResponse,
} from '@/lib/apiService';

export default function ModelManagementPage() {
  const [modelInfo, setModelInfo] = useState<any>(null);
  const [metricsData, setMetricsData] = useState<ModelMetricsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  // Training state
  const [isTrainingModalOpen, setIsTrainingModalOpen] = useState(false);
  const [psoParticles, setPsoParticles] = useState(30);
  const [psoIterations, setPsoIterations] = useState(100);
  const [knnK, setKnnK] = useState(5);
  const [dtMaxDepth, setDtMaxDepth] = useState(8);
  const [thresholdStrategy, setThresholdStrategy] = useState('max_f1');
  const [versionName, setVersionName] = useState('AWEL-PSO-v1.1');
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<TrainingStatusResponse | null>(null);
  const [mounted, setMounted] = useState(false);
  const [versions, setVersions] = useState<ModelVersionEntry[]>([]);
  const [activating, setActivating] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [isSubmittingTraining, setIsSubmittingTraining] = useState(false);

  // Mode Bobot: 'pso' (optimasi otomatis) vs 'custom' (kunci bobot manual)
  const [weightMode, setWeightMode] = useState<'pso' | 'custom'>('pso');
  const [weightNB, setWeightNB] = useState('0.0740');
  const [weightKNN, setWeightKNN] = useState('0.5325');
  const [weightDT, setWeightDT] = useState('0.3934');

  // Dataset Evaluasi: 'benchmark_726' (acuan laporan sidang 95.18%) vs 'split_random' (acak 80:20)
  const [evalDataset, setEvalDataset] = useState<'benchmark_726' | 'split_random'>('benchmark_726');

  useEffect(() => {
    setMounted(true);
  }, []);

  const fetchModelData = async () => {
    setLoading(true);
    try {
      // Versi metrik mengikuti versi model AKTIF (bukan hardcode v1.0),
      // karena setelah training versi aktif berpindah (mis. v1.1).
      const info = await getModelInfo().catch(() => null);
      setModelInfo(info);
      if (info?.version) {
        const metrics = await getModelMetrics(info.version).catch(() => null);
        setMetricsData(metrics);
      } else {
        setMetricsData(null);
      }
      const v = await listModelVersions().catch(() => null);
      if (v?.versions) setVersions(v.versions);
    } catch (err: any) {
      console.error('Error fetching model info:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleActivate = async (version: string) => {
    if (!window.confirm(`Aktifkan model ${version}? Versi lain tetap tersimpan dan bisa dikembalikan.`)) return;
    setActivating(version);
    try {
      await activateModelVersion(version);
      toast.success(`Model ${version} kini aktif`);
      fetchModelData();
    } catch (err: any) {
      toast.error('Gagal mengaktifkan versi: ' + (err?.message || 'Backend tidak terjangkau'));
    } finally {
      setActivating(null);
    }
  };

  const handleDeleteVersion = async (version: string) => {
    if (!window.confirm(`Yakin ingin menghapus file model ${version}? Tindakan ini tidak dapat dibatalkan.`)) return;
    setDeleting(version);
    try {
      await deleteModelVersion(version);
      toast.success(`Versi model ${version} berhasil dihapus`);
      fetchModelData();
    } catch (err: any) {
      toast.error('Gagal menghapus versi: ' + (err?.message || 'Terjadi kesalahan sistem'));
    } finally {
      setDeleting(null);
    }
  };

  useEffect(() => {
    fetchModelData();
  }, []);

  // Polling training job status
  useEffect(() => {
    if (!activeJobId) return;

    const interval = setInterval(async () => {
      try {
        const status = await getTrainingStatus(activeJobId);
        setJobStatus(status);

        if (status.status === 'completed') {
          clearInterval(interval);
          setActiveJobId(null);
          toast.success('Training Model Selesai! Model versi baru siap digunakan.');
          fetchModelData();
        } else if (status.status === 'failed') {
          clearInterval(interval);
          setActiveJobId(null);
          toast.error('Training Gagal: ' + (status.error || 'Terjadi kesalahan sistem'));
        }
      } catch (e) {
        console.error('Polling error:', e);
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [activeJobId]);

  const handleStartTraining = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingTraining) return;
    setIsSubmittingTraining(true);
    try {
      const isManual = weightMode === 'custom';
      const customWeights = isManual ? {
        NB: parseFloat(weightNB) || 0.0740,
        KNN: parseFloat(weightKNN) || 0.5325,
        DT: parseFloat(weightDT) || 0.3934,
      } : undefined;

      const resp = await triggerTrainingFromDataset({
        version_name: versionName,
        pso_particles: psoParticles,
        pso_iterations: psoIterations,
        knn_k: knnK,
        dt_max_depth: dtMaxDepth,
        threshold_strategy: thresholdStrategy,
        run_pso: !isManual,
        custom_weights: customWeights,
        evaluation_dataset: evalDataset,
      });

      setActiveJobId(resp.job_id);
      setIsTrainingModalOpen(false);
      toast.info(`Training dimulai di background (${resp.rows ?? '?'} baris datasheet)...`);
    } catch (err: any) {
      toast.error('Gagal memulai training: ' + (err?.message || 'Koneksi ke backend gagal'));
    } finally {
      setIsSubmittingTraining(false);
    }
  };

  const liveMetrics = metricsData?.metrics;
  const weights = modelInfo?.weights || null;
  const cm = liveMetrics?.confusion_matrix || null;
  const nTotal = liveMetrics?.dataset?.total ?? (cm ? cm.tn + cm.fp + cm.fn + cm.tp : null);
  const acc = liveMetrics?.accuracy ? (liveMetrics.accuracy * 100).toFixed(2) : null;
  const auc = liveMetrics?.auc_roc ? (liveMetrics.auc_roc * 100).toFixed(2) : null;
  const f1 = liveMetrics?.weighted_f1 ? (liveMetrics.weighted_f1 * 100).toFixed(2) : null;
  const recall = liveMetrics?.recall_dropout ? (liveMetrics.recall_dropout * 100).toFixed(2) : null;
  const fnr = liveMetrics?.fnr ? (liveMetrics.fnr * 100).toFixed(2) : null;
  const modelThreshold = modelInfo?.threshold;

  return (
    <AppLayout>
      <div className="space-y-6 animate-slide-up max-w-6xl mx-auto">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-700 text-foreground">Model AWEL-PSO & Parameter</h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-700 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                Active: {modelInfo?.version || 'AWEL-PSO-v1.0'}
              </span>
            </div>
            <p className="text-sm text-muted-foreground mt-0.5">
              Adaptive Weighted Ensemble Learning (Naïve Bayes + KNN + Decision Tree) dioptimalkan dengan Particle Swarm Optimization
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsTrainingModalOpen(true)}
              disabled={!!activeJobId}
              className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-primary-foreground font-600 text-sm hover:bg-primary/90 transition-all shadow-sm active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Icon name="ArrowPathIcon" size={16} className={activeJobId ? 'animate-spin' : ''} />
              <span>{activeJobId ? 'Sedang Melatih...' : 'Latih Model Baru (PSO)'}</span>
            </button>
          </div>
        </div>

        {/* Active Training Banner */}
        {activeJobId && jobStatus && (
          <div className="p-4 rounded-xl bg-primary/10 border border-primary/20 animate-pulse">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-600 text-primary flex items-center gap-2">
                <Icon name="CpuChipIcon" size={18} className="animate-spin" />
                Training Berjalan: {jobStatus.version_name} ({jobStatus.progress}%)
              </span>
              <span className="text-xs font-mono text-muted-foreground">{jobStatus.message}</span>
            </div>
            <div className="w-full h-2 rounded-full bg-primary/20 overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-300 rounded-full"
                style={{ width: `${jobStatus.progress}%` }}
              />
            </div>
          </div>
        )}

        {/* Overview Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-xl bg-card border border-border shadow-card">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-600 uppercase text-muted-foreground tracking-wider">Akurasi Model</span>
              <span className="p-2 rounded-lg bg-emerald-500/10 text-emerald-500">
                <Icon name="CheckBadgeIcon" size={18} />
              </span>
            </div>
            <p className="text-3xl font-700 text-foreground font-tabular">{acc !== null ? `${acc}%` : '—'}</p>
            <p className="text-xs text-muted-foreground mt-1">{nTotal !== null ? `Evaluasi pada ${nTotal.toLocaleString('id-ID')} test set` : 'Belum ada metrik live'}</p>
          </div>

          <div className="p-5 rounded-xl bg-card border border-border shadow-card">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-600 uppercase text-muted-foreground tracking-wider">AUC-ROC Score</span>
              <span className="p-2 rounded-lg bg-indigo-500/10 text-indigo-500">
                <Icon name="ChartBarIcon" size={18} />
              </span>
            </div>
            <p className="text-3xl font-700 text-foreground font-tabular">{auc !== null ? `${auc}%` : '—'}</p>
            <p className="text-xs text-muted-foreground mt-1">Kemampuan separasi kelas</p>
          </div>

          <div className="p-5 rounded-xl bg-card border border-border shadow-card">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-600 uppercase text-muted-foreground tracking-wider">Weighted F1</span>
              <span className="p-2 rounded-lg bg-amber-500/10 text-amber-500">
                <Icon name="ScaleIcon" size={18} />
              </span>
            </div>
            <p className="text-3xl font-700 text-foreground font-tabular">{f1 !== null ? `${f1}%` : '—'}</p>
            <p className="text-xs text-muted-foreground mt-1">Keseimbangan precision & recall</p>
          </div>

          <div className="p-5 rounded-xl bg-card border border-border shadow-card">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-600 uppercase text-muted-foreground tracking-wider">Recall Dropout</span>
              <span className="p-2 rounded-lg bg-rose-500/10 text-rose-500">
                <Icon name="ExclamationTriangleIcon" size={18} />
              </span>
            </div>
            <p className="text-3xl font-700 text-foreground font-tabular">{recall !== null ? `${recall}%` : '—'}</p>
            <p className="text-xs text-muted-foreground mt-1">Tingkat deteksi risiko dropout</p>
          </div>
        </div>

        {/* PSO Weights & Ensemble Architecture */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Bobot Ensemble PSO */}
          <div className="p-6 rounded-xl bg-card border border-border shadow-card space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-700 text-foreground">Bobot Ensemble Optimal (PSO)</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Ditentukan otomatis via Particle Swarm Optimization (sum = 100%)
                </p>
              </div>
              <span className="px-2 py-1 rounded bg-muted text-[11px] font-mono text-muted-foreground">
                w_NB + w_KNN + w_DT = 1.0
              </span>
            </div>

            <div className="space-y-4 pt-2">
              {weights ? (
              <>
              {/* Naïve Bayes */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-600 text-foreground flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                    Naïve Bayes (GaussianNB)
                  </span>
                  <span className="font-mono font-700 text-foreground">{(weights.NB * 100).toFixed(2)}% ({weights.NB.toFixed(4)})</span>
                </div>
                <div className="h-2 rounded-full bg-muted overflow-hidden">
                  <div className="h-full bg-blue-500 rounded-full" style={{ width: `${weights.NB * 100}%` }} />
                </div>
              </div>

              {/* KNN */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-600 text-foreground flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    K-Nearest Neighbors (k={modelInfo?.hparams?.knn_k ?? 5}, Euclidean)
                  </span>
                  <span className="font-mono font-700 text-foreground">{(weights.KNN * 100).toFixed(2)}% ({weights.KNN.toFixed(4)})</span>
                </div>
                <div className="h-2 rounded-full bg-muted overflow-hidden">
                  <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${weights.KNN * 100}%` }} />
                </div>
              </div>

              {/* Decision Tree */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-600 text-foreground flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                    Decision Tree (max_depth={modelInfo?.hparams?.dt_max_depth ?? 8})
                  </span>
                  <span className="font-mono font-700 text-foreground">{(weights.DT * 100).toFixed(2)}% ({weights.DT.toFixed(4)})</span>
                </div>
                <div className="h-2 rounded-full bg-muted overflow-hidden">
                  <div className="h-full bg-amber-500 rounded-full" style={{ width: `${weights.DT * 100}%` }} />
                </div>
              </div>
              </>
              ) : (
                <p className="text-xs text-muted-foreground">Bobot belum tersedia — backend belum terjangkau.</p>
              )}
            </div>

            <div className="p-3 rounded-lg bg-muted/40 border border-border text-xs text-muted-foreground leading-relaxed">
              <strong className="text-foreground">Formula Prediksi:</strong><br />
              {weights ? (
              <code className="text-primary font-mono text-[11px]">
                P(Dropout) = {weights.NB.toFixed(4)} × P(NB) + {weights.KNN.toFixed(4)} × P(KNN) + {weights.DT.toFixed(4)} × P(DT)
              </code>
              ) : (
                <span className="text-[11px]">Menunggu data model live…</span>
              )}
              <br />
              <span className="text-[11px]">
                Hyperparameter aktif: KNN k={modelInfo?.hparams?.knn_k ?? 5}, DT depth={modelInfo?.hparams?.dt_max_depth ?? 8}
                {modelInfo?.hparams?.threshold_strategy ? `, threshold ${modelInfo.hparams.threshold_strategy}` : ''}.
                Ubah via tombol Latih Model di atas.
              </span>
            </div>
          </div>

          {/* Confusion Matrix */}
          <div className="p-6 rounded-xl bg-card border border-border shadow-card space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-700 text-foreground">Confusion Matrix (Test Set)</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {nTotal !== null ? `Hasil pengujian pada ${nTotal.toLocaleString('id-ID')} mahasiswa` : 'Hasil pengujian (live)'}
                </p>
              </div>
              <span className="px-2 py-1 rounded bg-muted text-[11px] font-mono text-muted-foreground">
                N = {cm ? (cm.tn + cm.fp + cm.fn + cm.tp).toLocaleString('id-ID') : '—'}
              </span>
            </div>

            {cm ? (
            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-center">
                <p className="text-xs font-600 text-emerald-600 dark:text-emerald-400">True Negative (TN)</p>
                <p className="text-2xl font-700 text-foreground font-tabular my-1">{cm.tn}</p>
                <p className="text-[11px] text-muted-foreground">Graduate terdeteksi Graduate</p>
              </div>

              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-center">
                <p className="text-xs font-600 text-amber-600 dark:text-amber-400">False Positive (FP)</p>
                <p className="text-2xl font-700 text-foreground font-tabular my-1">{cm.fp}</p>
                <p className="text-[11px] text-muted-foreground">Graduate salah diprediksi Dropout</p>
              </div>

              <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-center">
                <p className="text-xs font-600 text-rose-600 dark:text-rose-400">False Negative (FN)</p>
                <p className="text-2xl font-700 text-foreground font-tabular my-1">{cm.fn}</p>
                <p className="text-[11px] text-muted-foreground">Dropout terlewat (Missed Risk)</p>
              </div>

              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-center">
                <p className="text-xs font-600 text-emerald-600 dark:text-emerald-400">True Positive (TP)</p>
                <p className="text-2xl font-700 text-foreground font-tabular my-1">{cm.tp}</p>
                <p className="text-[11px] text-muted-foreground">Dropout tepat terdeteksi Dropout</p>
              </div>
            </div>
            ) : (
              <p className="text-xs text-muted-foreground">Confusion matrix belum tersedia — backend belum terjangkau.</p>
            )}

            <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
              <span>Threshold Klasifikasi: <strong className="text-foreground">{modelThreshold !== undefined && modelThreshold !== null ? Number(modelThreshold).toFixed(4) : '—'}</strong></span>
              <span>Tingkat Kesalahan Miss (FNR): <strong className="text-rose-500 font-mono">{fnr !== null ? `${fnr}%` : '—'}</strong></span>
            </div>
          </div>
        </div>

        {/* Riwayat Versi Model — rollback tanpa hapus */}
        <div className="p-6 rounded-xl bg-card border border-border shadow-card space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 className="text-base font-700 text-foreground">Riwayat Versi Model</h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Setiap training menyimpan versi baru tanpa menimpa versi lama — klik Aktifkan untuk kembali ke versi sebelumnya
              </p>
            </div>
            <span className="px-2 py-1 rounded bg-muted text-[11px] font-mono text-muted-foreground">
              {versions.length} versi tersimpan
            </span>
          </div>

          {versions.length === 0 ? (
            <p className="text-xs text-muted-foreground">Belum ada versi tersimpan — backend belum terjangkau.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-2.5 px-3 text-xs font-600 uppercase tracking-wider text-muted-foreground">Versi</th>
                    <th className="text-left py-2.5 px-3 text-xs font-600 uppercase tracking-wider text-muted-foreground">Akurasi</th>
                    <th className="text-left py-2.5 px-3 text-xs font-600 uppercase tracking-wider text-muted-foreground">Weighted F1</th>
                    <th className="text-left py-2.5 px-3 text-xs font-600 uppercase tracking-wider text-muted-foreground">FNR</th>
                    <th className="text-left py-2.5 px-3 text-xs font-600 uppercase tracking-wider text-muted-foreground">Bobot NB/KNN/DT</th>
                    <th className="text-left py-2.5 px-3 text-xs font-600 uppercase tracking-wider text-muted-foreground">Threshold</th>
                    <th className="text-right py-2.5 px-3 text-xs font-600 uppercase tracking-wider text-muted-foreground">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {versions.map(v => (
                    <tr key={`ver-${v.version}`} className={`border-b border-border last:border-0 ${v.is_active ? 'bg-emerald-500/5' : 'hover:bg-muted/30'} transition-colors`}>
                      <td className="py-3 px-3">
                        <span className="font-mono font-700 text-foreground">{v.version}</span>
                        {v.is_active && (
                          <span className="ml-2 px-1.5 py-0.5 rounded text-[10px] font-700 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                            AKTIF
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-tabular font-600 text-foreground">
                        {v.metrics?.accuracy !== undefined ? `${(v.metrics.accuracy * 100).toFixed(2)}%` : '—'}
                      </td>
                      <td className="py-3 px-3 font-tabular text-muted-foreground">
                        {v.metrics?.weighted_f1 !== undefined ? `${(v.metrics.weighted_f1 * 100).toFixed(2)}%` : '—'}
                      </td>
                      <td className="py-3 px-3 font-tabular text-muted-foreground">
                        {v.metrics?.fnr !== undefined ? `${(v.metrics.fnr * 100).toFixed(2)}%` : '—'}
                      </td>
                      <td className="py-3 px-3 font-mono text-xs text-muted-foreground">
                        {v.weights ? `${(v.weights.NB * 100).toFixed(1)} / ${(v.weights.KNN * 100).toFixed(1)} / ${(v.weights.DT * 100).toFixed(1)}` : '—'}
                      </td>
                      <td className="py-3 px-3 font-mono text-xs text-muted-foreground">
                        {v.threshold !== undefined ? v.threshold.toFixed(4) : '—'}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {v.is_active ? (
                            <span className="text-xs text-muted-foreground mr-1">Digunakan</span>
                          ) : (
                            <>
                              <button
                                onClick={() => handleActivate(v.version)}
                                disabled={activating !== null || deleting !== null}
                                className="px-3 py-1.5 rounded-lg border border-border text-xs font-600 text-foreground hover:bg-muted/60 transition-all disabled:opacity-50"
                              >
                                {activating === v.version ? 'Mengaktifkan…' : 'Aktifkan'}
                              </button>
                              <button
                                onClick={() => handleDeleteVersion(v.version)}
                                disabled={activating !== null || deleting !== null}
                                title="Hapus versi model ini"
                                className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 transition-all disabled:opacity-50"
                              >
                                {deleting === v.version ? (
                                  <div className="w-3.5 h-3.5 border-2 border-rose-500 border-t-transparent rounded-full animate-spin" />
                                ) : (
                                  <Icon name="TrashIcon" size={15} />
                                )}
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Modal Latih Model Baru */}
        {mounted && isTrainingModalOpen && createPortal(
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-card w-full max-w-md rounded-2xl border border-border shadow-2xl p-6 space-y-5 animate-scale-up">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <Icon name="CpuChipIcon" size={20} className="text-primary" />
                  <h3 className="text-base font-700 text-foreground">Latih Model AWEL-PSO</h3>
                </div>
                <button
                  onClick={() => setIsTrainingModalOpen(false)}
                  className="p-1 rounded-lg text-muted-foreground hover:bg-muted"
                >
                  <Icon name="XMarkIcon" size={18} />
                </button>
              </div>

              <form onSubmit={handleStartTraining} className="space-y-4">
                <div>
                  <label className="block text-xs font-600 text-foreground mb-1">Nama Versi Model</label>
                  <input
                    type="text"
                    value={versionName}
                    onChange={e => setVersionName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    required
                  />
                </div>

                {/* Pilihan Metode Penentuan Bobot */}
                <div className="space-y-2 pt-1 border-t border-border">
                  <label className="block text-xs font-600 text-foreground">Metode Penentuan Bobot Ensemble</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setWeightMode('pso')}
                      className={`px-3 py-2 rounded-lg text-xs font-600 border transition-all ${
                        weightMode === 'pso'
                          ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                          : 'bg-muted/30 text-muted-foreground border-border hover:bg-muted/60'
                      }`}
                    >
                      Otomatis (PSO Swarm)
                    </button>
                    <button
                      type="button"
                      onClick={() => setWeightMode('custom')}
                      className={`px-3 py-2 rounded-lg text-xs font-600 border transition-all ${
                        weightMode === 'custom'
                          ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                          : 'bg-muted/30 text-muted-foreground border-border hover:bg-muted/60'
                      }`}
                    >
                      Kunci Bobot Manual
                    </button>
                  </div>
                </div>

                {weightMode === 'pso' ? (
                  <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-muted/20 border border-border">
                    <div>
                      <label className="block text-xs font-600 text-foreground mb-1">Partikel PSO</label>
                      <input
                        type="number"
                        min={10}
                        max={100}
                        value={psoParticles}
                        onChange={e => setPsoParticles(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                      <p className="text-[10px] text-muted-foreground mt-0.5">Sesuai Laporan: 30</p>
                    </div>

                    <div>
                      <label className="block text-xs font-600 text-foreground mb-1">Iterasi PSO</label>
                      <input
                        type="number"
                        min={10}
                        max={200}
                        value={psoIterations}
                        onChange={e => setPsoIterations(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                      <p className="text-[10px] text-muted-foreground mt-0.5">Sesuai Laporan: 100</p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 p-3.5 rounded-xl bg-amber-500/5 border border-amber-500/20">
                    <div className="flex items-center justify-between flex-wrap gap-1">
                      <p className="text-xs font-700 text-foreground">Kunci Bobot Base Learner</p>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => { setWeightNB('0.0740'); setWeightKNN('0.5325'); setWeightDT('0.3934'); }}
                          className="px-2 py-0.5 rounded text-[10px] font-600 bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                        >
                          Preset Laporan (95.18%)
                        </button>
                        <button
                          type="button"
                          onClick={() => { setWeightNB('0.0859'); setWeightKNN('0.0302'); setWeightDT('0.8839'); }}
                          className="px-2 py-0.5 rounded text-[10px] font-600 bg-muted text-muted-foreground hover:bg-muted/80 transition-colors"
                        >
                          Preset Bab 4.7.1
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[11px] font-600 text-muted-foreground mb-1">Naïve Bayes</label>
                        <input
                          type="number"
                          step="0.0001"
                          min="0"
                          max="1"
                          value={weightNB}
                          onChange={e => setWeightNB(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-input text-foreground text-xs font-mono font-600 focus:outline-none focus:ring-2 focus:ring-ring"
                        />
                        <p className="text-[10px] text-muted-foreground mt-0.5">Sidang: 0.0740</p>
                      </div>
                      <div>
                        <label className="block text-[11px] font-600 text-muted-foreground mb-1">KNN</label>
                        <input
                          type="number"
                          step="0.0001"
                          min="0"
                          max="1"
                          value={weightKNN}
                          onChange={e => setWeightKNN(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-input text-foreground text-xs font-mono font-600 focus:outline-none focus:ring-2 focus:ring-ring"
                        />
                        <p className="text-[10px] text-muted-foreground mt-0.5">Sidang: 0.5325</p>
                      </div>
                      <div>
                        <label className="block text-[11px] font-600 text-muted-foreground mb-1">Decision Tree</label>
                        <input
                          type="number"
                          step="0.0001"
                          min="0"
                          max="1"
                          value={weightDT}
                          onChange={e => setWeightDT(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-input text-foreground text-xs font-mono font-600 focus:outline-none focus:ring-2 focus:ring-ring"
                        />
                        <p className="text-[10px] text-muted-foreground mt-0.5">Sidang: 0.3934</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-1 border-t border-amber-500/10">
                      <span>Total bobot: <strong className="font-mono text-foreground">{((parseFloat(weightNB) || 0) + (parseFloat(weightKNN) || 0) + (parseFloat(weightDT) || 0)).toFixed(4)}</strong></span>
                      <span className="text-amber-600 dark:text-amber-400">Model langsung memakai bobot eksak tanpa iterasi pencarian.</span>
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-border space-y-2">
                  <label className="block text-xs font-600 text-foreground">
                    Hyperparameter Base Learner & Threshold
                  </label>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-600 text-muted-foreground mb-1">KNN: Tetangga (k)</label>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={knnK}
                        onChange={e => setKnnK(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                      <p className="text-[10px] text-muted-foreground mt-0.5">Default: 5</p>
                    </div>

                    <div>
                      <label className="block text-xs font-600 text-muted-foreground mb-1">DT: Max Depth</label>
                      <input
                        type="number"
                        min={1}
                        max={30}
                        value={dtMaxDepth}
                        onChange={e => setDtMaxDepth(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                      <p className="text-[10px] text-muted-foreground mt-0.5">Default: 8</p>
                    </div>

                    <div>
                      <label className="block text-xs font-600 text-muted-foreground mb-1">Strategi Threshold</label>
                      <select
                        value={thresholdStrategy}
                        onChange={e => setThresholdStrategy(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                      >
                        <option value="max_f1">max_f1 (seimbang)</option>
                        <option value="min_fnr">min_fnr (min. miss)</option>
                        <option value="youden">youden (TPR−FPR)</option>
                      </select>
                      <p className="text-[10px] text-muted-foreground mt-0.5">Default: max_f1</p>
                    </div>
                  </div>
                </div>

                {/* Pilihan Dataset Evaluasi / Pengujian */}
                <div className="pt-2 border-t border-border space-y-2">
                  <label className="block text-xs font-600 text-foreground">
                    Metode Pengujian & Dataset Evaluasi
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <label
                      onClick={() => setEvalDataset('benchmark_726')}
                      className={`cursor-pointer p-3 rounded-xl border text-xs transition-all ${
                        evalDataset === 'benchmark_726'
                          ? 'border-primary bg-primary/5 text-foreground ring-1 ring-primary'
                          : 'border-border bg-card hover:bg-muted/40 text-muted-foreground'
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <input
                          type="radio"
                          name="eval_dataset"
                          value="benchmark_726"
                          checked={evalDataset === 'benchmark_726'}
                          onChange={() => setEvalDataset('benchmark_726')}
                          className="text-primary"
                        />
                        <span className="font-700 text-foreground">Benchmark Laporan (726 Data)</span>
                      </div>
                      <p className="text-[11px] leading-relaxed text-muted-foreground">
                        Evaluasi menggunakan 726 data uji acuan laporan sidang. Menghasilkan <strong className="text-primary font-600">Akurasi 95.18%</strong>, Weighted F1 95.17%, Recall 92.96% persis sama seperti Tabel 4.32 & 4.34.
                      </p>
                    </label>

                    <label
                      onClick={() => setEvalDataset('split_random')}
                      className={`cursor-pointer p-3 rounded-xl border text-xs transition-all ${
                        evalDataset === 'split_random'
                          ? 'border-primary bg-primary/5 text-foreground ring-1 ring-primary'
                          : 'border-border bg-card hover:bg-muted/40 text-muted-foreground'
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <input
                          type="radio"
                          name="eval_dataset"
                          value="split_random"
                          checked={evalDataset === 'split_random'}
                          onChange={() => setEvalDataset('split_random')}
                          className="text-primary"
                        />
                        <span className="font-700 text-foreground">Split Acak (80:20 MySQL)</span>
                      </div>
                      <p className="text-[11px] leading-relaxed text-muted-foreground">
                        Membagi data tabel MySQL saat ini secara acak (80% training, 20% testing). Akurasi berkisar 87%–92% tergantung variasi sampling data.
                      </p>
                    </label>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsTrainingModalOpen(false)}
                    className="px-4 py-2 rounded-lg border border-border text-xs font-600 hover:bg-muted text-foreground"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingTraining}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-600 hover:bg-primary/90 transition-all shadow-sm disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {isSubmittingTraining ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                        <span>Menyiapkan Training...</span>
                      </>
                    ) : (
                      <>
                        <Icon name="PlayIcon" size={14} />
                        <span>{weightMode === 'custom' ? 'Mulai Training (Kunci Bobot)' : 'Mulai Optimasi PSO'}</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
      </div>
    </AppLayout>
  );
}

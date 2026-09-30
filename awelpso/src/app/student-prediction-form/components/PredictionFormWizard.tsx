'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import Icon from '@/components/ui/AppIcon';
import Step1Identity from './Step1Identity';
import Step2Academic from './Step2Academic';
import Step3Demographic from './Step3Demographic';
import Step4SocialEconomic from './Step4SocialEconomic';
import Step5Psychological from './Step5Psychological';
import StepReview from './StepReview';
import { predictStudent } from '@/lib/apiService';
import { studentService, type RiskLevel } from '@/lib/studentService';

export interface PredictionFormValues {
  // Step 1 - Identity
  nim: string;
  nama: string;
  programStudi: string;
  angkatan: string;
  // Step 2 - Academic
  ipSem1: string;
  ipSem2: string;
  sksSem1: string;
  sksSem2: string;
  sksDisetujuiSem1: string;
  sksDisetujuiSem2: string;
  mkLulusSem1?: string;
  mkLulusSem2?: string;
  evaluasiSem1: string;
  evaluasiSem2: string;
  tanpaEvaluasiSem1: string;
  tanpaEvaluasiSem2: string;
  dukunganAkademik: string;
  beasiswa: string;
  biayaKuliahTerkini: string;
  // Step 3 - Demographic
  statusPerkawinan: string;
  gender: string;
  usia: string;
  kewarganegaraan: string;
  jalurMasuk: string;
  kehadiranSiangMalam: string;
  internasional: string;
  kebutuhanKhusus: string;
  pengungsi: string;
  // Step 4 - Socio-economic
  pendidikanIbu: string;
  pendidikanAyah: string;
  pekerjaanIbu: string;
  pekerjaanAyah: string;
  debitur: string;
  stabilitas: string;
  pengangguran: string;
  inflasi: string;
  gdp: string;
  // Step 5 - Psychological
  motivasiBelajar: string;
  stresAkademik: string;
  niatBerhenti: string;
  modePreviousApp: string;
  urutanAplikasi: string;
}

const steps = [
  { id: 1, label: 'Identitas', description: 'Data mahasiswa' },
  { id: 2, label: 'Akademik', description: 'Kinerja akademik' },
  { id: 3, label: 'Demografi', description: 'Data pribadi' },
  { id: 4, label: 'Sosial Ekonomi', description: 'Kondisi ekonomi' },
  { id: 5, label: 'Psikologis', description: 'Faktor psikologis' },
  { id: 6, label: 'Tinjauan', description: 'Konfirmasi data' },
];

export default function PredictionFormWizard() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<PredictionFormValues>({
    defaultValues: {
      programStudi: 'Teknik Informatika',
      angkatan: '2023',
      gender: '1',
      kewarganegaraan: '1',
      statusPerkawinan: '1',
      jalurMasuk: '1',
      kehadiranSiangMalam: '1',
      internasional: '0',
      kebutuhanKhusus: '0',
      pengungsi: '0',
      beasiswa: '0',
      biayaKuliahTerkini: '1',
      debitur: '0',
      stabilitas: '1',
      motivasiBelajar: '3',
      stresAkademik: '2',
      niatBerhenti: '1',
    },
  });

  const goNext = async () => {
    let fieldsToValidate: (keyof PredictionFormValues)[] = [];
    if (currentStep === 1) fieldsToValidate = ['nim', 'nama', 'programStudi', 'angkatan'];
    if (currentStep === 2) fieldsToValidate = ['ipSem1', 'ipSem2', 'sksSem1', 'sksSem2'];

    const valid = await form.trigger(fieldsToValidate);
    if (valid) setCurrentStep(s => Math.min(s + 1, 6));
  };

  const goBack = () => setCurrentStep(s => Math.max(s - 1, 1));

  const onSubmit = async (data: PredictionFormValues) => {
    setIsSubmitting(true);
    try {
      // Backend integration — POST to FastAPI /api/predict dengan model AWEL-PSO
      const result = await predictStudent(data);

      // Store result for prediction-result page
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('predictionResult', JSON.stringify({ result, studentData: data }));
      }

      // Simpan ke History Prediksi di MySQL (best-effort, tidak blokir navigasi)
      try {
        const prob = Number(result.probability_dropout) || 0;
        const th = await studentService.getRiskThresholds().catch(() => ({ high: 0.7, medium: 0.4 }));
        const hi = th.high > 1 ? th.high / 100 : th.high;
        const med = th.medium > 1 ? th.medium / 100 : th.medium;
        const risk = (result.risk_level as RiskLevel) ||
          (prob >= hi ? 'High Risk' : prob >= med ? 'Medium Risk' : 'Low Risk');
        const ip1 = Number(data.ipSem1);
        const ip2 = Number(data.ipSem2);
        const ipk = (ip1 > 0 && ip2 > 0) ? (ip1 + ip2) / 2 : undefined;
        await Promise.race([
          studentService.savePredictionResult({
            nim: data.nim,
            nama: data.nama,
            programStudi: data.programStudi,
            angkatan: data.angkatan,
            gender: data.gender,
            ipk,
            probability: prob,
            riskLevel: risk,
            prediction: result.prediction,
            modelVersion: result.model_version,
          }),
          new Promise(resolve => setTimeout(() => resolve({ studentId: null }), 10000)),
        ]);
      } catch {
        // abaikan — riwayat hanya pelengkap, hasil tetap ditampilkan
      }

      toast.success('Prediksi AWEL-PSO berhasil! Menampilkan hasil...');
      router.push('/prediction-result');
    } catch (err: any) {
      toast.error('Gagal memproses prediksi: ' + (err?.message || 'Terjadi kesalahan sistem'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto animate-slide-up">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-700 text-foreground">Prediksi Risiko Dropout</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Isi formulir berikut untuk mendapatkan prediksi dari model AWEL-PSO
        </p>
      </div>

      {/* Step indicator */}
      <div className="bg-card rounded-xl border border-border shadow-card p-5 mb-6">
        <div className="flex items-center">
          {steps.map((step, idx) => (
            <React.Fragment key={`step-${step.id}`}>
              <div className="flex flex-col items-center flex-shrink-0">
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-700 transition-all duration-300 ${
                    currentStep > step.id
                      ? 'bg-primary text-primary-foreground'
                      : currentStep === step.id
                      ? 'bg-primary text-primary-foreground ring-4 ring-[rgba(30,64,175,0.25)]'
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {currentStep > step.id ? (
                    <Icon name="CheckIcon" size={16} className="text-primary-foreground" />
                  ) : (
                    step.id
                  )}
                </div>
                <div className="hidden sm:block text-center mt-1.5">
                  <p className={`text-xs font-600 ${currentStep === step.id ? 'text-[#1e40af]' : 'text-muted-foreground'}`}>
                    {step.label}
                  </p>
                </div>
              </div>
              {idx < steps.length - 1 && (
                <div
                  className={`flex-1 h-0.5 mx-2 transition-all duration-300 ${
                    currentStep > step.id ? 'bg-primary' : 'bg-muted'
                  }`}
                />
              )}
            </React.Fragment>
          ))}
        </div>

        <div className="mt-4 pt-4 border-t border-border">
          <p className="text-sm font-600 text-foreground">
            Langkah {currentStep} dari {steps.length}: {steps[currentStep - 1].label}
          </p>
          <p className="text-xs text-muted-foreground">{steps[currentStep - 1].description}</p>
        </div>
      </div>

      {/* Form card */}
      <div className="bg-card rounded-xl border border-border shadow-card p-6">
        {currentStep === 1 && <Step1Identity form={form} />}
        {currentStep === 2 && <Step2Academic form={form} />}
        {currentStep === 3 && <Step3Demographic form={form} />}
        {currentStep === 4 && <Step4SocialEconomic form={form} />}
        {currentStep === 5 && <Step5Psychological form={form} />}
        {currentStep === 6 && <StepReview form={form} />}

        {/* Navigation */}
        <div className="flex items-center justify-between mt-8 pt-5 border-t border-border">
          <button
            type="button"
            onClick={goBack}
            disabled={currentStep === 1}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-border text-sm font-600 text-foreground hover:bg-muted/60 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Icon name="ArrowLeftIcon" size={16} className="text-muted-foreground" />
            Sebelumnya
          </button>

          <span className="text-xs text-muted-foreground hidden sm:block">
            {currentStep}/{steps.length} langkah
          </span>

          {currentStep < 6 ? (
            <button
              type="button"
              onClick={goNext}
              className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1e40af] text-white text-sm font-600 hover:bg-[#173a8f] transition-all duration-150 active:scale-95"
            >
              Selanjutnya
              <Icon name="ArrowRightIcon" size={16} className="text-primary-foreground" />
            </button>
          ) : (
            <button
              type="button"
              onClick={form.handleSubmit(onSubmit)}
              disabled={isSubmitting}
              className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#dc2626] text-white text-sm font-700 hover:bg-[#b91c1c] transition-all duration-150 active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed"
              style={{ minWidth: '200px', justifyContent: 'center' }}
            >
              {isSubmitting ? (
                <>
                  <Icon name="ArrowPathIcon" size={16} className="animate-spin text-accent-foreground" />
                  Memproses Model...
                </>
              ) : (
                <>
                  <Icon name="CpuChipIcon" size={16} className="text-accent-foreground" />
                  Prediksi Risiko Dropout
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
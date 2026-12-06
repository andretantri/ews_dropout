'use client';

import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import AppLogo from '@/components/ui/AppLogo';
import Icon from '@/components/ui/AppIcon';
import { useAuth } from '@/contexts/AuthContext';

type Role = 'Admin' | 'Dosen Wali' | 'Program Studi' | 'Mahasiswa';

interface LoginFormData {
  email: string;
  password: string;
  role: Role;
}

export default function LoginForm() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { setAppUserSession } = useAuth();

  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    clearErrors,
    watch,
    formState: { errors },
  } = useForm<LoginFormData>({
    defaultValues: { role: 'Admin' },
  });

  const selectedRole = watch('role');

  useEffect(() => {
    try {
      if (localStorage.getItem('awelpso_user')) router.replace('/');
    } catch { /* abaikan */ }
  }, [router]);

  // Statistik live dari database (fallback bila API tidak terjangkau)
  const [liveCount, setLiveCount] = useState<string | null>(null);
  const [modelAcc, setModelAcc] = useState<string | null>(null);
  const [modelVersion, setModelVersion] = useState<string | null>(null);
  const [prodiCount, setProdiCount] = useState<string | null>(null);
  useEffect(() => {
    fetch('/api/db/dataset?view=count')
      .then(r => r.json())
      .then(j => {
        if (typeof j.count === 'number') setLiveCount(j.count.toLocaleString('id-ID'));
      })
      .catch(() => {});
    // Info model langsung dari backend FastAPI (endpoint publik, tanpa login)
    (async () => {
      try {
        const { getApiBaseUrl } = await import('@/lib/apiConfig');
        const base = getApiBaseUrl();
        const info = await fetch(`${base}/api/model/info`).then(r => r.json());
        if (info?.metrics?.accuracy) setModelAcc((info.metrics.accuracy * 100).toFixed(2) + '%');
        if (info?.version) setModelVersion(info.version);
      } catch {
        // abaikan — tampilkan strip
      }
    })();
    fetch('/api/db/ref')
      .then(r => r.json())
      .then(j => {
        if (Array.isArray(j.prodi)) setProdiCount(String(j.prodi.length));
      })
      .catch(() => {});
  }, []);

  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true);
    try {
      // Login via database MySQL (tabel user_profiles)
      const res = await fetch('/api/db/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: data.email.trim(), password: data.password, role: data.role }),
      });
      const json = await res.json();

      if (res.ok && !json.error && json.id) {
        setAppUserSession({
          id: json.id,
          email: json.email,
          name: json.name,
          role: (json.role as Role) || data.role,
          initials: json.initials,
          student_nim: json.student_nim || null,
          program_studi: json.program_studi || null,
          isDemo: false,
        });

        toast.success(`Login berhasil sebagai ${json.role || data.role}`);
        window.location.href = '/';
        return;
      }

      toast.error(json?.error || 'Email atau password salah. Silakan periksa kembali.');
    } catch (err: any) {
      toast.error('Kesalahan login: ' + (err?.message || 'Gagal terhubung'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-background">
      {/* Left panel */}
      <div className="hidden lg:flex lg:w-1/2 bg-primary flex-col justify-between p-10 relative overflow-hidden">
        {/* Background decoration */}
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-20 left-10 w-64 h-64 rounded-full border-2 border-primary-foreground" />
          <div className="absolute bottom-32 right-10 w-48 h-48 rounded-full border-2 border-primary-foreground" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full border border-primary-foreground" />
        </div>

        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-12">
            <AppLogo size={44} />
            <div>
              <p className="text-lg font-700 text-white">AWEL-PSO</p>
              <p className="text-xs text-blue-100">Dropout Prediction System</p>
            </div>
          </div>

          <h1 className="text-4xl font-800 text-white leading-tight mb-4">
            Early Warning System<br />Risiko Dropout
          </h1>
          <p className="text-blue-50 text-base leading-relaxed max-w-sm">
            Sistem prediksi berbasis AWEL-PSO untuk mendeteksi mahasiswa vokasi berisiko dropout dan mendukung keputusan intervensi dini.
          </p>
        </div>

        <div className="relative z-10 grid grid-cols-3 gap-4">
          {[
            { label: 'Mahasiswa Terpantau', value: liveCount || '—' },
            { label: 'Akurasi Model', value: modelAcc || '—' },
            { label: 'Program Studi', value: prodiCount || '—' },
          ].map((stat) => (
            <div key={`stat-${stat.label}`} className="bg-white/15 rounded-xl p-4 border border-white/20">
              <p className="text-2xl font-700 text-white font-tabular">{stat.value}</p>
              <p className="text-xs text-blue-100 mt-1">{stat.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Right panel */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-md">
          {/* Mobile logo */}
          <div className="flex items-center gap-3 mb-8 lg:hidden">
            <AppLogo size={40} />
            <div>
              <p className="font-700 text-foreground">AWEL-PSO</p>
              <p className="text-xs text-muted-foreground">Dropout Prediction System</p>
            </div>
          </div>

          <div className="mb-8">
            <h2 className="text-2xl font-700 text-foreground mb-1">Masuk ke Sistem</h2>
            <p className="text-muted-foreground text-sm">AWEL-PSO Early Warning System — Politeknik Negeri</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
            {/* Role selector */}
            <div>
              <label className="block text-sm font-600 text-foreground mb-1.5">
                Role Pengguna
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['Admin', 'Dosen Wali', 'Program Studi', 'Mahasiswa'] as Role[]).map((role) => (
                  <button
                    key={`role-${role}`}
                    type="button"
                    onClick={() => {
                      setValue('role', role);
                      clearErrors('email');
                    }}
                    className={`py-2 px-3 rounded-lg border text-xs font-600 transition-all duration-150 ${
                      selectedRole === role
                        ? 'border-[#1e40af] bg-[rgba(30,64,175,0.08)] text-[#1e40af]' :'border-border bg-card text-muted-foreground hover:border-[#1e40af]/40 hover:text-foreground'
                    }`}
                  >
                    {role}
                  </button>
                ))}
              </div>
            </div>

            {/* Email / NIM */}
            <div>
              <label htmlFor="email" className="block text-sm font-600 text-foreground mb-1.5">
                {selectedRole === 'Mahasiswa' ? 'NIM atau Email Institusi' : 'Email Institusi'}
              </label>
              <div className="relative">
                <Icon name="EnvelopeIcon" size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  id="email"
                  type={selectedRole === 'Mahasiswa' ? 'text' : 'email'}
                  autoComplete="username"
                  placeholder={selectedRole === 'Mahasiswa' ? '2023310001 atau nama@politeknik.ac.id' : 'nama@politeknik.ac.id'}
                  className={`w-full pl-9 pr-4 py-2.5 rounded-lg border bg-input text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-all ${
                    errors.email ? 'border-accent' : 'border-border'
                  }`}
                  {...register('email', {
                    validate: (val) => {
                      const v = (val || '').trim();
                      const currentRole = getValues('role');
                      if (!v) {
                        return currentRole === 'Mahasiswa'
                          ? 'NIM atau email wajib diisi'
                          : 'Email wajib diisi';
                      }
                      if (currentRole === 'Mahasiswa') {
                        return /^\d{5,20}$/.test(v) || /\S+@\S+\.\S+/.test(v)
                          ? true
                          : 'Masukkan NIM atau email yang valid';
                      }
                      return /\S+@\S+\.\S+/.test(v) ? true : 'Format email tidak valid';
                    },
                  })}
                />
              </div>
              {errors.email && (
                <p className="text-xs text-accent mt-1">{errors.email.message}</p>
              )}
              {selectedRole === 'Mahasiswa' && (
                <p className="text-[11px] text-muted-foreground mt-1">
                  Mahasiswa dapat login menggunakan NIM sebagai username.
                </p>
              )}
            </div>

            {/* Password */}
            <div>
              <label htmlFor="password" className="block text-sm font-600 text-foreground mb-1.5">
                Password
              </label>
              <div className="relative">
                <Icon name="LockClosedIcon" size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Masukkan password"
                  className={`w-full pl-9 pr-10 py-2.5 rounded-lg border bg-input text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-all ${
                    errors.password ? 'border-accent' : 'border-border'
                  }`}
                  {...register('password', {
                    required: 'Password wajib diisi',
                    minLength: { value: 6, message: 'Password minimal 6 karakter' },
                  })}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(p => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  <Icon name={showPassword ? 'EyeSlashIcon' : 'EyeIcon'} size={16} />
                </button>
              </div>
              {errors.password && (
                <p className="text-xs text-accent mt-1">{errors.password.message}</p>
              )}
            </div>

            {/* Remember me */}
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" className="rounded border-border accent-primary" />
                <span className="text-sm text-muted-foreground">Ingat saya</span>
              </label>
              <button type="button" className="text-sm text-[#1e40af] hover:underline font-500">
                Lupa password?
              </button>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-[#1e40af] text-white rounded-lg font-600 text-sm hover:bg-[#173a8f] transition-all duration-150 active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed disabled:active:scale-100"
              style={{ minHeight: '44px' }}
            >
              {isLoading ? (
                <>
                  <Icon name="ArrowPathIcon" size={16} className="animate-spin text-primary-foreground" />
                  Memverifikasi...
                </>
              ) : (
                <>
                  <Icon name="ArrowRightOnRectangleIcon" size={16} className="text-primary-foreground" />
                  Masuk ke Sistem
                </>
              )}
            </button>
          </form>

          <p className="text-center text-xs text-muted-foreground mt-6">
            © 2026 AWEL-PSO Dropout Prediction System · Politeknik Negeri
          </p>
        </div>
      </div>
    </div>
  );
}
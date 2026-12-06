'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import Icon from '@/components/ui/AppIcon';
import Modal from '@/components/ui/Modal';
import { useAuth } from '@/contexts/AuthContext';

interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: 'Admin' | 'Dosen Wali' | 'Program Studi' | 'Mahasiswa';
  student_nim?: string | null;
  program_studi?: string | null;
  is_active: boolean;
  created_at?: string;
}

const ROLES = ['Admin', 'Dosen Wali', 'Program Studi', 'Mahasiswa'] as const;

export default function UserManagementContent() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<UserProfile | null>(null);
  const [form, setForm] = useState({ email: '', full_name: '', role: 'Dosen Wali' as UserProfile['role'], password: '', student_nim: '', program_studi: '' });
  const { appUser } = useAuth();
  const [prodiList, setProdiList] = useState<{ code: number; name: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<UserProfile | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleDeleteUser = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/db/users/${deleteTarget.id}`, { method: 'DELETE' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.error) throw new Error(json.error || 'Gagal menghapus user');
      toast.success(`User ${deleteTarget.email} dihapus`);
      setDeleteTarget(null);
      fetchUsers();
    } catch (err: any) {
      toast.error('Gagal menghapus: ' + (err?.message || 'Error'));
    } finally {
      setDeleting(false);
    }
  };

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/db/users');
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error || 'Gagal memuat user');
      setUsers(json || []);
    } catch (err: any) {
      toast.error('Gagal memuat user: ' + (err?.message || 'Error'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
    fetch('/api/db/ref')
      .then(r => r.json())
      .then(j => {
        if (Array.isArray(j?.prodi)) setProdiList(j.prodi.filter((p: any) => p.is_active));
      })
      .catch(() => {});
  }, [fetchUsers]);

  const openAdd = () => {
    setEditing(null);
    setForm({ email: '', full_name: '', role: 'Dosen Wali', password: '', student_nim: '', program_studi: '' });
    setModalOpen(true);
  };

  const openEdit = (u: UserProfile) => {
    setEditing(u);
    setForm({ email: u.email, full_name: u.full_name, role: u.role, password: '', student_nim: u.student_nim || '', program_studi: u.program_studi || '' });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.email || !form.full_name) {
      toast.error('Email dan nama wajib diisi');
      return;
    }
    if (form.role === 'Mahasiswa' && !form.student_nim) {
      toast.error('Role Mahasiswa wajib ditautkan ke NIM');
      return;
    }
    if (!editing && (!form.password || form.password.length < 6)) {
      toast.error('Password minimal 6 karakter');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        const res = await fetch(`/api/db/users/${editing.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            full_name: form.full_name,
            role: form.role,
            student_nim: form.role === 'Mahasiswa' ? form.student_nim : null,
            program_studi: form.role === 'Program Studi' ? (form.program_studi || null) : null,
            ...(form.password ? { password: form.password } : {}),
          }),
        });
        const json = await res.json();
        if (!res.ok || json.error) throw new Error(json.error || 'Gagal menyimpan');
        toast.success('User diperbarui');
      } else {
        const res = await fetch('/api/db/users', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: form.email,
            full_name: form.full_name,
            role: form.role,
            password: form.password,
            student_nim: form.role === 'Mahasiswa' ? form.student_nim : null,
            program_studi: form.role === 'Program Studi' ? (form.program_studi || null) : null,
          }),
        });
        const json = await res.json();
        if (!res.ok || json.error) throw new Error(json.error || 'Gagal menyimpan');
        toast.success('User ditambahkan');
      }
      setModalOpen(false);
      fetchUsers();
    } catch (err: any) {
      toast.error('Gagal menyimpan: ' + (err?.message || 'Error'));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (u: UserProfile) => {
    try {
      const res = await fetch(`/api/db/users/${u.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: !u.is_active }),
      });
      const json = await res.json();
      if (!res.ok || json.error) throw new Error(json.error || 'Gagal');
      toast.success(`User ${u.is_active ? 'dinonaktifkan' : 'diaktifkan'}`);
      fetchUsers();
    } catch (err: any) {
      toast.error('Gagal mengubah status: ' + (err?.message || 'Error'));
    }
  };

  const filtered = users.filter(u =>
    !search ||
    u.email.toLowerCase().includes(search.toLowerCase()) ||
    u.full_name.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-muted-foreground">Memuat data user...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-slide-up">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-700 text-foreground">Manajemen User</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {users.length} pengguna terdaftar · kelola role Admin / Dosen Wali / Program Studi / Mahasiswa
          </p>
        </div>
        <button
          onClick={openAdd}
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-600 hover:bg-primary/90 transition-all active:scale-95 shadow-sm"
        >
          <Icon name="PlusIcon" size={16} className="text-primary-foreground" />
          <span>Tambah User</span>
        </button>
      </div>

      <div className="bg-card rounded-xl border border-border shadow-card p-4">
        <div className="relative max-w-sm">
          <Icon name="MagnifyingGlassIcon" size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Cari email atau nama..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-lg border border-border bg-input text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all"
          />
        </div>
      </div>

      <div className="bg-card rounded-xl border border-border shadow-card overflow-hidden">
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-sm min-w-[720px]">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                {['Nama', 'Email', 'Role', 'Status', 'Aksi'].map(h => (
                  <th key={h} className="py-3 px-4 text-left text-xs font-600 uppercase tracking-wider text-muted-foreground">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-16 text-center">
                    <Icon name="UserIcon" size={40} className="text-muted-foreground mx-auto mb-3" />
                    <p className="text-sm font-600 text-foreground">Belum ada user</p>
                  </td>
                </tr>
              ) : (
                filtered.map((u, idx) => (
                  <tr key={u.id} className={`border-b border-border ${idx % 2 === 0 ? 'bg-card' : 'bg-muted/10'} hover:bg-primary/5`}>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                          <span className="text-xs font-700 text-primary">{u.full_name.charAt(0)}</span>
                        </div>
                        <span className="font-600 text-foreground">{u.full_name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-muted-foreground text-xs">{u.email}</td>
                    <td className="py-3 px-4">
                      <span className="inline-block px-2.5 py-1 rounded-full text-xs font-700 bg-primary/10 text-primary border border-primary/20">
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-700 border ${u.is_active ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20' : 'bg-muted text-muted-foreground border-border'}`}>
                        {u.is_active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1">
                        <button onClick={() => openEdit(u)} title="Edit" className="p-1.5 rounded-lg hover:bg-primary/10 transition-colors">
                          <Icon name="PencilIcon" size={15} className="text-primary" />
                        </button>
                        <button onClick={() => toggleActive(u)} title={u.is_active ? 'Nonaktifkan' : 'Aktifkan'} className="p-1.5 rounded-lg hover:bg-muted/60 transition-colors">
                          <Icon name={u.is_active ? 'EyeSlashIcon' : 'EyeIcon'} size={15} className="text-muted-foreground" />
                        </button>
                        {appUser?.id !== u.id && (
                          <button onClick={() => setDeleteTarget(u)} title="Hapus User" className="p-1.5 rounded-lg hover:bg-rose-500/10 transition-colors">
                            <Icon name="TrashIcon" size={15} className="text-rose-600" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit User' : 'Tambah User'} size="sm">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-600 text-foreground mb-1.5">Email</label>
            <input
              type="email"
              value={form.email}
              disabled={!!editing}
              onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
              placeholder="nama@politeknik.ac.id"
              className="w-full px-3 py-2 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
            />
          </div>
          <div>
            <label className="block text-sm font-600 text-foreground mb-1.5">Nama Lengkap</label>
            <input
              type="text"
              value={form.full_name}
              onChange={e => setForm(f => ({ ...f, full_name: e.target.value }))}
              placeholder="Nama lengkap"
              className="w-full px-3 py-2 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <div>
            <label className="block text-sm font-600 text-foreground mb-1.5">Role</label>
            <div className="grid grid-cols-2 gap-2">
              {ROLES.map(r => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setForm(f => ({ ...f, role: r }))}
                  className={`py-2 px-2 rounded-lg border text-xs font-600 transition-all ${form.role === r ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:text-foreground'}`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
          {form.role === 'Mahasiswa' && (
            <div>
              <label className="block text-sm font-600 text-foreground mb-1.5">NIM Tertaut *</label>
              <p className="text-xs text-muted-foreground mb-2">Akun ini hanya bisa melihat data NIM tersebut</p>
              <input
                type="text"
                inputMode="numeric"
                maxLength={10}
                value={form.student_nim}
                onChange={e => setForm(f => ({ ...f, student_nim: e.target.value.replace(/\D/g, '').slice(0, 10) }))}
                placeholder="10 digit NIM, contoh: 2023310001"
                className="w-full px-3 py-2 rounded-lg border border-border bg-input text-foreground text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          )}
          {form.role === 'Program Studi' && (
            <div>
              <label className="block text-sm font-600 text-foreground mb-1.5">Program Studi Tertaut</label>
              <p className="text-xs text-muted-foreground mb-2">Kosongkan bila boleh mengakses semua prodi</p>
              <select
                value={form.program_studi}
                onChange={e => setForm(f => ({ ...f, program_studi: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">Semua Program Studi</option>
                {prodiList.map(p => (
                  <option key={p.code} value={p.name}>{p.name}</option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-sm font-600 text-foreground mb-1.5">
              Password {editing && <span className="font-normal text-muted-foreground">(kosongkan bila tidak diubah)</span>}
            </label>
            <input
              type="password"
              value={form.password || ''}
              onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
              placeholder={editing ? 'Password baru (opsional)' : 'Minimal 6 karakter'}
              autoComplete="new-password"
              className="w-full px-3 py-2 rounded-lg border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <div className="flex items-center justify-end gap-2">
            <button onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg border border-border text-sm font-600 text-foreground hover:bg-muted/60">
              Batal
            </button>
            <button onClick={handleSave} disabled={saving} className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-600 hover:bg-primary/90 disabled:opacity-50">
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={!!deleteTarget} onClose={() => setDeleteTarget(null)} title="Hapus Pengguna" size="sm">
        <div className="space-y-4">
          <div className="flex items-start gap-3 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20">
            <Icon name="ExclamationTriangleIcon" size={18} className="text-rose-600 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-foreground">
              Yakin ingin menghapus akun <strong>{deleteTarget?.full_name}</strong> ({deleteTarget?.email})? Tindakan ini tidak dapat dibatalkan.
            </p>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button onClick={() => setDeleteTarget(null)} className="px-4 py-2 rounded-lg border border-border text-sm font-600 text-foreground hover:bg-muted/60">
              Batal
            </button>
            <button onClick={handleDeleteUser} disabled={deleting} className="px-4 py-2 rounded-lg bg-rose-600 text-white text-sm font-600 hover:bg-rose-700 disabled:opacity-50">
              {deleting ? 'Menghapus...' : 'Ya, Hapus'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

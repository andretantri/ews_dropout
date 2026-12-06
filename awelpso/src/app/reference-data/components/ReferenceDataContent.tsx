'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import Icon from '@/components/ui/AppIcon';
import Modal from '@/components/ui/Modal';
import { refreshReferenceCache } from '@/lib/studentService';
import { useAuth } from '@/contexts/AuthContext';
import { hasPermission } from '@/lib/rbac';

async function refApi(method: string, body?: unknown) {
  const res = await fetch('/api/db/ref', {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  if (!res.ok || json.error) throw new Error(json.error || 'Gagal');
  return json;
}

type TabId = 'prodi' | 'intervensi' | 'rekomendasi' | 'pengaturan';

interface Prodi { code: number; name: string; is_active: boolean; }
interface InterventionType { id: string; nama: string; deskripsi: string; is_active: boolean; }
interface Recommendation { risk_level: string; title: string; actions: string[]; }
interface Setting { key: string; value: any; description: string; }

export default function ReferenceDataContent() {
  const { appUser } = useAuth();
  const canEditSystem = hasPermission(appUser?.role, 'ref:write_system');
  const canEditClinical = hasPermission(appUser?.role, 'ref:write_clinical');
  const [activeTab, setActiveTab] = useState<TabId>('prodi');
  const [loading, setLoading] = useState(true);

  const [prodi, setProdi] = useState<Prodi[]>([]);
  const [types, setTypes] = useState<InterventionType[]>([]);
  const [recs, setRecs] = useState<Recommendation[]>([]);
  const [settings, setSettings] = useState<Setting[]>([]);

  const [modal, setModal] = useState<null | 'prodi' | 'type' | 'rec' | 'setting'>(null);
  const [editingProdi, setEditingProdi] = useState<Prodi | null>(null);
  const [editingType, setEditingType] = useState<InterventionType | null>(null);
  const [editingRec, setEditingRec] = useState<Recommendation | null>(null);
  const [editingSetting, setEditingSetting] = useState<Setting | null>(null);
  const [form, setForm] = useState<any>({});
  const [saving, setSaving] = useState(false);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const json = await refApi('GET');
      setProdi(json.prodi || []);
      setTypes(json.types || []);
      setRecs(json.recommendations || []);
      setSettings(json.settings || []);
    } catch (err: any) {
      toast.error('Gagal memuat referensi: ' + (err?.message || 'Error'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const afterMutation = () => {
    refreshReferenceCache();
    setModal(null);
    fetchAll();
  };

  const saveProdi = async () => {
    if (!form.name) return toast.error('Nama prodi wajib diisi');
    setSaving(true);
    try {
      if (editingProdi) {
        await refApi('PATCH', {
          table: 'ref_prodi', key: editingProdi.code,
          data: { name: form.name, is_active: form.is_active ?? true },
        });
      } else {
        const code = Number(form.code);
        if (!code) return toast.error('Kode prodi wajib angka');
        await refApi('POST', { table: 'ref_prodi', data: { code, name: form.name } });
      }
      toast.success('Prodi disimpan');
      afterMutation();
    } catch (err: any) {
      toast.error('Gagal menyimpan: ' + (err?.message || 'Error'));
    } finally {
      setSaving(false);
    }
  };

  const saveType = async () => {
    if (!form.nama) return toast.error('Nama jenis wajib diisi');
    setSaving(true);
    try {
      if (editingType) {
        await refApi('PATCH', {
          table: 'ref_intervention_types', key: editingType.id,
          data: {
            nama: form.nama, deskripsi: form.deskripsi || '',
            is_active: form.is_active ?? true,
          },
        });
      } else {
        await refApi('POST', {
          table: 'ref_intervention_types',
          data: { nama: form.nama, deskripsi: form.deskripsi || '' },
        });
      }
      toast.success('Jenis intervensi disimpan');
      afterMutation();
    } catch (err: any) {
      toast.error('Gagal menyimpan: ' + (err?.message || 'Error'));
    } finally {
      setSaving(false);
    }
  };

  const saveRec = async () => {
    setSaving(true);
    try {
      const actions = String(form.actionsText || '').split('\n').map(s => s.trim()).filter(Boolean);
      await refApi('PATCH', {
        table: 'ref_recommendations', key: editingRec!.risk_level,
        data: { title: form.title || '', actions },
      });
      toast.success('Rekomendasi disimpan');
      afterMutation();
    } catch (err: any) {
      toast.error('Gagal menyimpan: ' + (err?.message || 'Error'));
    } finally {
      setSaving(false);
    }
  };

  const saveSetting = async () => {
    setSaving(true);
    try {
      let value: any;
      try {
        value = JSON.parse(form.valueText);
      } catch {
        return toast.error('Value harus JSON valid, mis. {"high": 70, "medium": 40}');
      }
      await refApi('PATCH', { table: 'app_settings', key: editingSetting!.key, data: { value } });
      toast.success('Pengaturan disimpan');
      afterMutation();
    } catch (err: any) {
      toast.error('Gagal menyimpan: ' + (err?.message || 'Error'));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (table: string, _idCol: string, id: any, current: boolean) => {
    try {
      await refApi('PATCH', { table, key: id, data: { is_active: !current } });
      toast.success('Status diperbarui');
      afterMutation();
    } catch (err: any) {
      toast.error('Gagal: ' + (err?.message || 'Error'));
    }
  };

  const tabs: { id: TabId; label: string; icon: string }[] = [
    { id: 'prodi', label: 'Program Studi', icon: 'AcademicCapIcon' },
    { id: 'intervensi', label: 'Jenis Intervensi', icon: 'ClipboardDocumentCheckIcon' },
    { id: 'rekomendasi', label: 'Rekomendasi Risiko', icon: 'ExclamationTriangleIcon' },
    ...(canEditSystem ? [{ id: 'pengaturan' as TabId, label: 'Pengaturan', icon: 'Cog6ToothIcon' }] : []),
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-muted-foreground">Memuat data referensi...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-slide-up">
      <div>
        <h1 className="text-2xl font-700 text-foreground">Referensi Data</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Kelola master data dari menu — tanpa ubah kode. Perubahan langsung dipakai form intervensi & tampilan.
        </p>
      </div>

      <div className="flex items-center gap-1 bg-muted/30 rounded-xl p-1 border border-border w-fit flex-wrap">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-600 transition-all ${
              activeTab === tab.id
                ? 'bg-card text-foreground shadow-sm border border-border'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Icon name={tab.icon as Parameters<typeof Icon>[0]['name']} size={15} />
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'prodi' && (
        <div className="bg-card rounded-xl border border-border shadow-card overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <p className="text-sm font-600 text-foreground">{prodi.length} program studi</p>
            {canEditSystem && (
              <button onClick={() => { setEditingProdi(null); setForm({ code: '', name: '' }); setModal('prodi'); }} className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-600 hover:bg-primary/90">
                <Icon name="PlusIcon" size={14} className="text-primary-foreground" /> Tambah Prodi
              </button>
            )}
          </div>
          <table className="w-full text-sm">
            <thead><tr className="border-b border-border bg-muted/30">
              {['Kode', 'Nama Program Studi', 'Status', ...(canEditSystem ? ['Aksi'] : [])].map(h => (
                <th key={h} className="py-3 px-4 text-left text-xs font-600 uppercase tracking-wider text-muted-foreground">{h}</th>
              ))}
            </tr></thead>
            <tbody>
              {prodi.map(p => (
                <tr key={p.code} className="border-b border-border hover:bg-primary/5">
                  <td className="py-3 px-4 font-mono font-600">{p.code}</td>
                  <td className="py-3 px-4 font-600 text-foreground">{p.name}</td>
                  <td className="py-3 px-4">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-700 border ${p.is_active ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20' : 'bg-muted text-muted-foreground border-border'}`}>
                      {p.is_active ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </td>
                  {canEditSystem && (
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1">
                        <button onClick={() => { setEditingProdi(p); setForm({ name: p.name, is_active: p.is_active }); setModal('prodi'); }} className="p-1.5 rounded-lg hover:bg-primary/10"><Icon name="PencilIcon" size={15} className="text-primary" /></button>
                        <button onClick={() => toggleActive('ref_prodi', 'code', p.code, p.is_active)} className="p-1.5 rounded-lg hover:bg-muted/60"><Icon name={p.is_active ? 'EyeSlashIcon' : 'EyeIcon'} size={15} className="text-muted-foreground" /></button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'intervensi' && (
        <div className="bg-card rounded-xl border border-border shadow-card overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <p className="text-sm font-600 text-foreground">{types.length} jenis intervensi</p>
            {canEditClinical && (
              <button onClick={() => { setEditingType(null); setForm({ nama: '', deskripsi: '' }); setModal('type'); }} className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-600 hover:bg-primary/90">
                <Icon name="PlusIcon" size={14} className="text-primary-foreground" /> Tambah Jenis
              </button>
            )}
          </div>
          <table className="w-full text-sm">
            <thead><tr className="border-b border-border bg-muted/30">
              {['Nama', 'Deskripsi', 'Status', ...(canEditClinical ? ['Aksi'] : [])].map(h => (
                <th key={h} className="py-3 px-4 text-left text-xs font-600 uppercase tracking-wider text-muted-foreground">{h}</th>
              ))}
            </tr></thead>
            <tbody>
              {types.map(t => (
                <tr key={t.id} className="border-b border-border hover:bg-primary/5">
                  <td className="py-3 px-4 font-600 text-foreground">{t.nama}</td>
                  <td className="py-3 px-4 text-muted-foreground text-xs max-w-[320px] truncate">{t.deskripsi || '—'}</td>
                  <td className="py-3 px-4">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-700 border ${t.is_active ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20' : 'bg-muted text-muted-foreground border-border'}`}>
                      {t.is_active ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </td>
                  {canEditClinical && (
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1">
                        <button onClick={() => { setEditingType(t); setForm({ nama: t.nama, deskripsi: t.deskripsi, is_active: t.is_active }); setModal('type'); }} className="p-1.5 rounded-lg hover:bg-primary/10"><Icon name="PencilIcon" size={15} className="text-primary" /></button>
                        <button onClick={() => toggleActive('ref_intervention_types', 'id', t.id, t.is_active)} className="p-1.5 rounded-lg hover:bg-muted/60"><Icon name={t.is_active ? 'EyeSlashIcon' : 'EyeIcon'} size={15} className="text-muted-foreground" /></button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'rekomendasi' && (
        <div className="space-y-3">
          {recs.map(r => (
            <div key={r.risk_level} className="p-5 rounded-xl bg-card border border-border shadow-card">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div>
                  <span className="inline-block px-2.5 py-1 rounded-full text-xs font-700 bg-primary/10 text-primary border border-primary/20 mb-2">{r.risk_level}</span>
                  <h3 className="text-sm font-700 text-foreground">{r.title}</h3>
                </div>
                {canEditClinical && (
                  <button onClick={() => { setEditingRec(r); setForm({ title: r.title, actionsText: (r.actions || []).join('\n') }); setModal('rec'); }} className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border text-xs font-600 hover:bg-muted/60">
                    <Icon name="PencilIcon" size={14} className="text-primary" /> Edit
                  </button>
                )}
              </div>
              <ul className="mt-3 space-y-1.5">
                {(r.actions || []).map((a, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                    <Icon name="CheckCircleIcon" size={15} className="text-emerald-500 flex-shrink-0 mt-0.5" />
                    {a}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'pengaturan' && canEditSystem && (
        <div className="space-y-3">
          {settings.map(s => (
            <div key={s.key} className="p-5 rounded-xl bg-card border border-border shadow-card">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="flex-1 min-w-0">
                  <p className="font-mono text-sm font-700 text-foreground">{s.key}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{s.description}</p>
                  <pre className="mt-2 p-3 rounded-lg bg-muted/40 border border-border text-xs font-mono overflow-x-auto">{JSON.stringify(s.value, null, 2)}</pre>
                </div>
                <button onClick={() => { setEditingSetting(s); setForm({ valueText: JSON.stringify(s.value, null, 2) }); setModal('setting'); }} className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border text-xs font-600 hover:bg-muted/60 flex-shrink-0">
                  <Icon name="PencilIcon" size={14} className="text-primary" /> Edit
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={modal === 'prodi'} onClose={() => setModal(null)} title={editingProdi ? 'Edit Prodi' : 'Tambah Prodi'} size="sm">
        <div className="space-y-4">
          {!editingProdi && (
            <div>
              <label className="block text-sm font-600 text-foreground mb-1.5">Kode (angka)</label>
              <input type="number" value={form.code || ''} onChange={e => setForm((f: any) => ({ ...f, code: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-border bg-input text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
            </div>
          )}
          <div>
            <label className="block text-sm font-600 text-foreground mb-1.5">Nama Program Studi</label>
            <input type="text" value={form.name || ''} onChange={e => setForm((f: any) => ({ ...f, name: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-border bg-input text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setModal(null)} className="px-4 py-2 rounded-lg border border-border text-sm font-600 hover:bg-muted/60">Batal</button>
            <button onClick={saveProdi} disabled={saving} className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-600 hover:bg-primary/90 disabled:opacity-50">{saving ? 'Menyimpan...' : 'Simpan'}</button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={modal === 'type'} onClose={() => setModal(null)} title={editingType ? 'Edit Jenis Intervensi' : 'Tambah Jenis Intervensi'} size="sm">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-600 text-foreground mb-1.5">Nama</label>
            <input type="text" value={form.nama || ''} onChange={e => setForm((f: any) => ({ ...f, nama: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-border bg-input text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
          </div>
          <div>
            <label className="block text-sm font-600 text-foreground mb-1.5">Deskripsi</label>
            <textarea value={form.deskripsi || ''} onChange={e => setForm((f: any) => ({ ...f, deskripsi: e.target.value }))} rows={3} className="w-full px-3 py-2 rounded-lg border border-border bg-input text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setModal(null)} className="px-4 py-2 rounded-lg border border-border text-sm font-600 hover:bg-muted/60">Batal</button>
            <button onClick={saveType} disabled={saving} className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-600 hover:bg-primary/90 disabled:opacity-50">{saving ? 'Menyimpan...' : 'Simpan'}</button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={modal === 'rec'} onClose={() => setModal(null)} title={`Rekomendasi — ${editingRec?.risk_level}`} size="md">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-600 text-foreground mb-1.5">Judul</label>
            <input type="text" value={form.title || ''} onChange={e => setForm((f: any) => ({ ...f, title: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-border bg-input text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
          </div>
          <div>
            <label className="block text-sm font-600 text-foreground mb-1.5">Aksi (satu baris = satu rekomendasi)</label>
            <textarea value={form.actionsText || ''} onChange={e => setForm((f: any) => ({ ...f, actionsText: e.target.value }))} rows={7} className="w-full px-3 py-2 rounded-lg border border-border bg-input text-sm focus:outline-none focus:ring-2 focus:ring-ring" />
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setModal(null)} className="px-4 py-2 rounded-lg border border-border text-sm font-600 hover:bg-muted/60">Batal</button>
            <button onClick={saveRec} disabled={saving} className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-600 hover:bg-primary/90 disabled:opacity-50">{saving ? 'Menyimpan...' : 'Simpan'}</button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={modal === 'setting'} onClose={() => setModal(null)} title={`Pengaturan — ${editingSetting?.key}`} size="md">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-600 text-foreground mb-1.5">Value (JSON)</label>
            <textarea value={form.valueText || ''} onChange={e => setForm((f: any) => ({ ...f, valueText: e.target.value }))} rows={6} className="w-full px-3 py-2 rounded-lg border border-border bg-input text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring" />
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setModal(null)} className="px-4 py-2 rounded-lg border border-border text-sm font-600 hover:bg-muted/60">Batal</button>
            <button onClick={saveSetting} disabled={saving} className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-600 hover:bg-primary/90 disabled:opacity-50">{saving ? 'Menyimpan...' : 'Simpan'}</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

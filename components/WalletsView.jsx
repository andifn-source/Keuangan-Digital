'use client';

import { useState } from 'react';
import { Plus, ArrowLeftRight, Pencil, Trash2, Wallet, Loader2 } from 'lucide-react';
import { formatIDR } from '@/lib/format';

export default function WalletsView({ data, onSaveWallet, onDeleteWallet, onTransfer }) {
  const { wallets } = data;
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [nama, setNama] = useState('');
  const [jenis, setJenis] = useState('Rekening Bank');
  const [saldoAwal, setSaldoAwal] = useState('0');
  const [warna, setWarna] = useState('#10b981');
  const [aktif, setAktif] = useState(true);
  const [saving, setSaving] = useState(false);

  function openNew() {
    setEditing(null);
    setNama('');
    setJenis('Rekening Bank');
    setSaldoAwal('0');
    setWarna('#10b981');
    setAktif(true);
    setFormOpen(true);
  }

  function openEdit(w) {
    setEditing(w);
    setNama(w.nama);
    setJenis(w.jenis);
    setSaldoAwal(String(w.saldo_awal || 0));
    setWarna(w.warna || '#10b981');
    setAktif(w.aktif);
    setFormOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveWallet({
        id: editing?.id,
        nama: nama.trim(),
        jenis,
        saldo_awal: Number(saldoAwal) || 0,
        warna,
        aktif,
      });
      setFormOpen(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Manajemen Dompet</h2>
          <p className="text-xs text-slate-500">Saldo dihitung otomatis dari saldo awal + seluruh transaksi.</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={onTransfer}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold"
          >
            <ArrowLeftRight className="w-4 h-4" /> Transfer
          </button>
          <button
            onClick={openNew}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand hover:bg-brand-accent text-white text-sm font-semibold shadow-sm"
          >
            <Plus className="w-4 h-4" /> Tambah Dompet
          </button>
        </div>
      </div>

      {formOpen && (
        <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
          <h3 className="text-sm font-bold">{editing ? 'Ubah Dompet' : 'Dompet Baru'}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Nama Dompet</label>
              <input
                type="text"
                required
                placeholder="Contoh: BCA Utama"
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Jenis</label>
              <select value={jenis} onChange={(e) => setJenis(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
                <option value="Rekening Bank">Rekening Bank</option>
                <option value="E-Wallet">E-Wallet</option>
                <option value="Tunai">Tunai</option>
                <option value="Lainnya">Lainnya</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Saldo Awal (Rp)</label>
              <input
                type="number"
                value={saldoAwal}
                onChange={(e) => setSaldoAwal(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Warna Kartu</label>
              <div className="flex items-center gap-2">
                <input type="color" value={warna} onChange={(e) => setWarna(e.target.value)} className="h-9 w-12 rounded cursor-pointer border-0" />
                <label className="flex items-center gap-1.5 text-xs">
                  <input type="checkbox" checked={aktif} onChange={(e) => setAktif(e.target.checked)} />
                  Aktif
                </label>
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold">
              Batal
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-brand text-white text-xs font-semibold flex items-center gap-1.5">
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Simpan
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {wallets.map((w) => (
          <div
            key={w.id}
            className={`bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm ${
              !w.aktif ? 'opacity-60' : ''
            }`}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-sm"
                  style={{ backgroundColor: w.warna || '#10b981' }}
                >
                  <Wallet className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white">{w.nama}</h3>
                  <p className="text-xs text-slate-500">{w.jenis} {!w.aktif && '• Nonaktif'}</p>
                </div>
              </div>
              <div className="flex gap-1">
                <button onClick={() => openEdit(w)} className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-slate-800">
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    if (window.confirm('Hapus / nonaktifkan dompet ini?')) onDeleteWallet(w.id);
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-end justify-between">
              <div>
                <p className="text-[11px] text-slate-400">Saldo Saat Ini</p>
                <p className="text-xl font-bold text-slate-900 dark:text-white">{formatIDR(w.saldo)}</p>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-slate-400">Saldo Awal</p>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">{formatIDR(w.saldo_awal)}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

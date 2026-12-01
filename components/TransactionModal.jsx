'use client';

import { useState, useEffect } from 'react';
import { X, Loader2 } from 'lucide-react';
import { todayYMD } from '@/lib/format';

export default function TransactionModal({
  open,
  onClose,
  onSave,
  wallets,
  categories,
  savingsGoals,
  initialType = 'Pengeluaran',
  editingTx = null,
}) {
  const activeWallets = wallets.filter((w) => w.aktif);
  const [jenis, setJenis] = useState(initialType);
  const [tanggal, setTanggal] = useState(todayYMD());
  const [dompetId, setDompetId] = useState('');
  const [dompetTujuanId, setDompetTujuanId] = useState('');
  const [kategoriId, setKategoriId] = useState('');
  const [goalId, setGoalId] = useState('');
  const [jumlah, setJumlah] = useState('');
  const [catatan, setCatatan] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingTx) {
      setJenis(editingTx.jenis);
      setTanggal(editingTx.tanggal);
      setDompetId(editingTx.dompet_id || '');
      setDompetTujuanId(editingTx.dompet_tujuan_id || '');
      setKategoriId(editingTx.kategori_id || '');
      setGoalId(editingTx.goal_id || '');
      setJumlah(String(editingTx.jumlah || ''));
      setCatatan(editingTx.catatan || '');
    } else {
      setJenis(initialType);
      setTanggal(todayYMD());
      setDompetId(activeWallets[0]?.id || '');
      setDompetTujuanId(activeWallets[1]?.id || '');
      const matchingCats = categories.filter((c) => c.aktif && c.jenis === (initialType === 'Pemasukan' ? 'Pemasukan' : 'Pengeluaran'));
      setKategoriId(matchingCats[0]?.id || '');
      setGoalId(savingsGoals.find((g) => g.status === 'Aktif')?.id || '');
      setJumlah('');
      setCatatan('');
    }
  }, [open, editingTx, initialType]);

  if (!open) return null;

  const filteredCategories = categories.filter(
    (c) => c.aktif && c.jenis === (jenis === 'Pemasukan' ? 'Pemasukan' : 'Pengeluaran')
  );

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    const num = Number(jumlah);
    if (!num || num <= 0) {
      setError('Jumlah harus berupa angka lebih dari 0.');
      return;
    }
    if (!dompetId) {
      setError('Pilih dompet terlebih dahulu.');
      return;
    }
    if (jenis === 'Transfer' && (!dompetTujuanId || dompetTujuanId === dompetId)) {
      setError('Dompet tujuan harus dipilih dan berbeda dari dompet asal.');
      return;
    }
    if ((jenis === 'Pemasukan' || jenis === 'Pengeluaran') && !kategoriId) {
      setError('Pilih kategori terlebih dahulu.');
      return;
    }
    if (jenis === 'Setoran Tabungan' && !goalId) {
      setError('Pilih target tabungan terlebih dahulu.');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          id: editingTx?.id,
          tanggal,
          jenis,
          dompet_id: dompetId,
          dompet_tujuan_id: jenis === 'Transfer' ? dompetTujuanId : '',
          kategori_id: jenis === 'Pemasukan' || jenis === 'Pengeluaran' ? kategoriId : '',
          goal_id: jenis === 'Setoran Tabungan' ? goalId : '',
          jumlah: num,
          catatan: catatan.trim(),
        },
        Boolean(editingTx)
      );
      onClose();
    } catch (err) {
      setError(err.message || 'Gagal menyimpan transaksi.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {editingTx ? 'Ubah Transaksi' : 'Catat Transaksi Baru'}
          </h2>
          <button onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          {/* Jenis Transaksi */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {['Pengeluaran', 'Pemasukan', 'Transfer', 'Setoran Tabungan'].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setJenis(t);
                  if (t === 'Pemasukan' || t === 'Pengeluaran') {
                    const nextCat = categories.find((c) => c.aktif && c.jenis === t);
                    if (nextCat) setKategoriId(nextCat.id);
                  }
                }}
                className={`py-2 px-2.5 rounded-xl text-xs font-semibold border transition ${
                  jenis === t
                    ? 'bg-brand text-white border-brand shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                }`}
              >
                {t === 'Setoran Tabungan' ? 'Tabungan' : t}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Tanggal</label>
              <input
                type="date"
                required
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Jumlah (Rp)</label>
              <input
                type="number"
                required
                min="1"
                step="any"
                placeholder="Contoh: 50000"
                value={jumlah}
                onChange={(e) => setJumlah(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {jenis === 'Transfer' ? 'Dompet Asal' : 'Dompet'}
            </label>
            <select
              required
              value={dompetId}
              onChange={(e) => setDompetId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            >
              <option value="">-- Pilih Dompet --</option>
              {activeWallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.nama} ({w.jenis})
                </option>
              ))}
            </select>
          </div>

          {jenis === 'Transfer' && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Dompet Tujuan</label>
              <select
                required
                value={dompetTujuanId}
                onChange={(e) => setDompetTujuanId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              >
                <option value="">-- Pilih Dompet Tujuan --</option>
                {activeWallets
                  .filter((w) => w.id !== dompetId)
                  .map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.nama} ({w.jenis})
                    </option>
                  ))}
              </select>
            </div>
          )}

          {(jenis === 'Pemasukan' || jenis === 'Pengeluaran') && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Kategori</label>
              <select
                required
                value={kategoriId}
                onChange={(e) => setKategoriId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              >
                <option value="">-- Pilih Kategori --</option>
                {filteredCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nama}
                  </option>
                ))}
              </select>
            </div>
          )}

          {jenis === 'Setoran Tabungan' && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Target Tabungan</label>
              <select
                required
                value={goalId}
                onChange={(e) => setGoalId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              >
                <option value="">-- Pilih Target Tabungan --</option>
                {savingsGoals
                  .filter((g) => g.status !== 'Dibatalkan')
                  .map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.nama}
                    </option>
                  ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">Catatan</label>
            <input
              type="text"
              placeholder="Contoh: Belanja sayur mingguan"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-brand hover:bg-brand-accent text-white text-sm font-semibold shadow-sm flex items-center gap-2 disabled:opacity-60"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {editingTx ? 'Simpan Perubahan' : 'Simpan Transaksi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

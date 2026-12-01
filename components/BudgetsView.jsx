'use client';

import { useState, useMemo } from 'react';
import { Plus, Copy, Trash2, Loader2, AlertTriangle } from 'lucide-react';
import { formatIDR, formatMonthID, currentYM } from '@/lib/format';

export default function BudgetsView({ data, onSaveBudget, onDeleteBudget, onCopyPrev }) {
  const { budgets, categories, transactions, settings } = data;
  const [selectedMonth, setSelectedMonth] = useState(currentYM());
  const [kategoriId, setKategoriId] = useState('');
  const [nominal, setNominal] = useState('');
  const [ambang, setAmbang] = useState(settings?.ambang_budget_default || '80');
  const [saving, setSaving] = useState(false);

  const expenseCategories = categories.filter((c) => c.aktif && c.jenis === 'Pengeluaran');
  const catMap = useMemo(() => {
    const m = {};
    categories.forEach((c) => { m[c.id] = c; });
    return m;
  }, [categories]);

  const spentMap = useMemo(() => {
    const m = {};
    transactions.forEach((t) => {
      if (t.jenis === 'Pengeluaran' && String(t.tanggal).startsWith(selectedMonth)) {
        m[t.kategori_id] = (m[t.kategori_id] || 0) + (Number(t.jumlah) || 0);
      }
    });
    return m;
  }, [transactions, selectedMonth]);

  const monthBudgets = useMemo(() => {
    return budgets
      .filter((b) => b.bulan === selectedMonth)
      .map((b) => {
        const spent = spentMap[b.kategori_id] || 0;
        const pct = b.nominal_anggaran > 0 ? Math.round((spent / b.nominal_anggaran) * 100) : 0;
        return { ...b, spent, pct, kategori: catMap[b.kategori_id]?.nama || 'Kategori' };
      })
      .sort((a, b) => b.pct - a.pct);
  }, [budgets, selectedMonth, spentMap, catMap]);

  const totalLimit = monthBudgets.reduce((s, b) => s + b.nominal_anggaran, 0);
  const totalSpent = monthBudgets.reduce((s, b) => s + b.spent, 0);
  const totalPct = totalLimit > 0 ? Math.round((totalSpent / totalLimit) * 100) : 0;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!kategoriId || !Number(nominal)) return;
    setSaving(true);
    try {
      await onSaveBudget({
        bulan: selectedMonth,
        kategori_id: kategoriId,
        nominal_anggaran: Number(nominal),
        ambang_peringatan: Number(ambang) || 80,
      });
      setKategoriId('');
      setNominal('');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Anggaran Bulanan</h2>
          <p className="text-xs text-slate-500">Periode: {formatMonthID(selectedMonth)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          />
          <button
            onClick={() => onCopyPrev(selectedMonth)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-700"
          >
            <Copy className="w-3.5 h-3.5" /> Salin dari Bulan Lalu
          </button>
        </div>
      </div>

      {/* Ringkasan Total Budget */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
        <div className="flex items-center justify-between text-sm mb-2">
          <span className="font-semibold text-slate-700 dark:text-slate-300">Total Realisasi Anggaran ({formatMonthID(selectedMonth)})</span>
          <span className="font-bold text-slate-900 dark:text-white">{totalPct}%</span>
        </div>
        <div className="w-full h-3 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${
              totalPct >= 100 ? 'bg-rose-500' : totalPct >= 80 ? 'bg-amber-500' : 'bg-emerald-500'
            }`}
            style={{ width: `${Math.min(100, totalPct)}%` }}
          />
        </div>
        <div className="flex justify-between text-xs text-slate-500 mt-2">
          <span>Terpakai: <strong className="text-slate-800 dark:text-slate-200">{formatIDR(totalSpent)}</strong></span>
          <span>Total Anggaran: <strong className="text-slate-800 dark:text-slate-200">{formatIDR(totalLimit)}</strong></span>
        </div>
      </div>

      {/* Form Tambah / Update Anggaran */}
      <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
        <h3 className="text-sm font-bold mb-3">Atur Anggaran Kategori</h3>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <select
            required
            value={kategoriId}
            onChange={(e) => setKategoriId(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          >
            <option value="">-- Pilih Kategori --</option>
            {expenseCategories.map((c) => (
              <option key={c.id} value={c.id}>{c.nama}</option>
            ))}
          </select>
          <input
            type="number"
            required
            min="1"
            placeholder="Nominal Anggaran (Rp)"
            value={nominal}
            onChange={(e) => setNominal(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          />
          <input
            type="number"
            min="10"
            max="100"
            placeholder="Ambang Peringatan (%)"
            value={ambang}
            onChange={(e) => setAmbang(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
          />
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-brand hover:bg-brand-accent text-white text-sm font-semibold"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Simpan Anggaran
          </button>
        </div>
      </form>

      {/* Daftar Progres Per Kategori */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {monthBudgets.length === 0 ? (
          <div className="md:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-400">
            Belum ada anggaran untuk {formatMonthID(selectedMonth)}. Tambahkan di atas atau salin dari bulan lalu.
          </div>
        ) : (
          monthBudgets.map((b) => {
            const isOver = b.pct >= 100;
            const isWarn = !isOver && b.pct >= b.ambang_peringatan;
            const barClass = isOver ? 'bg-rose-500' : isWarn ? 'bg-amber-500' : 'bg-emerald-500';
            const sisa = b.nominal_anggaran - b.spent;
            return (
              <div key={b.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      {b.kategori}
                      {(isOver || isWarn) && (
                        <AlertTriangle className={`w-4 h-4 ${isOver ? 'text-rose-500' : 'text-amber-500'}`} />
                      )}
                    </h4>
                    <p className="text-xs text-slate-500">Ambang peringatan: {b.ambang_peringatan}%</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                        isOver
                          ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                          : isWarn
                          ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                          : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                      }`}
                    >
                      {b.pct}%
                    </span>
                    <button
                      onClick={() => { if (window.confirm('Hapus anggaran ini?')) onDeleteBudget(b.id); }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="w-full h-2.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full ${barClass}`} style={{ width: `${Math.min(100, b.pct)}%` }} />
                </div>
                <div className="flex justify-between text-xs mt-2.5 text-slate-500">
                  <span>Terpakai: <strong className="text-slate-800 dark:text-slate-200">{formatIDR(b.spent)}</strong></span>
                  <span>
                    {sisa >= 0 ? 'Sisa: ' : 'Lebih: '}
                    <strong className={sisa >= 0 ? 'text-emerald-600' : 'text-rose-600'}>{formatIDR(Math.abs(sisa))}</strong>
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

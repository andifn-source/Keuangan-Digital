'use client';

import { useState } from 'react';
import { Plus, PiggyBank, Trash2, CheckCircle2, Loader2, ArrowUpCircle } from 'lucide-react';
import { formatIDR, formatDateID } from '@/lib/format';

export default function SavingsView({ data, onSaveGoal, onDeleteGoal, onDeposit }) {
  const { savingsGoals, transactions } = data;
  const [formOpen, setFormOpen] = useState(false);
  const [nama, setNama] = useState('');
  const [target, setTarget] = useState('');
  const [tenggat, setTenggat] = useState('');
  const [catatan, setCatatan] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveGoal({
        nama: nama.trim(),
        target_nominal: Number(target),
        tenggat,
        catatan: catatan.trim(),
        status: 'Aktif',
      });
      setNama('');
      setTarget('');
      setTenggat('');
      setCatatan('');
      setFormOpen(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Target Tabungan</h2>
          <p className="text-xs text-slate-500">Setoran tabungan otomatis mengurangi saldo dompet dan menandai Tercapai saat target terpenuhi.</p>
        </div>
        <button
          onClick={() => setFormOpen(!formOpen)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand hover:bg-brand-accent text-white text-sm font-semibold shadow-sm"
        >
          <Plus className="w-4 h-4" /> Buat Target Baru
        </button>
      </div>

      {formOpen && (
        <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
          <h3 className="text-sm font-bold">Target Tabungan Baru</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              placeholder="Nama Target (mis. Dana Darurat)"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
            <input
              type="number"
              required
              min="1"
              placeholder="Target Nominal (Rp)"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
            <input
              type="date"
              value={tenggat}
              onChange={(e) => setTenggat(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
            <input
              type="text"
              placeholder="Catatan (opsional)"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold">
              Batal
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-brand text-white text-xs font-semibold flex items-center gap-1.5">
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Simpan Target
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {savingsGoals.length === 0 ? (
          <div className="md:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-400">
            Belum ada target tabungan. Klik &quot;Buat Target Baru&quot; untuk mulai menabung.
          </div>
        ) : (
          savingsGoals.map((g) => {
            const pct = g.target_nominal > 0 ? Math.min(100, Math.round((g.terkumpul / g.target_nominal) * 100)) : 0;
            const sisa = Math.max(0, g.target_nominal - g.terkumpul);
            const deposits = transactions.filter((t) => t.jenis === 'Setoran Tabungan' && t.goal_id === g.id);

            return (
              <div key={g.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 flex items-center justify-center">
                        <PiggyBank className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                          {g.nama}
                          {g.status === 'Tercapai' && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                        </h3>
                        <p className="text-xs text-slate-500">
                          {g.tenggat ? `Tenggat: ${formatDateID(g.tenggat)}` : 'Tanpa tenggat'} • {g.status}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => { if (window.confirm('Hapus target tabungan ini?')) onDeleteGoal(g.id); }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="mt-4">
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="font-semibold text-emerald-600">{formatIDR(g.terkumpul)} ({pct}%)</span>
                      <span className="text-slate-500">Target: {formatIDR(g.target_nominal)}</span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1.5">
                      {sisa > 0 ? `Kurang ${formatIDR(sisa)} lagi` : 'Target sudah tercapai!'}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-xs text-slate-400">{deposits.length} riwayat setoran</span>
                  <button
                    onClick={onDeposit}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-100"
                  >
                    <ArrowUpCircle className="w-3.5 h-3.5" /> Catat Setoran
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

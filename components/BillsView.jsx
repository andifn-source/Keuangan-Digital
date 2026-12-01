'use client';

import { useState } from 'react';
import { Plus, CheckCircle, Trash2, Bell, AlertTriangle, Loader2, Send } from 'lucide-react';
import { formatIDR, formatDateID, todayYMD } from '@/lib/format';

export default function BillsView({ data, onSaveBill, onDeleteBill, onPayBill, onTestReminders }) {
  const { bills, wallets, categories } = data;
  const activeWallets = wallets.filter((w) => w.aktif);
  const expenseCats = categories.filter((c) => c.aktif && c.jenis === 'Pengeluaran');

  const [formOpen, setFormOpen] = useState(false);
  const [payingBill, setPayingBill] = useState(null);
  const [payNominal, setPayNominal] = useState('');
  const [payWalletId, setPayWalletId] = useState('');
  const [payDate, setPayDate] = useState(todayYMD());
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    nama: '',
    nominal: '',
    kategori_id: expenseCats[0]?.id || '',
    dompet_id: activeWallets[0]?.id || '',
    tanggal_jatuh_tempo_berikutnya: todayYMD(),
    pola_ulang: 'Bulanan',
    interval_hari: '30',
    pengingat_hari_sebelum: '7,3,1,0',
    kanal: 'Keduanya',
    penerima: 'Keduanya',
    catatan: '',
  });

  async function handleCreate(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveBill({
        ...form,
        nominal: Number(form.nominal) || 0,
        interval_hari: Number(form.interval_hari) || 30,
        aktif: true,
      });
      setFormOpen(false);
      setForm({ ...form, nama: '', nominal: '', catatan: '' });
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmPay(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await onPayBill({
        bill_id: payingBill.id,
        nominal_bayar: Number(payNominal),
        dompet_id: payWalletId,
        tanggal_bayar: payDate,
        kategori_id: payingBill.kategori_id,
      });
      setPayingBill(null);
    } finally {
      setSaving(false);
    }
  }

  const badgeStyle = (status) => {
    if (status === 'Terlambat') return 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300';
    if (status === 'Jatuh Tempo Hari Ini') return 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300';
    if (status === 'Lunas') return 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400';
    return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Tagihan &amp; Pengingat Otomatis</h2>
          <p className="text-xs text-slate-500">Pengingat dikirim harian lewat Email &amp; WhatsApp (Fonnte) sesuai jadwal H-N.</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={onTestReminders}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
          >
            <Send className="w-3.5 h-3.5" /> Jalankan Cek Pengingat
          </button>
          <button
            onClick={() => setFormOpen(!formOpen)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand hover:bg-brand-accent text-white text-sm font-semibold shadow-sm"
          >
            <Plus className="w-4 h-4" /> Tambah Tagihan
          </button>
        </div>
      </div>

      {formOpen && (
        <form onSubmit={handleCreate} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
          <h3 className="text-sm font-bold">Tagihan Custom Baru</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input
              type="text"
              required
              placeholder="Nama Tagihan (mis. SPP Sekolah Anak)"
              value={form.nama}
              onChange={(e) => setForm({ ...form, nama: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
            <input
              type="number"
              placeholder="Perkiraan Nominal (Rp)"
              value={form.nominal}
              onChange={(e) => setForm({ ...form, nominal: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
            <input
              type="date"
              required
              value={form.tanggal_jatuh_tempo_berikutnya}
              onChange={(e) => setForm({ ...form, tanggal_jatuh_tempo_berikutnya: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
            <select
              value={form.pola_ulang}
              onChange={(e) => setForm({ ...form, pola_ulang: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            >
              <option value="Bulanan">Bulanan</option>
              <option value="Tahunan">Tahunan</option>
              <option value="Mingguan">Mingguan</option>
              <option value="Sekali">Sekali</option>
              <option value="Custom Setiap N Hari">Custom Setiap N Hari</option>
            </select>
            {form.pola_ulang === 'Custom Setiap N Hari' && (
              <input
                type="number"
                min="1"
                placeholder="Interval Hari"
                value={form.interval_hari}
                onChange={(e) => setForm({ ...form, interval_hari: e.target.value })}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            )}
            <input
              type="text"
              placeholder="Pengingat H- (mis. 7,3,1,0)"
              value={form.pengingat_hari_sebelum}
              onChange={(e) => setForm({ ...form, pengingat_hari_sebelum: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
            <select
              value={form.kanal}
              onChange={(e) => setForm({ ...form, kanal: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            >
              <option value="Keduanya">Email &amp; WhatsApp</option>
              <option value="Email">Email saja</option>
              <option value="WhatsApp">WhatsApp saja</option>
            </select>
            <select
              value={form.penerima}
              onChange={(e) => setForm({ ...form, penerima: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            >
              <option value="Keduanya">Suami &amp; Istri</option>
              <option value="Suami">Suami saja</option>
              <option value="Istri">Istri saja</option>
            </select>
            <select
              value={form.dompet_id}
              onChange={(e) => setForm({ ...form, dompet_id: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            >
              <option value="">-- Dompet Default --</option>
              {activeWallets.map((w) => <option key={w.id} value={w.id}>{w.nama}</option>)}
            </select>
            <select
              value={form.kategori_id}
              onChange={(e) => setForm({ ...form, kategori_id: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            >
              <option value="">-- Kategori --</option>
              {expenseCats.map((c) => <option key={c.id} value={c.id}>{c.nama}</option>)}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold">
              Batal
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-brand text-white text-xs font-semibold flex items-center gap-1.5">
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Simpan Tagihan
            </button>
          </div>
        </form>
      )}

      {/* Modal Tandai Dibayar */}
      {payingBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <form onSubmit={handleConfirmPay} className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4">
            <h3 className="text-base font-bold">Tandai Dibayar: {payingBill.nama}</h3>
            <p className="text-xs text-slate-500">
              Otomatis mencatat transaksi Pengeluaran dan memajukan jatuh tempo ke periode berikutnya.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Nominal Bayar (Rp)</label>
              <input
                type="number"
                required
                min="1"
                value={payNominal}
                onChange={(e) => setPayNominal(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Bayar Dari Dompet</label>
              <select
                required
                value={payWalletId}
                onChange={(e) => setPayWalletId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              >
                {activeWallets.map((w) => <option key={w.id} value={w.id}>{w.nama}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Tanggal Bayar</label>
              <input
                type="date"
                required
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setPayingBill(null)} className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold">
                Batal
              </button>
              <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-brand text-white text-xs font-semibold flex items-center gap-1.5">
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Konfirmasi Bayar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Daftar Tagihan */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {bills.length === 0 ? (
          <div className="md:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-400">
            Belum ada tagihan rutin. Tambahkan tagihan seperti SPP sekolah, listrik, pajak, atau cicilan.
          </div>
        ) : (
          bills.map((b) => (
            <div
              key={b.id}
              className={`bg-white dark:bg-slate-900 rounded-2xl border p-5 shadow-sm flex flex-col justify-between space-y-4 ${
                b.status === 'Terlambat'
                  ? 'border-rose-300 dark:border-rose-800'
                  : 'border-slate-200/80 dark:border-slate-800'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      {b.status === 'Terlambat' && <AlertTriangle className="w-4 h-4 text-rose-500" />}
                      {b.nama}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Jatuh tempo: <strong>{formatDateID(b.tanggal_jatuh_tempo_berikutnya)}</strong> • {b.pola_ulang}
                    </p>
                  </div>
                  <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full shrink-0 ${badgeStyle(b.status)}`}>
                    {b.status}
                  </span>
                </div>

                <p className="text-xl font-bold text-slate-900 dark:text-white mt-3">{formatIDR(b.nominal)}</p>
                <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                  <Bell className="w-3.5 h-3.5" />
                  Pengingat H-{b.pengingat_hari_sebelum} • {b.kanal} • {b.penerima}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <button
                  onClick={() => { if (window.confirm('Hapus tagihan ini?')) onDeleteBill(b.id); }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                {b.status !== 'Lunas' && (
                  <button
                    onClick={() => {
                      setPayingBill(b);
                      setPayNominal(String(b.nominal || ''));
                      setPayWalletId(b.dompet_id || activeWallets[0]?.id || '');
                      setPayDate(todayYMD());
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-brand hover:bg-brand-accent text-white text-xs font-semibold"
                  >
                    <CheckCircle className="w-3.5 h-3.5" /> Tandai Dibayar
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

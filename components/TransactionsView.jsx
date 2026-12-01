'use client';

import { useState, useMemo } from 'react';
import { Plus, Search, Pencil, Trash2, Filter } from 'lucide-react';
import { formatIDR, formatDateID } from '@/lib/format';

export default function TransactionsView({
  data,
  onAdd,
  onEdit,
  onDelete,
  globalSearch,
}) {
  const { transactions, wallets, categories, users } = data;
  const [search, setSearch] = useState('');
  const [jenis, setJenis] = useState('');
  const [walletId, setWalletId] = useState('');
  const [catId, setCatId] = useState('');
  const [recorder, setRecorder] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const catMap = useMemo(() => {
    const m = {};
    categories.forEach((c) => { m[c.id] = c; });
    return m;
  }, [categories]);

  const walletMap = useMemo(() => {
    const m = {};
    wallets.forEach((w) => { m[w.id] = w; });
    return m;
  }, [wallets]);

  const filtered = useMemo(() => {
    const q = (search || globalSearch || '').trim().toLowerCase();
    return transactions.filter((t) => {
      if (jenis && t.jenis !== jenis) return false;
      if (walletId && t.dompet_id !== walletId && t.dompet_tujuan_id !== walletId) return false;
      if (catId && t.kategori_id !== catId) return false;
      if (recorder && t.dicatat_oleh !== recorder) return false;
      if (startDate && t.tanggal < startDate) return false;
      if (endDate && t.tanggal > endDate) return false;
      if (q) {
        const cName = (catMap[t.kategori_id]?.nama || '').toLowerCase();
        const wName = (walletMap[t.dompet_id]?.nama || '').toLowerCase();
        if (
          !(t.catatan || '').toLowerCase().includes(q) &&
          !cName.includes(q) &&
          !wName.includes(q) &&
          !(t.dicatat_oleh || '').toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [transactions, search, globalSearch, jenis, walletId, catId, recorder, startDate, endDate, catMap, walletMap]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Daftar Transaksi</h2>
          <p className="text-xs text-slate-500">Menampilkan {filtered.length} transaksi</p>
        </div>
        <button
          onClick={() => onAdd('Pengeluaran')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand hover:bg-brand-accent text-white text-sm font-semibold shadow-sm"
        >
          <Plus className="w-4 h-4" /> Catat Transaksi
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
          <Filter className="w-3.5 h-3.5" /> Filter Transaksi
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari catatan / kategori..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
            />
          </div>
          <select value={jenis} onChange={(e) => setJenis(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs">
            <option value="">Semua Jenis</option>
            <option value="Pengeluaran">Pengeluaran</option>
            <option value="Pemasukan">Pemasukan</option>
            <option value="Transfer">Transfer</option>
            <option value="Setoran Tabungan">Setoran Tabungan</option>
          </select>
          <select value={walletId} onChange={(e) => setWalletId(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs">
            <option value="">Semua Dompet</option>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>{w.nama}</option>
            ))}
          </select>
          <select value={catId} onChange={(e) => setCatId(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs">
            <option value="">Semua Kategori</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.nama} ({c.jenis})</option>
            ))}
          </select>
          <select value={recorder} onChange={(e) => setRecorder(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs">
            <option value="">Semua Pencatat</option>
            {users.map((u) => (
              <option key={u.id} value={u.nama}>{u.nama}</option>
            ))}
          </select>
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs" />
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs" />
          <button
            onClick={() => { setSearch(''); setJenis(''); setWalletId(''); setCatId(''); setRecorder(''); setStartDate(''); setEndDate(''); }}
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Reset Filter
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Tanggal</th>
                <th className="py-3 px-4">Kategori / Jenis</th>
                <th className="py-3 px-4">Dompet</th>
                <th className="py-3 px-4">Catatan</th>
                <th className="py-3 px-4">Pencatat</th>
                <th className="py-3 px-4 text-right">Jumlah</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    Tidak ada transaksi yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                filtered.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-600 dark:text-slate-300">
                      {formatDateID(t.tanggal)}
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: catMap[t.kategori_id]?.warna || '#0ea5e9' }}
                        />
                        {catMap[t.kategori_id]?.nama || t.jenis}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300">
                      {walletMap[t.dompet_id]?.nama || '-'}
                      {t.jenis === 'Transfer' && t.dompet_tujuan_id ? ` → ${walletMap[t.dompet_tujuan_id]?.nama || ''}` : ''}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 max-w-xs truncate">
                      {t.catatan || '-'}
                    </td>
                    <td className="py-3 px-4">
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {t.dicatat_oleh}
                      </span>
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-bold whitespace-nowrap ${
                        t.jenis === 'Pemasukan'
                          ? 'text-emerald-600'
                          : t.jenis === 'Pengeluaran'
                          ? 'text-rose-600'
                          : 'text-sky-600'
                      }`}
                    >
                      {t.jenis === 'Pemasukan' ? '+' : t.jenis === 'Pengeluaran' ? '-' : ''}
                      {formatIDR(t.jumlah)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        onClick={() => onEdit(t)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-800"
                        title="Ubah"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          if (window.confirm('Hapus transaksi ini? (Tercatat di Audit Log)')) {
                            onDelete(t.id);
                          }
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 ml-1"
                        title="Hapus"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

'use client';

import { useState, useMemo } from 'react';
import { FileSpreadsheet, Printer } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import * as XLSX from 'xlsx';
import { formatIDR, formatShortIDR, formatDateID, todayYMD, currentYM } from '@/lib/format';

export default function ReportsView({ data }) {
  const { transactions, wallets, categories, users, settings } = data;
  const [mode, setMode] = useState('bulanan'); // bulanan | tahunan | custom
  const [month, setMonth] = useState(currentYM());
  const [year, setYear] = useState(currentYM().slice(0, 4));
  const [customStart, setCustomStart] = useState(`${currentYM()}-01`);
  const [customEnd, setCustomEnd] = useState(todayYMD());
  const [walletId, setWalletId] = useState('');
  const [catId, setCatId] = useState('');
  const [recorder, setRecorder] = useState('');

  const { startDate, endDate, periodLabel } = useMemo(() => {
    if (mode === 'bulanan') {
      const [y, m] = month.split('-').map(Number);
      const lastDay = new Date(y, m, 0).getDate();
      return {
        startDate: `${month}-01`,
        endDate: `${month}-${String(lastDay).padStart(2, '0')}`,
        periodLabel: `Bulanan (${month})`,
      };
    }
    if (mode === 'tahunan') {
      return {
        startDate: `${year}-01-01`,
        endDate: `${year}-12-31`,
        periodLabel: `Tahunan (${year})`,
      };
    }
    return {
      startDate: customStart,
      endDate: customEnd,
      periodLabel: `${formatDateID(customStart)} s/d ${formatDateID(customEnd)}`,
    };
  }, [mode, month, year, customStart, customEnd]);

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
    return transactions.filter((t) => {
      if (t.tanggal < startDate || t.tanggal > endDate) return false;
      if (walletId && t.dompet_id !== walletId && t.dompet_tujuan_id !== walletId) return false;
      if (catId && t.kategori_id !== catId) return false;
      if (recorder && t.dicatat_oleh !== recorder) return false;
      return true;
    });
  }, [transactions, startDate, endDate, walletId, catId, recorder]);

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    let savings = 0;
    const byCat = {};
    const byWallet = {};

    filtered.forEach((t) => {
      const amt = Number(t.jumlah) || 0;
      if (t.jenis === 'Pemasukan') {
        income += amt;
        byWallet[t.dompet_id] = byWallet[t.dompet_id] || { masuk: 0, keluar: 0 };
        byWallet[t.dompet_id].masuk += amt;
      } else if (t.jenis === 'Pengeluaran') {
        expense += amt;
        byCat[t.kategori_id] = (byCat[t.kategori_id] || 0) + amt;
        byWallet[t.dompet_id] = byWallet[t.dompet_id] || { masuk: 0, keluar: 0 };
        byWallet[t.dompet_id].keluar += amt;
      } else if (t.jenis === 'Setoran Tabungan') {
        savings += amt;
      }
    });

    const catList = Object.keys(byCat)
      .map((id) => ({
        id,
        name: catMap[id]?.nama || 'Lainnya',
        color: catMap[id]?.warna || '#10b981',
        value: byCat[id],
      }))
      .sort((a, b) => b.value - a.value);

    const walletList = Object.keys(byWallet).map((id) => ({
      id,
      name: walletMap[id]?.nama || 'Dompet',
      masuk: byWallet[id].masuk,
      keluar: byWallet[id].keluar,
    }));

    return { income, expense, savings, net: income - expense, catList, walletList };
  }, [filtered, catMap, walletMap]);

  function handleExportExcel() {
    const wb = XLSX.utils.book_new();
    const summaryRows = [
      ['Laporan Keuangan', settings?.nama_aplikasi || 'Keuangan Digital'],
      ['Periode', periodLabel],
      ['Total Pemasukan', summary.income],
      ['Total Pengeluaran', summary.expense],
      ['Setoran Tabungan', summary.savings],
      ['Selisih Bersih', summary.net],
    ];
    const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Ringkasan');

    const txRows = filtered.map((t) => ({
      Tanggal: t.tanggal,
      Jenis: t.jenis,
      Kategori: catMap[t.kategori_id]?.nama || '-',
      Dompet: walletMap[t.dompet_id]?.nama || '-',
      Jumlah: t.jumlah,
      Catatan: t.catatan,
      Dicatat_Oleh: t.dicatat_oleh,
    }));
    const wsTx = XLSX.utils.json_to_sheet(txRows);
    XLSX.utils.book_append_sheet(wb, wsTx, 'Transaksi');

    XLSX.writeFile(wb, `Laporan_${startDate}_sd_${endDate}.xlsx`);
  }

  return (
    <div className="space-y-5">
      {/* Kop Cetak PDF (tampil saat Print) */}
      <div className="hidden print-only border-b-2 border-slate-800 pb-4 mb-4">
        <div className="flex items-center gap-3">
          {settings?.logo_thumbnail && (
            <img src={settings.logo_thumbnail} alt="Logo" className="w-12 h-12 rounded-lg object-cover" />
          )}
          <div>
            <h1 className="text-xl font-bold">{settings?.nama_aplikasi || 'Keuangan Digital'}</h1>
            <p className="text-xs text-slate-600">Laporan Keuangan • Periode: {periodLabel}</p>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">Laporan &amp; Ekspor</h2>
          <p className="text-xs text-slate-500">Periode: {periodLabel}</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm"
          >
            <FileSpreadsheet className="w-4 h-4" /> Ekspor Excel (.xlsx)
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
          >
            <Printer className="w-4 h-4" /> Cetak / Simpan PDF
          </button>
        </div>
      </div>

      {/* Filter Periode & Atribut */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm space-y-3 no-print">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'bulanan', label: 'Bulanan' },
            { id: 'tahunan', label: 'Tahunan' },
            { id: 'custom', label: 'Rentang Custom' },
          ].map((m) => (
            <button
              key={m.id}
              onClick={() => setMode(m.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition ${
                mode === m.id
                  ? 'bg-brand text-white border-brand'
                  : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {mode === 'bulanan' && (
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs" />
          )}
          {mode === 'tahunan' && (
            <input type="number" min="2020" max="2040" value={year} onChange={(e) => setYear(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs" />
          )}
          {mode === 'custom' && (
            <>
              <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs" />
              <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs" />
            </>
          )}
          <select value={walletId} onChange={(e) => setWalletId(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs">
            <option value="">Semua Dompet</option>
            {wallets.map((w) => <option key={w.id} value={w.id}>{w.nama}</option>)}
          </select>
          <select value={catId} onChange={(e) => setCatId(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs">
            <option value="">Semua Kategori</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.nama}</option>)}
          </select>
          <select value={recorder} onChange={(e) => setRecorder(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs">
            <option value="">Semua Pencatat</option>
            {users.map((u) => <option key={u.id} value={u.nama}>{u.nama}</option>)}
          </select>
        </div>
      </div>

      {/* Ringkasan Angka */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500">Total Pemasukan</p>
          <p className="text-lg font-bold text-emerald-600 mt-1">{formatIDR(summary.income)}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500">Total Pengeluaran</p>
          <p className="text-lg font-bold text-rose-600 mt-1">{formatIDR(summary.expense)}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500">Setoran Tabungan</p>
          <p className="text-lg font-bold text-sky-600 mt-1">{formatIDR(summary.savings)}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
          <p className="text-xs text-slate-500">Selisih Bersih</p>
          <p className={`text-lg font-bold mt-1 ${summary.net >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
            {formatIDR(summary.net)}
          </p>
        </div>
      </div>

      {/* Grafik Perbandingan & Donat */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="text-sm font-bold mb-3">Pemasukan vs Pengeluaran</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={[
                  { name: 'Pemasukan', nilai: summary.income },
                  { name: 'Pengeluaran', nilai: summary.expense },
                  { name: 'Tabungan', nilai: summary.savings },
                ]}
              >
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tickFormatter={(v) => formatShortIDR(v)} tick={{ fontSize: 11 }} width={70} />
                <Tooltip formatter={(val) => formatIDR(val)} />
                <Bar dataKey="nilai" fill="#10b981" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="text-sm font-bold mb-3">Rincian Pengeluaran per Kategori</h3>
          {summary.catList.length === 0 ? (
            <p className="text-sm text-slate-400 py-16 text-center">Tidak ada pengeluaran pada periode ini.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={summary.catList} dataKey="value" nameKey="name" innerRadius={38} outerRadius={68}>
                      {summary.catList.map((c) => <Cell key={c.id} fill={c.color} />)}
                    </Pie>
                    <Tooltip formatter={(val) => formatIDR(val)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {summary.catList.map((c) => (
                  <div key={c.id} className="flex justify-between text-xs">
                    <span className="flex items-center gap-1.5 truncate">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                      {c.name}
                    </span>
                    <span className="font-semibold">{formatIDR(c.value)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Tabel Transaksi Periode Terpilih */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center">
          <h3 className="text-sm font-bold">Daftar Transaksi ({filtered.length})</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase">
                <th className="py-2.5 px-4">Tanggal</th>
                <th className="py-2.5 px-4">Jenis</th>
                <th className="py-2.5 px-4">Kategori</th>
                <th className="py-2.5 px-4">Dompet</th>
                <th className="py-2.5 px-4">Catatan</th>
                <th className="py-2.5 px-4">Pencatat</th>
                <th className="py-2.5 px-4 text-right">Jumlah</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((t) => (
                <tr key={t.id}>
                  <td className="py-2.5 px-4 whitespace-nowrap">{formatDateID(t.tanggal)}</td>
                  <td className="py-2.5 px-4">{t.jenis}</td>
                  <td className="py-2.5 px-4">{catMap[t.kategori_id]?.nama || '-'}</td>
                  <td className="py-2.5 px-4">{walletMap[t.dompet_id]?.nama || '-'}</td>
                  <td className="py-2.5 px-4">{t.catatan || '-'}</td>
                  <td className="py-2.5 px-4">{t.dicatat_oleh}</td>
                  <td className="py-2.5 px-4 text-right font-semibold">{formatIDR(t.jumlah)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

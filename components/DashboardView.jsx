'use client';

import { useMemo } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  Receipt,
  TrendingUp,
  TrendingDown,
  Wallet,
  Clock,
  AlertTriangle,
} from 'lucide-react';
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
import { formatIDR, formatShortIDR, formatDateID, currentYM } from '@/lib/format';

export default function DashboardView({
  data,
  onQuickAdd,
  onNavigate,
  searchQuery,
}) {
  const { wallets, categories, transactions, budgets, bills } = data;
  const activeWallets = wallets.filter((w) => w.aktif);
  const ym = currentYM();
  const year = ym.slice(0, 4);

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

  const totalBalance = activeWallets.reduce((acc, w) => acc + (Number(w.saldo) || 0), 0);

  // Ringkasan bulan ini & bulan lalu
  const { monthIncome, monthExpense, prevNet, monthlySeries, expenseByCategory } = useMemo(() => {
    const [y, m] = ym.split('-').map(Number);
    const prevDate = new Date(y, m - 2, 1);
    const prevYm = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

    let inc = 0;
    let exp = 0;
    let pInc = 0;
    let pExp = 0;

    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const barData = months.map((label, idx) => ({
      bulan: label,
      key: `${year}-${String(idx + 1).padStart(2, '0')}`,
      Pemasukan: 0,
      Pengeluaran: 0,
    }));

    const catTotals = {};

    transactions.forEach((t) => {
      const txYm = String(t.tanggal || '').slice(0, 7);
      const amt = Number(t.jumlah) || 0;

      if (txYm === ym) {
        if (t.jenis === 'Pemasukan') inc += amt;
        else if (t.jenis === 'Pengeluaran') {
          exp += amt;
          catTotals[t.kategori_id] = (catTotals[t.kategori_id] || 0) + amt;
        }
      } else if (txYm === prevYm) {
        if (t.jenis === 'Pemasukan') pInc += amt;
        else if (t.jenis === 'Pengeluaran') pExp += amt;
      }

      if (String(t.tanggal || '').startsWith(year)) {
        const mIdx = parseInt(String(t.tanggal).slice(5, 7), 10) - 1;
        if (mIdx >= 0 && mIdx < 12) {
          if (t.jenis === 'Pemasukan') barData[mIdx].Pemasukan += amt;
          else if (t.jenis === 'Pengeluaran') barData[mIdx].Pengeluaran += amt;
        }
      }
    });

    const donut = Object.keys(catTotals)
      .map((cid) => ({
        id: cid,
        name: catMap[cid]?.nama || 'Lainnya',
        color: catMap[cid]?.warna || '#10b981',
        value: catTotals[cid],
      }))
      .sort((a, b) => b.value - a.value);

    return {
      monthIncome: inc,
      monthExpense: exp,
      prevNet: pInc - pExp,
      monthlySeries: barData,
      expenseByCategory: donut,
    };
  }, [transactions, ym, year, catMap]);

  const monthNet = monthIncome - monthExpense;
  const diffFromPrev = monthNet - prevNet;

  // Progres budget bulan ini
  const monthBudgets = useMemo(() => {
    const spentMap = {};
    transactions.forEach((t) => {
      if (t.jenis === 'Pengeluaran' && String(t.tanggal).startsWith(ym)) {
        spentMap[t.kategori_id] = (spentMap[t.kategori_id] || 0) + (Number(t.jumlah) || 0);
      }
    });
    return budgets
      .filter((b) => b.bulan === ym)
      .map((b) => {
        const spent = spentMap[b.kategori_id] || 0;
        const pct = b.nominal_anggaran > 0 ? Math.round((spent / b.nominal_anggaran) * 100) : 0;
        return {
          ...b,
          kategori: catMap[b.kategori_id]?.nama || 'Kategori',
          spent,
          pct,
        };
      })
      .sort((a, b) => b.pct - a.pct);
  }, [budgets, transactions, ym, catMap]);

  const totalBudgetLimit = monthBudgets.reduce((s, b) => s + b.nominal_anggaran, 0);
  const totalBudgetSpent = monthBudgets.reduce((s, b) => s + b.spent, 0);
  const overallBudgetPct = totalBudgetLimit > 0 ? Math.round((totalBudgetSpent / totalBudgetLimit) * 100) : 0;

  // Tagihan mendatang & terlambat
  const upcomingBills = useMemo(() => {
    return bills
      .filter((b) => b.aktif && b.status !== 'Lunas')
      .sort((a, b) => a.sisa_hari - b.sisa_hari)
      .slice(0, 5);
  }, [bills]);

  // Aktivitas terbaru (mendukung pencarian global)
  const recentTxs = useMemo(() => {
    const q = (searchQuery || '').trim().toLowerCase();
    return transactions
      .filter((t) => {
        if (!q) return true;
        const catName = (catMap[t.kategori_id]?.nama || '').toLowerCase();
        const wName = (walletMap[t.dompet_id]?.nama || '').toLowerCase();
        return (
          (t.catatan || '').toLowerCase().includes(q) ||
          catName.includes(q) ||
          wName.includes(q) ||
          (t.dicatat_oleh || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 6);
  }, [transactions, searchQuery, catMap, walletMap]);

  return (
    <div className="space-y-6">
      {/* Row 1: Total Saldo + Ringkasan Bulan Berjalan */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white p-6 shadow-lg flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-emerald-100">Total Saldo Seluruh Dompet Aktif</span>
              <span className="text-xs px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-sm">
                {activeWallets.length} Dompet Aktif
              </span>
            </div>
            <p className="text-3xl sm:text-4xl font-bold mt-2 tracking-tight">{formatIDR(totalBalance)}</p>
            <p className="text-xs text-emerald-100 mt-2 flex items-center gap-1.5">
              {diffFromPrev >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
              Arus kas bulan ini {diffFromPrev >= 0 ? 'lebih baik' : 'lebih rendah'} {formatIDR(Math.abs(diffFromPrev))} dibanding bulan lalu
            </p>
          </div>

          {/* Tombol Aksi Cepat (PRD F2 AC7) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-6">
            <button
              onClick={() => onQuickAdd('Pemasukan')}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold transition"
            >
              <ArrowDownLeft className="w-4 h-4" /> Pemasukan
            </button>
            <button
              onClick={() => onQuickAdd('Pengeluaran')}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-white text-emerald-700 hover:bg-emerald-50 text-xs font-semibold shadow-sm transition"
            >
              <ArrowUpRight className="w-4 h-4" /> Pengeluaran
            </button>
            <button
              onClick={() => onQuickAdd('Transfer')}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold transition"
            >
              <ArrowLeftRight className="w-4 h-4" /> Transfer
            </button>
            <button
              onClick={() => onNavigate('bills')}
              className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold transition"
            >
              <Receipt className="w-4 h-4" /> Bayar Tagihan
            </button>
          </div>
        </div>

        {/* Ringkasan Bulan Ini */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between space-y-4">
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Ringkasan Bulan Ini</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30">
              <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300">Pemasukan</span>
              <span className="text-sm font-bold text-emerald-700 dark:text-emerald-300">{formatIDR(monthIncome)}</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30">
              <span className="text-xs font-medium text-rose-700 dark:text-rose-300">Pengeluaran</span>
              <span className="text-sm font-bold text-rose-700 dark:text-rose-300">{formatIDR(monthExpense)}</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-100 dark:bg-slate-800">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Selisih Bersih</span>
              <span className={`text-sm font-bold ${monthNet >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                {formatIDR(monthNet)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: Sebaran Dompet */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Sebaran Dompet</h3>
          <button onClick={() => onNavigate('wallets')} className="text-xs font-semibold text-brand hover:underline">
            Kelola Dompet →
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {activeWallets.map((w) => {
            const pct = totalBalance > 0 ? Math.max(0, Math.round((w.saldo / totalBalance) * 100)) : 0;
            return (
              <div
                key={w.id}
                className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full text-white" style={{ backgroundColor: w.warna || '#10b981' }}>
                    {w.jenis}
                  </span>
                  <Wallet className="w-4 h-4 text-slate-400" />
                </div>
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">{w.nama}</p>
                <p className="text-lg font-bold text-slate-900 dark:text-white mt-1">{formatIDR(w.saldo)}</p>
                <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full mt-2.5 overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${Math.min(100, pct)}%`, backgroundColor: w.warna || '#10b981' }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Row 3: Grafik Batang Bulanan & Diagram Donat Pengeluaran */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 mb-4">
            Arus Kas Bulanan ({year})
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlySeries} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                <XAxis dataKey="bulan" tick={{ fontSize: 12 }} />
                <YAxis tickFormatter={(v) => formatShortIDR(v)} tick={{ fontSize: 11 }} width={70} />
                <Tooltip formatter={(val) => formatIDR(val)} />
                <Bar dataKey="Pemasukan" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Pengeluaran" fill="#f43f5e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 mb-4">
            Pengeluaran per Kategori
          </h3>
          {expenseByCategory.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-400">
              Belum ada pengeluaran bulan ini.
            </div>
          ) : (
            <>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={expenseByCategory}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={72}
                      paddingAngle={2}
                    >
                      {expenseByCategory.map((entry) => (
                        <Cell key={entry.id} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val) => formatIDR(val)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5 mt-2 max-h-28 overflow-y-auto">
                {expenseByCategory.slice(0, 5).map((c) => (
                  <div key={c.id} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300 truncate">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
                      {c.name}
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-100">{formatIDR(c.value)}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Row 4: Progres Budget, Tagihan Mendatang, Aktivitas Terbaru */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Budget */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Progres Anggaran</h3>
            <button onClick={() => onNavigate('budgets')} className="text-xs font-semibold text-brand hover:underline">
              Atur →
            </button>
          </div>
          {monthBudgets.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">Belum ada anggaran bulan ini.</p>
          ) : (
            <div className="space-y-3.5">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-600 dark:text-slate-300">Total Terpakai</span>
                <span className="font-bold text-slate-900 dark:text-white">{overallBudgetPct}% ({formatShortIDR(totalBudgetSpent)} / {formatShortIDR(totalBudgetLimit)})</span>
              </div>
              {monthBudgets.slice(0, 4).map((b) => {
                const barColor = b.pct >= 100 ? 'bg-rose-500' : b.pct >= b.ambang_peringatan ? 'bg-amber-500' : 'bg-emerald-500';
                return (
                  <div key={b.id}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium text-slate-700 dark:text-slate-300">{b.kategori}</span>
                      <span className="font-semibold">{b.pct}%</span>
                    </div>
                    <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${barColor}`} style={{ width: `${Math.min(100, b.pct)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Tagihan Mendatang */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Tagihan Mendatang</h3>
            <button onClick={() => onNavigate('bills')} className="text-xs font-semibold text-brand hover:underline">
              Lihat Semua →
            </button>
          </div>
          {upcomingBills.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">Tidak ada tagihan aktif.</p>
          ) : (
            <div className="space-y-2.5">
              {upcomingBills.map((b) => (
                <div
                  key={b.id}
                  className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                    b.status === 'Terlambat'
                      ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900'
                      : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200/70 dark:border-slate-800'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate flex items-center gap-1">
                      {b.status === 'Terlambat' && <AlertTriangle className="w-3.5 h-3.5 text-rose-500 shrink-0" />}
                      {b.nama}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                      <Clock className="w-3 h-3" />
                      {formatDateID(b.tanggal_jatuh_tempo_berikutnya)} •{' '}
                      {b.sisa_hari < 0
                        ? `Terlambat ${Math.abs(b.sisa_hari)} hr`
                        : b.sisa_hari === 0
                        ? 'Hari ini'
                        : `${b.sisa_hari} hr lagi`}
                    </p>
                  </div>
                  <span className="text-xs font-bold text-slate-900 dark:text-white shrink-0">
                    {formatIDR(b.nominal)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Aktivitas Terbaru */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Aktivitas Terbaru</h3>
            <button onClick={() => onNavigate('transactions')} className="text-xs font-semibold text-brand hover:underline">
              Semua →
            </button>
          </div>
          {recentTxs.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">Belum ada transaksi.</p>
          ) : (
            <div className="space-y-2.5">
              {recentTxs.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-2 py-2 border-b border-slate-100 dark:border-slate-800 last:border-0">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {t.catatan || catMap[t.kategori_id]?.nama || t.jenis}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {formatDateID(t.tanggal)} • {walletMap[t.dompet_id]?.nama || '-'} • {t.dicatat_oleh}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-bold shrink-0 ${
                      t.jenis === 'Pemasukan'
                        ? 'text-emerald-600'
                        : t.jenis === 'Pengeluaran'
                        ? 'text-rose-600'
                        : 'text-sky-600'
                    }`}
                  >
                    {t.jenis === 'Pemasukan' ? '+' : t.jenis === 'Pengeluaran' ? '-' : ''}
                    {formatIDR(t.jumlah)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

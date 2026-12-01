'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  ArrowLeftRight,
  Wallet,
  PieChart,
  PiggyBank,
  Receipt,
  BarChart3,
  Settings,
  Search,
  Bell,
  Sun,
  Moon,
  LogOut,
  Plus,
  RefreshCw,
  Loader2,
  Menu,
  X,
} from 'lucide-react';
import LoginScreen from '@/components/LoginScreen';
import DashboardView from '@/components/DashboardView';
import TransactionsView from '@/components/TransactionsView';
import WalletsView from '@/components/WalletsView';
import BudgetsView from '@/components/BudgetsView';
import SavingsView from '@/components/SavingsView';
import BillsView from '@/components/BillsView';
import ReportsView from '@/components/ReportsView';
import SettingsView from '@/components/SettingsView';
import TransactionModal from '@/components/TransactionModal';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'transactions', label: 'Transaksi', icon: ArrowLeftRight },
  { id: 'wallets', label: 'Dompet', icon: Wallet },
  { id: 'budgets', label: 'Anggaran', icon: PieChart },
  { id: 'savings', label: 'Tabungan', icon: PiggyBank },
  { id: 'bills', label: 'Tagihan', icon: Receipt },
  { id: 'reports', label: 'Laporan', icon: BarChart3 },
  { id: 'settings', label: 'Pengaturan', icon: Settings },
];

export default function HomePage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [darkMode, setDarkMode] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState(null);

  // Modal Transaksi
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txInitialType, setTxInitialType] = useState('Pengeluaran');
  const [editingTx, setEditingTx] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const applyTheme = useCallback((settingsObj) => {
    if (!settingsObj) return;
    const root = document.documentElement;
    if (settingsObj.warna_utama) root.style.setProperty('--brand-primary', settingsObj.warna_utama);
    if (settingsObj.warna_aksen) root.style.setProperty('--brand-accent', settingsObj.warna_aksen);
    if (settingsObj.nama_aplikasi) document.title = settingsObj.nama_aplikasi;
    const isDark = settingsObj.mode_tema === 'dark';
    setDarkMode(isDark);
    root.classList.toggle('dark', isDark);
  }, []);

  const loadData = useCallback(async (nocache = false) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/gas?action=getInitialData${nocache ? '&nocache=1' : ''}`, {
        cache: 'no-store',
      });
      const json = await res.json();
      if (res.status === 401) {
        setUser(null);
        return;
      }
      if (!res.ok || json.status !== 'ok') {
        showToast(json.message || 'Gagal memuat data.', 'error');
        return;
      }
      setData(json.data);
      applyTheme(json.data.settings);
    } catch {
      showToast('Koneksi ke server bermasalah.', 'error');
    } finally {
      setLoading(false);
    }
  }, [applyTheme, showToast]);

  useEffect(() => {
    fetch('/api/auth', { cache: 'no-store' })
      .then((r) => r.json())
      .then((json) => {
        if (json.authenticated && json.user) {
          setUser(json.user);
        }
      })
      .finally(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    if (user) loadData(false);
  }, [user, loadData]);

  async function callPost(action, payloadObj = {}) {
    const res = await fetch('/api/gas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...payloadObj }),
    });
    const json = await res.json();
    if (!res.ok || json.status !== 'ok') {
      throw new Error(json.message || 'Operasi gagal.');
    }
    return json.data;
  }

  async function handleSaveTransaction(payload, isEdit) {
    // Pembaruan optimistis untuk transaksi baru (PRD F3 AC3)
    const prevData = data;
    if (!isEdit && data) {
      const optimisticTx = {
        ...payload,
        id: 'temp_' + Date.now(),
        dicatat_oleh: user.nama,
        dibuat_pada: new Date().toISOString(),
      };
      setData({ ...data, transactions: [optimisticTx, ...data.transactions] });
    }
    try {
      await callPost(isEdit ? 'updateTransaction' : 'saveTransaction', { payload });
      showToast(isEdit ? 'Transaksi diperbarui.' : 'Transaksi berhasil dicatat.');
      await loadData(true);
    } catch (err) {
      setData(prevData);
      showToast(err.message, 'error');
      throw err;
    }
  }

  async function handleDeleteTransaction(id) {
    try {
      await callPost('deleteTransaction', { id });
      showToast('Transaksi dihapus (soft delete).');
      await loadData(true);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleLogout() {
    await fetch('/api/auth', { method: 'DELETE' });
    setUser(null);
    setData(null);
  }

  function toggleDarkMode() {
    const next = !darkMode;
    setDarkMode(next);
    document.documentElement.classList.toggle('dark', next);
  }

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-brand" />
      </div>
    );
  }

  if (!user) {
    return <LoginScreen onSuccess={(u) => setUser(u)} />;
  }

  const appName = data?.settings?.nama_aplikasi || 'Keuangan Digital';
  const appLogo = data?.settings?.logo_thumbnail || '';
  const alertBillCount = (data?.bills || []).filter(
    (b) => b.aktif && (b.status === 'Terlambat' || b.status === 'Jatuh Tempo Hari Ini')
  ).length;

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:flex-col w-64 bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 p-4 shrink-0 no-print">
        <div className="flex items-center gap-3 px-2 py-3 mb-6">
          {appLogo ? (
            <img src={appLogo} alt="Logo" className="w-9 h-9 rounded-xl object-cover shadow-sm" />
          ) : (
            <div className="w-9 h-9 rounded-xl bg-brand text-white flex items-center justify-center shadow-sm">
              <Wallet className="w-5 h-5" />
            </div>
          )}
          <div className="min-w-0">
            <h1 className="font-bold text-base truncate">{appName}</h1>
            <p className="text-[11px] text-slate-400">Keuangan Keluarga</p>
          </div>
        </div>

        <nav className="space-y-1 flex-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                  active
                    ? 'bg-brand text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4" />
                  {item.label}
                </span>
                {item.id === 'bills' && alertBillCount > 0 && (
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${active ? 'bg-white text-emerald-700' : 'bg-rose-500 text-white'}`}>
                    {alertBillCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <button
          onClick={handleLogout}
          className="mt-4 flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 transition"
        >
          <LogOut className="w-4 h-4" /> Keluar ({user.nama})
        </button>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-64 max-w-[80vw] bg-white dark:bg-slate-900 h-full p-4 flex flex-col z-10 shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <span className="font-bold text-base">{appName}</span>
              <button onClick={() => setMobileMenuOpen(false)} className="p-2 rounded-lg"><X className="w-5 h-5" /></button>
            </div>
            <nav className="space-y-1 flex-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => { setActiveTab(item.id); setMobileMenuOpen(false); }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                      activeTab === item.id ? 'bg-brand text-white' : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Icon className="w-4 h-4" /> {item.label}
                  </button>
                );
              })}
            </nav>
            <button onClick={handleLogout} className="flex items-center gap-2 px-3.5 py-2.5 text-xs font-semibold text-rose-600">
              <LogOut className="w-4 h-4" /> Keluar ({user.nama})
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-6">
        {/* Header */}
        <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-4 lg:px-8 py-3 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <button onClick={() => setMobileMenuOpen(true)} className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-800">
              <Menu className="w-5 h-5" />
            </button>
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Cari transaksi, kategori, dompet..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => loadData(true)}
              title="Muat ulang data dari Google Sheets"
              className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-brand' : ''}`} />
            </button>
            <button
              onClick={() => setActiveTab('bills')}
              title="Notifikasi Tagihan"
              className="relative p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Bell className="w-4 h-4" />
              {alertBillCount > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-rose-500" />
              )}
            </button>
            <button
              onClick={toggleDarkMode}
              title="Ganti Mode Terang/Gelap"
              className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <div className="hidden sm:flex items-center gap-2 pl-2 ml-1 border-l border-slate-200 dark:border-slate-800">
              <div className="w-8 h-8 rounded-full bg-brand text-white flex items-center justify-center text-xs font-bold">
                {user.nama?.charAt(0)?.toUpperCase() || 'U'}
              </div>
              <div className="text-xs leading-tight">
                <p className="font-bold">{user.nama}</p>
                <p className="text-[10px] text-slate-400">Anggota</p>
              </div>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 lg:p-8 max-w-7xl w-full mx-auto">
          {!data ? (
            <div className="py-24 flex flex-col items-center justify-center text-slate-400 gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-brand" />
              <p className="text-sm">Menghubungkan ke Google Sheets...</p>
            </div>
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <DashboardView
                  data={data}
                  searchQuery={searchQuery}
                  onNavigate={setActiveTab}
                  onQuickAdd={(type) => {
                    setEditingTx(null);
                    setTxInitialType(type);
                    setTxModalOpen(true);
                  }}
                />
              )}

              {activeTab === 'transactions' && (
                <TransactionsView
                  data={data}
                  globalSearch={searchQuery}
                  onAdd={(type) => {
                    setEditingTx(null);
                    setTxInitialType(type);
                    setTxModalOpen(true);
                  }}
                  onEdit={(tx) => {
                    setEditingTx(tx);
                    setTxModalOpen(true);
                  }}
                  onDelete={handleDeleteTransaction}
                />
              )}

              {activeTab === 'wallets' && (
                <WalletsView
                  data={data}
                  onTransfer={() => {
                    setEditingTx(null);
                    setTxInitialType('Transfer');
                    setTxModalOpen(true);
                  }}
                  onSaveWallet={async (payload) => {
                    try {
                      await callPost('saveWallet', { payload });
                      showToast('Dompet berhasil disimpan.');
                      await loadData(true);
                    } catch (err) {
                      showToast(err.message, 'error');
                    }
                  }}
                  onDeleteWallet={async (id) => {
                    try {
                      await callPost('deleteWallet', { id });
                      showToast('Dompet diperbarui.');
                      await loadData(true);
                    } catch (err) {
                      showToast(err.message, 'error');
                    }
                  }}
                />
              )}

              {activeTab === 'budgets' && (
                <BudgetsView
                  data={data}
                  onSaveBudget={async (payload) => {
                    try {
                      await callPost('saveBudget', { payload });
                      showToast('Anggaran disimpan.');
                      await loadData(true);
                    } catch (err) {
                      showToast(err.message, 'error');
                    }
                  }}
                  onDeleteBudget={async (id) => {
                    try {
                      await callPost('deleteBudget', { id });
                      showToast('Anggaran dihapus.');
                      await loadData(true);
                    } catch (err) {
                      showToast(err.message, 'error');
                    }
                  }}
                  onCopyPrev={async (targetMonth) => {
                    try {
                      const res = await callPost('copyBudgetFromPrevMonth', { targetMonth });
                      showToast(`Berhasil menyalin ${res.copied} anggaran dari ${res.from}.`);
                      await loadData(true);
                    } catch (err) {
                      showToast(err.message, 'error');
                    }
                  }}
                />
              )}

              {activeTab === 'savings' && (
                <SavingsView
                  data={data}
                  onDeposit={() => {
                    setEditingTx(null);
                    setTxInitialType('Setoran Tabungan');
                    setTxModalOpen(true);
                  }}
                  onSaveGoal={async (payload) => {
                    try {
                      await callPost('saveSavingsGoal', { payload });
                      showToast('Target tabungan disimpan.');
                      await loadData(true);
                    } catch (err) {
                      showToast(err.message, 'error');
                    }
                  }}
                  onDeleteGoal={async (id) => {
                    try {
                      await callPost('deleteSavingsGoal', { id });
                      showToast('Target tabungan dihapus.');
                      await loadData(true);
                    } catch (err) {
                      showToast(err.message, 'error');
                    }
                  }}
                />
              )}

              {activeTab === 'bills' && (
                <BillsView
                  data={data}
                  onSaveBill={async (payload) => {
                    try {
                      await callPost('saveBill', { payload });
                      showToast('Tagihan disimpan.');
                      await loadData(true);
                    } catch (err) {
                      showToast(err.message, 'error');
                    }
                  }}
                  onDeleteBill={async (id) => {
                    try {
                      await callPost('deleteBill', { id });
                      showToast('Tagihan dihapus.');
                      await loadData(true);
                    } catch (err) {
                      showToast(err.message, 'error');
                    }
                  }}
                  onPayBill={async (payload) => {
                    try {
                      await callPost('payBill', { payload });
                      showToast('Tagihan ditandai lunas & transaksi dicatat.');
                      await loadData(true);
                    } catch (err) {
                      showToast(err.message, 'error');
                    }
                  }}
                  onTestReminders={async () => {
                    try {
                      const r = await callPost('testReminders', {});
                      showToast(`Pengingat dicek: ${r.email} Email, ${r.wa} WA terkirim.`);
                      await loadData(true);
                    } catch (err) {
                      showToast(err.message, 'error');
                    }
                  }}
                />
              )}

              {activeTab === 'reports' && <ReportsView data={data} />}

              {activeTab === 'settings' && (
                <SettingsView
                  data={data}
                  onSaveSettings={async (payload) => {
                    try {
                      const updated = await callPost('saveSettings', { payload });
                      applyTheme(updated);
                      showToast('Pengaturan identitas & tema disimpan.');
                      await loadData(true);
                    } catch (err) {
                      showToast(err.message, 'error');
                    }
                  }}
                  onSaveUser={async (payload) => {
                    try {
                      await callPost('saveUser', { payload });
                      showToast(`Data ${payload.nama} disimpan.`);
                      await loadData(true);
                    } catch (err) {
                      showToast(err.message, 'error');
                    }
                  }}
                  onSaveCategory={async (payload) => {
                    try {
                      await callPost('saveCategory', { payload });
                      showToast('Kategori disimpan.');
                      await loadData(true);
                    } catch (err) {
                      showToast(err.message, 'error');
                    }
                  }}
                  onDeleteCategory={async (id) => {
                    try {
                      await callPost('deleteCategory', { id });
                      showToast('Kategori diperbarui.');
                      await loadData(true);
                    } catch (err) {
                      showToast(err.message, 'error');
                    }
                  }}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Tombol Tambah Mengambang (Mobile) */}
      <button
        onClick={() => {
          setEditingTx(null);
          setTxInitialType('Pengeluaran');
          setTxModalOpen(true);
        }}
        className="lg:hidden fixed right-4 bottom-20 z-30 w-13 h-13 p-3.5 rounded-full bg-brand text-white shadow-xl no-print"
        aria-label="Catat Transaksi"
      >
        <Plus className="w-6 h-6" />
      </button>

      {/* Bottom Navigation (Mobile) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex justify-around py-2 no-print">
        {[
          { id: 'dashboard', label: 'Beranda', icon: LayoutDashboard },
          { id: 'transactions', label: 'Transaksi', icon: ArrowLeftRight },
          { id: 'wallets', label: 'Dompet', icon: Wallet },
          { id: 'bills', label: 'Tagihan', icon: Receipt },
          { id: 'reports', label: 'Laporan', icon: BarChart3 },
        ].map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center gap-0.5 text-[10px] font-medium px-2 py-1 ${
                active ? 'text-brand' : 'text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Modal Transaksi */}
      {data && (
        <TransactionModal
          open={txModalOpen}
          onClose={() => setTxModalOpen(false)}
          onSave={handleSaveTransaction}
          wallets={data.wallets}
          categories={data.categories}
          savingsGoals={data.savingsGoals}
          initialType={txInitialType}
          editingTx={editingTx}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg text-xs font-semibold text-white no-print ${
            toast.type === 'error' ? 'bg-rose-600' : 'bg-emerald-600'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}

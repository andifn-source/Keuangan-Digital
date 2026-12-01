'use client';

import { useState } from 'react';
import { Save, RotateCcw, Upload, Plus, Trash2, Loader2, ShieldCheck } from 'lucide-react';

export default function SettingsView({
  data,
  onSaveSettings,
  onSaveUser,
  onSaveCategory,
  onDeleteCategory,
}) {
  const { settings, users, categories, auditLog } = data;
  const [activeSubTab, setActiveSubTab] = useState('identitas');
  const [isBusy, setIsBusy] = useState(false);

  const [prefs, setPrefs] = useState({
    nama_aplikasi: settings?.nama_aplikasi || 'Keuangan Digital',
    logo_thumbnail: settings?.logo_thumbnail || '',
    warna_utama: settings?.warna_utama || '#10b981',
    warna_aksen: settings?.warna_aksen || '#059669',
    mode_tema: settings?.mode_tema || 'light',
    jam_kirim_pengingat: settings?.jam_kirim_pengingat || '07',
    ambang_budget_default: settings?.ambang_budget_default || '80',
    kanal_default: settings?.kanal_default || 'Keduanya',
  });

  const [catInput, setCatInput] = useState({ nama: '', jenis: 'Pengeluaran', warna: '#10b981' });
  const [memberRows, setMemberRows] = useState(() =>
    users.map((item) => ({ ...item, pin_baru: '' }))
  );

  function onSelectLogoFile(event) {
    const picked = event.target.files?.[0];
    if (!picked) return;
    if (picked.size > 2 * 1024 * 1024) {
      alert('Ukuran gambar logo maksimal 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (loadEv) => {
      const imageEl = new Image();
      imageEl.onload = () => {
        const limit = 256;
        let targetW = imageEl.width;
        let targetH = imageEl.height;
        if (targetW >= targetH && targetW > limit) {
          targetH = Math.round((targetH * limit) / targetW);
          targetW = limit;
        } else if (targetH > limit) {
          targetW = Math.round((targetW * limit) / targetH);
          targetH = limit;
        }
        const offscreen = document.createElement('canvas');
        offscreen.width = targetW;
        offscreen.height = targetH;
        const ctx = offscreen.getContext('2d');
        ctx.drawImage(imageEl, 0, 0, targetW, targetH);
        setPrefs((cur) => ({ ...cur, logo_thumbnail: offscreen.toDataURL('image/png', 0.85) }));
      };
      imageEl.src = loadEv.target.result;
    };
    reader.readAsDataURL(picked);
  }

  async function submitPreferences(e) {
    e.preventDefault();
    setIsBusy(true);
    try {
      await onSaveSettings(prefs);
    } finally {
      setIsBusy(false);
    }
  }

  function restoreDefaults() {
    setPrefs((cur) => ({
      ...cur,
      nama_aplikasi: 'Keuangan Digital',
      warna_utama: '#10b981',
      warna_aksen: '#059669',
      mode_tema: 'light',
    }));
  }

  function updateMemberField(index, key, val) {
    setMemberRows((prev) => prev.map((row, i) => (i === index ? { ...row, [key]: val } : row)));
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Pengaturan</h2>
        <p className="text-xs text-slate-500">
          Kelola identitas aplikasi, warna desain, daftar pengguna, kategori, dan catatan audit.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {[
          { id: 'identitas', label: 'Identitas & Tema' },
          { id: 'pengguna', label: 'Pengguna (Suami & Istri)' },
          { id: 'kategori', label: 'Kategori' },
          { id: 'audit', label: 'Audit Log' },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveSubTab(item.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
              activeSubTab === item.id
                ? 'bg-brand text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {activeSubTab === 'identitas' && (
        <form onSubmit={submitPreferences} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-5 max-w-2xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-500 mb-1">Nama Aplikasi</label>
              <input
                type="text"
                required
                value={prefs.nama_aplikasi}
                onChange={(e) => setPrefs({ ...prefs, nama_aplikasi: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Logo Aplikasi (PNG/JPG maks 2 MB)</label>
              <div className="flex items-center gap-4">
                {prefs.logo_thumbnail ? (
                  <img src={prefs.logo_thumbnail} alt="Logo" className="w-14 h-14 rounded-xl object-cover border border-slate-200" />
                ) : (
                  <div className="w-14 h-14 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs text-slate-400">
                    Logo
                  </div>
                )}
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                  <Upload className="w-3.5 h-3.5" /> Pilih Gambar
                  <input type="file" accept="image/png,image/jpeg" onChange={onSelectLogoFile} className="hidden" />
                </label>
                {prefs.logo_thumbnail && (
                  <button
                    type="button"
                    onClick={() => setPrefs({ ...prefs, logo_thumbnail: '' })}
                    className="text-xs text-rose-600 hover:underline"
                  >
                    Hapus
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Warna Utama</label>
              <div className="flex items-center gap-2">
                <input type="color" value={prefs.warna_utama} onChange={(e) => setPrefs({ ...prefs, warna_utama: e.target.value })} className="h-10 w-14 rounded cursor-pointer" />
                <span className="text-xs font-mono">{prefs.warna_utama}</span>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Warna Aksen</label>
              <div className="flex items-center gap-2">
                <input type="color" value={prefs.warna_aksen} onChange={(e) => setPrefs({ ...prefs, warna_aksen: e.target.value })} className="h-10 w-14 rounded cursor-pointer" />
                <span className="text-xs font-mono">{prefs.warna_aksen}</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Mode Tema</label>
              <select value={prefs.mode_tema} onChange={(e) => setPrefs({ ...prefs, mode_tema: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
                <option value="light">Mode Terang</option>
                <option value="dark">Mode Gelap</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Jam Pengingat (WIB)</label>
              <input type="number" min="0" max="23" value={prefs.jam_kirim_pengingat} onChange={(e) => setPrefs({ ...prefs, jam_kirim_pengingat: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Ambang Peringatan Budget (%)</label>
              <input type="number" min="10" max="100" value={prefs.ambang_budget_default} onChange={(e) => setPrefs({ ...prefs, ambang_budget_default: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">Kanal Notifikasi</label>
              <select value={prefs.kanal_default} onChange={(e) => setPrefs({ ...prefs, kanal_default: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm">
                <option value="Keduanya">Email &amp; WhatsApp</option>
                <option value="Email">Email saja</option>
                <option value="WhatsApp">WhatsApp saja</option>
              </select>
            </div>
          </div>

          <div className="flex justify-between pt-2">
            <button type="button" onClick={restoreDefaults} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold">
              <RotateCcw className="w-3.5 h-3.5" /> Kembalikan ke Bawaan
            </button>
            <button type="submit" disabled={isBusy} className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-brand hover:bg-brand-accent text-white text-xs font-semibold">
              {isBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Simpan Pengaturan
            </button>
          </div>
        </form>
      )}

      {activeSubTab === 'pengguna' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {memberRows.map((member, idx) => (
            <div key={member.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold">
                <ShieldCheck className="w-4 h-4 text-emerald-500" /> Anggota #{idx + 1}
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Nama</label>
                <input
                  type="text"
                  value={member.nama}
                  onChange={(e) => updateMemberField(idx, 'nama', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Email Whitelist</label>
                <input
                  type="email"
                  value={member.email}
                  onChange={(e) => updateMemberField(idx, 'email', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Nomor WhatsApp</label>
                <input
                  type="text"
                  placeholder="08xxxxxxxxxx"
                  value={member.no_wa}
                  onChange={(e) => updateMemberField(idx, 'no_wa', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">PIN Baru (opsional)</label>
                <input
                  type="password"
                  placeholder="Kosongkan jika tetap"
                  value={member.pin_baru}
                  onChange={(e) => updateMemberField(idx, 'pin_baru', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
              </div>
              <button
                onClick={() => onSaveUser(member)}
                className="w-full py-2 rounded-xl bg-brand hover:bg-brand-accent text-white text-xs font-semibold"
              >
                Simpan Data {member.nama}
              </button>
            </div>
          ))}
        </div>
      )}

      {activeSubTab === 'kategori' && (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!catInput.nama.trim()) return;
              await onSaveCategory({ ...catInput, aktif: true });
              setCatInput({ nama: '', jenis: 'Pengeluaran', warna: '#10b981' });
            }}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap gap-3 items-center"
          >
            <input
              type="text"
              required
              placeholder="Nama kategori baru"
              value={catInput.nama}
              onChange={(e) => setCatInput({ ...catInput, nama: e.target.value })}
              className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
            <select
              value={catInput.jenis}
              onChange={(e) => setCatInput({ ...catInput, jenis: e.target.value })}
              className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            >
              <option value="Pengeluaran">Pengeluaran</option>
              <option value="Pemasukan">Pemasukan</option>
            </select>
            <input type="color" value={catInput.warna} onChange={(e) => setCatInput({ ...catInput, warna: e.target.value })} className="h-9 w-12 rounded cursor-pointer" />
            <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand text-white text-xs font-semibold">
              <Plus className="w-4 h-4" /> Tambah
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {categories.map((cat) => (
              <div key={cat.id} className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: cat.warna }} />
                  <div>
                    <p className="text-sm font-semibold">{cat.nama}</p>
                    <p className="text-[11px] text-slate-400">{cat.jenis} {!cat.aktif && '• Nonaktif'}</p>
                  </div>
                </div>
                <button
                  onClick={() => { if (window.confirm('Nonaktifkan/hapus kategori ini?')) onDeleteCategory(cat.id); }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeSubTab === 'audit' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase">
                  <th className="py-2.5 px-4">Waktu</th>
                  <th className="py-2.5 px-4">Pengguna</th>
                  <th className="py-2.5 px-4">Aksi</th>
                  <th className="py-2.5 px-4">Entitas</th>
                  <th className="py-2.5 px-4">Ringkasan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {auditLog.length === 0 ? (
                  <tr><td colSpan={5} className="py-8 text-center text-slate-400">Belum ada riwayat perubahan.</td></tr>
                ) : (
                  auditLog.map((entry) => (
                    <tr key={entry.id}>
                      <td className="py-2.5 px-4 whitespace-nowrap text-slate-500">{String(entry.waktu || '').replace('T', ' ').slice(0, 19)}</td>
                      <td className="py-2.5 px-4 font-semibold">{entry.pengguna}</td>
                      <td className="py-2.5 px-4">{entry.aksi}</td>
                      <td className="py-2.5 px-4">{entry.entitas}</td>
                      <td className="py-2.5 px-4">{entry.ringkasan_perubahan}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

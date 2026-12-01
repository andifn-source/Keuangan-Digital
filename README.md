# Keuangan Digital (Next.js di Vercel + Google Apps Script Backend)

Aplikasi pencatatan keuangan keluarga untuk 2 pengguna (**Suami & Istri**) sesuai dokumen PRD. Frontend menggunakan **Next.js (App Router) + Tailwind CSS + Recharts** yang di-host di **Vercel** (melalui GitHub), sedangkan database dan otomasi pengingat tetap menggunakan **Google Sheets + Google Apps Script (`gas/Code.gs`)**.

Seluruh panggilan ke Google Apps Script melewati **API Route Proxy** (`/api/gas` dan `/api/auth`) di sisi server Vercel sehingga URL `/exec` tetap tersembunyi, bebas CORS, dan kolom `dicatat_oleh` selalu terisi otomatis dari sesi login yang terverifikasi.

---

## Struktur Proyek

```text
keuangan-digital/
├── app/
│   ├── api/
│   │   ├── auth/route.js       # Login whitelist (Suami & Istri) + Cookie sesi HttpOnly
│   │   └── gas/route.js        # API Route Proxy ke GAS (redirect: follow, cache: no-store)
│   ├── globals.css
│   ├── layout.js
│   └── page.js                 # SPA utama (8 modul PRD)
├── components/
│   ├── BillsView.jsx           # Tagihan custom, jadwal pengingat, Tandai Dibayar
│   ├── BudgetsView.jsx         # Anggaran bulanan + salin bulan lalu
│   ├── DashboardView.jsx       # Saldo, sebaran dompet, grafik batang/donat, ringkasan
│   ├── LoginScreen.jsx         # Halaman masuk whitelist 2 pengguna
│   ├── ReportsView.jsx         # Laporan Bulanan/Tahunan/Custom + Ekspor Excel (.xlsx) & PDF
│   ├── SavingsView.jsx         # Target tabungan & riwayat setoran
│   ├── SettingsView.jsx        # Identitas, logo 256px, warna tema, pengguna, kategori, audit log
│   ├── TransactionModal.jsx    # Modal catat cepat (< 30 detik) + validasi
│   ├── TransactionsView.jsx    # Daftar transaksi, pencarian, filter pencatat, hapus lunak
│   └── WalletsView.jsx         # Manajemen dompet & transfer antar dompet
├── gas/
│   ├── Code.gs                 # Backend Google Apps Script (11 sheet, LockService, Fonnte WA, Gmail)
│   └── appsscript.json         # Manifest GAS (Asia/Jakarta & OAuth scopes)
├── lib/
│   ├── auth.js                 # Penandatanganan cookie sesi HMAC-SHA256
│   └── format.js               # Format Rupiah (IDR) & tanggal Asia/Jakarta
├── .env.example                # Contoh Environment Variables
└── package.json
```

---

## Panduan Deploy Lengkap (GAS → GitHub → Vercel)

### Langkah 1: Siapkan Database Google Sheets & Backend Apps Script
1. Buat **Google Spreadsheet** baru di Google Drive (misal: `Database Keuangan Digital`).
2. Klik menu **Ekstensi > Apps Script**.
3. Hapus isi file `Code.gs` bawaan, lalu salin seluruh isi file `gas/Code.gs` ke dalamnya dan simpan.
4. *(Opsional)* Di **Pengaturan Proyek** (ikon gir), centang *Tampilkan file manifes "appsscript.json" di editor*, lalu ganti isinya dengan `gas/appsscript.json`.
5. Pilih fungsi **`setupSheet`** di toolbar atas, lalu klik **Jalankan (Run)** sekali dan berikan izin akses. Ini akan membuat otomatis 11 sheet (`Users`, `Wallets`, `Categories`, `Transactions`, `Budgets`, `SavingsGoals`, `Bills`, `BillPayments`, `ReminderLog`, `Settings`, `AuditLog`), kategori bawaan, dan 2 akun awal (`Suami` & `Istri` dengan PIN awal `123456`).
6. Buka sheet **`Users`** di Google Sheets, lalu ganti email Suami dan email Istri serta nomor WhatsApp (misal `081234567890`).
7. Kembali ke Apps Script > **Pengaturan Proyek > Properti Skrip (Script Properties)**, tambahkan:
   - `API_SECRET` = buat string rahasia panjang (contoh: `kd-rahasia-keluarga-2026`)
   - `FONNTE_TOKEN` = *(opsional)* token API dari dashboard [Fonnte](https://fonnte.com) untuk pengingat WhatsApp.
8. Pilih fungsi **`setupTriggers`** lalu klik **Jalankan (Run)** sekali untuk mengaktifkan pengingat tagihan harian (07:00 WIB) dan cadangan mingguan otomatis ke Google Drive (8 salinan terakhir).

### Langkah 2: Deploy Google Apps Script sebagai Web App
1. Di editor Apps Script, klik **Terapkan (Deploy) > Deployment baru (New deployment)**.
2. Pilih jenis **Aplikasi web (Web app)**.
3. Atur:
   - **Jalankan sebagai (Execute as):** `Saya (Me)`
   - **Yang memiliki akses (Who has access):** `Siapa saja (Anyone)` *(aman karena dilindungi `API_SECRET` dan login whitelist di Vercel)*
4. Klik **Terapkan**, lalu salin **URL Aplikasi web** yang berakhiran `/exec`.

> **Catatan Penting:** Setiap kali Anda mengubah kode `Code.gs` di masa depan, klik **Terapkan > Kelola deployment > Edit (ikon pensil) > Versi baru**, lalu klik **Terapkan** agar perubahan aktif di URL `/exec` yang sama.

### Langkah 3: Upload Proyek ke GitHub
1. Ekstrak folder `keuangan-digital` dari arsip ZIP ini.
2. Buat repositori baru di GitHub (disarankan **Private**).
3. Jalankan perintah berikut di terminal di dalam folder `keuangan-digital`:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Keuangan Digital GAS to Vercel"
   git branch -M main
   git remote add origin https://github.com/USERNAME_ANDA/keuangan-digital.git
   git push -u origin main
   ```
   *(File `.env.local` otomatis diabaikan oleh `.gitignore` sehingga rahasia Anda tidak ter-upload ke GitHub.)*

### Langkah 4: Deploy ke Vercel
1. Masuk ke [Vercel](https://vercel.com), klik **Add New... > Project**, lalu pilih repositori GitHub `keuangan-digital`.
2. Sebelum klik Deploy, buka bagian **Environment Variables** dan tambahkan 3 variabel berikut (**tanpa** prefix `NEXT_PUBLIC_`):
   - `GAS_API_URL` = URL `/exec` dari Langkah 2
   - `GAS_API_SECRET` = nilai yang sama persis dengan `API_SECRET` di Script Properties GAS
   - `SESSION_SECRET` = string acak minimal 32 karakter (untuk mengenkripsi cookie login)
3. Klik **Deploy** dan tunggu proses build selesai (~1 menit).
4. Buka URL Vercel Anda, login menggunakan email yang ada di sheet `Users` dan PIN awal `123456`, lalu segera ganti PIN di menu **Pengaturan > Pengguna**.

### Pengujian Lokal (Opsional)
```bash
cp .env.example .env.local
# Isi GAS_API_URL, GAS_API_SECRET, dan SESSION_SECRET di .env.local
npm install
npm run dev
```
Buka `http://localhost:3000`.

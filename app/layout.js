import './globals.css';

export const metadata = {
  title: 'Keuangan Digital — Pencatatan Keuangan Keluarga',
  description: 'Aplikasi pencatatan keuangan keluarga berbasis Google Apps Script & Google Sheets',
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body className="bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}

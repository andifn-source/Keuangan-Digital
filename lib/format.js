export function formatIDR(amount) {
  const num = Math.round(Number(amount) || 0);
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(num);
  return `${sign}Rp ${abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

export function formatShortIDR(amount) {
  const num = Number(amount) || 0;
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}Rp ${(abs / 1_000_000_000).toFixed(1)}M`;
  if (abs >= 1_000_000) return `${sign}Rp ${(abs / 1_000_000).toFixed(1)}jt`;
  if (abs >= 1_000) return `${sign}Rp ${(abs / 1_000).toFixed(0)}rb`;
  return formatIDR(num);
}

export function formatDateID(ymd) {
  if (!ymd) return '-';
  const parts = String(ymd).slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return String(ymd);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${parts[2]} ${months[parts[1] - 1]} ${parts[0]}`;
}

export function formatMonthID(ym) {
  if (!ym) return '-';
  const parts = String(ym).slice(0, 7).split('-').map(Number);
  if (parts.length !== 2 || parts.some(isNaN)) return String(ym);
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  return `${months[parts[1] - 1]} ${parts[0]}`;
}

export function todayYMD() {
  const now = new Date();
  // Konversi ke WIB (UTC+7)
  const wib = new Date(now.getTime() + (7 * 60 + now.getTimezoneOffset()) * 60000);
  const y = wib.getFullYear();
  const m = String(wib.getMonth() + 1).padStart(2, '0');
  const d = String(wib.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function currentYM() {
  return todayYMD().slice(0, 7);
}

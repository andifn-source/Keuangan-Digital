/**
 * ============================================================================
 * KEUANGAN DIGITAL — Backend Google Apps Script (GAS to Vercel Architecture)
 * ============================================================================
 * Database : Google Sheets (11 Sheet sesuai PRD v1.0)
 * Frontend : Next.js (App Router) di Vercel melalui API Route Proxy (/api/gas)
 * Notifikasi: Gmail (MailApp) & WhatsApp Gateway (Fonnte via UrlFetchApp)
 *
 * LANGKAH AWAL:
 * 1. Tempel kode ini di Ekstensi > Apps Script pada Google Spreadsheet Anda.
 * 2. Jalankan fungsi setupSheet() sekali (berikan izin akses).
 * 3. Isi Script Properties di Pengaturan Proyek > Properti Skrip:
 *    - API_SECRET   : Kunci rahasia bebas (harus sama dengan GAS_API_SECRET di Vercel)
 *    - FONNTE_TOKEN : Token API Fonnte (opsional, untuk pengingat WhatsApp)
 * 4. Jalankan fungsi setupTriggers() sekali untuk mengaktifkan pengingat harian
 *    dan cadangan mingguan otomatis.
 * 5. Terapkan > Deployment baru > Aplikasi web:
 *    - Jalankan sebagai : Saya (Me)
 *    - Yang memiliki akses : Siapa saja (Anyone)
 *    Salin URL /exec ke Environment Variable GAS_API_URL di Vercel.
 * ============================================================================
 */

const TZ = 'Asia/Jakarta';
const CACHE_KEY_INIT = 'keuangan_digital_init_v1';
const CACHE_TTL_SEC = 120;

const SHEETS = {
  USERS: 'Users',
  WALLETS: 'Wallets',
  CATEGORIES: 'Categories',
  TRANSACTIONS: 'Transactions',
  BUDGETS: 'Budgets',
  SAVINGS_GOALS: 'SavingsGoals',
  BILLS: 'Bills',
  BILL_PAYMENTS: 'BillPayments',
  REMINDER_LOG: 'ReminderLog',
  SETTINGS: 'Settings',
  AUDIT_LOG: 'AuditLog',
};

const HEADERS = {
  Users: ['id', 'email', 'nama', 'aktif', 'no_wa', 'pin_hash', 'dibuat_pada'],
  Wallets: ['id', 'nama', 'jenis', 'saldo_awal', 'urutan', 'ikon', 'warna', 'aktif', 'dibuat_pada', 'diubah_pada', 'is_deleted'],
  Categories: ['id', 'nama', 'jenis', 'ikon', 'warna', 'aktif', 'is_deleted'],
  Transactions: ['id', 'tanggal', 'jenis', 'dompet_id', 'dompet_tujuan_id', 'kategori_id', 'jumlah', 'catatan', 'goal_id', 'bill_id', 'dicatat_oleh', 'dibuat_pada', 'diubah_pada', 'is_deleted'],
  Budgets: ['id', 'bulan', 'kategori_id', 'nominal_anggaran', 'ambang_peringatan', 'is_deleted'],
  SavingsGoals: ['id', 'nama', 'target_nominal', 'tenggat', 'dompet_id', 'catatan', 'status', 'is_deleted'],
  Bills: ['id', 'nama', 'nominal', 'kategori_id', 'dompet_id', 'tanggal_jatuh_tempo_berikutnya', 'pola_ulang', 'interval_hari', 'pengingat_hari_sebelum', 'kanal', 'penerima', 'catatan', 'aktif', 'is_deleted'],
  BillPayments: ['id', 'bill_id', 'periode_jatuh_tempo', 'tanggal_bayar', 'nominal_bayar', 'transaction_id', 'dibayar_oleh'],
  ReminderLog: ['id', 'bill_id', 'periode_jatuh_tempo', 'hari_sebelum', 'kanal', 'penerima', 'status', 'pesan_error', 'waktu_kirim'],
  Settings: ['kunci', 'nilai'],
  AuditLog: ['id', 'waktu', 'pengguna', 'aksi', 'entitas', 'entitas_id', 'ringkasan_perubahan'],
};

/* ============================================================================
 * 1. SETUP OTOMATIS DATABASE & TRIGGER
 * ========================================================================== */

function setupSheet() {
  const ss = getSpreadsheet_();
  const now = nowIso_();

  Object.keys(HEADERS).forEach(function (name) {
    let sh = ss.getSheetByName(name);
    if (!sh) {
      sh = ss.insertSheet(name);
    }
    const headers = HEADERS[name];
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, headers.length).setValues([headers]);
      sh.getRange(1, 1, 1, headers.length)
        .setFontWeight('bold')
        .setBackground('#10b981')
        .setFontColor('#ffffff');
      sh.setFrozenRows(1);
    }
  });

  // Seed Users default (2 pengguna: Suami & Istri) jika masih kosong
  const usersSh = ss.getSheetByName(SHEETS.USERS);
  if (usersSh.getLastRow() <= 1) {
    const defaultPinHash = sha256_('123456');
    const ownerEmail = Session.getActiveUser().getEmail() || 'suami@contoh.com';
    usersSh.getRange(2, 1, 2, HEADERS.Users.length).setValues([
      [uuid_(), ownerEmail, 'Suami', true, '', defaultPinHash, now],
      [uuid_(), 'istri@contoh.com', 'Istri', true, '', defaultPinHash, now],
    ]);
  }

  // Seed Wallets awal jika masih kosong
  const walletsSh = ss.getSheetByName(SHEETS.WALLETS);
  if (walletsSh.getLastRow() <= 1) {
    walletsSh.getRange(2, 1, 3, HEADERS.Wallets.length).setValues([
      [uuid_(), 'Kas Tunai', 'Tunai', 0, 1, 'Banknote', '#10b981', true, now, now, false],
      [uuid_(), 'Rekening Utama', 'Rekening Bank', 0, 2, 'Landmark', '#0ea5e9', true, now, now, false],
      [uuid_(), 'E-Wallet', 'E-Wallet', 0, 3, 'Smartphone', '#8b5cf6', true, now, now, false],
    ]);
  }

  // Seed Categories awal sesuai PRD jika masih kosong
  const catSh = ss.getSheetByName(SHEETS.CATEGORIES);
  if (catSh.getLastRow() <= 1) {
    const defaultCats = [
      ['Makan & Minum', 'Pengeluaran', 'Utensils', '#ef4444'],
      ['Transportasi', 'Pengeluaran', 'Car', '#f97316'],
      ['Belanja', 'Pengeluaran', 'ShoppingBag', '#ec4899'],
      ['Pendidikan/Sekolah', 'Pengeluaran', 'GraduationCap', '#6366f1'],
      ['Listrik & Air', 'Pengeluaran', 'Zap', '#eab308'],
      ['Internet & Pulsa', 'Pengeluaran', 'Wifi', '#06b6d4'],
      ['Kesehatan', 'Pengeluaran', 'HeartPulse', '#14b8a6'],
      ['Pajak', 'Pengeluaran', 'FileText', '#64748b'],
      ['Hutang/Cicilan', 'Pengeluaran', 'CreditCard', '#dc2626'],
      ['Hiburan', 'Pengeluaran', 'Film', '#a855f7'],
      ['Lainnya', 'Pengeluaran', 'MoreHorizontal', '#94a3b8'],
      ['Gaji', 'Pemasukan', 'Briefcase', '#10b981'],
      ['Usaha', 'Pemasukan', 'Store', '#059669'],
      ['Lainnya', 'Pemasukan', 'PlusCircle', '#34d399'],
    ];
    const rows = defaultCats.map(function (c) {
      return [uuid_(), c[0], c[1], c[2], c[3], true, false];
    });
    catSh.getRange(2, 1, rows.length, HEADERS.Categories.length).setValues(rows);
  }

  // Seed Settings awal jika masih kosong
  const setSh = ss.getSheetByName(SHEETS.SETTINGS);
  if (setSh.getLastRow() <= 1) {
    const defaultSettings = [
      ['nama_aplikasi', 'Keuangan Digital'],
      ['logo_file_id', ''],
      ['logo_thumbnail', ''],
      ['warna_utama', '#10b981'],
      ['warna_aksen', '#059669'],
      ['mode_tema', 'light'],
      ['jam_kirim_pengingat', '07'],
      ['ambang_budget_default', '80'],
      ['kanal_default', 'Keduanya'],
    ];
    setSh.getRange(2, 1, defaultSettings.length, 2).setValues(defaultSettings);
  }

  // Hapus sheet bawaan "Sheet1" jika ada dan tidak terpakai
  const sheet1 = ss.getSheetByName('Sheet1');
  if (sheet1 && ss.getSheets().length > 1) {
    ss.deleteSheet(sheet1);
  }

  invalidateCache_();
  Logger.log('Setup Keuangan Digital selesai. Seluruh 11 sheet siap digunakan.');
}

function setupTriggers() {
  const existing = ScriptApp.getProjectTriggers();
  existing.forEach(function (t) {
    const fn = t.getHandlerFunction();
    if (fn === 'sendDailyReminders' || fn === 'weeklyBackup') {
      ScriptApp.deleteTrigger(t);
    }
  });

  const settings = getSettingsMap_();
  const hour = parseInt(settings.jam_kirim_pengingat || '7', 10);

  ScriptApp.newTrigger('sendDailyReminders')
    .timeBased()
    .everyDays(1)
    .atHour(isNaN(hour) ? 7 : hour)
    .inTimezone(TZ)
    .create();

  ScriptApp.newTrigger('weeklyBackup')
    .timeBased()
    .onWeekDay(ScriptApp.WeekDay.SUNDAY)
    .atHour(2)
    .inTimezone(TZ)
    .create();

  Logger.log('Trigger harian (sendDailyReminders) dan mingguan (weeklyBackup) berhasil dibuat.');
}

/* ============================================================================
 * 2. WEB APP ENDPOINTS (doGet & doPost)
 * ========================================================================== */

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    verifyApiSecret_(params.secret);

    const action = params.action || 'getInitialData';
    if (action === 'ping') {
      return jsonResponse_({ status: 'ok', message: 'GAS Keuangan Digital aktif', timestamp: nowIso_() });
    }
    if (action === 'getInitialData') {
      return jsonResponse_({ status: 'ok', data: getInitialData_(params.nocache === '1') });
    }
    if (action === 'getReport') {
      return jsonResponse_({ status: 'ok', data: getReport_(params) });
    }
    if (action === 'getAuditLog') {
      return jsonResponse_({ status: 'ok', data: getAuditLog_(parseInt(params.limit || '100', 10)) });
    }

    return jsonResponse_({ status: 'error', message: 'Action GET tidak dikenal: ' + action });
  } catch (err) {
    return jsonResponse_({ status: 'error', message: err.message || err.toString() });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const body = JSON.parse(raw);
    verifyApiSecret_(body.secret);

    const action = body.action || '';
    // Login tidak butuh script lock
    if (action === 'login') {
      return jsonResponse_(handleLogin_(body.email, body.pin));
    }

    lock.waitLock(15000);
    const actor = String(body.actor || 'Sistem').trim();
    let result;

    switch (action) {
      case 'saveTransaction':
        result = saveTransaction_(body.payload, actor);
        break;
      case 'updateTransaction':
        result = updateTransaction_(body.payload, actor);
        break;
      case 'deleteTransaction':
        result = deleteTransaction_(body.id, actor);
        break;
      case 'saveWallet':
        result = saveWallet_(body.payload, actor);
        break;
      case 'deleteWallet':
        result = deleteWallet_(body.id, actor);
        break;
      case 'saveCategory':
        result = saveCategory_(body.payload, actor);
        break;
      case 'deleteCategory':
        result = deleteCategory_(body.id, actor);
        break;
      case 'saveBudget':
        result = saveBudget_(body.payload, actor);
        break;
      case 'deleteBudget':
        result = deleteBudget_(body.id, actor);
        break;
      case 'copyBudgetFromPrevMonth':
        result = copyBudgetFromPrevMonth_(body.targetMonth, actor);
        break;
      case 'saveSavingsGoal':
        result = saveSavingsGoal_(body.payload, actor);
        break;
      case 'deleteSavingsGoal':
        result = deleteSavingsGoal_(body.id, actor);
        break;
      case 'saveBill':
        result = saveBill_(body.payload, actor);
        break;
      case 'deleteBill':
        result = deleteBill_(body.id, actor);
        break;
      case 'payBill':
        result = payBill_(body.payload, actor);
        break;
      case 'saveSettings':
        result = saveSettings_(body.payload, actor);
        break;
      case 'saveUser':
        result = saveUser_(body.payload, actor);
        break;
      case 'testReminders':
        result = sendDailyReminders();
        break;
      default:
        throw new Error('Action POST tidak dikenal: ' + action);
    }

    invalidateCache_();
    return jsonResponse_({ status: 'ok', data: result });
  } catch (err) {
    return jsonResponse_({ status: 'error', message: err.message || err.toString() });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

/* ============================================================================
 * 3. AUTENTIKASI WHITELIST 2 PENGGUNA
 * ========================================================================== */

function handleLogin_(email, pin) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPin = String(pin || '').trim();
  if (!cleanEmail || !cleanPin) {
    return { status: 'error', message: 'Email dan PIN wajib diisi.' };
  }

  const users = readSheetObjects_(SHEETS.USERS);
  const found = users.find(function (u) {
    return String(u.email || '').trim().toLowerCase() === cleanEmail && toBool_(u.aktif);
  });

  if (!found) {
    return { status: 'error', message: 'Akses ditolak. Email tidak terdaftar dalam whitelist.' };
  }

  const inputHash = sha256_(cleanPin);
  if (String(found.pin_hash || '') !== inputHash && String(found.pin_hash || '') !== cleanPin) {
    return { status: 'error', message: 'PIN tidak sesuai.' };
  }

  return {
    status: 'ok',
    user: {
      id: found.id,
      email: found.email,
      nama: found.nama,
      no_wa: found.no_wa || '',
    },
  };
}

/* ============================================================================
 * 4. READ & AGREGASI (getInitialData, getReport, getAuditLog)
 * ========================================================================== */

function getInitialData_(skipCache) {
  const cache = CacheService.getScriptCache();
  if (!skipCache) {
    const cached = cache.get(CACHE_KEY_INIT);
    if (cached) {
      try { return JSON.parse(cached); } catch (_) {}
    }
  }

  const settings = getSettingsMap_();
  const users = readSheetObjects_(SHEETS.USERS).map(function (u) {
    return {
      id: u.id,
      email: u.email,
      nama: u.nama,
      aktif: toBool_(u.aktif),
      no_wa: String(u.no_wa || ''),
      dibuat_pada: u.dibuat_pada,
    };
  });

  const rawWallets = readSheetObjects_(SHEETS.WALLETS).filter(notDeleted_);
  const categories = readSheetObjects_(SHEETS.CATEGORIES).filter(notDeleted_).map(function (c) {
    return {
      id: c.id,
      nama: c.nama,
      jenis: c.jenis,
      ikon: c.ikon || 'Tag',
      warna: c.warna || '#10b981',
      aktif: toBool_(c.aktif),
    };
  });

  const transactions = readSheetObjects_(SHEETS.TRANSACTIONS)
    .filter(notDeleted_)
    .map(function (t) {
      return {
        id: t.id,
        tanggal: formatDateYMD_(t.tanggal),
        jenis: t.jenis,
        dompet_id: t.dompet_id,
        dompet_tujuan_id: t.dompet_tujuan_id || '',
        kategori_id: t.kategori_id || '',
        jumlah: Number(t.jumlah) || 0,
        catatan: String(t.catatan || ''),
        goal_id: t.goal_id || '',
        bill_id: t.bill_id || '',
        dicatat_oleh: t.dicatat_oleh || '',
        dibuat_pada: t.dibuat_pada,
        diubah_pada: t.diubah_pada,
      };
    })
    .sort(function (a, b) {
      if (b.tanggal !== a.tanggal) return b.tanggal.localeCompare(a.tanggal);
      return String(b.dibuat_pada || '').localeCompare(String(a.dibuat_pada || ''));
    });

  // Hitung saldo dompet dari saldo_awal + transaksi (PRD F4 AC2)
  const walletBalanceMap = {};
  rawWallets.forEach(function (w) {
    walletBalanceMap[w.id] = Number(w.saldo_awal) || 0;
  });

  const goalCollectedMap = {};
  transactions.forEach(function (t) {
    const amt = Number(t.jumlah) || 0;
    if (t.jenis === 'Pemasukan') {
      if (walletBalanceMap[t.dompet_id] !== undefined) walletBalanceMap[t.dompet_id] += amt;
    } else if (t.jenis === 'Pengeluaran') {
      if (walletBalanceMap[t.dompet_id] !== undefined) walletBalanceMap[t.dompet_id] -= amt;
    } else if (t.jenis === 'Transfer') {
      if (walletBalanceMap[t.dompet_id] !== undefined) walletBalanceMap[t.dompet_id] -= amt;
      if (walletBalanceMap[t.dompet_tujuan_id] !== undefined) walletBalanceMap[t.dompet_tujuan_id] += amt;
    } else if (t.jenis === 'Setoran Tabungan') {
      if (walletBalanceMap[t.dompet_id] !== undefined) walletBalanceMap[t.dompet_id] -= amt;
      if (t.goal_id) {
        goalCollectedMap[t.goal_id] = (goalCollectedMap[t.goal_id] || 0) + amt;
      }
    }
  });

  const wallets = rawWallets
    .map(function (w) {
      return {
        id: w.id,
        nama: w.nama,
        jenis: w.jenis,
        saldo_awal: Number(w.saldo_awal) || 0,
        saldo: walletBalanceMap[w.id] || 0,
        urutan: Number(w.urutan) || 0,
        ikon: w.ikon || 'Wallet',
        warna: w.warna || '#10b981',
        aktif: toBool_(w.aktif),
      };
    })
    .sort(function (a, b) { return a.urutan - b.urutan; });

  const budgets = readSheetObjects_(SHEETS.BUDGETS).filter(notDeleted_).map(function (b) {
    return {
      id: b.id,
      bulan: String(b.bulan || '').slice(0, 7),
      kategori_id: b.kategori_id,
      nominal_anggaran: Number(b.nominal_anggaran) || 0,
      ambang_peringatan: Number(b.ambang_peringatan) || 80,
    };
  });

  const savingsGoals = readSheetObjects_(SHEETS.SAVINGS_GOALS).filter(notDeleted_).map(function (g) {
    const terkumpul = goalCollectedMap[g.id] || 0;
    const target = Number(g.target_nominal) || 0;
    const computedStatus = g.status === 'Dibatalkan'
      ? 'Dibatalkan'
      : (target > 0 && terkumpul >= target ? 'Tercapai' : (g.status || 'Aktif'));
    return {
      id: g.id,
      nama: g.nama,
      target_nominal: target,
      terkumpul: terkumpul,
      tenggat: g.tenggat ? formatDateYMD_(g.tenggat) : '',
      dompet_id: g.dompet_id || '',
      catatan: String(g.catatan || ''),
      status: computedStatus,
    };
  });

  const todayYmd = todayYMD_();
  const billPayments = readSheetObjects_(SHEETS.BILL_PAYMENTS).map(function (p) {
    return {
      id: p.id,
      bill_id: p.bill_id,
      periode_jatuh_tempo: formatDateYMD_(p.periode_jatuh_tempo),
      tanggal_bayar: formatDateYMD_(p.tanggal_bayar),
      nominal_bayar: Number(p.nominal_bayar) || 0,
      transaction_id: p.transaction_id,
      dibayar_oleh: p.dibayar_oleh,
    };
  });

  const bills = readSheetObjects_(SHEETS.BILLS).filter(notDeleted_).map(function (b) {
    const dueDate = formatDateYMD_(b.tanggal_jatuh_tempo_berikutnya);
    const daysLeft = diffDaysYMD_(todayYmd, dueDate);
    const isPaidOnce = b.pola_ulang === 'Sekali' && billPayments.some(function (p) {
      return p.bill_id === b.id && p.periode_jatuh_tempo === dueDate;
    });
    let status = 'Akan Datang';
    if (isPaidOnce || !toBool_(b.aktif)) {
      status = 'Lunas';
    } else if (daysLeft < 0) {
      status = 'Terlambat';
    } else if (daysLeft === 0) {
      status = 'Jatuh Tempo Hari Ini';
    }

    return {
      id: b.id,
      nama: b.nama,
      nominal: Number(b.nominal) || 0,
      kategori_id: b.kategori_id || '',
      dompet_id: b.dompet_id || '',
      tanggal_jatuh_tempo_berikutnya: dueDate,
      pola_ulang: b.pola_ulang || 'Bulanan',
      interval_hari: Number(b.interval_hari) || 30,
      pengingat_hari_sebelum: String(b.pengingat_hari_sebelum || '7,3,1,0'),
      kanal: b.kanal || 'Keduanya',
      penerima: b.penerima || 'Keduanya',
      catatan: String(b.catatan || ''),
      aktif: toBool_(b.aktif),
      sisa_hari: daysLeft,
      status: status,
    };
  });

  const auditLog = getAuditLog_(80);
  const reminderLog = readSheetObjects_(SHEETS.REMINDER_LOG).slice(-50).reverse();

  const payload = {
    settings: settings,
    users: users,
    wallets: wallets,
    categories: categories,
    transactions: transactions,
    budgets: budgets,
    savingsGoals: savingsGoals,
    bills: bills,
    billPayments: billPayments,
    auditLog: auditLog,
    reminderLog: reminderLog,
    serverDate: todayYmd,
  };

  try {
    const serialized = JSON.stringify(payload);
    if (serialized.length < 95000) {
      cache.put(CACHE_KEY_INIT, serialized, CACHE_TTL_SEC);
    }
  } catch (_) {}

  return payload;
}

function getReport_(params) {
  const init = getInitialData_(false);
  const startDate = params.startDate || (todayYMD_().slice(0, 7) + '-01');
  const endDate = params.endDate || todayYMD_();
  const walletId = params.walletId || '';
  const categoryId = params.categoryId || '';
  const recordedBy = params.recordedBy || '';

  const filtered = init.transactions.filter(function (t) {
    if (t.tanggal < startDate || t.tanggal > endDate) return false;
    if (walletId && t.dompet_id !== walletId && t.dompet_tujuan_id !== walletId) return false;
    if (categoryId && t.kategori_id !== categoryId) return false;
    if (recordedBy && t.dicatat_oleh !== recordedBy) return false;
    return true;
  });

  let totalIncome = 0;
  let totalExpense = 0;
  let totalSavings = 0;

  filtered.forEach(function (t) {
    if (t.jenis === 'Pemasukan') totalIncome += t.jumlah;
    else if (t.jenis === 'Pengeluaran') totalExpense += t.jumlah;
    else if (t.jenis === 'Setoran Tabungan') totalSavings += t.jumlah;
  });

  return {
    startDate: startDate,
    endDate: endDate,
    totalIncome: totalIncome,
    totalExpense: totalExpense,
    totalSavings: totalSavings,
    net: totalIncome - totalExpense,
    transactions: filtered,
  };
}

function getAuditLog_(limit) {
  const rows = readSheetObjects_(SHEETS.AUDIT_LOG);
  return rows.slice(-Math.max(1, limit || 100)).reverse();
}

/* ============================================================================
 * 5. OPERASI TULIS (TRANSACTIONS, WALLETS, CATEGORIES, BUDGETS, GOALS, BILLS)
 * ========================================================================== */

function saveTransaction_(p, actor) {
  const amt = Number(p.jumlah);
  if (!amt || amt <= 0) throw new Error('Jumlah transaksi harus lebih dari 0.');
  if (!p.dompet_id) throw new Error('Dompet wajib dipilih.');
  if (p.jenis === 'Transfer' && (!p.dompet_tujuan_id || p.dompet_tujuan_id === p.dompet_id)) {
    throw new Error('Dompet tujuan transfer wajib dipilih dan berbeda dari dompet asal.');
  }
  if ((p.jenis === 'Pemasukan' || p.jenis === 'Pengeluaran') && !p.kategori_id) {
    throw new Error('Kategori wajib dipilih.');
  }

  const now = nowIso_();
  const id = uuid_();
  const tanggal = formatDateYMD_(p.tanggal || todayYMD_());
  const row = [
    id,
    tanggal,
    p.jenis,
    p.dompet_id,
    p.dompet_tujuan_id || '',
    p.kategori_id || '',
    amt,
    String(p.catatan || '').trim(),
    p.goal_id || '',
    p.bill_id || '',
    actor,
    now,
    now,
    false,
  ];

  const sh = getSpreadsheet_().getSheetByName(SHEETS.TRANSACTIONS);
  sh.appendRow(row);
  logAudit_(actor, 'Tambah', 'Transaksi', id, p.jenis + ' Rp ' + formatNumber_(amt) + ' (' + (p.catatan || '-') + ')');

  // Cek ambang batas budget bila Pengeluaran (PRD F6 AC4)
  if (p.jenis === 'Pengeluaran' && p.kategori_id) {
    try { checkBudgetAlerts_(tanggal.slice(0, 7), p.kategori_id); } catch (e) { Logger.log('Budget alert err: ' + e); }
  }

  // Update status SavingsGoal otomatis bila Setoran Tabungan (PRD F7 AC4)
  if (p.jenis === 'Setoran Tabungan' && p.goal_id) {
    try { syncSavingsGoalStatus_(p.goal_id); } catch (e) { Logger.log('Goal sync err: ' + e); }
  }

  return { id: id, tanggal: tanggal, dicatat_oleh: actor };
}

function updateTransaction_(p, actor) {
  const amt = Number(p.jumlah);
  if (!p.id) throw new Error('ID transaksi tidak ditemukan.');
  if (!amt || amt <= 0) throw new Error('Jumlah transaksi harus lebih dari 0.');

  const sh = getSpreadsheet_().getSheetByName(SHEETS.TRANSACTIONS);
  const rowIdx = findRowIndexById_(sh, p.id);
  if (rowIdx === -1) throw new Error('Transaksi tidak ditemukan.');

  const existing = sh.getRange(rowIdx, 1, 1, HEADERS.Transactions.length).getValues()[0];
  const now = nowIso_();
  const tanggal = formatDateYMD_(p.tanggal || existing[1]);

  // Kolom dicatat_oleh (index 10) tidak boleh diubah manual (PRD 3.3)
  const updated = [
    existing[0],
    tanggal,
    p.jenis || existing[2],
    p.dompet_id || existing[3],
    p.dompet_tujuan_id !== undefined ? p.dompet_tujuan_id : existing[4],
    p.kategori_id !== undefined ? p.kategori_id : existing[5],
    amt,
    p.catatan !== undefined ? String(p.catatan).trim() : existing[7],
    p.goal_id !== undefined ? p.goal_id : existing[8],
    p.bill_id !== undefined ? p.bill_id : existing[9],
    existing[10],
    existing[11],
    now,
    false,
  ];

  sh.getRange(rowIdx, 1, 1, updated.length).setValues([updated]);
  logAudit_(actor, 'Ubah', 'Transaksi', p.id, updated[2] + ' Rp ' + formatNumber_(amt));
  return { id: p.id };
}

function deleteTransaction_(id, actor) {
  const sh = getSpreadsheet_().getSheetByName(SHEETS.TRANSACTIONS);
  const rowIdx = findRowIndexById_(sh, id);
  if (rowIdx === -1) throw new Error('Transaksi tidak ditemukan.');

  sh.getRange(rowIdx, 13).setValue(nowIso_());
  sh.getRange(rowIdx, 14).setValue(true); // soft delete
  logAudit_(actor, 'Hapus', 'Transaksi', id, 'Hapus lunak transaksi');
  return { id: id, deleted: true };
}

function saveWallet_(p, actor) {
  if (!p.nama) throw new Error('Nama dompet wajib diisi.');
  const sh = getSpreadsheet_().getSheetByName(SHEETS.WALLETS);
  const now = nowIso_();

  if (p.id) {
    const rowIdx = findRowIndexById_(sh, p.id);
    if (rowIdx === -1) throw new Error('Dompet tidak ditemukan.');
    const cur = sh.getRange(rowIdx, 1, 1, HEADERS.Wallets.length).getValues()[0];
    const updated = [
      cur[0],
      String(p.nama).trim(),
      p.jenis || cur[2],
      p.saldo_awal !== undefined ? Number(p.saldo_awal) : cur[3],
      p.urutan !== undefined ? Number(p.urutan) : cur[4],
      p.ikon || cur[5],
      p.warna || cur[6],
      p.aktif !== undefined ? Boolean(p.aktif) : toBool_(cur[7]),
      cur[8],
      now,
      false,
    ];
    sh.getRange(rowIdx, 1, 1, updated.length).setValues([updated]);
    logAudit_(actor, 'Ubah', 'Dompet', p.id, 'Ubah dompet ' + updated[1]);
    return { id: p.id };
  }

  const id = uuid_();
  const urutan = p.urutan !== undefined ? Number(p.urutan) : sh.getLastRow();
  sh.appendRow([
    id,
    String(p.nama).trim(),
    p.jenis || 'Rekening Bank',
    Number(p.saldo_awal) || 0,
    urutan,
    p.ikon || 'Wallet',
    p.warna || '#10b981',
    p.aktif !== undefined ? Boolean(p.aktif) : true,
    now,
    now,
    false,
  ]);
  logAudit_(actor, 'Tambah', 'Dompet', id, 'Tambah dompet ' + p.nama);
  return { id: id };
}

function deleteWallet_(id, actor) {
  const sh = getSpreadsheet_().getSheetByName(SHEETS.WALLETS);
  const rowIdx = findRowIndexById_(sh, id);
  if (rowIdx === -1) throw new Error('Dompet tidak ditemukan.');

  const txs = readSheetObjects_(SHEETS.TRANSACTIONS).filter(notDeleted_);
  const used = txs.some(function (t) { return t.dompet_id === id || t.dompet_tujuan_id === id; });

  if (used) {
    // PRD F4 AC4: Dompet yang sudah punya transaksi hanya bisa dinonaktifkan
    sh.getRange(rowIdx, 8).setValue(false);
    sh.getRange(rowIdx, 10).setValue(nowIso_());
    logAudit_(actor, 'Ubah', 'Dompet', id, 'Nonaktifkan dompet (sudah memiliki transaksi)');
    return { id: id, deactivated: true };
  }

  sh.getRange(rowIdx, 10).setValue(nowIso_());
  sh.getRange(rowIdx, 11).setValue(true);
  logAudit_(actor, 'Hapus', 'Dompet', id, 'Hapus lunak dompet');
  return { id: id, deleted: true };
}

function saveCategory_(p, actor) {
  if (!p.nama) throw new Error('Nama kategori wajib diisi.');
  const sh = getSpreadsheet_().getSheetByName(SHEETS.CATEGORIES);

  if (p.id) {
    const rowIdx = findRowIndexById_(sh, p.id);
    if (rowIdx === -1) throw new Error('Kategori tidak ditemukan.');
    const cur = sh.getRange(rowIdx, 1, 1, HEADERS.Categories.length).getValues()[0];
    const updated = [
      cur[0],
      String(p.nama).trim(),
      p.jenis || cur[2],
      p.ikon || cur[3],
      p.warna || cur[4],
      p.aktif !== undefined ? Boolean(p.aktif) : toBool_(cur[5]),
      false,
    ];
    sh.getRange(rowIdx, 1, 1, updated.length).setValues([updated]);
    logAudit_(actor, 'Ubah', 'Kategori', p.id, 'Ubah kategori ' + updated[1]);
    return { id: p.id };
  }

  const id = uuid_();
  sh.appendRow([
    id,
    String(p.nama).trim(),
    p.jenis || 'Pengeluaran',
    p.ikon || 'Tag',
    p.warna || '#10b981',
    p.aktif !== undefined ? Boolean(p.aktif) : true,
    false,
  ]);
  logAudit_(actor, 'Tambah', 'Kategori', id, 'Tambah kategori ' + p.nama);
  return { id: id };
}

function deleteCategory_(id, actor) {
  const sh = getSpreadsheet_().getSheetByName(SHEETS.CATEGORIES);
  const rowIdx = findRowIndexById_(sh, id);
  if (rowIdx === -1) throw new Error('Kategori tidak ditemukan.');

  const txs = readSheetObjects_(SHEETS.TRANSACTIONS).filter(notDeleted_);
  const used = txs.some(function (t) { return t.kategori_id === id; });

  if (used) {
    sh.getRange(rowIdx, 6).setValue(false);
    logAudit_(actor, 'Ubah', 'Kategori', id, 'Nonaktifkan kategori (sudah dipakai transaksi)');
    return { id: id, deactivated: true };
  }

  sh.getRange(rowIdx, 7).setValue(true);
  logAudit_(actor, 'Hapus', 'Kategori', id, 'Hapus lunak kategori');
  return { id: id, deleted: true };
}

function saveBudget_(p, actor) {
  if (!p.bulan || !p.kategori_id) throw new Error('Bulan dan kategori wajib diisi.');
  const nominal = Number(p.nominal_anggaran);
  if (!nominal || nominal <= 0) throw new Error('Nominal anggaran harus lebih dari 0.');

  const sh = getSpreadsheet_().getSheetByName(SHEETS.BUDGETS);
  const all = readSheetObjects_(SHEETS.BUDGETS);
  let targetId = p.id;

  // Cegah duplikasi bulan + kategori
  if (!targetId) {
    const dup = all.find(function (b) {
      return notDeleted_(b) && String(b.bulan).slice(0, 7) === String(p.bulan).slice(0, 7) && b.kategori_id === p.kategori_id;
    });
    if (dup) targetId = dup.id;
  }

  if (targetId) {
    const rowIdx = findRowIndexById_(sh, targetId);
    if (rowIdx !== -1) {
      sh.getRange(rowIdx, 1, 1, 6).setValues([[
        targetId,
        String(p.bulan).slice(0, 7),
        p.kategori_id,
        nominal,
        Number(p.ambang_peringatan) || 80,
        false,
      ]]);
      logAudit_(actor, 'Ubah', 'Anggaran', targetId, 'Anggaran ' + p.bulan + ': Rp ' + formatNumber_(nominal));
      return { id: targetId };
    }
  }

  const id = uuid_();
  sh.appendRow([id, String(p.bulan).slice(0, 7), p.kategori_id, nominal, Number(p.ambang_peringatan) || 80, false]);
  logAudit_(actor, 'Tambah', 'Anggaran', id, 'Anggaran ' + p.bulan + ': Rp ' + formatNumber_(nominal));
  return { id: id };
}

function deleteBudget_(id, actor) {
  const sh = getSpreadsheet_().getSheetByName(SHEETS.BUDGETS);
  const rowIdx = findRowIndexById_(sh, id);
  if (rowIdx === -1) throw new Error('Anggaran tidak ditemukan.');
  sh.getRange(rowIdx, 6).setValue(true);
  logAudit_(actor, 'Hapus', 'Anggaran', id, 'Hapus anggaran');
  return { id: id };
}

function copyBudgetFromPrevMonth_(targetMonth, actor) {
  const parts = String(targetMonth).split('-');
  const d = new Date(Number(parts[0]), Number(parts[1]) - 2, 1);
  const prevMonth = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');

  const budgets = readSheetObjects_(SHEETS.BUDGETS).filter(notDeleted_);
  const prevBudgets = budgets.filter(function (b) { return String(b.bulan).slice(0, 7) === prevMonth; });
  if (prevBudgets.length === 0) {
    throw new Error('Tidak ada anggaran pada bulan sebelumnya (' + prevMonth + ').');
  }

  const existingTarget = budgets.filter(function (b) { return String(b.bulan).slice(0, 7) === targetMonth; });
  const existingCatIds = existingTarget.map(function (b) { return b.kategori_id; });

  const sh = getSpreadsheet_().getSheetByName(SHEETS.BUDGETS);
  let copied = 0;
  prevBudgets.forEach(function (b) {
    if (existingCatIds.indexOf(b.kategori_id) === -1) {
      sh.appendRow([uuid_(), targetMonth, b.kategori_id, Number(b.nominal_anggaran), Number(b.ambang_peringatan) || 80, false]);
      copied++;
    }
  });

  logAudit_(actor, 'Tambah', 'Anggaran', targetMonth, 'Salin ' + copied + ' anggaran dari ' + prevMonth);
  return { copied: copied, from: prevMonth, to: targetMonth };
}

function saveSavingsGoal_(p, actor) {
  if (!p.nama) throw new Error('Nama target tabungan wajib diisi.');
  const target = Number(p.target_nominal);
  if (!target || target <= 0) throw new Error('Target nominal harus lebih dari 0.');

  const sh = getSpreadsheet_().getSheetByName(SHEETS.SAVINGS_GOALS);
  if (p.id) {
    const rowIdx = findRowIndexById_(sh, p.id);
    if (rowIdx === -1) throw new Error('Target tabungan tidak ditemukan.');
    sh.getRange(rowIdx, 1, 1, 8).setValues([[
      p.id,
      String(p.nama).trim(),
      target,
      p.tenggat ? formatDateYMD_(p.tenggat) : '',
      p.dompet_id || '',
      String(p.catatan || '').trim(),
      p.status || 'Aktif',
      false,
    ]]);
    logAudit_(actor, 'Ubah', 'Target Tabungan', p.id, 'Ubah target ' + p.nama);
    return { id: p.id };
  }

  const id = uuid_();
  sh.appendRow([
    id,
    String(p.nama).trim(),
    target,
    p.tenggat ? formatDateYMD_(p.tenggat) : '',
    p.dompet_id || '',
    String(p.catatan || '').trim(),
    p.status || 'Aktif',
    false,
  ]);
  logAudit_(actor, 'Tambah', 'Target Tabungan', id, 'Tambah target ' + p.nama);
  return { id: id };
}

function deleteSavingsGoal_(id, actor) {
  const sh = getSpreadsheet_().getSheetByName(SHEETS.SAVINGS_GOALS);
  const rowIdx = findRowIndexById_(sh, id);
  if (rowIdx === -1) throw new Error('Target tabungan tidak ditemukan.');
  sh.getRange(rowIdx, 8).setValue(true);
  logAudit_(actor, 'Hapus', 'Target Tabungan', id, 'Hapus target tabungan');
  return { id: id };
}

function syncSavingsGoalStatus_(goalId) {
  const sh = getSpreadsheet_().getSheetByName(SHEETS.SAVINGS_GOALS);
  const rowIdx = findRowIndexById_(sh, goalId);
  if (rowIdx === -1) return;
  const row = sh.getRange(rowIdx, 1, 1, 8).getValues()[0];
  const target = Number(row[2]) || 0;
  const txs = readSheetObjects_(SHEETS.TRANSACTIONS).filter(function (t) {
    return notDeleted_(t) && t.jenis === 'Setoran Tabungan' && t.goal_id === goalId;
  });
  const sum = txs.reduce(function (acc, t) { return acc + (Number(t.jumlah) || 0); }, 0);
  if (target > 0 && sum >= target && row[6] === 'Aktif') {
    sh.getRange(rowIdx, 7).setValue('Tercapai');
  }
}

function saveBill_(p, actor) {
  if (!p.nama) throw new Error('Nama tagihan wajib diisi.');
  if (!p.tanggal_jatuh_tempo_berikutnya) throw new Error('Tanggal jatuh tempo wajib diisi.');

  const sh = getSpreadsheet_().getSheetByName(SHEETS.BILLS);
  const due = formatDateYMD_(p.tanggal_jatuh_tempo_berikutnya);

  if (p.id) {
    const rowIdx = findRowIndexById_(sh, p.id);
    if (rowIdx === -1) throw new Error('Tagihan tidak ditemukan.');
    sh.getRange(rowIdx, 1, 1, HEADERS.Bills.length).setValues([[
      p.id,
      String(p.nama).trim(),
      Number(p.nominal) || 0,
      p.kategori_id || '',
      p.dompet_id || '',
      due,
      p.pola_ulang || 'Bulanan',
      Number(p.interval_hari) || 30,
      String(p.pengingat_hari_sebelum || '7,3,1,0'),
      p.kanal || 'Keduanya',
      p.penerima || 'Keduanya',
      String(p.catatan || '').trim(),
      p.aktif !== undefined ? Boolean(p.aktif) : true,
      false,
    ]]);
    logAudit_(actor, 'Ubah', 'Tagihan', p.id, 'Ubah tagihan ' + p.nama);
    return { id: p.id };
  }

  const id = uuid_();
  sh.appendRow([
    id,
    String(p.nama).trim(),
    Number(p.nominal) || 0,
    p.kategori_id || '',
    p.dompet_id || '',
    due,
    p.pola_ulang || 'Bulanan',
    Number(p.interval_hari) || 30,
    String(p.pengingat_hari_sebelum || '7,3,1,0'),
    p.kanal || 'Keduanya',
    p.penerima || 'Keduanya',
    String(p.catatan || '').trim(),
    p.aktif !== undefined ? Boolean(p.aktif) : true,
    false,
  ]);
  logAudit_(actor, 'Tambah', 'Tagihan', id, 'Tambah tagihan ' + p.nama);
  return { id: id };
}

function deleteBill_(id, actor) {
  const sh = getSpreadsheet_().getSheetByName(SHEETS.BILLS);
  const rowIdx = findRowIndexById_(sh, id);
  if (rowIdx === -1) throw new Error('Tagihan tidak ditemukan.');
  sh.getRange(rowIdx, 14).setValue(true);
  logAudit_(actor, 'Hapus', 'Tagihan', id, 'Hapus tagihan');
  return { id: id };
}

function payBill_(p, actor) {
  if (!p.bill_id) throw new Error('ID tagihan wajib diisi.');
  const sh = getSpreadsheet_().getSheetByName(SHEETS.BILLS);
  const rowIdx = findRowIndexById_(sh, p.bill_id);
  if (rowIdx === -1) throw new Error('Tagihan tidak ditemukan.');

  const bill = sh.getRange(rowIdx, 1, 1, HEADERS.Bills.length).getValues()[0];
  const nominalBayar = Number(p.nominal_bayar || bill[2]);
  if (!nominalBayar || nominalBayar <= 0) throw new Error('Nominal pembayaran harus lebih dari 0.');
  const dompetId = p.dompet_id || bill[4];
  if (!dompetId) throw new Error('Dompet pembayaran wajib dipilih.');

  const tanggalBayar = formatDateYMD_(p.tanggal_bayar || todayYMD_());
  const periodeDue = formatDateYMD_(bill[5]);

  // 1. Catat sebagai transaksi Pengeluaran (PRD F8 AC6)
  const txRes = saveTransaction_({
    tanggal: tanggalBayar,
    jenis: 'Pengeluaran',
    dompet_id: dompetId,
    kategori_id: p.kategori_id || bill[3] || getFallbackExpenseCatId_(),
    jumlah: nominalBayar,
    catatan: 'Bayar tagihan: ' + bill[1] + (p.catatan ? ' (' + p.catatan + ')' : ''),
    bill_id: p.bill_id,
  }, actor);

  // 2. Catat di BillPayments
  const paySh = getSpreadsheet_().getSheetByName(SHEETS.BILL_PAYMENTS);
  const payId = uuid_();
  paySh.appendRow([payId, p.bill_id, periodeDue, tanggalBayar, nominalBayar, txRes.id, actor]);

  // 3. Majukan jatuh tempo untuk tagihan berulang atau nonaktifkan jika Sekali
  const pola = bill[6];
  if (pola === 'Sekali') {
    sh.getRange(rowIdx, 13).setValue(false); // aktif = false
  } else {
    const nextDue = advanceDueDate_(periodeDue, pola, Number(bill[7]) || 30);
    sh.getRange(rowIdx, 6).setValue(nextDue);
  }

  logAudit_(actor, 'Tambah', 'Pembayaran Tagihan', payId, 'Bayar ' + bill[1] + ' Rp ' + formatNumber_(nominalBayar));
  return { payment_id: payId, transaction_id: txRes.id };
}

function saveSettings_(p, actor) {
  const sh = getSpreadsheet_().getSheetByName(SHEETS.SETTINGS);
  const rows = sh.getDataRange().getValues();
  const keyToRow = {};
  for (let i = 1; i < rows.length; i++) {
    keyToRow[String(rows[i][0])] = i + 1;
  }

  const allowedKeys = [
    'nama_aplikasi', 'logo_file_id', 'logo_thumbnail', 'warna_utama',
    'warna_aksen', 'mode_tema', 'jam_kirim_pengingat', 'ambang_budget_default', 'kanal_default',
  ];

  allowedKeys.forEach(function (k) {
    if (p[k] !== undefined) {
      if (keyToRow[k]) {
        sh.getRange(keyToRow[k], 2).setValue(String(p[k]));
      } else {
        sh.appendRow([k, String(p[k])]);
      }
    }
  });

  logAudit_(actor, 'Ubah', 'Pengaturan', 'Settings', 'Perbarui pengaturan identitas/notifikasi');
  return getSettingsMap_();
}

function saveUser_(p, actor) {
  if (!p.id || !p.email || !p.nama) throw new Error('ID, email, dan nama pengguna wajib diisi.');
  const sh = getSpreadsheet_().getSheetByName(SHEETS.USERS);
  const rowIdx = findRowIndexById_(sh, p.id);
  if (rowIdx === -1) throw new Error('Pengguna tidak ditemukan.');

  const cur = sh.getRange(rowIdx, 1, 1, HEADERS.Users.length).getValues()[0];
  const newPinHash = (p.pin_baru && String(p.pin_baru).trim().length >= 4)
    ? sha256_(String(p.pin_baru).trim())
    : cur[5];

  sh.getRange(rowIdx, 1, 1, HEADERS.Users.length).setValues([[
    cur[0],
    String(p.email).trim().toLowerCase(),
    String(p.nama).trim(),
    p.aktif !== undefined ? Boolean(p.aktif) : toBool_(cur[3]),
    String(p.no_wa || '').trim(),
    newPinHash,
    cur[6],
  ]]);

  logAudit_(actor, 'Ubah', 'Pengguna', p.id, 'Perbarui data pengguna ' + p.nama);
  return { id: p.id };
}

/* ============================================================================
 * 6. PENGINGAT OTOMATIS (EMAIL & FONNTE WHATSAPP) + BUDGET ALERT + BACKUP
 * ========================================================================== */

function sendDailyReminders() {
  const settings = getSettingsMap_();
  const appName = settings.nama_aplikasi || 'Keuangan Digital';
  const todayYmd = todayYMD_();
  const users = readSheetObjects_(SHEETS.USERS).filter(function (u) { return toBool_(u.aktif); });
  const bills = readSheetObjects_(SHEETS.BILLS).filter(function (b) { return notDeleted_(b) && toBool_(b.aktif); });
  const logs = readSheetObjects_(SHEETS.REMINDER_LOG);

  const sentCount = { email: 0, wa: 0, skipped: 0 };

  bills.forEach(function (bill) {
    const due = formatDateYMD_(bill.tanggal_jatuh_tempo_berikutnya);
    const daysLeft = diffDaysYMD_(todayYmd, due);
    const scheduleDays = String(bill.pengingat_hari_sebelum || '7,3,1,0')
      .split(',')
      .map(function (x) { return parseInt(x.trim(), 10); })
      .filter(function (x) { return !isNaN(x); });

    // Kirim jika cocok dengan jadwal H-N atau sudah terlambat (diingatkan harian per PRD F8 AC7)
    const shouldRemind = scheduleDays.indexOf(daysLeft) !== -1 || daysLeft < 0;
    if (!shouldRemind) return;

    const hariKey = daysLeft < 0 ? ('OVERDUE_' + todayYmd) : String(daysLeft);
    const recipients = resolveRecipients_(users, bill.penerima || 'Keduanya');
    const channels = resolveChannels_(bill.kanal || 'Keduanya');

    const statusText = daysLeft < 0
      ? ('Terlambat ' + Math.abs(daysLeft) + ' hari')
      : (daysLeft === 0 ? 'Jatuh tempo hari ini' : (daysLeft + ' hari lagi'));

    const subject = '[' + appName + '] Pengingat Tagihan: ' + bill.nama + ' (' + statusText + ')';
    const message = [
      '*' + appName + ' — Pengingat Tagihan*',
      'Tagihan: ' + bill.nama,
      'Jatuh tempo: ' + due + ' (' + statusText + ')',
      'Perkiraan nominal: Rp ' + formatNumber_(Number(bill.nominal) || 0),
      bill.catatan ? ('Catatan: ' + bill.catatan) : '',
      'Silakan buka aplikasi untuk menandai sudah dibayar.',
    ].filter(Boolean).join('\n');

    recipients.forEach(function (user) {
      channels.forEach(function (ch) {
        const alreadySent = logs.some(function (l) {
          return l.bill_id === bill.id &&
            formatDateYMD_(l.periode_jatuh_tempo) === due &&
            String(l.hari_sebelum) === hariKey &&
            l.kanal === ch &&
            l.penerima === user.nama &&
            l.status === 'Terkirim';
        });

        if (alreadySent) {
          sentCount.skipped++;
          return;
        }

        if (ch === 'Email' && user.email) {
          try {
            MailApp.sendEmail(user.email, subject, message.replace(/\*/g, ''));
            appendReminderLog_(bill.id, due, hariKey, 'Email', user.nama, 'Terkirim', '');
            sentCount.email++;
          } catch (err) {
            appendReminderLog_(bill.id, due, hariKey, 'Email', user.nama, 'Gagal', err.toString());
          }
        } else if (ch === 'WhatsApp' && user.no_wa) {
          const waRes = sendFonnteWhatsApp_(user.no_wa, message);
          appendReminderLog_(bill.id, due, hariKey, 'WhatsApp', user.nama, waRes.ok ? 'Terkirim' : 'Gagal', waRes.error || '');
          if (waRes.ok) sentCount.wa++;
        }
      });
    });
  });

  return sentCount;
}

function checkBudgetAlerts_(bulan, kategoriId) {
  const budgets = readSheetObjects_(SHEETS.BUDGETS).filter(function (b) {
    return notDeleted_(b) && String(b.bulan).slice(0, 7) === bulan && b.kategori_id === kategoriId;
  });
  if (budgets.length === 0) return;

  const budget = budgets[0];
  const limit = Number(budget.nominal_anggaran) || 0;
  const threshold = Number(budget.ambang_peringatan) || 80;
  if (limit <= 0) return;

  const txs = readSheetObjects_(SHEETS.TRANSACTIONS).filter(function (t) {
    return notDeleted_(t) && t.jenis === 'Pengeluaran' && t.kategori_id === kategoriId && formatDateYMD_(t.tanggal).slice(0, 7) === bulan;
  });
  const spent = txs.reduce(function (acc, t) { return acc + (Number(t.jumlah) || 0); }, 0);
  const pct = Math.round((spent / limit) * 100);
  if (pct < threshold) return;

  const level = pct >= 100 ? '100' : String(threshold);
  const logKey = 'BUDGET_' + kategoriId;
  const logs = readSheetObjects_(SHEETS.REMINDER_LOG);
  const alreadySent = logs.some(function (l) {
    return l.bill_id === logKey && String(l.periode_jatuh_tempo) === bulan && String(l.hari_sebelum) === level && l.status === 'Terkirim';
  });
  if (alreadySent) return;

  const cats = readSheetObjects_(SHEETS.CATEGORIES);
  const cat = cats.find(function (c) { return c.id === kategoriId; });
  const catName = cat ? cat.nama : 'Kategori';
  const settings = getSettingsMap_();
  const appName = settings.nama_aplikasi || 'Keuangan Digital';
  const users = readSheetObjects_(SHEETS.USERS).filter(function (u) { return toBool_(u.aktif); });
  const channels = resolveChannels_(settings.kanal_default || 'Keduanya');

  const msg = [
    '*' + appName + ' — Peringatan Anggaran*',
    'Kategori: ' + catName + ' (' + bulan + ')',
    'Terpakai: Rp ' + formatNumber_(spent) + ' dari Rp ' + formatNumber_(limit) + ' (' + pct + '%)',
    pct >= 100 ? 'Status: Anggaran telah TERLEWATI!' : 'Status: Mendekati batas anggaran.',
  ].join('\n');

  users.forEach(function (u) {
    channels.forEach(function (ch) {
      if (ch === 'Email' && u.email) {
        try {
          MailApp.sendEmail(u.email, '[' + appName + '] Peringatan Anggaran ' + catName + ' (' + pct + '%)', msg.replace(/\*/g, ''));
          appendReminderLog_(logKey, bulan, level, 'Email', u.nama, 'Terkirim', '');
        } catch (err) {
          appendReminderLog_(logKey, bulan, level, 'Email', u.nama, 'Gagal', err.toString());
        }
      } else if (ch === 'WhatsApp' && u.no_wa) {
        const res = sendFonnteWhatsApp_(u.no_wa, msg);
        appendReminderLog_(logKey, bulan, level, 'WhatsApp', u.nama, res.ok ? 'Terkirim' : 'Gagal', res.error || '');
      }
    });
  });
}

function sendFonnteWhatsApp_(target, message) {
  const token = PropertiesService.getScriptProperties().getProperty('FONNTE_TOKEN');
  if (!token) {
    return { ok: false, error: 'FONNTE_TOKEN belum diisi di Script Properties.' };
  }
  try {
    const resp = UrlFetchApp.fetch('https://api.fonnte.com/send', {
      method: 'post',
      headers: { Authorization: token },
      payload: { target: String(target), message: String(message), countryCode: '62' },
      muteHttpExceptions: true,
    });
    const code = resp.getResponseCode();
    const body = JSON.parse(resp.getContentText() || '{}');
    if (code >= 200 && code < 300 && body.status !== false) {
      return { ok: true };
    }
    return { ok: false, error: body.reason || ('HTTP ' + code) };
  } catch (err) {
    return { ok: false, error: err.toString() };
  }
}

function weeklyBackup() {
  const ss = getSpreadsheet_();
  const folderName = 'Keuangan Digital Backups';
  const folders = DriveApp.getFoldersByName(folderName);
  const folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(folderName);

  const stamp = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd_HHmm');
  DriveApp.getFileById(ss.getId()).makeCopy(ss.getName() + '_Backup_' + stamp, folder);

  // Simpan maksimal 8 cadangan terakhir (PRD 6.3)
  const files = [];
  const iter = folder.getFiles();
  while (iter.hasNext()) {
    const f = iter.next();
    files.push({ file: f, created: f.getDateCreated().getTime() });
  }
  files.sort(function (a, b) { return b.created - a.created; });
  for (let i = 8; i < files.length; i++) {
    files[i].file.setTrashed(true);
  }
}

/* ============================================================================
 * 7. FUNGSI UTILITAS INTERNAL
 * ========================================================================== */

function getSpreadsheet_() {
  const propId = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  return propId ? SpreadsheetApp.openById(propId) : SpreadsheetApp.getActiveSpreadsheet();
}

function verifyApiSecret_(incomingSecret) {
  const expected = PropertiesService.getScriptProperties().getProperty('API_SECRET');
  if (expected && String(incomingSecret || '') !== String(expected)) {
    throw new Error('Unauthorized: API_SECRET tidak valid.');
  }
}

function readSheetObjects_(sheetName) {
  const sh = getSpreadsheet_().getSheetByName(sheetName);
  if (!sh || sh.getLastRow() <= 1) return [];
  const data = sh.getDataRange().getValues();
  const headers = data[0];
  const out = [];
  for (let i = 1; i < data.length; i++) {
    const obj = {};
    for (let j = 0; j < headers.length; j++) {
      obj[headers[j]] = data[i][j];
    }
    out.push(obj);
  }
  return out;
}

function getSettingsMap_() {
  const rows = readSheetObjects_(SHEETS.SETTINGS);
  const map = {};
  rows.forEach(function (r) {
    if (r.kunci) map[String(r.kunci)] = String(r.nilai !== undefined ? r.nilai : '');
  });
  return map;
}

function findRowIndexById_(sh, id) {
  if (sh.getLastRow() <= 1) return -1;
  const ids = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) return i + 2;
  }
  return -1;
}

function logAudit_(actor, aksi, entitas, entitasId, ringkasan) {
  const sh = getSpreadsheet_().getSheetByName(SHEETS.AUDIT_LOG);
  if (!sh) return;
  sh.appendRow([uuid_(), nowIso_(), actor, aksi, entitas, entitasId, ringkasan]);
}

function appendReminderLog_(billId, periode, hariSebelum, kanal, penerima, status, errMsg) {
  const sh = getSpreadsheet_().getSheetByName(SHEETS.REMINDER_LOG);
  if (!sh) return;
  sh.appendRow([uuid_(), billId, periode, String(hariSebelum), kanal, penerima, status, errMsg || '', nowIso_()]);
}

function getFallbackExpenseCatId_() {
  const cats = readSheetObjects_(SHEETS.CATEGORIES).filter(function (c) {
    return notDeleted_(c) && c.jenis === 'Pengeluaran';
  });
  return cats.length > 0 ? cats[0].id : '';
}

function advanceDueDate_(ymd, pola, intervalHari) {
  const p = ymd.split('-').map(Number);
  const d = new Date(p[0], p[1] - 1, p[2]);
  if (pola === 'Mingguan') d.setDate(d.getDate() + 7);
  else if (pola === 'Bulanan') d.setMonth(d.getMonth() + 1);
  else if (pola === 'Tahunan') d.setFullYear(d.getFullYear() + 1);
  else d.setDate(d.getDate() + (intervalHari || 30));
  return Utilities.formatDate(d, TZ, 'yyyy-MM-dd');
}

function resolveRecipients_(users, penerima) {
  if (penerima === 'Keduanya') return users;
  return users.filter(function (u) { return String(u.nama).toLowerCase() === String(penerima).toLowerCase(); });
}

function resolveChannels_(kanal) {
  if (kanal === 'Keduanya') return ['Email', 'WhatsApp'];
  return [kanal];
}

function notDeleted_(row) {
  return !toBool_(row.is_deleted);
}

function toBool_(v) {
  return v === true || String(v).toLowerCase() === 'true';
}

function uuid_() {
  return Utilities.getUuid();
}

function nowIso_() {
  return Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd'T'HH:mm:ssXXX");
}

function todayYMD_() {
  return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
}

function formatDateYMD_(val) {
  if (!val) return '';
  if (val instanceof Date) return Utilities.formatDate(val, TZ, 'yyyy-MM-dd');
  return String(val).slice(0, 10);
}

function diffDaysYMD_(fromYmd, toYmd) {
  const a = fromYmd.split('-').map(Number);
  const b = toYmd.split('-').map(Number);
  const utcA = Date.UTC(a[0], a[1] - 1, a[2]);
  const utcB = Date.UTC(b[0], b[1] - 1, b[2]);
  return Math.round((utcB - utcA) / 86400000);
}

function formatNumber_(num) {
  return String(Math.round(Number(num) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function sha256_(text) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(text), Utilities.Charset.UTF_8);
  return bytes.map(function (b) {
    const v = (b < 0) ? b + 256 : b;
    return v.toString(16).padStart(2, '0');
  }).join('');
}

function invalidateCache_() {
  try { CacheService.getScriptCache().remove(CACHE_KEY_INIT); } catch (_) {}
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

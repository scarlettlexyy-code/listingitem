/**
 * PENDATAAN ASET VILLA - Code.gs
 * Bisa dipakai sebagai Web App langsung, atau sebagai API untuk situs di GitHub + Vercel.
 */

const SHEET_NAME = 'Data Aset';
const HEADERS = [
  'Timestamp', 'Jenis Barang', 'Lokasi Barang', 'Merek', 'Nomor Seri',
  'Model/Tipe', 'Nama Pengecek', 'Tanggal Pengecekan', 'Lokasi Pengecekan',
  'Kondisi', 'Perkiraan Harga (Rp)', 'Seri Otomatis', 'Model Otomatis'
];

const JENIS = {
  'AC': 'AC', 'Pompa Kolam': 'PKL', 'Pompa Submersible': 'PSB',
  'Pompa Pendorong': 'PPD', 'APC Pompa': 'APC', 'Televisi': 'TV',
  'Speaker': 'SPK', 'Kulkas': 'KLK', 'Ceiling Fan': 'CFN', 'Ketel': 'KTL',
  'Kompor Induksi': 'KIN', 'Water Heater': 'WHT', 'Hair Dryer': 'HDR', 'SDB': 'SDB'
};
const LOKASI = ['Living', 'Main Room', 'Second Room', 'Third Room'];
const KONDISI = ['Baik', 'Cukup Baik', 'Perlu Perbaikan', 'Rusak'];

/* ---------- Web App ---------- */
// Semua respons API berbentuk {ok:true,data:...} atau {ok:false,error:'...'}
// sesuai yang dibaca index.html (Apps Script langsung maupun Vercel).
function doGet(e) {
  const p = (e && e.parameter) || {};
  try {
    switch (p.action) {
      case 'ping':      return json_({ ok: true, data: 'pong' });
      case 'config':    return json_({ ok: true, data: getConfig() });
      case 'list':      return json_({ ok: true, data: getDaftar(Number(p.limit) || 100) });
      case 'dashboard': return json_({ ok: true, data: getDashboard() });
      case 'lokcek':    return json_({ ok: true, data: getLokasiCek() });
      case 'search':
        return json_({ ok: true, data: cariData({
          q: p.q, lokasiCek: p.lokasiCek, jenis: p.jenis, lokasi: p.lokasi, kondisi: p.kondisi
        }) });
    }
    return halaman_();
  } catch (err) {
    return json_({ ok: false, error: String((err && err.message) || err) });
  }
}

// Dikirim dari Vercel sebagai text/plain agar tidak kena preflight CORS
function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) || '{}';
    const body = JSON.parse(raw);
    const aksi = body.action || 'simpan';
    if (aksi === 'simpan') return json_(simpanAset(body));
    throw new Error('Aksi tidak dikenal: ' + aksi);
  } catch (err) {
    return json_({ ok: false, error: String((err && err.message) || err) });
  }
}

// Halaman aplikasi bila dibuka langsung dari URL Apps Script.
// Jika file "Index" tidak ada di proyek, cukup balas status API (mode Vercel).
function halaman_() {
  try {
    if (action) return json_({ ok: false, error: 'Aksi tidak dikenal: ' + action + '. Deploy ulang Code.gs terbaru sebagai Versi baru.' });
  return HtmlService.createHtmlOutputFromFile('Index')
      .setTitle('Pendataan Aset Villa')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  } catch (err) {
    return json_({ ok: true, data: 'API Aset Villa aktif.' });
  }
}

// Jalankan SEKALI dari editor (pilih fungsi setup > Run) untuk memberi izin
// dan membuat sheet "Data Aset" beserta header-nya.
function setup() {
  const sh = getSheet_();
  Logger.log('Siap. Spreadsheet: ' + getSS_().getUrl() + ' | Sheet: ' + sh.getName());
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/* ---------- Konfigurasi untuk form ---------- */
function getConfig() {
  return { jenis: Object.keys(JENIS), lokasi: LOKASI, kondisi: KONDISI };
}

/* ---------- Spreadsheet ---------- */
function getSS_() {
  let ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss) return ss;
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('SS_ID');
  if (id) return SpreadsheetApp.openById(id);
  ss = SpreadsheetApp.create('Database Aset Villa');
  props.setProperty('SS_ID', ss.getId());
  return ss;
}

function getSheet_() {
  const ss = getSS_();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS])
      .setFontWeight('bold').setBackground('#C9A24B').setFontColor('#1a1408');
    sh.setFrozenRows(1);
    // Kolom teks agar nomor seri/model tidak diubah Sheets menjadi angka/tanggal
    try {
      sh.getRange(2, 5, sh.getMaxRows() - 1, 2).setNumberFormat('@');
      sh.getRange(2, 8, sh.getMaxRows() - 1, 1).setNumberFormat('@');
    } catch (e) {}
  }
  return sh;
}

/* ---------- Simpan ---------- */
function simpanAset(d) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const jenis = String(d.jenis || '').trim();
    const lokasi = String(d.lokasi || '').trim();
    const nama = String(d.namaPengecek || '').trim();
    const tgl = String(d.tanggal || '').trim();
    const lokCek = String(d.lokasiPengecekan || '').trim();
    const kondisi = String(d.kondisi || '').trim();

    if (!JENIS[jenis]) throw new Error('Jenis barang tidak valid.');
    if (LOKASI.indexOf(lokasi) < 0) throw new Error('Lokasi barang tidak valid.');
    if (!nama) throw new Error('Nama pengecek wajib diisi.');
    if (!tgl) throw new Error('Tanggal pengecekan wajib diisi.');
    if (!lokCek) throw new Error('Lokasi pengecekan wajib diisi.');
    if (KONDISI.indexOf(kondisi) < 0) throw new Error('Kondisi barang tidak valid.');

    const harga = Number(String(d.harga || '0').replace(/[^\d]/g, '')) || 0;

    const sh = getSheet_();
    const kode = JENIS[jenis];
    const urut = Math.max(sh.getLastRow(), 1); // jumlah baris data + 1
    const ymd = tgl.replace(/-/g, '');
    const rand = Math.random().toString(36).substring(2, 5).toUpperCase();

    let seri = String(d.nomorSeri || '').trim();
    let model = String(d.model || '').trim();
    let seriAuto = 'Tidak', modelAuto = 'Tidak';

    if (!seri) {
      seri = 'SN-' + kode + '-' + ymd + '-' + ('000' + urut).slice(-4) + rand;
      seriAuto = 'Ya';
    }
    if (!model) {
      model = 'MDL-' + kode + '-' + ('000' + urut).slice(-4);
      modelAuto = 'Ya';
    }

    const row = [
      new Date(), jenis, lokasi, String(d.merek || '').trim() || '-', seri,
      model, nama, tgl, lokCek, kondisi, harga, seriAuto, modelAuto
    ];
    const target = sh.getLastRow() + 1;
    sh.getRange(target, 1, 1, row.length).setValues([row]);
    sh.getRange(target, 11).setNumberFormat('#,##0');

    return { ok: true, nomorSeri: seri, model: model, seriAuto: seriAuto, modelAuto: modelAuto };
  } finally {
    lock.releaseLock();
  }
}

/* ---------- Daftar terbaru ---------- */
function getDaftar(limit) {
  const sh = getSheet_();
  const last = sh.getLastRow();
  if (last < 2) return [];
  const n = Math.min(limit || 50, last - 1);
  const vals = sh.getRange(last - n + 1, 1, n, HEADERS.length).getDisplayValues();
  return vals.reverse().map(function (r) {
    return {
      jenis: r[1], lokasi: r[2], merek: r[3], nomorSeri: r[4], model: r[5],
      pengecek: r[6], tanggal: r[7], lokasiPengecekan: r[8],
      kondisi: r[9], harga: r[10]
    };
  });
}


/* ---------- Helper baca semua data ---------- */
function semuaData_() {
  const sh = getSheet_();
  const last = sh.getLastRow();
  if (last < 2) return [];
  const vals = sh.getRange(2, 1, last - 1, HEADERS.length).getDisplayValues();
  const hargaRaw = sh.getRange(2, 11, last - 1, 1).getValues();
  return vals.map(function (r, i) {
    return {
      jenis: r[1], lokasi: r[2], merek: r[3], nomorSeri: r[4], model: r[5],
      pengecek: r[6], tanggal: r[7], lokasiPengecekan: r[8], kondisi: r[9],
      harga: r[10], hargaNum: Number(hargaRaw[i][0]) || 0
    };
  });
}

/* ---------- Daftar lokasi pengecekan (untuk filter) ---------- */
function getLokasiCek() {
  const seen = {};
  semuaData_().forEach(function (x) {
    const k = x.lokasiPengecekan.trim();
    if (k) seen[k.toLowerCase()] = seen[k.toLowerCase()] || k;
  });
  return Object.keys(seen).map(function (k) { return seen[k]; }).sort();
}

/* ---------- Pencarian ---------- */
function cariData(f) {
  f = f || {};
  const q = String(f.q || '').toLowerCase().trim();
  const lc = String(f.lokasiCek || '').toLowerCase().trim();
  const hasil = semuaData_().filter(function (x) {
    if (f.jenis && x.jenis !== f.jenis) return false;
    if (f.lokasi && x.lokasi !== f.lokasi) return false;
    if (f.kondisi && x.kondisi !== f.kondisi) return false;
    if (lc && x.lokasiPengecekan.toLowerCase().indexOf(lc) < 0) return false;
    if (q) {
      const gabung = [x.jenis, x.lokasi, x.merek, x.nomorSeri, x.model, x.pengecek,
        x.lokasiPengecekan, x.tanggal].join(' ').toLowerCase();
      if (gabung.indexOf(q) < 0) return false;
    }
    return true;
  });
  return hasil.reverse().slice(0, 200);
}

/* ---------- Dashboard ---------- */
function getDashboard() {
  const data = semuaData_();
  const kond = {}; KONDISI.forEach(function (k) { kond[k] = 0; });
  const perJenis = {}; Object.keys(JENIS).forEach(function (j) {
    perJenis[j] = { total: 0 }; KONDISI.forEach(function (k) { perJenis[j][k] = 0; });
  });
  const perLokasi = {}; LOKASI.forEach(function (l) {
    perLokasi[l] = { total: 0 }; KONDISI.forEach(function (k) { perLokasi[l][k] = 0; });
  });
  const villa = {};
  let nilai = 0;
  const perhatian = [];

  data.forEach(function (x) {
    if (kond[x.kondisi] !== undefined) kond[x.kondisi]++;
    if (perJenis[x.jenis]) { perJenis[x.jenis].total++; perJenis[x.jenis][x.kondisi]++; }
    if (perLokasi[x.lokasi]) { perLokasi[x.lokasi].total++; perLokasi[x.lokasi][x.kondisi]++; }
    const lk = x.lokasiPengecekan.trim() || '-';
    const key = lk.toLowerCase();
    if (!villa[key]) { villa[key] = { nama: lk, total: 0 }; KONDISI.forEach(function (k) { villa[key][k] = 0; }); }
    villa[key].total++;
    if (villa[key][x.kondisi] !== undefined) villa[key][x.kondisi]++;
    nilai += x.hargaNum;
    if (x.kondisi === 'Rusak' || x.kondisi === 'Perlu Perbaikan') perhatian.push(x);
  });

  const villaArr = Object.keys(villa).map(function (k) { return villa[k]; })
    .sort(function (a, b) { return b.total - a.total; });

  return {
    total: data.length, kondisi: kond, perJenis: perJenis, perLokasi: perLokasi,
    villa: villaArr, totalVilla: villaArr.length, totalNilai: nilai,
    perhatian: perhatian.reverse().slice(0, 15)
  };
}

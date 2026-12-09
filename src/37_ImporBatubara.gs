/**
 * 37_ImporBatubara.gs — impor berkas besar di folder Drive Batubara langsung dari akun pemilik (keputusan pemilik 9 Des 2026).
 * Berkas Pranopka (17–21 MB/bulan, dicari menurut nama karena tidak satu folder dengan DB Batubara) dan CSV Rolink (±155 MB) melebihi batas konektor Claude, jadi dibaca di sini. Biaya Rp0.
 * Semua fungsi = editor, hanya pemilik (pemilik_()), dijalankan manual; tidak dipanggil web app.
 *
 *   imporPranopkaUjiKering()   daftar berkas "Input Pranopka" di folder DB Batubara + bulan yang sudah ada di REAL_PRANOPKA
 *   imporPranopkaJalankan()    satu berkas per jalan (±2–4 menit); memasang pemicu lanjutan sampai semua bulan masuk
 *   rolinkIntip()              tulis kepala kolom + 30 baris pertama CSV Rolink ke tab _INTIP_ROLINK (untuk pemetaan kolom)
 *
 * Aturan Pranopka sama dengan tools/batubara/build_pranopka.py: lembar Baratarahan/Barapati/Baraswasta, blok per relasi
 * (judul baris 3, KEBERANGKATAN baris 4, kepala kolom baris 5), hanya tanggal di bulan laporan (sel A1), ganda
 * (tanggal+KA+stasiun) dibuang — juga terhadap baris yang sudah ada. Hanya MENAMBAH baris; baris lama tidak diubah.
 * Sebelum tulisan pertama, tab REAL_PRANOPKA disalin ke spreadsheet cadangan baru di folder yang sama.
 */
var IMPB_GRUP = { Baratarahan: 'PTBA', Barapati: 'PTBA', Baraswasta: 'Swasta' };
var IMPB_COLS = ['tanggal', 'grup', 'kelompok', 'no_ka', 'stasiun_brk', 'lok1', 'lok2', 'lok3', 'jumlah_gerbong', 'trainset', 'jenis_gerbong',
  'gerbong_awal', 'gerbong_akhir', 'eks_ka', 'keterangan', 'batal', 'timestamp', 'dinas'];
var IMPB_STATE = 'IMPOR_PRANOPKA_SELESAI';

function impbDb_() {
  var id = cfg_('BB_DB_ID'); if (!id) throw new Error('Script Property BB_DB_ID belum diisi.');
  return SpreadsheetApp.openById(id);
}
/** Folder kerja (salinan sementara & cadangan) = folder berkas Pranopka pertama; bila induknya tak terbaca akun ini → My Drive. */
function impbFolder_() {
  var b = impbBerkas_()[0];
  if (b) { var it = DriveApp.getFileById(b.id).getParents(); if (it.hasNext()) return it.next(); }
  return DriveApp.getRootFolder();
}
function impbS_(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number' && Math.floor(v) === v) return String(v);
  return String(v).replace(/\s+/g, ' ').trim();
}
function impbKa_(v) {
  var x = impbS_(v).toUpperCase().replace('PLB ', '').replace(/^KA\s*/, '').replace(/\s*-\s*(KA\s*)?/g, '-');
  return x.replace(/ /g, '');
}
function impbYmd_(d) { return Utilities.formatDate(d, 'Asia/Jakarta', 'yyyy-MM-dd'); }

/** Berkas Input Pranopka (xlsx) yang dapat dibaca akun ini, dicari menurut nama (DB Batubara dan Pranopka tidak satu folder), urut nomor depan. */
function impbBerkas_() {
  var it = DriveApp.searchFiles("title contains 'Input Pranopka' and trashed = false"), out = [], seen = {};
  while (it.hasNext()) {
    var f = it.next(), n = f.getName();
    if (/Input[ _]Pranopka/i.test(n) && /\.xlsx$/i.test(n) && !seen[n]) { seen[n] = 1; out.push({ id: f.getId(), nama: n, mb: Math.round(f.getSize() / 1e5) / 10 }); }
  }
  return out.sort(function (a, b) { return (parseInt(a.nama, 10) || 0) - (parseInt(b.nama, 10) || 0); });
}

/** Kunci baris yang sudah ada + bulan yang sudah ada. */
function impbAda_(sh) {
  var lr = sh.getLastRow(), keys = {}, bulan = {};
  if (lr < 2) return { keys: keys, bulan: bulan };
  var v = sh.getRange(2, 1, lr - 1, 5).getDisplayValues();
  v.forEach(function (r) { keys[r[0] + '|' + r[3] + '|' + r[4]] = 1; bulan[String(r[0]).slice(0, 7)] = 1; });
  return { keys: keys, bulan: bulan };
}

/** Ubah xlsx → Google Sheet sementara (Drive REST v3, cakupan drive yang sudah ada). */
function impbKonversi_(id, nama) {
  var res = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + id + '/copy?supportsAllDrives=true', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    payload: JSON.stringify({ name: '_sementara_' + nama, mimeType: 'application/vnd.google-apps.spreadsheet', parents: [impbFolder_().getId()] })
  });
  if (res.getResponseCode() !== 200) throw new Error('Konversi gagal (' + res.getResponseCode() + '): ' + res.getContentText().slice(0, 300));
  return JSON.parse(res.getContentText()).id;
}

/** Baca satu Google Sheet Pranopka → baris REAL_PRANOPKA (logika sama dengan build_pranopka.py). */
function impbBaca_(ss, info) {
  var rows = [], seen = {}, bulan = null;
  ['Baratarahan', 'Barapati', 'Baraswasta'].forEach(function (name) {
    var sh = ss.getSheetByName(name); if (!sh) { info.lembar_tidak_ada = (info.lembar_tidak_ada || '') + name + ' '; return; }
    var R = sh.getDataRange().getValues();
    if (bulan === null && R[0][0] instanceof Date) bulan = Utilities.formatDate(R[0][0], 'Asia/Jakarta', 'yyyy-MM');
    var h = R[4];
    for (var j = 0; j < h.length; j++) {
      if (h[j] !== 'NO KA') continue;
      var judul = impbS_(R[2][j - 2]) || name.toUpperCase(), brk = impbS_(R[3][j - 2]).toUpperCase().replace('KEBERANGKATAN', '').trim(), hdr = {};
      for (var k = j - 2; k < Math.min(h.length, j + 14); k++) {
        var t = impbS_(h[k]).toUpperCase(); if (!t) continue;
        if (t === 'NO' && k > j) break;
        if (!(t in hdr)) hdr[t] = k;
      }
      var lok0 = j + 1, jumlah = hdr['JUMLAH RANGKAIAN'], loks = [];
      if (jumlah) for (var q = lok0; q < jumlah; q++) loks.push(q); else loks.push(lok0);
      for (var i = 6; i < R.length; i++) {
        var r = R[i]; if (r.length <= j || !impbS_(r[j])) continue;
        var tg = r[j - 1];
        if (!(tg instanceof Date) || Utilities.formatDate(tg, 'Asia/Jakarta', 'yyyy-MM') !== bulan) { info.di_luar_bulan = (info.di_luar_bulan || 0) + 1; continue; }
        var lv = loks.map(function (c) { return impbS_(r[c]); }).slice(0, 3).concat(['', '', '']);
        var bat = lv.filter(function (v) { return /BATAL|TIDAK JALAN|TIADA ORDER/.test(v.toUpperCase()); })[0] || '';
        var g = function (key) { return key in hdr && hdr[key] < r.length ? impbS_(r[hdr[key]]) : ''; };
        var ts = 'TIMESTAMP' in hdr && r[hdr.TIMESTAMP] instanceof Date ? Utilities.formatDate(r[hdr.TIMESTAMP], 'Asia/Jakarta', 'yyyy-MM-dd HH:mm') : '';
        var rec = [impbYmd_(tg), IMPB_GRUP[name], judul, impbKa_(r[j]), brk, bat ? '' : lv[0], bat ? '' : lv[1], bat ? '' : lv[2],
          g('JUMLAH RANGKAIAN'), g('TRAIN SET'), g('JENIS GERBONG'), g('AWAL') || g('AWALAN'), g('AKHIR') || g('AKHIRAN'),
          impbKa_(g('EKS KA')), g('KET') || bat, bat ? 'Ya' : '', ts, g('DINAS')];
        var key = rec[0] + '|' + rec[3] + '|' + rec[4];
        if (seen[key]) { info.ganda_dibuang = (info.ganda_dibuang || 0) + 1; continue; }
        seen[key] = 1; rows.push(rec);
      }
    }
  });
  return { bulan: bulan, rows: rows };
}

function imporPranopkaUjiKering() {
  pemilik_();
  var sh = impbDb_().getSheetByName('REAL_PRANOPKA'); if (!sh) throw new Error('Tab REAL_PRANOPKA tidak ada.');
  var ada = impbAda_(sh), selesai = JSON.parse(PropertiesService.getScriptProperties().getProperty(IMPB_STATE) || '{}');
  impbBerkas_().forEach(function (f) { console.log(f.nama + ' · ' + f.mb + ' MB' + (selesai[f.id] ? ' · sudah diimpor ' + selesai[f.id] : '')); });
  console.log('Bulan sudah ada di REAL_PRANOPKA: ' + Object.keys(ada.bulan).sort().join(', '));
}

/** Satu berkas per jalan; pemicu 1 menit melanjutkan sampai semua berkas selesai, lalu pemicu dihapus. */
function imporPranopkaJalankan() { pemilik_(); impbJalan_(); }
function impbJalan_() {
  var P = PropertiesService.getScriptProperties(), selesai = JSON.parse(P.getProperty(IMPB_STATE) || '{}');
  var ss = impbDb_(), sh = ss.getSheetByName('REAL_PRANOPKA'); if (!sh) throw new Error('Tab REAL_PRANOPKA tidak ada.');
  var hdr = sh.getRange(1, 1, 1, IMPB_COLS.length).getValues()[0].map(String);
  if (hdr.join(',') !== IMPB_COLS.join(',')) throw new Error('Kepala kolom REAL_PRANOPKA berbeda dari yang diharapkan: ' + hdr.join(','));
  if (!P.getProperty('IMPOR_PRANOPKA_CADANGAN')) {
    var bk = SpreadsheetApp.create('Cadangan REAL_PRANOPKA sebelum impor Jan–Okt ' + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HHmm'));
    P.setProperty('IMPOR_PRANOPKA_CADANGAN', bk.getId());       // dicatat dulu agar jalan ulang tidak membuat cadangan ganda
    sh.copyTo(bk).setName('REAL_PRANOPKA'); bk.deleteSheet(bk.getSheets()[0]);
    try { DriveApp.getFileById(bk.getId()).moveTo(impbFolder_()); } catch (e) { console.warn('Cadangan tetap di My Drive: ' + e.message); }
    console.log('Cadangan: ' + bk.getUrl());
  }
  var sisa = impbBerkas_().filter(function (f) { return !selesai[f.id]; });
  if (!sisa.length) { impbHentiPemicu_(); console.log('Semua berkas Pranopka sudah diimpor.'); return; }
  impbPasangPemicu_();
  var f = sisa[0], tmp = impbKonversi_(f.id, f.nama), info = {};
  try {
    var hasil = impbBaca_(SpreadsheetApp.openById(tmp), info), ada = impbAda_(sh);
    var baru = hasil.rows.filter(function (r) { var k = r[0] + '|' + r[3] + '|' + r[4]; if (ada.keys[k]) { info.sudah_ada = (info.sudah_ada || 0) + 1; return false; } return true; });
    if (baru.length) {
      sh.getRange(sh.getLastRow() + 1, 1, baru.length, IMPB_COLS.length).setNumberFormat('@').setValues(baru);
    }
    selesai[f.id] = (hasil.bulan || '?') + ' · ' + baru.length + ' baris baru';
    P.setProperty(IMPB_STATE, JSON.stringify(selesai));
    console.log(f.nama + ' → bulan ' + hasil.bulan + ': ' + baru.length + ' baris baru · ' + JSON.stringify(info));
  } finally {
    DriveApp.getFileById(tmp).setTrashed(true);
  }
  if (sisa.length === 1) { impbHentiPemicu_(); console.log('Selesai: semua berkas Pranopka sudah diimpor.'); }
  else console.log('Masih ' + (sisa.length - 1) + ' berkas; pemicu melanjutkan otomatis tiap 1 menit.');
}
function impbPasangPemicu_() {
  if (ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'imporPranopkaLanjut_'; })) return;
  ScriptApp.newTrigger('imporPranopkaLanjut_').timeBased().everyMinutes(1).create();
}
function impbHentiPemicu_() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'imporPranopkaLanjut_') ScriptApp.deleteTrigger(t); });
}
/** Dipanggil pemicu waktu (tanpa pengguna aktif, sehingga pemilik_() tidak dipakai di sini); fungsi berakhiran _ tidak dapat dipanggil web app. */
function imporPranopkaLanjut_() {
  var L = LockService.getScriptLock(); if (!L.tryLock(1000)) return;
  try {
    var P = PropertiesService.getScriptProperties(), selesai = JSON.parse(P.getProperty(IMPB_STATE) || '{}');
    if (!impbBerkas_().some(function (f) { return !selesai[f.id]; })) { impbHentiPemicu_(); return; }
    impbJalan_();                                   // pemicu waktu berjalan sebagai pemilik yang memasangnya
  } finally { L.releaseLock(); }
}

/** CSV Rolink: kepala kolom + 30 baris pertama → tab _INTIP_ROLINK (DB Batubara), untuk memetakan kolom sebelum impor penuh. */
function rolinkIntip() {
  pemilik_();
  var it = DriveApp.getFilesByName('realisasi_perjalanan_KA_harian_2026-11.csv'); if (!it.hasNext()) throw new Error('Berkas CSV Rolink tidak ditemukan.');
  var f = it.next();
  var res = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + f.getId() + '?alt=media&supportsAllDrives=true', {
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), Range: 'bytes=0-200000' }, muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 206 && res.getResponseCode() !== 200) throw new Error('Gagal membaca (' + res.getResponseCode() + ')');
  var txt = res.getContentText('UTF-8'), lines = txt.split(/\r?\n/).slice(0, 31);
  var delim = (lines[0].split(';').length > lines[0].split(',').length) ? ';' : ',';
  var rows = Utilities.parseCsv(lines.join('\n'), delim);
  var w = rows.reduce(function (m, r) { return Math.max(m, r.length); }, 0);
  rows = rows.map(function (r) { while (r.length < w) r.push(''); return r; });
  var ss = impbDb_(), sh = ss.getSheetByName('_INTIP_ROLINK') || ss.insertSheet('_INTIP_ROLINK');
  sh.clear(); sh.getRange(1, 1, rows.length, w).setNumberFormat('@').setValues(rows);
  console.log('Ukuran ' + Math.round(f.getSize() / 1e6) + ' MB · pemisah "' + delim + '" · ' + w + ' kolom → tab _INTIP_ROLINK');
}

/**
 * 37_ImporBatubara.gs — impor berkas besar di folder Drive Batubara langsung dari akun pemilik (keputusan pemilik 9 Des 2026).
 * Berkas Pranopka (17–21 MB/bulan, dicari menurut nama karena tidak satu folder dengan DB Batubara) dan CSV Rolink (±155 MB) melebihi batas konektor Claude, jadi dibaca di sini. Biaya Rp0.
 * Semua fungsi = editor, hanya pemilik (pemilik_()), dijalankan manual; tidak dipanggil web app.
 *
 *   imporPranopkaUjiKering()   daftar berkas "Input Pranopka" di folder DB Batubara + bulan yang sudah ada di REAL_PRANOPKA
 *   imporPranopkaJalankan()    satu berkas per jalan (±2–4 menit); memasang pemicu lanjutan sampai semua bulan masuk
 *   rolinkIntip()              tulis kepala kolom + 30 baris pertama CSV Rolink ke tab _INTIP_ROLINK (untuk pemetaan kolom)
 *   rolinkImporJalankan()     CSV Rolink per potong 8 MB → REAL_JEJAK (KA batubara, stasiun asal/tujuan/MUAT/BONGKAR); pemicu melanjutkan
 *   rolinkImporStatus()       posisi  *   rolinkIntip()              tulis kepala kolom + 30 baris pertama CSV Rolink ke tab _INTIP_ROLINK (untuk pemetaan kolom) hitungan impor Rolink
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

/* ======================= Rolink bertahap (opsi C) =======================
 * CSV realisasi perjalanan seluruh KA per petak (c_tanggal_ka, c_nomor_ka, c_nama_ka, urut_dari, stasiun_dari, stasiun_ke,
 * keluar_rencana, keluar_realisasi, masuk_rencana, masuk_realisasi, ...). Dibaca per potong 8 MB (Range) dari batas baris,
 * hanya KA batubara (nomor di M_KA), hanya stasiun asal & tujuan perjalanan + stasiun berperan MUAT/BONGKAR (M_STASIUN) —
 * sama dengan isi REAL_JEJAK September. Menit dihitung dari tengah malam tanggal perjalanan (boleh negatif / > 1440).
 * jarak_km dibiarkan kosong (CSV tidak memuat km; tidak ditebak). Baris yang sudah ada (tanggal+KA+stasiun) dilewati.
 * Status (posisi bait, perjalanan yang belum selesai) di Script Property ROLINK_STATE; pemicu 1 menit melanjutkan. */
var RL_CHUNK = 8 * 1024 * 1024, RL_NAMA = 'realisasi_perjalanan_KA_harian_2026-11.csv';

function rolinkImporJalankan() { pemilik_(); rlJalan_(); }
function rolinkImporStatus() { pemilik_(); console.log(PropertiesService.getScriptProperties().getProperty('ROLINK_STATE') || 'belum mulai'); }
function rolinkLanjut_() {
  var L = LockService.getScriptLock(); if (!L.tryLock(1000)) return;
  try { rlJalan_(); } finally { L.releaseLock(); }
}
function rlPemicu_(pasang) {
  var ada = ScriptApp.getProjectTriggers().filter(function (t) { return t.getHandlerFunction() === 'rolinkLanjut_'; });
  if (pasang && !ada.length) ScriptApp.newTrigger('rolinkLanjut_').timeBased().everyMinutes(1).create();
  if (!pasang) ada.forEach(function (t) { ScriptApp.deleteTrigger(t); });
}
function rlMenit_(tgl, s) {
  var m = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)/.exec(s || ''); if (!m) return '';
  var d0 = Date.UTC(+tgl.slice(0, 4), +tgl.slice(5, 7) - 1, +tgl.slice(8, 10)), d1 = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  return Math.round((d1 - d0) / 864e5) * 1440 + (+m[4]) * 60 + (+m[5]);
}
function rlMaster_(ss) {
  var ka = {}, st = {};
  var v = ss.getSheetByName('M_KA').getDataRange().getDisplayValues(), h = v[0];
  var iNo = h.indexOf('no_ka'), iMu = h.indexOf('muatan');
  for (var i = 1; i < v.length; i++) String(v[i][iNo]).split('-').forEach(function (n) { n = n.trim(); if (n) ka[n] = v[i][iMu] || ka[n] || ''; });
  var s = ss.getSheetByName('M_STASIUN').getDataRange().getDisplayValues(), hs = s[0], iK = hs.indexOf('kode'), iP = hs.indexOf('peran');
  for (var j = 1; j < s.length; j++) if (/^(MUAT|BONGKAR)$/i.test(String(s[j][iP]).trim())) st[String(s[j][iK]).trim()] = 1;
  return { ka: ka, st: st };
}
/** Perjalanan selesai → baris REAL_JEJAK (asal, tujuan, dan stasiun MUAT/BONGKAR yang dilalui). */
function rlFlush_(tr, M, out) {
  if (!tr || !tr.r.length) return;
  var first = tr.r[0].dari, last = tr.r[tr.r.length - 1].ke, by = {}, order = [];
  function at(k) { if (!by[k]) { by[k] = { dr: '', br: '', dp: '', bp: '' }; order.push(k); } return by[k]; }
  tr.r.forEach(function (x) {
    if (x.dari === first || M.st[x.dari]) { var a = at(x.dari); a.br = x.kr; a.bp = x.kp; }
    if (x.ke === last || M.st[x.ke]) { var b = at(x.ke); b.dr = x.mr; b.dp = x.mp; }
  });
  order.forEach(function (k) { var o = by[k]; out.push([tr.t, tr.no, tr.nama, M.ka[tr.no] || '', k, '', o.dr, o.br, o.dp, o.bp]); });
}
function rlJalan_() {
  var P = PropertiesService.getScriptProperties(), S = JSON.parse(P.getProperty('ROLINK_STATE') || 'null'), t0 = Date.now();
  var ss = impbDb_(), sh = ss.getSheetByName('REAL_JEJAK'); if (!sh) throw new Error('Tab REAL_JEJAK tidak ada.');
  if (S && S.selesai) { rlPemicu_(false); console.log('Rolink sudah selesai: ' + JSON.stringify(S.n)); return; }
  if (!S) {
    var it = DriveApp.getFilesByName(RL_NAMA); if (!it.hasNext()) throw new Error('Berkas ' + RL_NAMA + ' tidak ditemukan.');
    var f = it.next(); S = { id: f.getId(), size: f.getSize(), off: 0, hdr: null, tr: null, n: { baris: 0, perjalanan_bb: 0, jejak_baru: 0, sudah_ada: 0 } };
  }
  rlPemicu_(true);
  var M = rlMaster_(ss), ada = {}, lr = sh.getLastRow();
  if (lr > 1) sh.getRange(2, 1, lr - 1, 5).getDisplayValues().forEach(function (r) { ada[r[0] + '|' + r[1] + '|' + r[4]] = 1; });
  var out = [];
  while (Date.now() - t0 < 240000 && S.off < S.size) {
    var end = Math.min(S.off + RL_CHUNK, S.size) - 1;
    var res = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + S.id + '?alt=media&supportsAllDrives=true',
      { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), Range: 'bytes=' + S.off + '-' + end }, muteHttpExceptions: true });
    if (res.getResponseCode() !== 206 && res.getResponseCode() !== 200) throw new Error('Gagal membaca potongan (' + res.getResponseCode() + ')');
    var b = res.getContent(), eof = end >= S.size - 1, cut = b.length;
    if (!eof) { cut = b.lastIndexOf(10) + 1; if (cut <= 0) throw new Error('Baris lebih panjang dari 8 MB?'); }
    var txt = Utilities.newBlob(b.slice(0, cut)).getDataAsString('UTF-8'), lines = txt.split(/\r?\n/);
    S.off += cut;
    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i]; if (!ln) continue;
      var c = ln.indexOf('"') >= 0 ? Utilities.parseCsv(ln)[0] : ln.split(',');
      if (!S.hdr) { S.hdr = {}; c.forEach(function (h, k) { S.hdr[h.trim()] = k; }); continue; }
      var H = S.hdr; S.n.baris++;
      var no = String(c[H.c_nomor_ka] || '').trim(), tg = String(c[H.c_tanggal_ka] || '').slice(0, 10);
      if (!(no in M.ka)) { if (S.tr) { rlFlush_(S.tr, M, out); S.tr = null; } continue; }
      if (!S.tr || S.tr.no !== no || S.tr.t !== tg) { rlFlush_(S.tr, M, out); S.tr = { t: tg, no: no, nama: c[H.c_nama_ka] || '', r: [] }; S.n.perjalanan_bb++; }
      S.tr.r.push({ dari: String(c[H.stasiun_dari]).trim(), ke: String(c[H.stasiun_ke]).trim(),
        kr: rlMenit_(tg, c[H.keluar_realisasi]), kp: rlMenit_(tg, c[H.keluar_rencana]), mr: rlMenit_(tg, c[H.masuk_realisasi]), mp: rlMenit_(tg, c[H.masuk_rencana]) });
    }
    if (eof) { rlFlush_(S.tr, M, out); S.tr = null; }
  }
  var baru = out.filter(function (r) { var k = r[0] + '|' + r[1] + '|' + r[4]; if (ada[k]) { S.n.sudah_ada++; return false; } ada[k] = 1; return true; });
  if (baru.length) sh.getRange(sh.getLastRow() + 1, 1, baru.length, 10).setValues(baru);
  S.n.jejak_baru += baru.length;
  if (S.off >= S.size) { S.selesai = true; rlPemicu_(false); }
  P.setProperty('ROLINK_STATE', JSON.stringify(S));
  console.log((S.selesai ? 'Selesai. ' : 'Posisi ' + Math.round(S.off / S.size * 100) + '%. ') + JSON.stringify(S.n));
}

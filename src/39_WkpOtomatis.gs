/**
 * 39_WkpOtomatis.gs — pembaruan otomatis tab WKP ("KAI | WKP Window Time", registri kunci wkp) dari berkas sumber
 * "REKAP WINDOW TIME .xlsx" tab TEMPAT INPUT (keputusan pemilik 16 Des 2026). Aturan sama dengan tools/wkp/build_wkp_update.py:
 *   - baris sumber baru (Baris sumber > baris terakhir di tab WKP, tidak seluruhnya kosong) ditambahkan, kolom A:T;
 *   - baris yang isinya berubah di sumber (Wilayah, Jenis kegiatan, Keterangan, KA terimbas L/M; teks saja, beda format
 *     angka/jam bukan perubahan) ditimpa A:T; kolom U:AB (penelusuran) TIDAK disentuh;
 *   - sebelum menulis: salinan spreadsheet WKP ke folder cadangan (7 salinan terakhir dipertahankan).
 * Script Properties: WKP_SUMBER_ID (id berkas xlsx sumber, wajib), WKP_CADANGAN_FOLDER_ID (opsional; bawaan folder induk WKP).
 * Berkas xlsx dibaca dengan menyalinnya sementara sebagai Google Sheets (Drive API v3, token skrip; bila salin ditolak: unduh + unggah
 *   dengan konversi), lalu salinan dibuang. Berkas milik akun lain dibaca lewat Drive API bila DriveApp menolak (v3.37.1).
 * SHA-256 baris baru = sha256 nilai tampilan A:P digabung U+001F (berbeda dari baris lama hasil Python; hanya penanda isi).
 * Editor: wkpOtomatisPasang() (sekali: pemicu tiap 6 jam), wkpPerbaruiSekarang(), wkpOtomatisHenti(). Pemicu: wkpTerjadwal_.
 */

var WKP_OTO = { tab: 'TEMPAT INPUT', mulai: 4, kolom: 16, cek: [2, 3, 10, 11, 12], simpan: 7, prefix: 'Cadangan WKP ' };

/** Murni (diuji): bandingkan baris sumber dengan tab WKP.
 *  src: [{b: baris sumber, v: [16 nilai mentah], d: [16 nilai tampilan]}], tab: [{row, b, d: [16 nilai tampilan A:P]}].
 *  → {last, baru: [src…], ubah: [{row, s}], galat} */
function wkpBanding_(src, tab) {
  var norm = function (v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); };
  var isNum = function (v) { return typeof v === 'number' || Object.prototype.toString.call(v) === '[object Date]'; };
  var bs = tab.map(function (t) { return t.b; });
  for (var i = 1; i < bs.length; i++) if (!(bs[i] > bs[i - 1])) return { galat: 'Kolom Baris sumber tab WKP tidak urut/unik di baris ' + tab[i].row };
  var last = bs.length ? bs[bs.length - 1] : 0, pos = {};
  tab.forEach(function (t) { pos[t.b] = t; });
  var baru = [], ubah = [];
  src.forEach(function (s) {
    var t = pos[s.b];
    if (!t) {
      if (s.b > last && s.v.some(function (x) { return x !== '' && x != null; })) baru.push(s);
      return;
    }
    var beda = WKP_OTO.cek.some(function (c) { return !isNum(s.v[c]) && norm(t.d[c]) !== norm(s.v[c]); });
    if (beda) ubah.push({ row: t.row, s: s });
  });
  return { last: last, baru: baru, ubah: ubah };
}

function wkpTujuan_() {
  var src = Registri.sources('wkp');
  if (!src) throw new Error('Registri: dataset wkp kosong; pembaruan WKP otomatis butuh registri.');
  var p = src[src.length - 1], ss = SpreadsheetApp.openById(p.id), sh = ss.getSheetByName(p.tabs[0] || 'WKP');
  if (!sh) throw new Error('Tab WKP tidak ditemukan di spreadsheet registri wkp.');
  return { ss: ss, sh: sh, id: p.id };
}

/** Id berkas dari Script Property: boleh id polos atau tautan Drive/Sheets lengkap; spasi dan tanda kutip dibuang. */
function wkpIdSumber_(v) {
  var s = String(v || '').trim().replace(/^['"]+|['"]+$/g, ''), m = s.match(/\/d\/([A-Za-z0-9_-]{20,})/) || s.match(/[?&]id=([A-Za-z0-9_-]{20,})/);
  return m ? m[1] : s;
}

function wkpApi_(url, opt) {
  opt = opt || {};
  opt.muteHttpExceptions = true;
  opt.headers = Object.assign({ Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, opt.headers || {});
  return UrlFetchApp.fetch(url, opt);
}

/** Nama + tanggal ubah berkas sumber. DriveApp dulu; bila gagal (berkas dibagikan dari akun lain), Drive API v3. */
function wkpMeta_(fileId) {
  try { var f = DriveApp.getFileById(fileId); return { nama: f.getName(), diubah: f.getLastUpdated().toISOString() }; } catch (e) { /* coba Drive API */ }
  var r = wkpApi_('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(fileId) + '?fields=name,modifiedTime,capabilities(canCopy,canDownload)&supportsAllDrives=true');
  if (r.getResponseCode() === 200) { var j = JSON.parse(r.getContentText()); return { nama: j.name, diubah: j.modifiedTime, cap: j.capabilities || {} }; }
  var akun = ''; try { akun = Session.getEffectiveUser().getEmail(); } catch (e2) { /* tanpa email */ }
  throw new Error('Berkas sumber WKP (id ' + fileId + ') tidak bisa dibuka oleh akun skrip ' + (akun || '(tidak diketahui)') +
    '. Periksa Script Property WKP_SUMBER_ID dan bagikan berkas "REKAP WINDOW TIME .xlsx" ke akun itu (minimal Viewer). Kode Drive API: ' + r.getResponseCode());
}

/** Salinan sementara berkas xlsx sebagai Google Sheets: files.copy; bila ditolak, unduh lalu unggah dengan konversi. */
function wkpKonversi_(fileId) {
  var nama = 'tmp_wkp_' + Date.now();
  var res = wkpApi_('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(fileId) + '/copy?supportsAllDrives=true', {
    method: 'post', contentType: 'application/json', payload: JSON.stringify({ name: nama, mimeType: 'application/vnd.google-apps.spreadsheet' }) });
  if (res.getResponseCode() === 200) return JSON.parse(res.getContentText()).id;
  var dl = wkpApi_('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(fileId) + '?alt=media&supportsAllDrives=true');
  if (dl.getResponseCode() !== 200) throw new Error('Berkas sumber WKP tidak bisa disalin (' + res.getResponseCode() + ') maupun diunduh (' + dl.getResponseCode() + '): ' + res.getContentText().slice(0, 160));
  var b = 'wkp' + Date.now(), meta = JSON.stringify({ name: nama, mimeType: 'application/vnd.google-apps.spreadsheet' });
  var body = Utilities.newBlob('--' + b + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + meta + '\r\n--' + b +
    '\r\nContent-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet\r\n\r\n').getBytes()
    .concat(dl.getBlob().getBytes()).concat(Utilities.newBlob('\r\n--' + b + '--').getBytes());
  var up = wkpApi_('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true', { method: 'post', contentType: 'multipart/related; boundary=' + b, payload: body });
  if (up.getResponseCode() !== 200) throw new Error('Konversi berkas sumber WKP gagal (' + up.getResponseCode() + '): ' + up.getContentText().slice(0, 200));
  return JSON.parse(up.getContentText()).id;
}

function wkpBacaSumber_(fileId, meta) {
  var tmpId = wkpKonversi_(fileId);
  try {
    var sh = SpreadsheetApp.openById(tmpId).getSheetByName(WKP_OTO.tab);
    if (!sh) throw new Error('Tab ' + WKP_OTO.tab + ' tidak ada di berkas sumber.');
    var n = sh.getLastRow() - WKP_OTO.mulai + 1, out = [];
    if (n > 0) {
      var rg = sh.getRange(WKP_OTO.mulai, 1, n, WKP_OTO.kolom), v = rg.getValues(), d = rg.getDisplayValues(), f = rg.getNumberFormats();
      for (var i = 0; i < n; i++) out.push({ b: WKP_OTO.mulai + i, v: v[i], d: d[i], f: f[i] });
    }
    return { rows: out, nama: meta.nama, diubah: meta.diubah };
  } finally {
    try { DriveApp.getFileById(tmpId).setTrashed(true); } catch (e) { /* biarkan; nama berawalan tmp_wkp_ */ }
  }
}

function wkpCadangan_(dst) {
  var file = DriveApp.getFileById(dst.id), fid = PropertiesService.getScriptProperties().getProperty('WKP_CADANGAN_FOLDER_ID');
  var folder = fid ? DriveApp.getFolderById(fid) : file.getParents().next();
  var nama = WKP_OTO.prefix + Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HHmm');
  file.makeCopy(nama, folder);
  var lama = [], it = folder.searchFiles('title contains "' + WKP_OTO.prefix + '" and trashed = false');
  while (it.hasNext()) lama.push(it.next());
  lama.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  lama.slice(WKP_OTO.simpan).forEach(function (f) { try { f.setTrashed(true); } catch (e) { /* lewati */ } });
  return nama;
}

function wkpSha_(d) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, d.slice(0, 16).join('\u001f'), Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

function wkpPerbarui_(paksa) {
  var props = PropertiesService.getScriptProperties(), fileId = wkpIdSumber_(props.getProperty('WKP_SUMBER_ID'));
  if (!fileId) throw new Error('Script Property WKP_SUMBER_ID belum diisi (id berkas REKAP WINDOW TIME .xlsx).');
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { ok: false, pesan: 'Pembaruan WKP lain sedang berjalan.' };
  try {
    var t0 = Date.now(), meta = wkpMeta_(fileId), mod = meta.diubah;
    if (!paksa && props.getProperty('WKP_SUMBER_MOD') === mod) return { ok: true, pesan: 'Berkas sumber belum berubah sejak ' + mod + '.' };
    var S = wkpBacaSumber_(fileId, meta), dst = wkpTujuan_(), sh = dst.sh, n = sh.getLastRow() - 1;
    var H = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function (x) { return String(x).trim(); });
    var cB = H.indexOf('Baris sumber');
    if (cB !== 18) throw new Error('Susunan kolom tab WKP berubah (Baris sumber bukan kolom S); pembaruan dihentikan.');
    var tab = [];
    if (n > 0) {
      var bv = sh.getRange(2, 19, n, 1).getValues(), dv = sh.getRange(2, 1, n, 16).getDisplayValues();
      for (var i = 0; i < n; i++) if (bv[i][0] !== '' && bv[i][0] != null) tab.push({ row: i + 2, b: Number(bv[i][0]), d: dv[i] });
    }
    var B = wkpBanding_(S.rows, tab);
    if (B.galat) throw new Error(B.galat);
    var hasil = { ok: true, sumber: S.nama, sumberDiubah: mod, barisTerakhirSebelum: B.last, baru: B.baru.length, berubah: B.ubah.length };
    if (B.baru.length || B.ubah.length) {
      hasil.cadangan = wkpCadangan_(dst);
      var nama = S.nama;
      var baris = function (s) { return s.v.slice(0, 16).concat([nama, WKP_OTO.tab, s.b, wkpSha_(s.d)]); };
      var fmt = function (s) { return s.f.slice(0, 16).concat(['@', '@', '0', '@']); };
      if (B.baru.length) {
        var r0 = sh.getLastRow() + 1, rg = sh.getRange(r0, 1, B.baru.length, 20);
        rg.setNumberFormats(B.baru.map(fmt)); rg.setValues(B.baru.map(baris));
        hasil.barisBaru = [B.baru[0].b, B.baru[B.baru.length - 1].b];
      }
      B.ubah.forEach(function (u) { var rg = sh.getRange(u.row, 1, 1, 20); rg.setNumberFormats([fmt(u.s)]); rg.setValues([baris(u.s)]); });
      SpreadsheetApp.flush();
    }
    props.setProperty('WKP_SUMBER_MOD', mod);
    hasil.detik = Math.round((Date.now() - t0) / 1000);
    props.setProperty('WKP_OTOMATIS_LOG', JSON.stringify(Object.assign({ waktu: new Date().toISOString() }, hasil)));
    return hasil;
  } finally { lock.releaseLock(); }
}

/** Pemicu tiap 6 jam (tanpa pemilik_: pemicu berjalan sebagai pemilik skrip). Galat dicatat, tidak dilempar ulang. */
function wkpTerjadwal_() {
  try { console.log(JSON.stringify(wkpPerbarui_(false))); } catch (e) {
    PropertiesService.getScriptProperties().setProperty('WKP_OTOMATIS_LOG', JSON.stringify({ waktu: new Date().toISOString(), ok: false, galat: String(e && e.message || e) }));
    console.error('Pembaruan WKP otomatis gagal: ' + (e && e.message || e));
  }
}

/** Editor: jalankan sekarang (abaikan cek tanggal berkas). */
function wkpPerbaruiSekarang() { pemilik_(); var r = wkpPerbarui_(true); console.log(JSON.stringify(r, null, 1)); return r; }

/** Editor: pasang pemicu tiap 6 jam (sekali). */
function wkpOtomatisPasang() {
  pemilik_();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'wkpTerjadwal_') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('wkpTerjadwal_').timeBased().everyHours(6).create();
  console.log('Pemicu WKP otomatis terpasang (tiap 6 jam). Log terakhir: Script Property WKP_OTOMATIS_LOG.');
}

/** Editor: hentikan pemicu. */
function wkpOtomatisHenti() {
  pemilik_();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'wkpTerjadwal_') ScriptApp.deleteTrigger(t); });
}

/**
 * 35_RapikanDrive.gs — perapian Drive "Web App Gangguan Operasional" dan pemindahan THI/RHI/WKP ke basis data per domain
 * (keputusan pemilik 1 Des 2026). Semua fungsi = editor, hanya pemilik (pemilik_()), dijalankan manual dari editor Apps Script.
 * Konektor Claude tidak dapat memindahkan berkas yang tidak ia buat; karena itu pemindahan dijalankan dari akun pemilik di sini.
 *
 * Sumber perintah: spreadsheet registri (REGISTRY_DB_ID)
 *   tab Folder : kode | folder_id | jalur | fungsi
 *   tab Katalog: id | judul | jenis | pemilik | lokasi_sekarang | tujuan (kode Folder) | aksi | alasan | hasil_uji | hasil | waktu
 *     aksi: pindah (ke folder tujuan) · sampah (ke Sampah Drive, dapat dipulihkan 30 hari) · biarkan
 * Alur: rapikanDriveUjiKering() → baca kolom hasil_uji → rapikanDriveJalankan(). Tidak ada penghapusan permanen.
 */
var RAPI_AKSI = { pindah: 1, sampah: 1, biarkan: 1 };

function rapiSheet_(name) {
  var id = cfg_('REGISTRY_DB_ID'); if (!id) throw new Error('Script Property REGISTRY_DB_ID belum diisi.');
  var sh = SpreadsheetApp.openById(id).getSheetByName(name); if (!sh) throw new Error('Tab ' + name + ' tidak ada di registri.');
  return sh;
}
function rapiFolders_() {
  var v = rapiSheet_('Folder').getDataRange().getValues(), m = {};
  for (var i = 1; i < v.length; i++) { var k = String(v[i][0] || '').trim(), id = String(v[i][1] || '').trim(); if (k && /^[A-Za-z0-9_-]{10,80}$/.test(id)) m[k] = id; }
  return m;
}
function rapiItem_(id) { try { return DriveApp.getFileById(id); } catch (e) { return DriveApp.getFolderById(id); } }

/** Jalankan katalog. eksekusi=false → hanya memeriksa (berkas ada? folder tujuan ada? sudah di tempat?). */
function rapiJalan_(eksekusi) {
  pemilik_();
  var sh = rapiSheet_('Katalog'), v = sh.getDataRange().getValues(), h = v[0].map(function (x) { return String(x).trim(); });
  var I = {}; ['id', 'tujuan', 'aksi', 'hasil_uji', 'hasil', 'waktu'].forEach(function (k) { I[k] = h.indexOf(k); });
  if (I.id < 0 || I.aksi < 0 || I.hasil_uji < 0 || I.hasil < 0) throw new Error('Kolom Katalog tidak lengkap.');
  var F = rapiFolders_(), t0 = Date.now(), n = { ok: 0, gagal: 0, lewat: 0 };
  for (var i = 1; i < v.length; i++) {
    if (Date.now() - t0 > 300000) { console.warn('Batas waktu: jalankan lagi untuk melanjutkan (baris ' + (i + 1) + ').'); break; }
    var id = String(v[i][I.id] || '').trim(), aksi = String(v[i][I.aksi] || '').trim().toLowerCase(), col = eksekusi ? I.hasil : I.hasil_uji, msg;
    if (!id || !RAPI_AKSI[aksi] || aksi === 'biarkan') { n.lewat++; continue; }
    if (eksekusi && /^(selesai|sudah di tempat)/.test(String(v[i][I.hasil]))) { n.lewat++; continue; }
    try {
      var it = rapiItem_(id);
      if (aksi === 'pindah') {
        var dest = F[String(v[i][I.tujuan] || '').trim()]; if (!dest) throw new Error('kode folder tujuan tidak dikenal');
        var par = it.getParents(), di = false; while (par.hasNext()) if (par.next().getId() === dest) di = true;
        if (di) msg = 'sudah di tempat';
        else if (eksekusi) { it.moveTo(DriveApp.getFolderById(dest)); msg = 'selesai: dipindah'; }
        else msg = 'siap dipindah (pemilik: ' + (it.getOwner() ? it.getOwner().getEmail() : '?') + ')';
      } else if (aksi === 'sampah') {
        if (eksekusi) { it.setTrashed(true); msg = 'selesai: ke Sampah (pulihkan ≤30 hari bila perlu)'; } else msg = 'siap ke Sampah';
      }
      n.ok++;
    } catch (e) { msg = 'GAGAL: ' + String(e && e.message || e).slice(0, 160) + ' → pindahkan manual dari akun pemilik berkas'; n.gagal++; }
    sh.getRange(i + 1, col + 1).setValue(msg);
    if (eksekusi && I.waktu >= 0) sh.getRange(i + 1, I.waktu + 1).setValue(new Date());
  }
  console.log((eksekusi ? 'Eksekusi' : 'Uji kering') + ': ' + JSON.stringify(n));
  return n;
}
/** Editor: periksa katalog tanpa mengubah apa pun (kolom hasil_uji). */
function rapikanDriveUjiKering() { return rapiJalan_(false); }
/** Editor: pindahkan / buang ke Sampah sesuai katalog (kolom hasil). Aman diulang. */
function rapikanDriveJalankan() { return rapiJalan_(true); }

/**
 * Editor: buang ke Sampah berkas snapshot web app v2 lama ("snapshot-*.json.gz") yang berumur > 7 hari
 * di folder kode V2_SNAPSHOT (tab Folder). Matikan dulu pemicu proyek v2 (lihat tab Panduan).
 */
function bersihkanSnapshotV2() {
  pemilik_();
  var id = rapiFolders_().V2_SNAPSHOT; if (!id) throw new Error('Kode folder V2_SNAPSHOT belum ada di tab Folder.');
  var batas = Date.now() - 7 * 864e5, it = DriveApp.getFolderById(id).getFiles(), n = 0, sisa = 0, t0 = Date.now();
  while (it.hasNext()) {
    var f = it.next();
    if (!/^snapshot-[0-9a-f-]{36}\.json\.gz$/.test(f.getName())) continue;
    if (f.getLastUpdated().getTime() > batas) { sisa++; continue; }
    if (Date.now() - t0 > 300000) { console.warn('Batas waktu: jalankan lagi.'); break; }
    f.setTrashed(true); n++;
  }
  console.log('Snapshot v2 ke Sampah: ' + n + ' · disimpan (≤7 hari): ' + sisa);
  return n;
}

/**
 * Editor: setelah web app terbukti membaca spreadsheet per domain (cekRegistri + syncNow sukses), hapus tab lama THI, RHI, WKP
 * dari basis data utama. Diperiksa dulu: registri aktif untuk ketiganya dan jumlah baris di lokasi baru ≥ tab lama.
 * Juga: tab bulanan/depo kereta & gerbong di berkas lama RHI_DB_ID (duplikat berkas ringkas) dihapus, lalu RHI_DB_ID diarahkan ke berkas
 * ringkas terbaru. Cadangan sebelum langkah ini ada di 02_DB_Database/99_Cadangan.
 */
function hapusTabLamaKondisi() {
  pemilik_();
  Registri.reset();
  var ss = SpreadsheetApp.openById(cfg_('SOURCE_SPREADSHEET_ID')), lap = [];
  Object.keys(KONDISI_SHEETS).forEach(function (k) {
    var src = Registri.sources(KONDISI_REG[k]); if (!src) throw new Error('Registri ' + KONDISI_REG[k] + ' belum aktif; tab ' + KONDISI_SHEETS[k] + ' tidak dihapus.');
    var lama = ss.getSheetByName(KONDISI_SHEETS[k]); if (!lama) { lap.push(k + ': tab lama sudah tidak ada'); return; }
    var baru = 0; src.forEach(function (s) { var sh = SpreadsheetApp.openById(s.id).getSheetByName(s.tabs[0]); baru += sh ? sh.getLastRow() - 1 : 0; });
    var nLama = lama.getLastRow() - 1;
    if (baru < nLama) throw new Error(k + ': baris lokasi baru (' + baru + ') < tab lama (' + nLama + '); tidak ada yang dihapus.');
    lap.push(k + ': ' + nLama + ' baris lama, ' + baru + ' baris baru');
  });
  // RHI kereta & gerbong: tab bulanan/depo di berkas lama (RHI_DB_ID, kini arsip kereta harian) = duplikat berkas ringkas registri.
  var kg = Registri.sources('rhi_kg'), lamaId = cfg_('RHI_DB_ID'), dupe = [];
  if (kg && lamaId && kg.every(function (s) { return s.id !== lamaId; })) {
    var la = SpreadsheetApp.openById(lamaId);
    ['RHI_Kereta_Bulanan', 'RHI_Gerbong_Bulanan', 'RHI_Harian_Depo'].forEach(function (t) {
      var sh = la.getSheetByName(t); if (!sh) return;
      var baru = 0; kg.forEach(function (s) { var x = SpreadsheetApp.openById(s.id).getSheetByName(t); baru += x ? x.getLastRow() - 1 : 0; });
      if (baru < sh.getLastRow() - 1) throw new Error(t + ': baris ringkas registri (' + baru + ') < berkas lama (' + (sh.getLastRow() - 1) + '); tidak ada yang dihapus.');
      dupe.push(sh);
    });
  }
  Object.keys(KONDISI_SHEETS).forEach(function (k) { var sh = ss.getSheetByName(KONDISI_SHEETS[k]); if (sh) ss.deleteSheet(sh); });
  dupe.forEach(function (sh) { lap.push('arsip RHI: tab ' + sh.getName() + ' (duplikat) dihapus'); sh.getParent().deleteSheet(sh); });
  if (kg && kg.length) PropertiesService.getScriptProperties().setProperty('RHI_DB_ID', kg[kg.length - 1].id);   // cadangan menunjuk berkas ringkas terbaru
  console.log('Tab lama dihapus. ' + lap.join(' · '));
  return lap;
}

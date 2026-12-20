/**
 * 04_Editor.gs — fungsi yang hanya dijalankan pemilik dari editor Apps Script (menu Jalankan).
 * Semua memanggil pemilik_() sehingga menolak pemanggil web app anonim.
 */
function pemilik_() {
  var aktif = Session.getActiveUser().getEmail(), efektif = Session.getEffectiveUser().getEmail();
  if (!aktif || aktif !== efektif) throw new Error('Hanya pemilik skrip yang boleh menjalankan fungsi ini.');
}

/** Bangun ulang paket dari Sheets dan simpan ke cache. Jalankan sesudah data prasarana/THI/kejadian diperbarui. */
function segarkanPeta() {
  pemilik_();
  var pk = Sumber.paket(true), n = function (k) { return pk.geo[k].features.length; };
  var r = { stasiun: n('stasiun'), petak: n('petak'), batasKecepatan: n('vmax'), kejadian: n('kejadian'), thi: pk.thi.length,
    penempatanKejadian: pk.stat, fasilitas: n('fasilitas'), jpl: n('jpl'), referensi: pk.statRef,
    koordinatReferensiBeda: pk.audit ? pk.audit.koordinatBeda : null, dibangun: pk.dibangun };
  console.log(JSON.stringify(r, null, 1));
  return r;
}

/** Uji tiap lapisan luar dari server: kode HTTP satu ubin di sekitar Bogor–Sukabumi. */
function ujiLapisanLuar() {
  pemilik_();
  var bbox = '11878000,-760000,11903000,-735000', hasil = [];
  Sumber.lapisan().forEach(function (l) {
    var url = l.jenis === 'xyz' ? l.url.replace('{z}', '10').replace('{x}', '815').replace('{y}', '529')
      : l.jenis === 'wms' ? l.url.replace('{bbox-epsg-3857}', bbox)
      : l.url + '?bbox=' + bbox + '&bboxSR=3857&imageSR=3857&size=256,256&format=png32&transparent=true&f=image';
    var kode;
    try { kode = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true }).getResponseCode(); } catch (e) {
      kode = /Address unavailable/.test(e.message) ? 'tak terjangkau dari server Google (bukan berarti mati; peta memuatnya langsung dari peramban)' : 'galat: ' + e.message;
    }
    hasil.push(l.id + ' → ' + kode + (l.proksi ? ' (lewat proksi server)' : '') + '  ' + url.split('?')[0]);
  });
  console.log(hasil.join('\n'));
  return hasil;
}

/** Ringkasan Script Properties yang dibaca (nilai disembunyikan). */
function cekPengaturan() {
  pemilik_();
  var o = {};
  Object.keys(KONFIG.PROP).forEach(function (k) { o[KONFIG.PROP[k]] = Sumber.prop(KONFIG.PROP[k]) ? 'terisi' : 'kosong'; });
  console.log(JSON.stringify(o, null, 1));
  return o;
}

/** Tarik depo & balai yasa dari OpenStreetMap (Overpass) ke Script Properties, lalu bangun ulang paket. */
function sinkronFasilitasOsm() {
  pemilik_();
  var r = Sumber.sinkronOsm();
  if (r.ok) console.log('OSM: ' + r.n + ' titik (balai yasa ' + r.balaiYasa + ') dari ' + r.sumber);
  else console.warn('Semua cermin Overpass gagal; data OSM lama dipakai (' + r.n + ' titik). Rincian:\n' + r.catatan.join('\n') +
    '\nDepo tetap tampil di kompleks stasiun induk. Coba lagi beberapa saat lagi.');
  return segarkanPeta();
}

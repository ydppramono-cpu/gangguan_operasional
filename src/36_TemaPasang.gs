/**
 * TemaPasang.gs — pemasang lapisan desain (file Tema.html) ke halaman web app.
 * Dipanggil dari doGet: html = temaInject_(html). Bila Tema.html tidak ada, halaman tetap tampil (tanpa tema).
 * v4.2.1: tidak lagi bergantung pada komentar <!--KAI-TEMA-SPLIT--> dan tag <head> persis;
 *         cekTema() menunjukkan langkah mana yang gagal.
 */
var TEMA_VERSI = '4.2.1';

/** Ambil Tema.html lalu pecah jadi [script, style]. null bila gagal (alasan di temaInfo_.alasan). */
function temaBagian_() {
  var t;
  try { t = HtmlService.createHtmlOutputFromFile('Tema').getContent(); }
  catch (e) { temaInfo_.alasan = 'Tema.html tidak bisa dibaca: ' + e.message; return null; }
  temaInfo_.panjang = t.length;
  var i = t.indexOf('<!--KAI-TEMA-SPLIT-->'), lewat = '<!--KAI-TEMA-SPLIT-->'.length;
  if (i < 0) { i = t.search(/<style[^>]*id=["']kai-tema["']/i); lewat = 0; }   // penanda komentar hilang → pecah di <style id="kai-tema">
  if (i < 0) { temaInfo_.alasan = 'Tema.html tidak memuat <style id="kai-tema"> (isi tertempel terpotong?). Panjang: ' + t.length + ' karakter, seharusnya ±35.000.'; return null; }
  return [t.slice(0, i), t.slice(i + lewat)];
}
var temaInfo_ = {};

function temaInject_(html) {
  html = String(html || '');
  if (/id=["']kai-tema["']/.test(html)) return html;   // sudah terpasang
  var p = temaBagian_(); if (!p) return html;
  var mh = /<head[^>]*>/i.exec(html), h0, h1;
  if (mh) h0 = mh.index + mh[0].length;
  else { var mx = /<html[^>]*>/i.exec(html); h0 = mx ? mx.index + mx[0].length : (html.search(/<body[^>]*>/i) >= 0 ? html.search(/<body[^>]*>/i) : 0); }
  h1 = html.toLowerCase().lastIndexOf('</head>');
  if (h1 < h0) h1 = h0;                                   // tanpa </head>: gaya diletakkan tepat setelah skrip
  return html.slice(0, h0) + '\n' + p[0] + html.slice(h0, h1) + p[1] + html.slice(h1);
}

/** Periksa dari editor (▶ Jalankan). Menyebut langkah yang gagal. */
function cekTema() {
  pemilik_();                                            // fungsi editor: tolak pemanggil anonim
  var ok = [], err = [];
  temaInfo_ = {};
  var p = temaBagian_();
  if (p) ok.push('Tema.html terbaca (' + temaInfo_.panjang + ' karakter)'); else err.push(temaInfo_.alasan);
  if (String(doGet).indexOf('temaInject_') >= 0) ok.push('doGet memanggil temaInject_'); else err.push('doGet BELUM memanggil temaInject_');
  try {
    var html = doGet().getContent();
    if (!/<head[^>]*>/i.test(html)) ok.push('catatan: halaman tanpa tag <head>, tema disisipkan di awal');
    if (/id=["']kai-tema["']/.test(html)) ok.push('halaman memuat tema v' + TEMA_VERSI);
    else err.push('halaman belum memuat tema (lihat butir di atas)');
  } catch (e) { err.push('doGet galat: ' + e.message); }
  var msg = (err.length ? 'PERLU DIPERBAIKI:\n- ' + err.join('\n- ') + '\n' : 'Tema terpasang dengan benar.\n') + 'OK:\n- ' + ok.join('\n- ');
  Logger.log(msg); return msg;
}

/** gerbang.js — gerbang mutu: snapshot baru ditolak bila cakupan mapping turun atau jumlah baris menyusut. Murni. */
(function (akar) {
  'use strict';
  /** cakupan: {nama: {cocok, total}}. toleransi dalam poin persen (bawaan 0,5) karena baris baru wajar menggeser sedikit. */
  function periksa(lama, baru, o) {
    o = o || {}; var tol = o.toleransi == null ? 0.5 : o.toleransi, tolak = [], ringkas = [];
    var p = function (x) { return x && x.total ? 100 * x.cocok / x.total : null; };
    Object.keys(baru).forEach(function (k) {
      var a = lama && p(lama[k]), b = p(baru[k]); ringkas.push({ nama: k, lama: a == null ? null : a, baru: b });
      if (b == null) tolak.push(k + ': tidak ada baris');
      else if (a != null && b < a - tol) tolak.push(k + ': cakupan turun dari ' + a.toFixed(1) + '% ke ' + b.toFixed(1) + '%');
      if (lama && lama[k] && baru[k].total < lama[k].total * 0.9) tolak.push(k + ': jumlah baris menyusut dari ' + lama[k].total + ' ke ' + baru[k].total);
    });
    if (lama) Object.keys(lama).forEach(function (k) { if (!baru[k]) tolak.push(k + ': hilang dari snapshot baru'); });
    return { lolos: !tolak.length, tolak: tolak, ringkas: ringkas };
  }
  akar.V5Gerbang = { periksa: periksa };
})(typeof module !== 'undefined' ? module.exports : this);

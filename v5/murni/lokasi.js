/** lokasi.js — letak kejadian: km tertulis, lalu tengah petak, lalu stasiun, lalu tidak diletakkan. Murni. */
(function (akar) {
  'use strict';
  /** e: {petak, km, stasiun}; P: {kunci: {km0, km1}}; S: {kode: [lon, lat]} → {cara, petak, f, stasiun}. f = bagian jarak dari km0 (0–1). */
  function letak(e, P, S) {
    var p = e.petak && P[e.petak];
    if (p) {
      var km = e.km, ada = km !== '' && km != null && isFinite(km) && p.km0 != null && p.km1 != null && p.km1 !== p.km0;
      if (ada) { var f = (km - p.km0) / (p.km1 - p.km0); if (f >= -0.05 && f <= 1.05) return { cara: 'km', petak: e.petak, f: Math.min(1, Math.max(0, f)) }; }
      return { cara: 'tengah petak', petak: e.petak, f: 0.5 };
    }
    if (e.stasiun && S[e.stasiun]) return { cara: 'stasiun', stasiun: e.stasiun };
    return { cara: '' };
  }
  akar.V5Lokasi = { letak: letak };
})(typeof module !== 'undefined' ? module.exports : this);

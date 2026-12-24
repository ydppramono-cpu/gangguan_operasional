/**
 * wpka.js — WPKA batubara gabungan (keputusan pemilik 25 Des 2026): rantai EKS KA didahulukan, sisanya urutan rangkaian (trainset), diberi tanda.
 * WPKA = berangkat KA isi sampai berangkat KA isi berikutnya dengan rangkaian yang sama, dalam menit. Di luar 6 jam s.d. 10 hari tidak dipakai. Murni.
 * jalan: [{tgl, no, isi, asal, tujuan, brk, tiba, eks, stBrk, rangkaian}] — brk/tiba dalam menit sejak titik tetap; batal tidak dimasukkan.
 */
(function (akar) {
  'use strict';
  var MIN = 360, MAKS = 14400, bagian = function (n) { return String(n || '').toUpperCase().replace(/\s/g, '').split('-').filter(Boolean); };
  function hitung(jalan) {
    var J = jalan.filter(function (j) { return j.brk != null; }), I = {}, W = {}, sebab = {}, nIsi = 0;
    var kunci = function (j) { return j.tgl + '|' + j.no; }, catat = function (s) { sebab[s] = (sebab[s] || 0) + 1; };
    J.forEach(function (j) { bagian(j.no).forEach(function (p) { (I[p] = I[p] || []).push(j); }); });
    /** KA asal rangkaian: nomor EKS, berakhir di stasiun berangkat, tiba paling lambat 60 menit setelah berangkat, dalam 5 hari. */
    function asal(eks, st, x) {
      var b = null; bagian(eks).forEach(function (p) { (I[p] || []).forEach(function (j) { if (j.tujuan !== st || j.brk >= x || j.brk < x - 7200 || j.tiba == null || j.tiba > x + 60) return; if (!b || j.brk > b.brk) b = j; }); });
      return b;
    }
    jalan.forEach(function (j) {
      if (!j.isi || !j.dinas) return; nIsi++;
      if (j.brk == null) return catat('tanpa jam berangkat');
      var k = asal(j.eks, j.stBrk, j.brk); if (!k) return catat('KA kosong tidak ditemukan');
      if (!k.dinas) return catat('KA kosong tidak ada di Pranopka');
      var y = asal(k.eks, k.stBrk, k.brk); if (!y) return catat('KA isi sebelumnya tidak ditemukan');
      var w = j.brk - y.brk; if (w < MIN || w > MAKS) return catat('siklus di luar 6 jam sampai 10 hari');
      W[kunci(j)] = { w: w, cara: 'rantai', dari: kunci(y), relasi: j.asal + '-' + j.tujuan, bulan: j.tgl.slice(0, 7) };
    });
    var R = {}, banding = [], T = {};
    J.forEach(function (j) { if (j.isi && j.dinas && j.rangkaian) { var q = String(j.rangkaian).toUpperCase().replace(/\s/g, ''); (R[q] = R[q] || []).push(j); } });
    Object.keys(R).forEach(function (q) {
      R[q].sort(function (a, b) { return a.brk - b.brk || (a.no < b.no ? -1 : 1); }).forEach(function (j, i, L) {
        if (!i) return; var w = j.brk - L[i - 1].brk, k = kunci(j); if (w < MIN || w > MAKS) return; T[k] = w;
        if (W[k]) banding.push(w - W[k].w); else W[k] = { w: w, cara: 'urutan rangkaian', dari: kunci(L[i - 1]), relasi: j.asal + '-' + j.tujuan, bulan: j.tgl.slice(0, 7) };
      });
    });
    var L = Object.keys(W), dekat = banding.filter(function (d) { return Math.abs(d) <= 60; }).length;
    return { siklus: W, isi: nIsi, rantai: L.filter(function (k) { return W[k].cara === 'rantai'; }).length, rangkaian: Object.keys(T).length, gabungan: L.length, cakupan: nIsi ? L.length / nIsi : null, sepakat60: banding.length ? dekat / banding.length : null, dibanding: banding.length, sebab: sebab };
  }
  function median(a) { if (!a.length) return null; var s = a.slice().sort(function (x, y) { return x - y; }), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; }
  function perRelasi(H, minimal) {
    var G = {}; Object.keys(H.siklus).forEach(function (k) { var x = H.siklus[k]; (G[x.relasi] = G[x.relasi] || []).push(x); });
    return Object.keys(G).filter(function (r) { return G[r].length >= (minimal || 1); }).map(function (r) { return { relasi: r, siklus: G[r].length, rantai: G[r].filter(function (x) { return x.cara === 'rantai'; }).length, median: median(G[r].map(function (x) { return x.w; })) }; }).sort(function (a, b) { return b.siklus - a.siklus; });
  }
  akar.V5Wpka = { hitung: hitung, perRelasi: perRelasi, median: median };
})(typeof module !== 'undefined' ? module.exports : this);

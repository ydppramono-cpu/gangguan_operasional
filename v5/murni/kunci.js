/**
 * kunci.js — penghubung antartabel: stasiun, petak, nomor KA, JPL, resor. Murni: tanpa layanan Google, tanpa tampilan.
 * Aturan: yang tidak cocok dikembalikan dengan cara '' dan masuk daftar periksa, tidak ditebak.
 */
(function (akar) {
  'use strict';
  var norm = function (s) { return String(s == null ? '' : s).toUpperCase().replace(/[^A-Z0-9]/g, ''); };
  /** Kunci petak tanpa arah: 'KRR-PAT' = 'PAT-KRR'. */
  var petak = function (a, b) { return [a, b].sort().join('-'); };

  /** Koreksi nama LIST STASIUN dari master_stasiun.csv. JMB: Jambu, lintas Ambarawa – Bedono, Daop 4 (keputusan 25 Des 2026). */
  var KOREKSI_STASIUN = {
    CP: { nama: 'Cilacap', sebab: 'LIST STASIUN menulis Comal' },
    TTG: { nama: 'Tuntang', sebab: 'LIST STASIUN menulis Ttg' },
    JMB: { nama: 'Jambu', wilayah: 'Daop 4', sebab: 'LIST STASIUN menulis Daop 6; daftar resor resmi: UPT Resor JR 4.22 Ambarawa' }
  };
  /** Sambungan petak yang dipakai jadwal tetapi tidak ada di LIST PETAK. */
  var SAMBUNGAN = [['CUK', 'KRI'], ['JNG', 'KLD'], ['BKS', 'JNG'], ['KM', 'SRW'], ['BGR', 'SRD']];

  /** st: [[kode, nama, wilayah, status]] → { kode: {nama, wilayah, aktif, koreksi} } dan indeks nama → kode. */
  function stasiun(st) {
    var S = {}, N = {}, kembar = {};
    st.forEach(function (r) {
      var k = KOREKSI_STASIUN[r[0]] || {}, o = { kode: r[0], nama: k.nama || r[1], wilayah: k.wilayah || r[2], aktif: r[3] === 'aktif', koreksi: k.sebab || '' };
      S[r[0]] = o; var n = norm(o.nama);
      if (N[n] && N[n] !== r[0]) kembar[n] = 1; else N[n] = r[0];
    });
    Object.keys(kembar).forEach(function (n) { delete N[n]; });
    return { S: S, N: N };
  }
  var BUANG = /\b(STASIUN|STA|ST|HALTE|POS|EMPLASEMEN|EMP)\b\.?/g;
  /** Nama atau kode stasiun → kode. Cara: 'kode', 'nama', '' */
  function kodeStasiun(I, teks) {
    var t = String(teks || '').toUpperCase().trim(), n = norm(t.replace(BUANG, ' '));
    if (I.S[n]) return { k: n, cara: 'kode' };
    if (I.N[n]) return { k: I.N[n], cara: 'nama' };
    return { k: '', cara: '' };
  }
  /** Teks petak bebas ('LEMAHABANG-KEDUNGGEDE', 'SKH - PNT.', 'Tigagajah s/d Lubuk Batang') → kunci petak bila kedua ujung dikenal dan petaknya ada. */
  function kodePetak(I, P, teks) {
    var b = String(teks || '').split(/\s*(?:-|–|S\/D|SD)\s*/i).filter(Boolean);
    if (b.length !== 2) return { k: '', cara: '' };
    var x = kodeStasiun(I, b[0]), y = kodeStasiun(I, b[1]);
    if (!x.k || !y.k || x.k === y.k) return { k: '', cara: '' };
    var k = petak(x.k, y.k);
    return P[k] ? { k: k, cara: x.cara === 'kode' && y.cara === 'kode' ? 'kode' : 'nama' } : { k: '', cara: '' };
  }

  /** Daftar nomor KA berlapis. sumber: [[nama sumber, [nomor…]]…] berurutan menurut kepercayaan. */
  function indeksKa(sumber) {
    return sumber.map(function (s) {
      var utuh = {}, bagian = {};
      s[1].forEach(function (n) { var k = norm(n); utuh[k] = n; if (!/^[RL]/i.test(n)) String(n).split(/[-/]/).forEach(function (b) { b = norm(b); if (b && !bagian[b]) bagian[b] = n; }); });
      return { nama: s[0], utuh: utuh, bagian: bagian };
    });
  }
  /** Nomor KA kejadian → nomor di daftar. Urutan: utuh, bagian nomor rangkap (semua sumber), lalu nomor dasar tanpa akhiran huruf. */
  function cocokKa(D, no) {
    var n = norm(no), i, b, u = String(no || '').split(/[-/]/).map(norm).filter(Boolean);
    if (!n) return { k: '', cara: '', sumber: '' };
    for (i = 0; i < D.length; i++) if (D[i].utuh[n]) return { k: D[i].utuh[n], cara: 'nomor sama', sumber: D[i].nama };
    for (i = 0; i < D.length; i++) for (b = 0; b < u.length; b++) if (D[i].bagian[u[b]]) return { k: D[i].bagian[u[b]], cara: 'nomor rangkap', sumber: D[i].nama };
    var m = /^([A-Z]?\d+)[A-Z]+$/.exec(u[0] || '');
    if (m) for (i = 0; i < D.length; i++) if (D[i].bagian[m[1]]) return { k: D[i].bagian[m[1]], cara: 'nomor dasar', sumber: D[i].nama };
    return { k: '', cara: '', sumber: '' };
  }

  /** Resor stasiun aktif yang kosong: dari resor petak yang menyentuhnya, hanya bila semua petaknya satu resor. */
  function resorDariPetak(kode, petakResor) {
    var r = {}; Object.keys(petakResor).forEach(function (k) { if (petakResor[k] && k.split('-').indexOf(kode) >= 0) r[petakResor[k]] = 1; });
    var L = Object.keys(r); return L.length === 1 ? L[0] : '';
  }
  akar.V5Kunci = { norm: norm, petak: petak, stasiun: stasiun, kodeStasiun: kodeStasiun, kodePetak: kodePetak, indeksKa: indeksKa, cocokKa: cocokKa, resorDariPetak: resorDariPetak, KOREKSI_STASIUN: KOREKSI_STASIUN, SAMBUNGAN: SAMBUNGAN };
})(typeof module !== 'undefined' ? module.exports : this);

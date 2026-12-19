/**
 * qc_data.js — pemeriksaan mutu data paket peta (dijalankan setiap ada kode/data baru, lewat `npm run peta:qc`).
 *
 * node peta/tests/qc_data.js [paket.json]
 *   Bawaan: peta/data/contoh_paket.json. Untuk data asli, berikan paket yang dibangun bangun_paket.js (di luar repo).
 *
 * Gagal (kode keluar 1) bila:
 *  - titik (stasiun, depo, JPL, kejadian) di luar daratan Indonesia (kotak 94–142 BT, 11 LS–6 LU);
 *  - JPL/kejadian "km" lebih dari 300 m dari garis petaknya (penempatan menyesatkan);
 *  - depo di luar 3 km dari stasiun induknya padahal letaknya bukan hasil kurasi;
 *  - THI di luar 0–100, menit negatif, kelas kejadian di luar 4 kelas;
 *  - teks catatan verifikasi struktur data ("perlu diverifikasi") ada di kode antarmuka.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const P = JSON.parse(fs.readFileSync(process.argv[2] || path.join(__dirname, '..', 'data', 'contoh_paket.json'), 'utf8'));
const galat = [], catat = [];
const salah = (m) => galat.push(m);

const R = Math.PI / 180;
const jarakM = (a, b) => {
  const dLat = (b[1] - a[1]) * R, dLon = (b[0] - a[0]) * R;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * R) * Math.cos(b[1] * R) * Math.sin(dLon / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(s));
};
/** Jarak titik ke polyline (meter, proyeksi lokal ekuirektangular — cukup untuk ambang ratusan meter). */
const keGaris = (p, g) => {
  const kx = 111320 * Math.cos(p[1] * R), ky = 110540;
  let min = Infinity;
  for (let i = 1; i < g.length; i++) {
    const ax = (g[i - 1][0] - p[0]) * kx, ay = (g[i - 1][1] - p[1]) * ky, bx = (g[i][0] - p[0]) * kx, by = (g[i][1] - p[1]) * ky;
    const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0;
    min = Math.min(min, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return min;
};
const diIndonesia = (lon, lat) => lon >= 94 && lon <= 142 && lat >= -11 && lat <= 6.5;

const garisPetak = {};
P.geo.petak.features.forEach(f => { garisPetak[f.properties.id] = f.geometry.coordinates; });

Object.keys(P.stasiun).forEach(k => {
  const s = P.stasiun[k];
  if (s.lat !== null && s.lat !== undefined && !diIndonesia(s.lon, s.lat)) salah('stasiun ' + k + ' di luar Indonesia');
});

(P.jpl || []).forEach(j => {
  if (!diIndonesia(j.lon, j.lat)) salah('JPL ' + j.no + ' di luar Indonesia');
  const g = garisPetak[j.ruas];
  if (g && keGaris([j.lon, j.lat], g) > 300) salah('JPL ' + j.no + ' (' + j.ruas + ') ' + Math.round(keGaris([j.lon, j.lat], g)) + ' m dari garis petaknya');
});

(P.kejadian || []).forEach((e, i) => {
  if (!diIndonesia(e.lon, e.lat)) salah('kejadian ' + i + ' di luar Indonesia');
  if (!(e.kelas in { prasarana: 1, alam: 1, sarana: 1, operasional: 1 })) salah('kejadian ' + i + ' kelas tidak dikenal: ' + e.kelas);
  if (e.menit < 0) salah('kejadian ' + i + ' menit negatif');
  const g = garisPetak[e.ruas];
  if (e.cara === 'km' && g && keGaris([e.lon, e.lat], g) > 300) salah('kejadian ' + i + ' (km) jauh dari petak ' + e.ruas);
});

(P.fasilitas || []).forEach(d => {
  if (!diIndonesia(d.lon, d.lat)) salah('fasilitas ' + d.id + ' di luar Indonesia');
  if (d.jenis === 'by' || d.lokasi === 'kurasi') return;
  const s = P.stasiun[d.kode];
  if (s && s.lat !== null && jarakM([d.lon, d.lat], [s.lon, s.lat]) > 3000 && !d.catatanLokasi) salah('depo ' + d.id + ' > 3 km dari stasiun induk tanpa catatan letak');
});

(P.thi || []).forEach(t => {
  if (t.hi !== null && (t.hi < 0 || t.hi > 100)) salah('THI ' + t.id + ' di luar 0–100');
  t.baris.forEach(b => ['drainase', 'lereng', 'lingkungan'].forEach(k => { if (b[k] !== null && (b[k] < 0 || b[k] > 100)) salah('THI ' + t.id + ' ' + k + ' di luar 0–100'); }));
});

const SRC = path.join(__dirname, '..', 'src');
fs.readdirSync(SRC).filter(f => /\.html$/.test(f)).forEach(f => {
  if (/perlu diverifikasi|perlu verifikasi|diverifikasi bersama/i.test(fs.readFileSync(path.join(SRC, f), 'utf8'))) salah('teks catatan verifikasi di ' + f);
});

if (P.audit && P.audit.koordinatBeda && P.audit.koordinatBeda.length) {
  catat.push('koordinat tab stasiun_koordinat berbeda > 1 km dari master (peta memakai master): ' +
    P.audit.koordinatBeda.map(x => x.kode + ' ' + x.selisihKm + ' km').join(', '));
}
if (P.statRef) catat.push('referensi: ' + JSON.stringify(P.statRef));

console.log(JSON.stringify({ stasiun: Object.keys(P.stasiun).length, petak: P.geo.petak.features.length, jpl: (P.jpl || []).length,
  fasilitas: (P.fasilitas || []).length, kejadian: (P.kejadian || []).length, catatan: catat, galat }, null, 1));
if (galat.length) { console.error('GAGAL — ' + galat.length + ' temuan mutu data'); process.exit(1); }
console.log('LULUS — mutu data paket peta');

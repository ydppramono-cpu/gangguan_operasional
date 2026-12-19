/**
 * test_model.js — uji fungsi murni 01_Model.gs dengan data contoh repo (peta/data/contoh_*.json).
 * node peta/tests/test_model.js
 */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SRC = path.join(__dirname, '..', 'src'), DATA = path.join(__dirname, '..', 'data');
const ctx = {}; vm.createContext(ctx);
for (const f of ['10_SeedGeometri.gs', '01_Model.gs']) vm.runInContext(fs.readFileSync(path.join(SRC, f), 'utf8'), ctx);
const Model = vm.runInContext('Model', ctx), GEO = vm.runInContext('SEED_GEOMETRI', ctx);
const J = n => JSON.parse(fs.readFileSync(path.join(DATA, n), 'utf8'));

// Kilometer laporan
assert.strictEqual(Model.parseKm('34+000'), 34);
assert.strictEqual(Model.parseKm('Km 22+2/3'), 22.25);
assert.strictEqual(Model.parseKm('16 + 100/200'), 16.15);
assert.strictEqual(Model.parseKm('37,500/600'), 37.55);
assert.strictEqual(Model.parseKm('KM 35+600'), 35.6);
assert.strictEqual(Model.parseKm(''), null);
// Tanggal
assert.strictEqual(Model.parseTanggal(45759), '2025-04-12');
assert.strictEqual(Model.parseTanggal('Minggu, 02 Maret 2025'), '2025-03-02');
assert.strictEqual(Model.parseTanggal('2026-12-16'), '2026-12-16');

const prs = Model.prasarana(J('contoh_tab.json'), GEO);
// Rantai: Bogor–Sukabumi tidak tercampur dengan Jakarta–Bogor walau km tumpang tindih
const r = Model.rentangPetak(prs, 'CCR', 'PRK').map(x => x.id);
assert.deepStrictEqual(JSON.parse(JSON.stringify(r)), ['CCR-CJE', 'CJE-PRK'], 'petak laporan CCR-PRK = CCR-CJE + CJE-PRK');
const pos = Model.posisiKm(prs, 'I-3-S2', 34, prs.petak.find(p => p.id === 'CJE-PRK').rantai);
assert.ok(pos && pos[2] === 'CJE-PRK', 'Km 34+000 Bogor–Sukabumi jatuh di CJE-PRK');
assert.ok(pos[1] < -6.8 && pos[1] > -6.86, 'lintang Km 34 di antara Cijambe dan Parungkuda');
// Garis lurus tidak dibuat antara stasiun yang berjauhan dari jarak tertulis
assert.ok(!prs.petak.some(p => p.lurus && p.id === 'JAKK-BOP'), 'tidak ada garis Jakarta Kota–Bogor Paledang');
// Batas kecepatan Km 34+683–34+893 (40 km/jam) masuk petak PRK-CBD
const pc = prs.petak.find(p => p.id === 'PRK-CBD');
assert.ok(pc.vmax.some(v => v[2] === 40 && Math.abs(v[0] - 34.683) < 1e-6), 'batas 40 km/jam tercatat di PRK-CBD');

// THI: semua baris dipertahankan, gabungan tertimbang panjang
const thiRows = [
  ['Periode', 'Bulan', 'Tingkat', 'Unit', 'Healthy Index', 'Panjang Petak Jalan (mSp)', 'Kode UPT JR', 'Konstruksi - Drainase (30%)'],
  ['2026-11', 'November 2026', 'Petak', 'CCR-PRK TG', 53.1, 7685, '1.18', 0],
  ['2026-11', 'November 2026', 'Petak', 'CCR-PRK TG', 53.8, 100, '1.19', ''],
  ['2026-10', 'Oktober 2026', 'Petak', 'CCR-PRK TG', 51.1, 7685, '1.18', 0]
];
const thi = Model.thiPetak(thiRows, prs);
assert.strictEqual(thi.length, 1);
assert.strictEqual(thi[0].baris.length, 2, 'dua baris November dipertahankan');
assert.strictEqual(thi[0].hi, 53.1, 'gabungan tertimbang panjang');
assert.strictEqual(thi[0].baris[0].drainase, 0);
assert.strictEqual(thi[0].baris[1].drainase, null, 'sel kosong = tidak tercatat, bukan 0');

// Kejadian: km di luar rentang petak (±0,5 km) tidak dipakai → tengah petak
const gh = ['Tanggal kejadian', 'Petak jalan', 'Kilometer', 'Stasiun', 'Kategori gangguan', 'Subgangguan', 'Total Andil Kelka (menit)'];
const kj = Model.kejadian([gh, [46300, 'PRK-CBD', '37+2/3', '', 'Alam', 'Alam - Longsor', 29], [46300, 'CGB-CCR', '16+100/200', '', '', '', 5],
  [46300, '', '', 'SI', 'Sarana', 'Lokomotif - Gangguan', 3], [46300, '', '', '', '', '', 0]], prs, '');
assert.strictEqual(kj.daftar.length, 3);
assert.deepStrictEqual(JSON.parse(JSON.stringify(kj.stat)), { km: 1, petak: 1, stasiun: 1, tanpaLokasi: 1 });
assert.strictEqual(kj.daftar.find(e => e.petak === 'PRK-CBD').kelas, 'alam');

// Paket
const pk = Model.paket(prs, GEO, { thi: Model.thiPetak(J('contoh_thi.json'), prs), kejadian: Model.kejadian(J('contoh_gangguan.json'), prs, '') });
assert.ok(pk.geo.petak.features.length > 40 && pk.geo.stasiun.features.length > 40);
assert.ok(pk.stasiun.CCR && pk.stasiun.CCR.emp && pk.stasiun.CCR.emp.jalur.length === 3, 'emplasemen Cicurug 3 jalur');
console.log('LULUS — model peta: km laporan, tanggal, rantai km, posisi km, THI multi-baris, penempatan kejadian, paket');

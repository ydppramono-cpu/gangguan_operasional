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

// JPL: nama stasiun → kode; km di rentang petak ditempatkan, km di luar rentang tidak digambar
const nm = k => (prs.stasiun[k] || {}).n || k;
const jh = ['no', 'petak', 'no_jpl', 'km', 'provinsi', 'kabupaten_kota', 'status_jalan', 'kolom_8', 'wilayah'];
const pCJE = prs.petak.find(p => p.id === 'CJE-PRK') || prs.petak.find(p => p.a === 'CJE' || p.b === 'CJE');
const kmIn = (pCJE.km0 + pCJE.km1) / 2;
const jp = Model.jpl([jh, [1, nm(pCJE.a).toUpperCase() + '-' + nm(pCJE.b).toUpperCase(), '101', String(kmIn).replace('.', ','), 'Jawa Barat', 'Sukabumi', 'Jalan Desa', '', 'DAOP 1'],
  [2, pCJE.a + '-' + pCJE.b, '102', '999+000', '', '', '', '', ''], [3, 'ANTAH-BERANTAH', '103', '5+000', '', '', '', '', '']], prs, GEO);
assert.strictEqual(jp.daftar.length, 1, 'hanya JPL dengan km di rentang petak yang digambar');
assert.strictEqual(jp.daftar[0].ruas, pCJE.id);
assert.strictEqual(jp.stat.kmDiLuar, 1); assert.strictEqual(jp.stat.petakTidakDikenal, 1);

// Resor: tab resor_petak berlaku untuk kedua arah; tanpa data → tidak diberi resor
const rs = Model.resor([['kode_resor', 'nama'], ['1.19', 'Cicurug']], [['kode_stasiun', 'kode_resor']], [['petak', 'kode_resor'], [pCJE.b + '-' + pCJE.a, '1.19']], prs);
assert.strictEqual(rs.petak[pCJE.id], '1.19');
assert.strictEqual(rs.stat.tabPetak, 1);

// Depo: OSM depo gerbong tidak boleh dipakai untuk depo kereta; tanpa OSM → kompleks stasiun
const s0 = prs.stasiun.CCR;
const fa = Model.fasilitas([['depo', 'kode', 'jenis', 'daftar_ka', 'kol_5'], ['Cicurug', 'CCR', 'Depo induk rangkaian', '1, 2', 'uji']], [['depo']],
  [{ id: 'w1', nama: 'Depo Gerbong Cicurug', lat: s0.lat + 0.001, lon: s0.lon }, { id: 'w2', nama: 'Balai Yasa Uji', lat: -6, lon: 106 }], prs, GEO, []);
assert.strictEqual(fa.daftar.find(d => d.id === 'ka|CCR').lokasi, 'stasiun', 'depo gerbong ≠ depo kereta');
assert.strictEqual(fa.stat.balaiYasa, 1);
const fb = Model.fasilitas([['depo', 'kode'], ['Cicurug', 'CCR']], [['depo']], [{ id: 'w3', nama: 'Depo Kereta Cicurug', lat: s0.lat + 0.005, lon: s0.lon }], prs, GEO, []);
assert.strictEqual(fb.daftar[0].lokasi, 'osm');
// Overpass: JSON, XML (cermin yang mengabaikan [out:json]), remark galat, HTML
const xml = '<?xml version="1.0" encoding="UTF-8"?><osm version="0.6"><note>x</note>' +
  '<node id="1" lat="-6.5" lon="106.8"><tag k="name" v="Depo Kereta Bogor"/><tag k="railway" v="depot"/></node>' +
  '<way id="2"><center lat="-7.8" lon="110.4"/><tag k="name" v="Balai Yasa Yogyakarta &amp; Pengok"/></way>' +
  '<node id="3" lat="1" lon="1"/></osm>';
const ex = Model.ringkasOsm(Model.elemenOverpass(xml));
assert.strictEqual(JSON.stringify(ex.map(x => x.id + ':' + x.nama)), JSON.stringify(['n1:Depo Kereta Bogor', 'w2:Balai Yasa Yogyakarta & Pengok']));
assert.strictEqual(ex[1].lat, -7.8);
assert.strictEqual(Model.ringkasOsm(Model.elemenOverpass(JSON.stringify({ elements: [{ type: 'node', id: 5, lat: -6, lon: 107, tags: { name: 'Dipo Lokomotif X' } }] })))[0].id, 'n5');
assert.throws(() => Model.elemenOverpass('<?xml version="1.0"?><osm><remark>runtime error: timeout</remark></osm>'), /timeout/);
assert.throws(() => Model.elemenOverpass('<html><body>Too Many Requests</body></html>'), /bukan jawaban Overpass: Too Many Requests/);
assert.throws(() => Model.elemenOverpass('<?xml version="1.0"?><!DOCTYPE html><html><body><p><strong style="color:#FF0000">Error</strong>: runtime error: Query timed out in "query" at line 1</p></body></html>'), /Overpass menolak: runtime error: Query timed out/);
// Geocoder cadangan: Photon (GeoJSON, negara lain dibuang) dan Nominatim
const ph = Model.ringkasOsm(Model.elemenGeocoder(JSON.stringify({ features: [
  { geometry: { coordinates: [110.37, -7.79] }, properties: { osm_type: 'W', osm_id: 7, name: 'Balai Yasa Yogyakarta', countrycode: 'ID', osm_key: 'railway', osm_value: 'workshop' } },
  { geometry: { coordinates: [101, 3] }, properties: { osm_type: 'N', osm_id: 8, name: 'Depo Kereta Kuala', countrycode: 'MY' } }] })));
assert.strictEqual(ph.length, 1); assert.strictEqual(ph[0].id, 'w7'); assert.strictEqual(ph[0].rw, 'workshop');
assert.strictEqual(Model.ringkasOsm(Model.elemenGeocoder(JSON.stringify([{ osm_type: 'node', osm_id: 9, lat: '-6.2', lon: '106.8', name: 'Dipo Lokomotif Jatinegara', class: 'railway', type: 'depot' }])))[0].id, 'n9');
// Gempa USGS: ringkas, buang tanpa magnitudo, urut terbaru
const gm = Model.ringkasGempa(JSON.stringify({ features: [
  { geometry: { coordinates: [106.123456, -6.9, 10.4] }, properties: { mag: 5.04, time: 1000, place: 'Jawa Barat' } },
  { geometry: { coordinates: [110, -8, 120] }, properties: { mag: 6.2, time: 2000, place: 'Selatan Jawa' } },
  { geometry: { coordinates: [111, -8, null] }, properties: { mag: null, time: 3000, place: 'x' } }] }));
assert.strictEqual(JSON.stringify(gm), JSON.stringify([[110, -8, 6.2, 120, 2000, 'Selatan Jawa'], [106.1235, -6.9, 5, 10, 1000, 'Jawa Barat']]));
console.log('LULUS — model peta: gempa USGS, Overpass JSON/XML, km laporan, tanggal, rantai km, posisi km, THI multi-baris, penempatan kejadian, JPL, resor, depo, paket');

/* Uji pembanding pembaruan WKP otomatis (39_WkpOtomatis wkpBanding_): baris baru, baris berubah, beda format bukan perubahan, urutan tab. */
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '..', 'src', '39_WkpOtomatis.gs'), 'utf8'), ctx);
const B = (src, tab) => vm.runInContext('wkpBanding_', ctx)(src, tab);
const row = (o) => { const r = Array(16).fill(''); Object.keys(o).forEach(k => { r[k] = o[k]; }); return r; };
const s = (b, o) => { const v = row(o); return { b, v, d: v.map(x => x instanceof Date ? '01:39' : String(x)), f: Array(16).fill('@') }; };
const t = (row_, b, o) => ({ row: row_, b, d: row(o).map(String) });
const tab = [t(2, 4, { 2: 'DAOP 1', 3: 'WKP Las', 10: 'Lokasi : Jalur Hilir  BKS-CUK', 11: '', 12: 'NIHIL' }), t(3, 5, { 2: 'DAOP 2', 3: 'WKP Ganti rel', 10: 'a', 12: 'NIHIL' })];
const src = [
  s(4, { 2: 'DAOP 1', 3: 'WKP Las', 10: 'Lokasi : Jalur Hilir BKS-CUK', 12: 'NIHIL', 6: new Date(1899, 11, 30, 1, 39) }),   // spasi beda + jam (Date) → bukan perubahan
  s(5, { 2: 'DAOP 2', 3: 'WKP Ganti rel R.54', 10: 'a', 12: 'NIHIL' }),                                                    // jenis kegiatan berubah
  s(6, {}),                                                                                                                // kosong → dilewati
  s(7, { 1: 'x', 2: 'DAOP 9', 3: 'WKP baru' })                                                                             // baru
];
let r = B(src, tab);
assert.strictEqual(r.last, 5); assert.strictEqual(JSON.stringify(r.baru.map(x => x.b)), "[7]"); assert.strictEqual(JSON.stringify(r.ubah.map(x => [x.row, x.s.b])), "[[3,5]]");
// angka di kolom cek tidak dibandingkan (format angka/jam saja)
r = B([s(5, { 2: 'DAOP 2', 3: 'WKP Ganti rel', 10: 'a', 12: 123 })], tab); assert.strictEqual(r.ubah.length, 0);
// tab tidak urut → galat, tidak menulis
assert.ok(/tidak urut/.test(B(src, [tab[1], tab[0]]).galat));
const ID = vm.runInContext('wkpIdSumber_', ctx);
assert.strictEqual(ID(' "1AbCdEfGhIjKlMnOpQrStUvWxYz012345" '), '1AbCdEfGhIjKlMnOpQrStUvWxYz012345');
assert.strictEqual(ID('https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz012345/edit?gid=452468148'), '1AbCdEfGhIjKlMnOpQrStUvWxYz012345');
assert.strictEqual(ID('https://drive.google.com/open?id=1AbCdEfGhIjKlMnOpQrStUvWxYz012345'), '1AbCdEfGhIjKlMnOpQrStUvWxYz012345');
console.log('LULUS — WKP otomatis: baris baru, baris berubah, beda format bukan perubahan, tab tidak urut ditolak, id sumber dari tautan');

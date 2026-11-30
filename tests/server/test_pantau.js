/* Uji Js.Pantau: jendela 24 jam dari kejadian terakhir, pembanding 28 hari, peringatan berulang. */
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../../src/Js.Pantau.html'), 'utf8').replace(/^<script>|<\/script>\s*$/g, ''));
const P = globalThis.KAIPantau;
let id = 0; const ev = (date, hm, o) => Object.assign({ id: 'e' + (++id), date, hm, menit: 10, wilayah: 'Daop 1', kelas: 'sarana' }, o || {});
const L = [];
// pembanding: 28 hari (2 Nov–29 Nov) masing-masing 2 kejadian
for (let d = 2; d <= 29; d++) { const iso = '2026-11-' + String(d).padStart(2, '0'); L.push(ev(iso, 600), ev(iso, 700)); }
// jendela 24 jam: 29 Nov 18:00 s.d. 30 Nov 17:00
L.push(ev('2026-11-29', 1081, { ka: '7', segKey: 'A-B' }), ev('2026-11-30', 60, { ka: '7', segKey: 'A-B', menit: 130 }), ev('2026-11-30', 1020, { wilayah: 'Daop 2' }), ev('2026-11-30', -1));
L.push(ev('2026-11-29', 1020));   // tepat di batas: 29 Nov 17:00 = awal jendela (tidak termasuk)
const X = P.build(L, { wilayah: ['Daop 1', 'Daop 2'] });
assert.ok(X.ok); assert.strictEqual(X.lastDate, '2026-11-30'); assert.strictEqual(X.lastHm, 1020);
assert.strictEqual(X.n, 4, '3 berjam dalam jendela + 1 tanpa jam pada hari terakhir'); assert.strictEqual(X.noHour, 1);
assert.strictEqual(X.ref.days, 28); assert.strictEqual(X.ref.from, '2026-11-01');
assert.strictEqual(X.nKa, 1);
assert.ok(X.alerts.some(a => a.type === 'titik' && a.ids.length === 2), 'titik berulang A-B');
assert.ok(X.alerts.some(a => a.type === 'ka' && a.ka === '7'), 'KA 7 berulang');
assert.ok(X.alerts.some(a => a.type === 'besar'), 'kejadian ≥ 120 menit');
assert.strictEqual(X.hours.length, 24); assert.strictEqual(X.hours[23].label, '17:00');
assert.strictEqual(X.wilayah.find(w => w.name === 'Daop 2').lamp, 'kuning', 'satu kejadian saja tidak memicu merah');
assert.strictEqual(X.wilayah.find(w => w.name === 'Daop 1').lamp, 'merah', 'Daop 1: 3 kejadian > p90 2');
assert.strictEqual(P.build([], {}).ok, false);
console.log('test_pantau: LULUS');

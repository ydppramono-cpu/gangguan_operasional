/* inti.js: keadaan aplikasi, format angka KAI, dan hitungan bersama. Tidak menyentuh tampilan. */
const App = { D: null, periode: 12, menu: 'peta', warna: 'gangguan', lintas: 0, w: null, map: null };
const BLN = ['Des', 'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov'];
const BLP = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const bulan = (ym, th = true) => ym ? BLP[+ym.slice(5, 7) - 1] + (th ? ' ' + ym.slice(0, 4) : '') : 'tidak tercatat';
/* ambil data: dari server GAS (base64 gzip) atau dari berkas lokal saat purwarupa */
async function ambil(bagian, maju) {
  if (window.google?.script?.run) {
    const t = await new Promise((ok, gagal) => google.script.run.withSuccessHandler(ok).withFailureHandler(gagal).apiData(bagian));
    if (!t || t.galat) throw new Error(t?.galat || 'Server tidak menjawab');
    const b = Uint8Array.from(atob(t.gz), c => c.charCodeAt(0));
    return JSON.parse(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  }
  const r = await fetch(bagian + '.json'), rd = r.body.getReader(), B = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; B.push(value); n += value.length; maju?.(n); }
  return JSON.parse(await new Blob(B).text());
}
const KELAS = ['Operasional', 'Sarana', 'Alam', 'Prasarana'];
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const F = {
  n: (x, d = 0) => x == null ? 'tidak tercatat' : Number(x).toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d }),
  jam: m => m == null ? 'tidak tercatat' : `${Math.floor(m / 60)} jam ${Math.round(m % 60)} menit`,
  rp: x => x >= 1e9 ? `Rp ${F.n(x / 1e9, 1)} miliar` : `Rp ${F.n(x / 1e6)} juta`,
  km: k => { const m = Math.round(k * 1000); return `${Math.floor(m / 1000)}+${String(m % 1000).padStart(3, '0')}`; },
  tgl: e => `${e[1]} ${BLN[e[0]]} ${App.D.ym[e[0]].slice(0, 4)}`
};
const tglId = t => t ? `${+t.slice(8)} ${bulan(t.slice(0, 7))}` : 'tidak tercatat';
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const nama = k => App.D.nm[k] || k;
const namaPetak = p => `${nama(p.a)} – ${nama(p.b)}`;
const diPeriode = e => e[0] >= 12 - App.periode;
/* kejadian: [bulan, tanggal, kelas, gangguan, menit, KA, petak, stasiun, wilayah, km, lon, lat, perlintasan, ketepatan, km pin, koreksi] */
const TEPAT = ['Tepat menurut km', 'Tepat menurut km yang dikoreksi', 'Perkiraan, km salah tulis', 'Petak saja, km tidak tercatat atau tidak cocok', 'Di emplasemen, titik stasiun'];
function hitung() {
  const D = App.D, L = D.ev.filter(diPeriode);
  D.petak.forEach(p => { p.nE = 0; p.m = 0; p.mk = [0, 0, 0, 0]; });
  App.st = {}; D.st.forEach(s => { App.st[s[0]] = { s, n: 0, m: 0 }; });
  App.W = {};
  L.forEach(e => {
    const w = App.W[e[8]] ||= { w: e[8], n: 0, m: 0, k: [0, 0, 0, 0] };
    w.n++; w.m += e[4]; w.k[e[2]] += e[4];
    if (e[6] >= 0) { const p = D.petak[e[6]]; p.nE++; p.m += e[4]; p.mk[e[2]] += e[4]; }
    else if (App.st[e[7]]) { App.st[e[7]].n++; App.st[e[7]].m += e[4]; }
  });
  D.petak.forEach(p => { p.hi = p.t.length ? Math.min(...p.t.map(t => t[1])) : null; p.wn = p.wk ? p.wk[0].slice(12 - App.periode).reduce((a, b) => a + b, 0) : 0; });
  App.L = L;
}
const SKALA = {
  gangguan: { n: 'Gangguan', v: p => p.m, b: [[1, 'Tidak ada', '--rel'], [100, 'di bawah 100 menit', '#f0b48a'], [500, '100–499', '#e8803d'], [1500, '500–1.499', '#d9480f'], [1e9, '1.500 ke atas', '#8f1f0c']] },
  thi: { n: 'THI', v: p => p.hi, b: [[55, 'Waspada, di bawah 55', '#a61e12'], [70, 'Cukup 55–69', '#e8803d'], [85, 'Baik 70–84', '#7fb08a'], [1e9, 'Sangat baik 85 ke atas', '#2f7d5b']] },
  resor: { n: 'Resor JR', v: p => p.r },
  lereng: { n: 'Lereng', v: p => p.le, b: [[5, 'di bawah 5‰', '#7fb08a'], [10, '5–9‰', '#d8b23a'], [20, '10–19‰', '#e8803d'], [1e9, '20‰ ke atas', '#a61e12']] },
  taspat: { n: 'Taspat', v: p => p.vm.length ? Math.min(...p.vm.map(v => v[2])) : null, b: [[45, 'di bawah 45 km/jam', '#a61e12'], [70, '45–69 km/jam', '#e8803d'], [1e9, '70 km/jam ke atas', '#7fb08a']] },
  ka: { n: 'Jumlah KA', v: p => p.n, b: [[30, 'di bawah 30', '#b9c6e2'], [80, '30–79', '#7f98cc'], [200, '80–199', '#4a68ad'], [1e9, '200 ke atas', '#1b2a57']] }
};
const RW = ['#4e79a7', '#f28e2b', '#59a14f', '#b07aa1', '#9c755f', '#76b7b2', '#e15759', '#d8b23a'];
function warnaPetak(p, k = App.warna) {
  const s = SKALA[k], v = s.v(p);
  if (k === 'resor') return v ? RW[[...v].reduce((a, c) => a * 7 + c.charCodeAt(0), 3) % RW.length] : css('--rel');
  if (v == null) return css('--rel');
  const c = s.b.find(b => v < b[0])[2];
  return c[0] === '#' ? c : css(c);
}
const tum = (k, mx, w = 92) => `<span class="tum" style="width:${w}px">${k.map((v, i) => `<b style="width:${100 * v / (mx || 1)}%;background:var(--k${i})"></b>`).join('')}</span>`;
/* tabel yang bisa diurutkan: kolom = [judul, nilai(baris), tampil(baris), kelas] */
function tabel(el, kol, data, o = {}) {
  let u = o.urut ?? 1, t = o.turun ?? true;
  const gambar = () => {
    const L = [...data].sort((a, b) => { const x = kol[u][1](a), y = kol[u][1](b), r = typeof x === 'string' ? x.localeCompare(y, 'id') : (x ?? -1) - (y ?? -1); return t ? -r : r; });
    el.innerHTML = `<table><thead><tr>${kol.map((k, i) => `<th scope="col" class="${k[3] || ''}"><button type="button" data-u="${i}" ${i === u ? `aria-sort="${t ? 'descending' : 'ascending'}"` : ''}>${k[0]}</button></th>`).join('')}</tr></thead><tbody>${L.slice(0, o.maks || 200).map(d => `<tr ${o.kunci ? `data-k="${esc(o.kunci(d))}" tabindex="0"` : ''}>${kol.map(k => `<td class="${k[3] || ''}">${k[2](d)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  };
  el.onclick = e => { const b = e.target.closest('[data-u]'), r = e.target.closest('[data-k]'); if (b) { const i = +b.dataset.u; t = i === u ? !t : true; u = i; gambar(); } else if (r && o.klik) o.klik(r.dataset.k); };
  el.onkeydown = e => { const r = e.target.closest('tr[data-k]'); if (r && e.key === 'Enter' && o.klik) o.klik(r.dataset.k); };
  gambar();
}

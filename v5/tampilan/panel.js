/* panel.js: menu, laci lapisan, legenda, dan panel kanan per menu. Peta tidak pernah berganti, hanya panelnya. */
const MENU = [['peta', 'Peta'], ['koridor', 'Koridor'], ['prioritas', 'Prioritas'], ['ka', 'Jadwal KA'], ['batubara', 'Batubara'], ['', 'Sarana'], ['', 'Ekonomi KA'], ['lapor', 'Laporan']];
const Panel = {
  menu(m) {
    App.menu = m; App.sorot = null; Peta.tandai(null);
    $$('#menu button').forEach(b => b.toggleAttribute('aria-current', b.dataset.m === m));
    document.body.classList.toggle('penuh', m === 'ka' || m === 'lapor');
    if (m === 'ka' || m === 'lapor') { Lapor.bersih(); (m === 'ka' ? Kereta : Lapor).buka(); return; } Lapor.tutup();
    if (m === 'batubara') { App.sorot = new Set(App.D.bb[0].p); Peta.ke(Peta.kotak['Sumatera Selatan']); }
    const ganti = () => { this.isi(); this.legenda(); Profil.gambar(); }; document.startViewTransition && !matchMedia('(prefers-reduced-motion:reduce)').matches ? document.startViewTransition(ganti) : ganti();
    Peta.segar(); if (m === 'koridor') Profil.sorot(); if (m === 'peta') Peta.ke(Peta.kotak.semua);
  },
  isi() { const el = $('#panel'); el.hidden = App.menu === 'koridor'; el.scrollTop = 0; ({ peta: this.wilayah, prioritas: this.prioritas, batubara: this.batubara, koridor() {} })[App.menu].call(this, el); },
  kepala: (el, h, p) => { el.innerHTML = `<div class="isi"><h2>${h}</h2><p>${p}</p></div><div class="tb"></div>`; return el.querySelector('.tb'); },
  wilayah(el) {
    const L = Object.values(App.W).filter(w => w.w), m = App.L.reduce((a, e) => a + e[4], 0), mx = Math.max(...L.map(w => w.m)), t = [...App.D.petak].sort((a, b) => b.m - a.m).slice(0, 3);
    const tb = this.kepala(el, `${F.n(m)} menit dari ${F.n(App.L.length)} kejadian`, `Petak terbesar: ${t.map(p => `${esc(namaPetak(p))} ${F.n(p.m)} menit`).join(', ')}.`);
    tabel(tb, [['Wilayah', w => w.w, w => w.w], ['Kejadian', w => w.n, w => F.n(w.n)], ['Menit', w => w.m, w => F.n(w.m)], ['Menurut jenis', w => w.m, w => tum(w.k, mx)]], L, { urut: 2, kunci: w => w.w, klik: k => Peta.kePetak(App.D.petak.filter(p => p.w === k)) });
  },
  prioritas(el) {
    const T = new Map(); App.D.ev.forEach(e => { if (e[6] >= 0) { const q = T.get(e[6]) || T.set(e[6], { i: e[6], n: 0, m: 0, b: 0, k: Array(12).fill(0) }).get(e[6]); q.n++; q.m += e[4]; q.k[e[0]] += e[4]; if (e[0] > 8) q.b++; } });
    const L = [...T.values()].filter(q => q.n >= 4 && q.b >= 2).sort((a, b) => b.m - a.m).slice(0, 15);
    const tb = this.kepala(el, `${L.length} petak yang perlu diputuskan`, 'Minimal 4 kejadian dalam 12 bulan dan 2 kejadian dalam 3 bulan terakhir, urut menit.');
    const P = q => App.D.petak[q.i], sp = k => `<svg width="62" height="20" aria-hidden="true">${k.map((v, i) => `<rect x="${i * 5}" y="${20 - 19 * v / Math.max(...k)}" width="4" height="${19 * v / Math.max(...k)}" fill="var(${i > 8 ? '--or' : '--k3'})"/>`).join('')}</svg>`;
    tabel(tb, [['Petak', q => namaPetak(P(q)), q => `${esc(namaPetak(P(q)))}<br><small>${P(q).w}</small>`, 'wrap'], ['Menit', q => q.m, q => F.n(q.m)], ['12 bulan', q => q.b, q => sp(q.k)], ['THI', q => P(q).hi, q => F.n(P(q).hi, 1)]], L, { kunci: q => q.i, klik: k => Rincian.petak(+k) });
  },
  batubara(el) {
    const B = App.D.bb, b = B[App.bb || 0], mx = Math.max(...B.map(x => x.w)), nm = r => r.split('-').map(nama).join(' – ');
    App.sorot = new Set(b.p);
    const tb = this.kepala(el, `${nm(b.r)} berputar ${F.jam(b.w)}`, `${b.s ? `SOP ${F.jam(b.s)}, lebih lama ${F.jam(b.w - b.s)}` : 'SOP tidak tercatat'}. Median Januari sampai November 2026 dari ${F.n(b.n)} siklus.`);
    tabel(tb, [['Relasi', x => x.r, x => x.r], ['Siklus', x => x.n, x => F.n(x.n)], ['WPKA (jam)', x => x.w, x => F.n(x.w / 60, 1)], ['SOP (jam)', x => x.s, x => x.s ? F.n(x.s / 60, 1) : '–'], ['', x => x.w, x => `<svg width="86" height="14" aria-hidden="true"><rect y="3" width="${80 * x.w / mx}" height="8" fill="var(${x === b ? '--or' : '--k1'})"/>${x.s ? `<rect x="${80 * x.s / mx}" width="2.5" height="14" fill="var(--ink)"/>` : ''}</svg>`]], B, { kunci: x => B.indexOf(x), klik: k => { App.bb = +k; this.batubara(el); Peta.segar(); Peta.kePetak(B[k].p.map(i => App.D.petak[i])); } });
    const J = ['Perjalanan isi', 'Terminal bongkar', 'Perjalanan kosong', 'Terminal muat'], q = Math.max(...b.b.flat().filter(Boolean));
    el.insertAdjacentHTML('beforeend', `<div class="isi"><h3>Bagian siklus ${b.r}</h3>${b.b.map((x, i) => `<div style="margin-top:9px"><div style="display:flex;justify-content:space-between"><span>${J[i]}</span><span>${F.jam(x[0])}${x[1] ? `, SOP ${F.jam(x[1])}` : ''}</span></div><div class="tum" style="width:100%;margin:3px 0 0"><b style="width:${100 * x[0] / q}%;background:var(${x[1] && x[0] > x[1] ? '--or' : '--k1'})"></b></div></div>`).join('')}</div>`);
  },
  laci() {
    const el = $('#laci'), c = (k, n, w) => `<label class="sak"><i style="background:${w}"></i><span>${n}</span><input type="checkbox" id="l-${k}" data-l="${k}" ${Peta.lapis[k] ? 'checked' : ''}></label>`, hidup = !!window.google?.script?.run, luar = (id, n, w) => `<label class="sak"><i style="background:${w}"></i><span>${n}</span><input type="radio" name="luar" value="${id}" ${hidup ? '' : 'disabled'} ${(Peta.luarAktif || '') === id ? 'checked' : ''}></label>`;
    el.innerHTML = `<div class="kepala"><strong>Lapisan</strong><button type="button" id="tlaci">Tutup</button></div><h3>Warna garis petak</h3><div class="pil" id="pwarna">${Object.entries(SKALA).map(([k, s]) => `<button type="button" data-w="${k}" aria-pressed="${k === App.warna}">${s.n}</button>`).join('')}</div>
<h3>Prasarana</h3>${c('stasiun', 'Stasiun', 'var(--ink)')}${c('nama', 'Nama stasiun', 'var(--mut)')}${c('kejadian', 'Titik gangguan', 'var(--k0)')}${c('jplp', 'JPL prioritas', '#a61e12')}${c('jpl', 'JPL lainnya', '#d8b23a')}${c('depo', 'Depo dan Balai Yasa', '#2f7d5b')}
<h3>Peta luar, satu per satu</h3>${luar('', 'Tidak ada', 'var(--line)')}${LUAR.map(l => luar(l.id, l.n, l.c)).join('')}<small id="sluar">${hidup ? '' : 'Aktif di web app. Purwarupa ini tidak dapat memuat peta dari server luar.'}</small>`;
    el.onclick = e => { const w = e.target.dataset.w; if (w) { App.warna = w; App.sorot = null; $$('#pwarna button').forEach(b => b.setAttribute('aria-pressed', b.dataset.w === w)); Peta.segar(); this.legenda(); } if (e.target.id === 'tlaci') this.buka(false); };
    el.onchange = e => { if (e.target.name === 'luar') { Peta.luar(e.target.value); return; } const l = e.target.dataset.l; if (l) { Peta.lapis[l] = e.target.checked; Peta.segar(); this.legenda(); } };
    $('#blaci').onclick = () => this.buka(true); this.buka(innerWidth > 820);
  },
  buka(y) { $('#laci').classList.toggle('tutup', !y); $('#blaci').setAttribute('aria-expanded', y); },
  legenda() { const el = $('#legenda'), s = SKALA[App.warna]; el.innerHTML = App.menu === 'batubara' ? '<span><i style="background:var(--or)"></i>Lintas relasi terpilih</span>' : s.b ? s.b.map(b => `<span><i style="background:${b[2][0] === '#' ? b[2] : `var(${b[2]})`}"></i>${b[1]}</span>`).join('') : '<span>Satu warna satu resor JR</span>'; if (App.menu !== 'batubara' && Peta.lapis.kejadian) el.insertAdjacentHTML('beforeend', '<span><i class="pt"></i>Kejadian, titik menurut km</span><span><i class="pt kos"></i>Kejadian, hanya petak atau stasiun</span>'); }
};

/* panel.js: menu kiri, laci lapisan, legenda, dan panel kanan per menu. Menu halaman penuh memakai #lapor, menu peta memakai peta dan panelnya. */
const MENU = [
  ['ringkas', 'Ringkasan', 'M4 4h7v9H4zM13 4h7v5h-7zM13 12h7v8h-7zM4 16h7v4H4z'], ['peta', 'Peta jaringan', 'M9 4 3 6.5v13L9 17l6 3 6-2.5v-13L15 7zM9 4v13M15 7v13'], ['koridor', 'Koridor', 'M4 18c5 0 3-12 8-12s3 8 8 8M4 18h.01M20 14h.01'], ['prioritas', 'Prioritas', 'M6 21V4h11l-2 4 2 4H6'],
  ['sarana', 'Sarana', 'M6 4h12a2 2 0 0 1 2 2v9a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6a2 2 0 0 1 2-2zM4 11h16M8 21l2-3M16 21l-2-3M8 14.5h.01M16 14.5h.01'], ['ekonomi', 'Ekonomi KA', 'M4 20V10M10 20V4M16 20v-8M21 20H3'], ['batubara', 'Batubara', 'M3 8h18l-2.5 8h-13zM8 19.5h.01M16 19.5h.01'], ['ka', 'Jadwal KA', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2'], ['lapor', 'Laporan', 'M6 3h9l4 4v14H6zM9 12h7M9 16h7M9 8h3'], ['data', 'Data', 'M4 5h16v14H4zM4 10h16M4 14.5h16M10 5v14']
];
const PENUH = { ringkas: () => Ringkas, sarana: () => Sarana, ekonomi: () => Ekonomi, ka: () => Kereta, lapor: () => Lapor, data: () => Data };
const Panel = {
  menu(m, arg) {
    const penuh = !!PENUH[m]; App.menu = m; App.sorot = null; Peta.tandai(null); Peta.pin?.remove(); Peta.titik(null); this.sisi(false);
    $$('#menu button').forEach(b => b.toggleAttribute('aria-current', b.dataset.m === m));
    document.body.classList.toggle('penuh', penuh); document.body.classList.toggle('lintas', m === 'koridor'); document.body.classList.toggle('tanpapanel', m === 'koridor'); $('#saringan').hidden = m === 'ka' || m === 'lapor'; $('#lapor').onclick = $('#lapor').onkeydown = null;
    if (penuh) { $('#lapor').scrollTop = 0; const r = PENUH[m]().buka(arg); r?.catch?.(e => { console.error(e); $('#lapor').innerHTML = `<p class="kosong">Halaman ini gagal dimuat. ${esc(e.message)} Muat ulang halaman.</p>`; }); return; }
    Lapor.tutup(); App.map?.resize();
    if (m === 'batubara') { App.sorot = new Set(App.D.bb[0].p); Peta.ke(Peta.kotak['Sumatera Selatan']); }
    this.isi(); this.legenda(); Profil.gambar(); Peta.segar();
    if (m === 'koridor') Profil.sorot(); if (m === 'peta') this.keWilayah();
  },
  /* dari halaman penuh ke peta, tanpa menggeser peta: pemanggil yang menentukan tujuannya */
  kePeta() { if (!document.body.classList.contains('penuh')) return; const ke = Peta.ke; Peta.ke = () => {}; try { this.menu('peta'); } finally { Peta.ke = ke; } },
  keWilayah() { if (App.wil) Peta.kePetak(App.D.petak.filter(p => p.w === App.wil)); else Peta.ke(Peta.kotak.semua); },
  sisi(y) { $('#sisi').classList.toggle('buka', y); $('#tirai').hidden = !y; },
  /* saringan wilayah berlaku di semua menu yang memakainya */
  wilayahKe(w) { App.wil = w; $('#wilayah').value = w; hitung(); Profil.ikutWilayah(); this.saring(); if (!document.body.classList.contains('penuh') && App.menu === 'peta') this.keWilayah(); },
  saring() { hitung(); Peta.urut = null; this.ringkasSisi(); if (PENUH[App.menu]) { const y = $('#lapor').scrollTop, r = PENUH[App.menu]().buka(); Promise.resolve(r).then(() => { $('#lapor').scrollTop = y; }); } else { Peta.segar(); this.isi(); Profil.gambar(); } },
  ringkasSisi() {
    const T = App.D.petak.filter(p => p.hi != null && (!App.wil || p.w === App.wil)), n = [T.filter(p => p.hi < 40).length, T.filter(p => p.hi >= 40 && p.hi < 55).length, T.filter(p => p.hi >= 55).length];
    $('#skondisi').innerHTML = `<p class="mb-2 text-xs text-slate-400">Kondisi rel (THI), ${bulan(App.D.thiYm)}</p>${[['Kritis', '#ef4444', 0], ['Waspada', '#f59e0b', 1], ['Cukup sampai sangat baik', '#22c55e', 2]].map(x => `<button type="button" data-t="${x[2]}" class="flex h-7 w-full items-center text-left hover:text-white"><i class="ttk" style="background:${x[1]}"></i><span class="flex-1">${x[0]}</span><b class="font-medium">${F.n(n[x[2]])}</b></button>`).join('')}`;
    const j = { prioritas: this.daftarPrioritas(App.wil).length, data: App.L.length }; $$('#menu button').forEach(b => { b.querySelector('.jm').textContent = j[b.dataset.m] != null ? F.n(j[b.dataset.m]) : ''; });
  },
  daftarPrioritas(w) {
    const T = new Map(); App.D.ev.forEach(e => { if (e[6] >= 0 && (!w || App.D.petak[e[6]].w === w)) { const q = T.get(e[6]) || T.set(e[6], { i: e[6], n: 0, m: 0, b: 0, k: Array(12).fill(0) }).get(e[6]); q.n++; q.m += e[4]; q.k[e[0]] += e[4]; if (e[0] > 8) q.b++; } });
    return [...T.values()].filter(q => q.n >= 4 && q.b >= 2).sort((a, b) => b.m - a.m);
  },
  isi() { const el = $('#panel'); el.hidden = App.menu === 'koridor'; el.scrollTop = 0; ({ peta: this.panelPeta, prioritas: this.prioritas, batubara: this.batubara, koridor() {} })[App.menu].call(this, el); },
  kepala: (el, h, p) => { el.innerHTML = `<div class="isi"><h2>${h}</h2><p>${p}</p></div><div class="tb"></div>`; return el.querySelector('.tb'); },
  panelPeta(el) {
    const L = Object.values(App.W).filter(w => w.w), m = App.L.reduce((a, e) => a + e[4], 0), mx = Math.max(...L.map(w => w.m), 1), t = App.D.petak.filter(p => p.m).sort((a, b) => b.m - a.m).slice(0, 8), mp = t[0]?.m || 1;
    const tb = this.kepala(el, App.wil || 'Seluruh jaringan', `${F.n(m)} menit dari ${F.n(App.L.length)} kejadian. Klik wilayah untuk menyaring semua menu.`);
    tabel(tb, [['Wilayah', w => w.w, w => w.w === App.wil ? `<b class="text-utama">${w.w}</b>` : w.w], ['Kejadian', w => w.n, w => F.n(w.n)], ['Menit', w => w.m, w => F.n(w.m)], ['Menurut jenis', w => w.m, w => tum(w.k, mx, 84)]], L, { urut: 2, kunci: w => w.w, klik: k => this.wilayahKe(App.wil === k ? '' : k) });
    el.insertAdjacentHTML('beforeend', `<div class="isi"><h3 class="mb-1">Petak dengan menit terbesar</h3>${t.map(p => `<button type="button" data-p="${App.D.petak.indexOf(p)}" class="block w-full rounded-md px-1 py-1.5 text-left hover:bg-lembut"><span class="flex justify-between gap-3"><span class="truncate">${esc(namaPetak(p))}</span><b>${F.n(p.m)}</b></span><span class="bat mt-1"><b style="width:${100 * p.m / mp}%;background:var(--k${p.mk.indexOf(Math.max(...p.mk))})"></b></span></button>`).join('') || '<p class="ket">Tidak ada kejadian di petak jalan.</p>'}</div>`);
    el.onclick = e => { const b = e.target.closest('[data-p]'); if (b) Rincian.petak(+b.dataset.p); };
  },
  prioritas(el) {
    const L = this.daftarPrioritas(App.wil), P = q => App.D.petak[q.i];
    const tb = this.kepala(el, `${L.length} petak yang perlu diputuskan`, 'Minimal 4 kejadian dalam 12 bulan dan 2 di antaranya dalam 3 bulan terakhir, urut menit. Selalu dihitung 12 bulan.');
    tabel(tb, [['Petak', q => namaPetak(P(q)), q => `<b class="font-medium">${esc(namaPetak(P(q)))}</b><br><small>${P(q).w}, ${q.n} kejadian</small>`, 'wrap'], ['Menit', q => q.m, q => F.n(q.m)], ['12 bulan', q => q.b, q => batangKecil(q.k, 3, 62)], ['THI', q => P(q).hi, q => P(q).hi == null ? '–' : `<i class="ttk" style="background:${warnaPetak(P(q), 'thi')}"></i>${F.n(P(q).hi, 1)}`]], L, { kunci: q => q.i, klik: k => Rincian.petak(+k) });
  },
  batubara(el) {
    const B = App.D.bb, b = B[App.bb || 0], mx = Math.max(...B.map(x => x.w)), nm = r => r.split('-').map(nama).join(' – ');
    App.sorot = new Set(b.p);
    const tb = this.kepala(el, `${nm(b.r)} berputar ${F.jam(b.w)}`, `${b.s ? `SOP ${F.jam(b.s)}, lebih lama ${F.jam(b.w - b.s)}` : 'SOP tidak tercatat'}. Median Januari sampai November 2026 dari ${F.n(b.n)} siklus. WPKA dan SOP di tabel dalam jam.`);
    tabel(tb, [['Relasi', x => x.r, x => x.r], ['Siklus', x => x.n, x => F.n(x.n)], ['WPKA', x => x.w, x => F.n(x.w / 60, 1)], ['SOP', x => x.s, x => x.s ? F.n(x.s / 60, 1) : '–'], ['', x => x.w, x => `<svg width="44" height="14" aria-hidden="true"><rect y="3" width="${40 * x.w / mx}" height="8" fill="var(${x === b ? '--or' : '--netral'})"/>${x.s ? `<rect x="${40 * x.s / mx}" width="2.5" height="14" fill="var(--ink)"/>` : ''}</svg>`]], B, { kunci: x => B.indexOf(x), klik: k => { App.bb = +k; this.batubara(el); Peta.segar(); Peta.kePetak(B[k].p.map(i => App.D.petak[i])); } });
    const J = ['Perjalanan isi', 'Terminal bongkar', 'Perjalanan kosong', 'Terminal muat'], q = Math.max(...b.b.flat().filter(Boolean));
    el.insertAdjacentHTML('beforeend', `<div class="isi"><h3>Bagian siklus ${b.r}</h3>${b.b.map((x, i) => `<div style="margin-top:9px"><div style="display:flex;justify-content:space-between"><span>${J[i]}</span><span>${F.jam(x[0])}${x[1] ? `, SOP ${F.jam(x[1])}` : ''}</span></div><div class="tum" style="width:100%;margin:3px 0 0"><b style="width:${100 * x[0] / q}%;background:var(${x[1] && x[0] > x[1] ? '--or' : '--netral'})"></b></div></div>`).join('')}</div>`);
  },
  laci() {
    const el = $('#laci'), c = (k, n, w) => `<label class="sak"><i style="background:${w}"></i><span>${n}</span><input type="checkbox" id="l-${k}" data-l="${k}" ${Peta.lapis[k] ? 'checked' : ''}></label>`, hidup = Dasar.hidup(), luar = (id, n, w) => `<label class="sak"><i style="background:${w}"></i><span>${n}</span><input type="radio" name="luar" value="${id}" ${hidup ? '' : 'disabled'} ${(Peta.luarAktif || '') === id ? 'checked' : ''}></label>`;
    el.innerHTML = `<div class="kepala"><strong>Lapisan dan peta dasar</strong><button type="button" id="tlaci">Tutup</button></div><h3>Peta dasar</h3><div class="petak4">${Dasar.J.map(d => `<button type="button" data-dasar="${d[0]}" ${hidup ? '' : 'disabled'} aria-pressed="${Dasar.pilih === d[0]}"><b>${d[1]}</b><small>${d[2]}</small></button>`).join('')}</div><small id="sdasar" class="ket">${hidup ? '' : 'Peta dasar dan lapisan luar aktif di web app. Pratinjau ini memakai daratan sederhana.'}</small>
<h3>Warna garis petak</h3><div class="pil flex-wrap" id="pwarna">${Object.entries(SKALA).map(([k, s]) => `<button type="button" data-w="${k}" aria-pressed="${k === App.warna}">${s.n}</button>`).join('')}</div>
<h3>Prasarana</h3>${c('stasiun', 'Stasiun', 'var(--ink)')}${c('nama', 'Nama stasiun', 'var(--mut)')}${c('kejadian', 'Titik gangguan', 'var(--k0)')}${c('jplp', 'JPL prioritas', '#a61e12')}${c('jpl', 'JPL lainnya', '#d8b23a')}${c('depo', 'Depo dan Balai Yasa', '#2f7d5b')}
<h3>Bahaya alam, satu per satu</h3>${luar('', 'Tidak ada', 'var(--line)')}${LUAR.map(l => luar(l.id, l.n, l.c)).join('')}<small id="sluar"></small>`;
    el.onclick = e => { const w = e.target.closest('[data-w]')?.dataset.w, d = e.target.closest('[data-dasar]')?.dataset.dasar; if (d) Dasar.pasang(d); if (w) { App.warna = w; App.sorot = null; $$('#pwarna button').forEach(b => b.setAttribute('aria-pressed', b.dataset.w === w)); Peta.segar(); this.legenda(); } if (e.target.id === 'tlaci') this.buka(false); };
    el.onchange = e => { if (e.target.name === 'luar') { Peta.luar(e.target.value); return; } const l = e.target.dataset.l; if (l) { Peta.lapis[l] = e.target.checked; Peta.segar(); this.legenda(); } };
    $('#blaci').onclick = () => this.buka($('#laci').classList.contains('tutup'));
    $('#dasar').innerHTML = hidup ? Dasar.J.map(d => `<button type="button" data-dasar="${d[0]}" aria-pressed="${Dasar.pilih === d[0]}">${d[1]}</button>`).join('') : ''; $('#dasar').hidden = !hidup; $('#dasar').onclick = e => { const d = e.target.dataset.dasar; if (d) Dasar.pasang(d); };
  },
  buka(y) { $('#laci').classList.toggle('tutup', !y); $('#blaci').setAttribute('aria-expanded', y); },
  legenda() { const el = $('#legenda'), s = SKALA[App.warna]; el.innerHTML = App.menu === 'batubara' ? '<span><i style="background:var(--or)"></i>Lintas relasi terpilih</span>' : s.b ? s.b.map(b => `<span><i style="background:${b[2][0] === '#' ? b[2] : `var(${b[2]})`}"></i>${b[1]}</span>`).join('') : '<span>Satu warna satu resor JR</span>'; if (App.menu !== 'batubara' && Peta.lapis.kejadian) el.insertAdjacentHTML('beforeend', '<span><i class="pt"></i>Kejadian, titik menurut km</span><span><i class="pt kos"></i>Kejadian, hanya petak atau stasiun</span>'); }
};

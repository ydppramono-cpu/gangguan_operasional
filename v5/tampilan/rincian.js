/* rincian.js: jendela rincian petak dan stasiun, grafik ECharts dan tabel. */
const Rincian = {
  graf: [],
  buka(html) { const d = $('#rinci'); this.bersih(); d.innerHTML = html; if (!d.open) d.showModal(); d.querySelector('[data-tutup]').onclick = () => d.close(); d.onclick = e => { if (e.target === d) d.close(); }; d.onclose = () => { if (d.open) return; this.bersih(); Peta.tandai(null); }; },
  bersih() { this.graf.forEach(g => g.dispose()); this.graf = []; },
  g(id, o) {
    const el = document.getElementById(id); if (!el) return; const c = echarts.init(el), t = css('--mut'), l = css('--line'); this.graf.push(c);
    const sb = (a = {}) => ({ axisLine: { lineStyle: { color: l } }, axisTick: { show: false }, axisLabel: { color: t, fontSize: 12, ...(a.type === 'value' ? { formatter: v => F.n(v, v % 1 ? 1 : 0) } : {}) }, splitLine: { show: a.type === 'value', lineStyle: { color: l, type: [3, 4] } }, nameTextStyle: { color: t }, ...a });
    c.setOption({ textStyle: { fontFamily: 'Inter, sans-serif' }, grid: { left: 4, right: 12, top: 34, bottom: 4, containLabel: true }, legend: { top: 0, left: 0, icon: 'circle', itemWidth: 8, itemHeight: 8, itemGap: 16, textStyle: { color: t } }, tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: v => F.n(v), backgroundColor: css('--bg'), borderColor: l, padding: [8, 12], extraCssText: 'border-radius:8px;box-shadow:' + css('--bayang'), textStyle: { color: css('--ink') } }, animationDuration: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 500, ...o, xAxis: sb(o.xAxis), yAxis: sb(o.yAxis) });
    return c;
  },
  kerangka(j, s, f, t) { return `<div class="dk"><div><h2 id="rjudul">${esc(j)}</h2><p>${esc(s)}</p></div><button type="button" data-tutup>Tutup</button></div><dl class="fakta">${f.map(x => `<div><dt>${x[0]}</dt><dd>${x[1]}</dd></div>`).join('')}</dl><div class="tab" role="tablist">${t.map((x, i) => `<button type="button" role="tab" data-t="${i}" aria-selected="${!i}">${x}</button>`).join('')}</div><div class="ti" id="ti"></div>`; },
  tab(L) { const p = i => { $$('.tab [data-t]').forEach(b => b.setAttribute('aria-selected', +b.dataset.t === i)); this.bersih(); const el = $('#ti'); el.onclick = el.onkeydown = null; el.innerHTML = ''; const ganti = () => L[i](el); ganti(); el.animate?.([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 180 }); }; $$('.tab [data-t]').forEach(b => { b.onclick = () => p(+b.dataset.t); }); p(0); },
  kejadian(el, E) {
    if (!E.length) { el.innerHTML = '<p class="kosong">Tidak ada gangguan tercatat dalam 12 bulan.</p>'; return; }
    el.innerHTML = '<h3>Andil kelambatan per bulan, menit</h3><div class="gr" id="g1"></div><h3>Daftar kejadian</h3><p class="ket mb-2">Klik baris untuk melihat titiknya di peta.</p><div id="tk"></div>';
    this.g('g1', { xAxis: { type: 'category', data: BLN }, yAxis: { type: 'value' }, series: KELAS.map((n, k) => ({ name: n, type: 'bar', stack: 'a', barMaxWidth: 34, color: css('--k' + k), data: BLN.map((_, b) => E.filter(e => e[0] === b && e[2] === k).reduce((a, e) => a + e[4], 0)) })).filter(s => s.data.some(Boolean)) });
    tabel($('#tk'), [['Tanggal', e => e[0] * 100 + e[1], F.tgl], ['Gangguan', e => e[3], e => esc(e[3]), 'ki wrap'], ['Jenis', e => KELAS[e[2]], e => KELAS[e[2]], 'ki'], ['KA', e => e[5], e => esc(e[5] || 'tidak tercatat'), 'ki'], ['Km', e => e[9], e => esc(e[9] || '–')], ['Letak pin', e => e[13], e => ['Tepat', 'Dikoreksi', 'Perkiraan', 'Petak saja', 'Stasiun'][e[13]] || 'tidak ada', 'ki'], ['Menit', e => e[4], e => F.n(e[4])]], E, { urut: 0, alat: E.length > 12, csv: 'Kejadian', cip: { v: e => KELAS[e[2]], L: KELAS, w: KELAS.map((_, i) => `var(--k${i})`) }, kunci: e => App.D.ev.indexOf(e), klik: k => { const e = App.D.ev[+k]; if (e[10] == null || !Peta.siap) return; $('#rinci').close(); Panel.kePeta(); Peta.kePin(e); } });
  },
  petak(i) {
    const p = App.D.petak[i], E = App.D.ev.filter(e => e[6] === i), m = E.reduce((a, e) => a + e[4], 0); if (!document.body.classList.contains('penuh')) { Peta.tandai(i); Peta.kePetak([p]); }
    const wp = p.wk ? p.wk[1].reduce((a, b) => a + b, 0) : 0, wr = p.wk ? p.wk[2].reduce((a, b) => a + b, 0) : 0;
    this.buka(this.kerangka(namaPetak(p), `${p.w}, resor JR ${p.r || 'tidak tercatat'}${App.D.resor[p.r] ? ' ' + App.D.resor[p.r] : ''}, ${F.n(p.j, 1)} km${p.k0 != null ? `, Km ${F.km(p.k0)} sampai ${F.km(p.k1)}` : ''}`,
      [['Andil kelambatan 12 bulan', F.n(m) + ' menit'], ['Kejadian', F.n(E.length)], ['THI terendah, ' + bulan(App.D.thiYm, false), F.n(p.hi, 1)], ['Lereng penentu', p.le != null ? F.n(p.le, p.le % 1 ? 1 : 0) + '‰' : 'tidak tercatat'], ['Perjalanan KA, GAPEKA 2025', F.n(p.n)]], ['Gangguan', 'THI dan WKP', 'KA yang lewat']));
    this.tab([el => this.kejadian(el, E), el => {
      el.innerHTML = `<div class="dua"><div><h3>THI per jalur, ${bulan(App.D.thiYm)}</h3>${p.t.length ? '<div class="gr" id="g2"></div>' : '<p class="kosong">THI petak ini tidak tercatat.</p>'}</div><div><h3>WKP, menit program dan realisasi</h3>${p.wk ? '<div class="gr" id="g3"></div>' : '<p class="kosong">Tidak ada WKP dalam 12 bulan.</p>'}</div></div>${p.vm.length ? '<h3>Taspat</h3><div id="tv"></div>' : ''}`;
      if (p.t.length) { const T = [...p.t].reverse(); this.g('g2', { legend: { show: false }, xAxis: { type: 'value', max: 100 }, yAxis: { type: 'category', data: T.map((t, i) => (t[0] === '-' ? 'Jalur' : t[0]) + (T.filter(x => x[0] === t[0]).length > 1 ? ' ' + F.n(t[2]) + ' m' : '')) }, series: [{ name: 'THI', type: 'bar', barMaxWidth: 20, label: { show: true, position: 'right', formatter: x => F.n(x.value, 1), color: css('--ink') }, data: T.map(t => ({ value: t[1], itemStyle: { color: SKALA.thi.b.find(b => t[1] < b[0])[2] } })) }], tooltip: { valueFormatter: v => F.n(v, 1) } }); }
      if (p.wk) this.g('g3', { xAxis: { type: 'category', data: BLN }, yAxis: { type: 'value'}, series: [{ name: 'Program', type: 'bar', color: css('--netral'), data: p.wk[1] }, { name: 'Realisasi', type: 'bar', color: css('--garisg'), data: p.wk[2] }] });
      if (p.vm.length) tabel($('#tv'), [['Dari km', v => v[0], v => F.km(v[0])], ['Sampai km', v => v[1], v => F.km(v[1])], ['Batas', v => v[2], v => v[2] + ' km/jam']], p.vm, { urut: 0, turun: false });
    }, el => {
      if (!p.ka.length) { el.innerHTML = '<p class="kosong">Tidak ada KA berpendapatan tiket yang tercatat di petak ini.</p>'; return; }
      el.innerHTML = `<h3>${p.nr} nomor KA penumpang, tiket ${bulan(App.D.tiketYm, false)} ${F.rp(p.rp)}</h3><p style="color:var(--mut)">Pendapatan seluruh perjalanan KA, bukan bagian petak ini. Sepuluh terbesar.</p><div id="ta"></div>`;
      const mx = Math.max(...p.ka.map(k => k[3]));
      tabel($('#ta'), [['KA', k => k[0], k => `${esc(k[0])} ${esc(k[1])}`], ['Relasi', k => k[2], k => esc(k[2]), 'ki'], ['Penumpang', k => k[4], k => F.n(k[4])], ['Tiket', k => k[3], k => F.rp(k[3])], ['', k => k[3], k => `<span class="tum" style="width:180px"><b style="width:${100 * k[3] / mx}%;background:var(--garisg)"></b></span>`]], p.ka, { urut: 3 });
    }]);
  },
  async stasiun(k) {
    const s = App.D.st.find(x => x[0] === k); if (!s) return; const E = App.D.ev.filter(e => e[7] === k);
    this.buka(this.kerangka(`${s[1]} (${k})`, `${s[2]}, resor JR ${s[6] || 'tidak tercatat'}`, [['Andil kelambatan 12 bulan', F.n(E.reduce((a, e) => a + e[4], 0)) + ' menit'], ['Kejadian', F.n(E.length)], ['Elevasi', s[5] != null ? F.n(s[5]) + ' m' : 'tidak tercatat'], ['Jalur di emplasemen', s[7].length || 'tidak tercatat'], ['Jalur terpanjang', s[7].length ? F.n(Math.max(...s[7].map(j => j[1]))) + ' m' : 'tidak tercatat']], ['Gangguan', 'Emplasemen']));
    this.tab([el => this.kejadian(el, E), async el => {
      if (!s[8]) { el.innerHTML = '<p class="kosong">Skema emplasemen tidak tercatat.</p>'; return; }
      el.innerHTML = '<h3>Skema emplasemen, Lembar GAPEKA 2026</h3><div class="skema">Memuat skema…</div><h3 style="margin-top:16px">Panjang jalur</h3><div id="tj"></div>';
      tabel($('#tj'), [['Jalur', j => s[7].indexOf(j), j => esc(j[0])], ['Panjang', j => j[1], j => F.n(j[1], 1) + ' m'], ['', j => j[1], j => `<span class="tum" style="width:300px"><b style="width:${100 * j[1] / Math.max(...s[7].map(x => x[1]))}%;background:var(--garisg)"></b></span>`]], s[7], { urut: 0, turun: false });
      try { this.emp ||= await ambil('emp'); const x = el.querySelector('.skema'); if (x) { const doc = new DOMParser().parseFromString(this.emp[s[8]] || '', 'image/svg+xml').documentElement; x.replaceChildren(doc.nodeName === 'svg' ? doc : 'Skema tidak dapat dibaca.'); } } catch { el.querySelector('.skema').textContent = 'Skema gagal dimuat. Tutup lalu buka lagi.'; }
    }]);
  }
};

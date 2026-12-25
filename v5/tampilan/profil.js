/* profil.js: profil lintas memanjang. Kecil = elevasi + kelambatan; besar (menu Koridor) = semua lajur sejajar km. */
const Profil = {
  data() { const D = App.D, b = D.blok[App.lintas]; this.idx ||= new Map(D.petak.map((p, i) => [[p.a, p.b].sort().join('-'), i])); return { b, R: b.t.slice(1).map((t, i) => { const j = this.idx.get([b.t[i][0], t[0]].sort().join('-')); return { a: b.t[i], z: t, i: j, p: j != null ? D.petak[j] : null }; }) }; },
  /* lintas dengan menit terbesar di wilayah terpilih, supaya profil selalu membahas daerah yang sama dengan peta */
  ikutWilayah() { if (!App.wil) return; const nilai = App.D.blok.map((_, i) => { App.lintas = i; return this.data().R.reduce((a, r) => r.p && r.p.w === App.wil ? a + 1 + r.p.m : a, 0); }); App.lintas = nilai.indexOf(Math.max(...nilai)); },
  gambar() {
    const el = $('#profil'), besar = App.menu === 'koridor', { b, R } = this.data(), D = App.D, P = R.filter(r => r.p);
    el.classList.toggle('besar', besar); document.body.classList.toggle('lintas', besar);
    const tot = P.reduce((a, r) => a + r.p.m, 0), top = [...P].sort((x, y) => y.p.m - x.p.m)[0];
    el.innerHTML = `<div class="atas"><select id="slin" aria-label="Pilih lintas">${D.blok.map((x, i) => `<option value="${i}" ${i === App.lintas ? 'selected' : ''}>${esc(x.n)}</option>`).join('')}</select><span>${F.n(b.t.at(-1)[1], 1)} km, ${F.n(tot)} menit di petak${top && top.p.m ? `. Terbesar ${esc(namaPetak(top.p))}, ${F.n(top.p.m)} menit` : ''}</span><button type="button" id="bpro">${besar ? 'Kecilkan' : 'Buka profil penuh'}</button></div><svg role="img" aria-label="Profil lintas ${esc(b.n)}"></svg>`;
    $('#slin').onchange = e => { App.lintas = +e.target.value; this.gambar(); this.sorot(); }; $('#bpro').onclick = () => Panel.menu(besar ? 'peta' : 'koridor');
    const s = el.querySelector('svg'), W = Math.max(s.clientWidth || 880, 600), H = besar ? Math.min(450, el.parentElement.clientHeight - 120) : 138; s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.setAttribute('height', H);
    const X0 = 118, K = b.t.at(-1)[1], x = k => X0 + (W - X0 - 46) * k / K; let o = '';
    const lajur = besar ? [['e', 60, H * .15, 'Elevasi'], ['g', 0, H * .27, 'Kelambatan', 'menit'], ['t', 0, H * .11, 'THI terendah'], ['w', 0, H * .1, 'WKP', 'kegiatan'], ['k', 0, H * .09, 'Perjalanan KA']] : [['e', 16, 32, 'Elevasi'], ['g', 0, 46, 'Kelambatan', 'menit']];
    let y = besar ? 66 : 20; const mx = f => Math.max(1, ...P.map(r => f(r.p)));
    const mm = mx(p => p.m), mw = mx(p => p.wn), mk = mx(p => p.n);
    for (const [j, , h, n, sat] of lajur) {
      const yb = y + h; o += `<text x="0" y="${yb - (sat ? 14 : 3)}" font-weight="600">${n}</text>${sat ? `<text class="m" x="0" y="${yb}">${sat}</text>` : ''}<path d="M${X0} ${yb}H${W - 46}" stroke="var(--line)"/>`;
      if (j === 'e') {
        const E = b.t.map(t => [t[1], App.st[t[0]]?.s[5]]).filter(t => t[1] != null);
        if (E.length > 1) { const a = Math.min(...E.map(t => t[1])), z = Math.max(...E.map(t => t[1]), a + 20), q = v => yb - (h - 6) * (v - a) / (z - a), L = E.map(t => `${x(t[0]).toFixed(1)} ${q(t[1]).toFixed(1)}`).join('L'); o += `<path d="M${x(E[0][0])} ${yb}L${L}L${x(E.at(-1)[0])} ${yb}Z" fill="var(--soft)"/><path d="M${L}" fill="none" stroke="var(--garisg)" stroke-width="2"/>`; const t = E.find(t => t[1] === Math.max(...E.map(e => e[1]))); o += `<text x="${x(t[0])}" y="${q(t[1]) - 5}" text-anchor="${x(t[0]) > W - 120 ? 'end' : 'start'}">${F.n(t[1])} m</text>`; }
      }
      P.forEach(r => {
        const p = r.p, x1 = x(r.a[1]) + 1, w = Math.max(1, x(r.z[1]) - x1 - 1), c = x1 + w / 2;
        if (j === 'g') { let q = yb; p.mk.forEach((v, i) => { const hh = (h - 15) * v / mm; if (hh > .3) { q -= hh; o += `<rect x="${x1}" y="${q}" width="${w}" height="${hh}" fill="var(--k${i})"/>`; } }); if (p.m > mm * .22 && w > 20) o += `<text x="${c}" y="${q - 4}" text-anchor="middle" font-weight="600">${F.n(p.m)}</text>`; }
        if (j === 't' && p.hi != null) { const q = yb - 5 - (h - 22) * Math.max(0, p.hi - 40) / 60; o += `<path d="M${x1} ${q}h${w}" stroke="${warnaPetak(p, 'thi')}" stroke-width="4"/>`; if (w > 24) o += `<text x="${c}" y="${q - 5}" text-anchor="middle">${F.n(p.hi)}</text>`; }
        if (j === 'w' && p.wn) { const hh = (h - 15) * p.wn / mw; o += `<rect x="${x1}" y="${yb - hh}" width="${w}" height="${hh}" fill="var(--netral)"/>`; if (w > 24) o += `<text x="${c}" y="${yb - hh - 3}" text-anchor="middle">${p.wn}</text>`; }
        if (j === 'k' && p.n) { const hh = (h - 15) * p.n / mk; o += `<rect x="${x1}" y="${yb - hh}" width="${w}" height="${hh}" fill="var(--garisg)" opacity=".6"/>`; if (w > 24) o += `<text x="${c}" y="${yb - hh - 3}" text-anchor="middle">${p.n}</text>`; }
      });
      y = yb + (besar ? 14 : 6);
    }
    const ys = besar ? 58 : y + 4; let ak = -99; o += `<path d="M${X0} ${ys}H${x(K)}" stroke="var(--ink)" stroke-width="2"/>`;
    b.t.forEach((t, i) => { const q = x(t[1]), n = nama(t[0]), jr = besar ? 15 : n.length * 6.6 + 14, uj = i === b.t.length - 1; o += `<circle cx="${q}" cy="${ys}" r="3.5" fill="var(--bg)" stroke="var(--ink)" stroke-width="1.8"/>`; if (q - ak < jr && !(!i)) return; if (!besar && !uj && x(K) - q < jr + 60) return; ak = !besar && !i ? q + n.length * 3.3 : q; o += besar ? `<text transform="translate(${q + 3} ${ys - 8}) rotate(-36)">${esc(n)}</text>` : `<text x="${q}" y="${ys + 17}" text-anchor="${uj ? 'end' : i ? 'middle' : 'start'}">${esc(n)}</text>`; });
    P.forEach(r => { o += `<rect class="k" data-i="${r.i}" x="${x(r.a[1])}" y="${besar ? 62 : 16}" width="${x(r.z[1]) - x(r.a[1])}" height="${y - (besar ? 70 : 16)}"><title>${esc(namaPetak(r.p))}: ${F.n(r.p.m)} menit, THI ${F.n(r.p.hi, 1)}, WKP ${r.p.wn} kegiatan</title></rect>`; });
    s.innerHTML = o;
    s.onclick = e => { const i = e.target.dataset.i; if (i != null) Rincian.petak(+i); };
    s.onmousemove = e => { const i = e.target.dataset?.i; if (i == null) return Peta.titik(null); const p = D.petak[i], r = e.target.getBoundingClientRect(), f = (e.clientX - r.left) / r.width, L = garis(p.g), R0 = R.find(q => q.i === +i), bal = R0.a[0] !== p.a; Peta.titik(L[Math.round((bal ? 1 - f : f) * (L.length - 1))]); };
    s.onmouseleave = () => Peta.titik(null);
  },
  sorot() { const L = this.data().R.filter(r => r.p).map(r => r.p); if (L.length) Peta.kePetak(L, App.menu === 'koridor' ? { padding: innerWidth > 767 ? { left: 70, right: 60, top: 60, bottom: Math.min(520, innerHeight - 220) } : 30 } : {}); }
};

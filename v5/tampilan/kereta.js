/* kereta.js: daftar KA GAPEKA 2026, jadwal per stasiun, dan rangkaian pokok. */
const Kereta = {
  D: null, q: '', w: '', gol: '',
  async muat() { if (this.D) return; const d = await (await fetch('ka.json')).json(); d.idx = {}; d.ka.forEach((k, i) => { d.idx[k[0]] = i; if (!/^[RL]/.test(k[0])) k[0].split('-').forEach(n => { d.idx[n] ??= i; }); }); this.D = d; },
  jam: x => x === 'L' ? 'langsung' : x === 'B' ? 'berhenti sebentar' : x ? x.slice(0, 2) + ':' + x.slice(2) : '–',
  async buka() {
    const el = $('#lapor'); el.hidden = false; if (!this.D) { el.innerHTML = '<p class="kosong">Memuat daftar KA…</p>'; await this.muat(); }
    const K = this.D.ka, W = [...new Set(K.map(k => k[3]))], G = [...new Set(K.map(k => k[2]))].sort((a, b) => a.localeCompare(b, 'id'));
    el.innerHTML = `<div id="lisi"><h2>Jadwal KA GAPEKA 2026</h2><p class="ket">Berlaku mulai 1 Desember 2026. Klik KA untuk melihat jam di setiap stasiun dan rangkaiannya.</p><div class="kd"><input id="kq" type="search" placeholder="Nomor KA, nama KA, atau kode stasiun" aria-label="Cari KA" value="${esc(this.q)}"><select id="kw" aria-label="Wilayah"><option value="">Semua wilayah</option>${W.map(w => `<option ${w === this.w ? 'selected' : ''}>${w}</option>`).join('')}</select><select id="kg" aria-label="Golongan"><option value="">Semua golongan</option>${G.map(g => `<option ${g === this.gol ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select><span id="kn"></span></div><div class="gulir" id="kt"></div></div>`;
    const f = () => {
      this.q = $('#kq').value.trim(); this.w = $('#kw').value; this.gol = $('#kg').value; const q = this.q.toLowerCase(), S = q.toUpperCase();
      const L = K.filter(k => (!this.w || k[3] === this.w) && (!this.gol || k[2] === this.gol) && (!q || k[0].toLowerCase().split('-').some(n => n === q || n.startsWith(q)) || k[0].toLowerCase() === q || k[1].toLowerCase().includes(q) || (S.length > 1 && this.D.st[S] && (k[16].includes('=' + S + ',') || k[16].includes(';' + S + ',')))));
      $('#kn').textContent = `${F.n(L.length)} KA${L.length > 150 ? ', ditampilkan 150' : ''}`; const no = k => (parseInt(k[0].replace(/\D+/, '')) || 0) + (/^\d/.test(k[0]) ? 0 : 1e5);
      if (!L.length) { $('#kt').innerHTML = '<p class="kosong">Tidak ada KA yang cocok. Coba nomor tanpa nama, atau kosongkan pilihan wilayah.</p>'; return; }
      tabel($('#kt'), [['Nomor KA', no, k => `<b>${k[0]}</b>`], ['Nama', k => k[1], k => esc(k[1]), 'ki'], ['Golongan', k => k[2], k => esc(k[2]), 'ki'], ['Lintas', k => k[4], k => k[4], 'ki'], ['Berangkat', k => k[5], k => k[5]], ['Datang', k => k[6], k => k[6]], ['Tempuh', k => k[7], k => k[7] ? `${+k[7].slice(0, 2)} jam ${+k[7].slice(3)} menit` : '–'], ['Km', k => k[8], k => k[8] ? F.n(k[8], 1) : '–'], ['Pola', k => k[9], k => k[9] === 'F' ? 'Fakultatif' : 'Reguler', 'ki'], ['Lokomotif', k => k[10], k => esc(k[10] || '–'), 'ki'], ['Rangkaian', k => k[12] || 0, k => k[12] ? `${k[12]} ${/G[BDKT] /.test(k[11]) ? 'gerbong' : 'kereta'}` : '–']], L, { urut: 0, turun: false, maks: 150, kunci: k => k[0], klik: n => this.kartu(n) });
    };
    $('#kq').oninput = f; $('#kw').onchange = f; $('#kg').onchange = f; f();
  },
  async kartu(n) {
    await this.muat(); const i = this.D.idx[n]; if (i == null) return; const k = this.D.ka[i], S = [];
    if (k[16]) k[16].split('|').forEach(p => { const j = p.indexOf('='); p.slice(j + 1).split(';').forEach(x => { const [a, d, b, t] = x.split(','); S.push({ n: p.slice(0, j), a, d, b, t }); }); });
    const lw = S.filter(s => s.d === 'L').length, sm = 'tidak tercatat';
    Rincian.buka(Rincian.kerangka(`KA ${k[0]} ${k[1]}`, `${k[2]}, ${k[4]}, ${k[9] === 'F' ? 'fakultatif' : 'reguler'}`, [['Berangkat', k[5]], ['Datang', k[6]], ['Waktu tempuh', k[7] ? `${+k[7].slice(0, 2)} jam ${+k[7].slice(3)} menit` : sm], ['Jarak', k[8] ? F.n(k[8], 1) + ' km' : sm], ['Stasiun dilalui', S.length ? `${F.n(S.length)}<small> (${F.n(lw)} langsung)</small>` : sm]], ['Jadwal per stasiun', 'Rangkaian']));
    Rincian.tab([el => {
      if (!S.length) { el.innerHTML = `<p class="kosong">${esc(k[15])}.</p>`; return; }
      el.innerHTML = '<div class="kd"><div class="pil ps"><button type="button" data-h="0" aria-pressed="true">Semua stasiun</button><button type="button" data-h="1" aria-pressed="false">Stasiun berhenti</button></div><button type="button" id="kpeta">Lihat lintas di peta</button></div><div id="kj"></div>';
      const g = h => { $('#kj').innerHTML = `<table class="jd"><thead><tr><th scope="col">Stasiun</th><th scope="col">Datang</th><th scope="col">Berangkat</th><th scope="col" class="ki">Bersilang atau bersusulan</th></tr></thead><tbody>${S.map((s, i) => h && s.d === 'L' ? '' : `${i && s.n !== S[i - 1].n ? `<tr class="gn"><td colspan="4">Menjadi KA ${s.n}</td></tr>` : ''}<tr class="${s.d === 'L' ? 'lw' : ''}"><td>${esc(this.D.st[s.a])} <small>${s.a}</small></td><td>${this.jam(s.d)}</td><td>${s.d === 'B' ? '' : this.jam(s.b)}</td><td class="ki wrap">${esc(s.t || '')}</td></tr>`).join('')}</tbody></table>`; }; g(0);
      el.onclick = e => { const h = e.target.dataset.h; if (h) { $$('[data-h]').forEach(b => b.setAttribute('aria-pressed', b.dataset.h === h)); g(+h); } if (e.target.id === 'kpeta') this.peta(S); };
    }, el => { el.innerHTML = k[11] ? `<dl class="jp" style="max-width:720px"><div><dt>Lokomotif atau jenis KRD</dt><dd>${esc(k[10])}</dd></div><div><dt>Kereta atau gerbong per rangkaian</dt><dd>${k[12] || sm}</dd></div><div><dt>Tempat duduk per rangkaian</dt><dd>${k[13] ? F.n(k[13]) : /G[BDKT] /.test(k[11]) ? 'tidak berlaku' : sm}</dd></div><div><dt>Dipo atau depo induk</dt><dd>${esc(k[14] || sm)}</dd></div></dl><h3 style="margin-top:18px">Susunan satu rangkaian</h3><ul class="ssn">${k[11].split(/, | \| /).map(x => { const m = /^([\d.]+) (.*)$/.exec(x); return `<li><b>${m[1]}</b> ${esc(m[2])}</li>`; }).join('')}</ul><p class="ket">Sumber: Buku Pedoman Dukungan Sarana GAPEKA 2026.</p>` : `<p class="kosong">${esc(k[15] || 'Data rangkaian tidak tercatat')}.</p>`; }]);
  },
  peta(S) { const D = App.D, h = new Map(D.petak.map((p, i) => [[p.a, p.b].sort().join(), i])), L = S.map((s, i) => i ? h.get([S[i - 1].a, s.a].sort().join()) : null).filter(x => x != null); $('#rinci').close(); if (!L.length) return; Panel.menu('peta'); App.sorot = new Set(L); Peta.segar(); Peta.kePetak(L.map(i => D.petak[i])); }
};

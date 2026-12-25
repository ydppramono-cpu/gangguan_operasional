/* tabel.js: tabel interaktif. kolom = [judul, nilai(baris), tampil(baris), kelas].
   o: urut, turun, kunci, klik, maks; alat: true menambah cari, saringan, jumlah baris, halaman, dan unduh CSV.
   o.cip = { n, v(baris), L: [pilihan], w: [warna] } tombol pilih satu; o.saring = [{ n, v(baris) }] daftar pilihan; o.csv = nama berkas. */
const Berkas = {
  csv(nm, L) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + L.map(r => r.map(x => `"${String(x ?? '').replace(/"/g, '""')}"`).join(';')).join('\r\n')], { type: 'text/csv' })); a.download = nm + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
};
function tabel(el, kol, data, o = {}) {
  let u = o.urut ?? 1, t = o.turun ?? true, q = '', cp = '', hal = 0; const sr = (o.saring || []).map(() => ''), per = o.baris || (o.alat ? 15 : o.maks || 200);
  const kunciCari = o.alat ? new Map(data.map(d => [d, kol.map(k => { const v = k[1](d); return typeof v === 'string' ? v : ''; }).join(' ').toLowerCase()])) : null;
  const banding = (a, b) => { const x = kol[u][1](a), y = kol[u][1](b), kx = x == null || x === '', ky = y == null || y === ''; if (kx || ky) return kx - ky; const r = typeof x === 'string' ? x.localeCompare(y, 'id', { numeric: true }) : x - y; return t ? -r : r; };
  const pakai = lewat => data.filter(d => (!q || kunciCari.get(d).includes(q)) && (lewat || !cp || String(o.cip.v(d)) === cp) && sr.every((v, i) => !v || String(o.saring[i].v(d)) === v));
  let hasil = [];
  const badan = () => {
    hasil = pakai().sort(banding); const n = hasil.length, hm = Math.max(0, Math.ceil(n / per) - 1); hal = Math.min(hal, hm);
    const L = hasil.slice(hal * per, (hal + 1) * per);
    isi.innerHTML = n ? `<table><thead><tr>${kol.map((k, i) => `<th scope="col" class="${k[3] || ''}" ${i === u ? `aria-sort="${t ? 'descending' : 'ascending'}"` : ''}>${k[0] ? `<button type="button" data-u="${i}" ${i === u ? 'aria-sort' : ''}>${k[0]}${i === u ? `<span aria-hidden="true">${t ? '↓' : '↑'}</span>` : ''}</button>` : ''}</th>`).join('')}</tr></thead><tbody>${L.map(d => `<tr ${o.kunci ? `data-k="${esc(o.kunci(d))}" tabindex="0"` : ''}>${kol.map(k => `<td class="${k[3] || ''}">${k[2](d)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '<p class="kosong">Tidak ada baris yang cocok. Hapus kata cari atau longgarkan saringan.</p>';
    if (kaki) kaki.innerHTML = `<span>${n ? `${F.n(hal * per + 1)}–${F.n(hal * per + L.length)} dari ${F.n(n)}` : '0 baris'}${n < data.length ? `, disaring dari ${F.n(data.length)}` : ''}</span><span class="ml-auto flex gap-2"><button type="button" data-h="-1" ${hal ? '' : 'disabled'}>Sebelumnya</button><button type="button" data-h="1" ${hal < hm ? '' : 'disabled'}>Berikutnya</button><button type="button" data-csv>Unduh CSV</button></span>`;
    if (o.cip) { const S = pakai(true), h = {}; S.forEach(d => { const v = o.cip.v(d); h[v] = (h[v] || 0) + 1; }); el.querySelectorAll('.cip').forEach(b => { const v = b.dataset.c; b.setAttribute('aria-pressed', v === cp); b.lastElementChild.textContent = F.n(v ? h[v] || 0 : S.length); }); }
  };
  el.innerHTML = `${o.alat ? `<div class="alatt"><input type="search" placeholder="Cari di tabel ini" aria-label="Cari di tabel ini">${o.cip ? `<button type="button" class="cip" data-c="">Semua<span></span></button>${o.cip.L.map((c, i) => `<button type="button" class="cip" data-c="${esc(c)}">${o.cip.w ? `<i class="ttk" style="background:${o.cip.w[i]}"></i>` : ''}${esc(c)}<span></span></button>`).join('')}` : ''}${(o.saring || []).map((s, i) => `<select data-s="${i}" aria-label="${esc(s.n)}"><option value="">${esc(s.n)}: semua</option>${[...new Set(data.map(s.v))].filter(v => v !== '' && v != null).sort((a, b) => String(a).localeCompare(b, 'id', { numeric: true })).map(v => `<option>${esc(v)}</option>`).join('')}</select>`).join('')}</div>` : ''}<div class="${o.alat ? 'gulir' : ''}"></div>${o.alat || data.length > per ? '<div class="kakit"></div>' : ''}`;
  const isi = el.children[o.alat ? 1 : 0], kaki = el.querySelector('.kakit');
  el.onclick = e => {
    const b = e.target.closest('button[data-u]'), c = e.target.closest('.cip'), h = e.target.closest('[data-h]'), r = e.target.closest('[data-k]');
    if (b) { const i = +b.dataset.u; t = i === u ? !t : typeof kol[i][1](data[0]) !== 'string'; u = i; hal = 0; badan(); isi.querySelector(`button[data-u="${i}"]`)?.focus(); }
    else if (c) { cp = c.dataset.c; hal = 0; badan(); } else if (h) { hal += +h.dataset.h; badan(); }
    else if (e.target.closest('[data-csv]')) Berkas.csv(o.csv || 'Tabel', [kol.filter(k => k[0]).map(k => k[0].replace(/<[^>]+>/g, ' ')), ...hasil.map(d => kol.filter(k => k[0]).map(k => { const v = k[1](d); return typeof v === 'number' ? String(v).replace('.', ',') : v; }))]);
    else if (r && o.klik) o.klik(r.dataset.k);
  };
  el.onkeydown = e => { const r = e.target.closest('tr[data-k]'); if (r && e.key === 'Enter' && o.klik) o.klik(r.dataset.k); };
  if (o.alat) { let tm; el.querySelector('input').oninput = e => { clearTimeout(tm); tm = setTimeout(() => { q = e.target.value.trim().toLowerCase(); hal = 0; badan(); }, 120); }; el.querySelectorAll('select').forEach(s => { s.onchange = () => { sr[+s.dataset.s] = s.value; hal = 0; badan(); }; }); }
  badan();
}
/* batang kecil per bulan untuk sel tabel; tiga bulan terakhir ditonjolkan */
const batangKecil = (k, tanda = 3, w = 74) => { const m = Math.max(...k, 1), s = w / k.length; return `<svg width="${w}" height="22" aria-hidden="true" style="display:inline-block;vertical-align:middle">${k.map((v, i) => `<rect x="${(i * s).toFixed(1)}" y="${(21 - 20 * v / m).toFixed(1)}" width="${(s - 1.5).toFixed(1)}" height="${v ? Math.max(1.5, 20 * v / m).toFixed(1) : 0}" rx="1" fill="var(${i >= k.length - tanda ? '--or' : '--netral'})"/>`).join('')}</svg>`; };
const bat = (v, mx, c = 'var(--garisg)', w = 90) => `<span class="bat" style="width:${w}px;display:inline-block;vertical-align:middle"><b style="width:${Math.max(0, Math.min(100, 100 * v / (mx || 1)))}%;background:${c}"></b></span>`;

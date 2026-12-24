/* mulai.js: muat data, pasang kendali, pencarian, panduan. */
{
  const muat = async () => {
    const r = await fetch('data.json'), rd = r.body.getReader(), B = []; let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; B.push(value); n += value.length; $('#persen').textContent = F.n(n / 1024) + ' KB'; }
    return JSON.parse(await new Blob(B).text());
  };
  const mode = g => { document.documentElement.dataset.mode = g ? 'dark' : 'light'; $('#bgelap').setAttribute('aria-pressed', g); $('#bgelap').textContent = g ? 'Terang' : 'Gelap'; };
  const panduan = () => {
    if (App.menu !== 'peta') Panel.menu('peta'); Panel.buka(true);
    window.driver.js.driver({
      showProgress: true, progressText: '{{current}} dari {{total}}', nextBtnText: 'Lanjut', prevBtnText: 'Kembali', doneBtnText: 'Selesai', animate: !matchMedia('(prefers-reduced-motion:reduce)').matches,
      steps: [
        { element: '#panel', popover: { title: 'Mulai dari wilayah', description: 'Klik Daop atau Divre untuk memindahkan peta ke wilayah itu.', side: 'left' } },
        { element: '#pwarna', popover: { title: 'Ganti arti warna petak', description: 'Gangguan, THI, resor JR, lereng, taspat, atau jumlah KA terjadwal.', side: 'right' } },
        { popover: { title: 'Klik petak atau stasiun', description: 'Jendela rincian memuat grafik per bulan, daftar kejadian, THI, WKP, dan KA yang lewat.' } },
        { element: '#profil', popover: { title: 'Baca lintas menurut km', description: 'Arahkan kursor ke profil, titik oranye di peta ikut bergerak. Profil penuh ada di menu Koridor.', side: 'top' } },
        { element: '#menu', popover: { title: 'Peta tetap, panel berganti', description: 'Prioritas memuat petak yang perlu diputuskan. Jadwal KA memuat jam setiap stasiun. Laporan memuat perbandingan bulan, peringkat wilayah, perlintasan, dan pendapatan terekspos.', side: 'bottom' } }
      ]
    }).drive();
  };
  const cari = () => {
    const q = $('#cari').value.trim().toLowerCase(), u = $('#hasil'); u.hidden = q.length < (/^\d/.test(q) ? 1 : 2); if (u.hidden) return;
    const D = App.D, H = []; D.st.forEach(s => { if (s[0].toLowerCase() === q || s[1].toLowerCase().includes(q)) H.push(['s', s[0], s[1], 'Stasiun, ' + s[2], s[0].toLowerCase() === q ? 0 : s[1].toLowerCase().startsWith(q) ? 1 : 2]); });
    D.petak.forEach((p, i) => { if (namaPetak(p).toLowerCase().includes(q)) H.push(['p', i, namaPetak(p), 'Petak, ' + p.w, 3]); });
    Object.entries(D.resor).forEach(([k, v]) => { if (k === q || v.toLowerCase().includes(q)) H.push(['r', k, `Resor JR ${k} ${v}`, 'Resor', 2]); });
    if (/^\d|^[ubs]\d/i.test(q)) Kereta.muat().then(() => { if ($('#cari').value.trim().toLowerCase() !== q || u.querySelector('[data-j=k]')) return; const K = Kereta.D, i = K.idx[q.toUpperCase()]; if (i != null) { const k = K.ka[i]; if (!H.length) u.innerHTML = ''; u.insertAdjacentHTML('afterbegin', `<li><button type="button" data-j="k" data-v="${k[0]}">KA ${k[0]} ${esc(k[1])}<br><small>${k[4]}, berangkat ${k[5]}, GAPEKA 2026</small></button></li>`); } });
    u.innerHTML = H.sort((a, b) => a[4] - b[4]).slice(0, 9).map(h => `<li><button type="button" data-j="${h[0]}" data-v="${esc(h[1])}">${esc(h[2])}<br><small>${esc(h[3])}</small></button></li>`).join('') || '<li style="padding:10px">Tidak ditemukan. Coba nama atau kode stasiun.</li>';
  };
  (async () => {
    const t = document.documentElement.dataset.theme; mode(t ? t === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches);
    try { App.D = await muat(); } catch { $('#muat').textContent = 'Data gagal dimuat. Muat ulang halaman.'; return; }
    $('#muat').remove(); hitung();
    $('#menu').innerHTML = MENU.map(m => `<button type="button" data-m="${m[0]}" ${m[0] ? '' : 'disabled title="Belum ada di purwarupa"'}>${m[1]}</button>`).join('');
    $('#menu').onclick = e => { const m = e.target.dataset.m; if (m) Panel.menu(m); };
    $('#menu button').setAttribute('aria-current', '');
    $('#wil').innerHTML = Object.keys(Peta.kotak).map(k => `<button type="button" data-k="${k}">${k === 'semua' ? 'Semua' : k}</button>`).join(''); $('#wil').onclick = e => { const k = e.target.dataset.k; if (k) Peta.ke(Peta.kotak[k]); };
    Panel.laci(); Panel.isi(); Panel.legenda(); Profil.gambar();
    try { Peta.buat(); } catch (e) { $('#peta').textContent = 'Peta tidak dapat ditampilkan di peramban ini. Tabel dan profil lintas tetap dapat dipakai.'; console.warn(e); }
    $('#periode').onchange = e => { App.periode = +e.target.value; hitung(); Peta.urut = null; Peta.segar(); Panel.isi(); Profil.gambar(); };
    $('#bgelap').onclick = () => { mode(document.documentElement.dataset.mode !== 'dark'); if (Peta.siap) Peta.tema(); if (App.menu === 'lapor') Lapor.gambar(); };
    $('#btur').onclick = panduan; $('#cari').oninput = cari;
    $('#hasil').onclick = e => { const b = e.target.closest('button'); if (!b) return; $('#hasil').hidden = true; $('#cari').value = ''; const { j, v } = b.dataset; if (j === 'k') Kereta.kartu(v); else if (j === 'p') Rincian.petak(+v); else if (j === 's') { const s = App.st[v].s; Peta.ke([[s[3] - .05, s[4] - .05], [s[3] + .05, s[4] + .05]]); Rincian.stasiun(v); } else { App.warna = 'resor'; Panel.laci(); Panel.legenda(); Peta.segar(); Peta.kePetak(App.D.petak.filter(p => p.r === v)); } };
    addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); $('#cari').focus(); } if (e.key === 'Escape') $('#hasil').hidden = true; });
    let u; addEventListener('resize', () => { clearTimeout(u); u = setTimeout(() => { Profil.gambar(); Rincian.graf.concat(Lapor.graf).forEach(g => g.resize()); }, 150); });
  })();
}

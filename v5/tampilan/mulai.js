/* mulai.js: muat data, pasang kendali, pencarian, panduan. */
{
  const muat = () => ambil('data', n => { $('#persen').textContent = F.n(n / 1024) + ' KB'; });
  const mode = g => { document.documentElement.dataset.mode = g ? 'dark' : 'light'; const b = $('#bgelap'); b.setAttribute('aria-pressed', g); b.textContent = g ? 'Mode terang' : 'Mode gelap'; };
  const huruf = n => { document.documentElement.dataset.huruf = n; $('#bhuruf').setAttribute('aria-label', 'Ukuran huruf: ' + ['biasa', 'besar', 'lebih besar'][n]); $('#bhuruf span').textContent = ['Huruf', 'Huruf besar', 'Huruf terbesar'][n]; };
  const panduan = () => {
    Panel.menu('ringkas');
    window.driver.js.driver({
      showProgress: true, progressText: '{{current}} dari {{total}}', nextBtnText: 'Lanjut', prevBtnText: 'Kembali', doneBtnText: 'Selesai', animate: !!gerak(),
      steps: [
        { element: '#saringan', popover: { title: 'Pilih wilayah dan periode', description: 'Pilihan ini berlaku di Ringkasan, Peta, Koridor, Prioritas, Sarana, Ekonomi KA, dan Data. Ekonomi KA selalu memakai seluruh bulan yang tersedia.' } },
        { element: '#rtren', popover: { title: 'Klik grafik', description: 'Klik batang bulan, wilayah, atau sel tabel warna untuk melihat daftar kejadiannya.' } },
        { element: '#rpetak', popover: { title: 'Cari, saring, urutkan', description: 'Semua tabel dapat dicari, diurutkan lewat judul kolom, dan diunduh sebagai CSV. Klik baris untuk rinciannya.' } },
        { element: innerWidth > 1023 ? '#menu' : '#bmenu', popover: { title: 'Pindah menu', description: 'Peta jaringan memuat lapisan THI, taspat, lereng, JPL, dan bahaya alam. Sarana memuat RHI dan riwayat unit. Ekonomi KA memuat okupansi dan biaya.' } },
        { element: '#bcari', popover: { title: 'Cari langsung', description: 'Ketik nama atau kode stasiun, petak, nomor KA, atau nomor sarana. Pintasan papan ketik: Ctrl K.' } }
      ]
    }).drive();
  };
  const ukur = () => { if (!PENUH[App.menu]) Profil.gambar(); Rincian.graf.concat(Lapor.graf).forEach(g => g.resize()); };
  const cari = () => {
    const q = $('#cari').value.trim().toLowerCase(), u = $('#hasil'); if (q.length < (/^\d/.test(q) ? 1 : 2)) { u.innerHTML = '<li class="p-3 text-redup">Contoh: Karawang, CKR, 4.22, KA 2502, CC 206</li>'; return; }
    const D = App.D, H = []; D.st.forEach(s => { if (s[0].toLowerCase() === q || s[1].toLowerCase().includes(q)) H.push(['s', s[0], s[1], 'Stasiun, ' + s[2], s[0].toLowerCase() === q ? 0 : s[1].toLowerCase().startsWith(q) ? 1 : 2]); });
    D.petak.forEach((p, i) => { if (namaPetak(p).toLowerCase().includes(q)) H.push(['p', i, namaPetak(p), 'Petak, ' + p.w, 3]); });
    Object.entries(D.resor).forEach(([k, v]) => { if (k === q || v.toLowerCase().includes(q)) H.push(['r', k, `Resor JR ${k} ${v}`, 'Resor', 2]); });
    if (/^(ka )?\d|^[ubs]\d/i.test(q)) Kereta.muat().then(() => { if ($('#cari').value.trim().toLowerCase() !== q || u.querySelector('[data-j=k]')) return; const K = Kereta.D, i = K.idx[q.replace(/^ka /, '').toUpperCase()]; if (i != null) { const k = K.ka[i]; if (!H.length && !u.querySelector('button')) u.innerHTML = ''; u.insertAdjacentHTML('afterbegin', `<li><button type="button" data-j="k" data-v="${k[0]}">KA ${k[0]} ${esc(k[1])}<br><small>${k[4]}, berangkat ${k[5]}, GAPEKA 2026</small></button></li>`); } });
    if (/[a-z]/.test(q) && /\d/.test(q)) Sarana.muat().then(() => { if ($('#cari').value.trim().toLowerCase() !== q || u.querySelector('[data-j=u]')) return; const n = q.replace(/\s/g, ''), S = Sarana.D.unit.map((x, i) => [x, i]).filter(x => x[0][0].toLowerCase().replace(/\s/g, '').includes(n)).slice(0, 6); if (!S.length) return; if (!H.length && !u.querySelector('button')) u.innerHTML = ''; u.insertAdjacentHTML('beforeend', S.map(([x, i]) => `<li><button type="button" data-j="u" data-v="${i}">${x[0]}<br><small>${Sarana.JN[x[1]]}, dipo ${esc(x[3] || 'tidak tercatat')}</small></button></li>`).join('')); }).catch(() => {});
    u.innerHTML = H.sort((a, b) => a[4] - b[4]).slice(0, 9).map(h => `<li><button type="button" data-j="${h[0]}" data-v="${esc(h[1])}">${esc(h[2])}<br><small>${esc(h[3])}</small></button></li>`).join('') || '<li style="padding:10px">Tidak ditemukan. Coba nama atau kode stasiun.</li>';
  };
  (async () => {
    const t = document.documentElement.dataset.theme || simpan('mode'); huruf(+(simpan('huruf') || 0)); mode(t ? t === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches);
    try { App.D = await muat(); } catch (e) { $('#muat').textContent = 'Data gagal dimuat. ' + (e.message || 'Muat ulang halaman.'); return; }
    App.D.ym.forEach((y, i) => { BLN[i] = bulan(y, false).slice(0, 3); }); $('#periode').options[2].textContent = bulan(App.D.ym[11]);
    $('#muat').remove(); hitung();
    $('#menu').innerHTML = MENU.map(m => `<button type="button" data-m="${m[0]}" title="${m[1]}"><svg class="ik" viewBox="0 0 24 24" aria-hidden="true"><path d="${m[2]}"/></svg><span class="teks flex-1 text-left">${m[1]}</span><span class="teks jm"></span></button>`).join('');
    $('#menu').onclick = e => { const m = e.target.closest('[data-m]')?.dataset.m; if (m) Panel.menu(m); };
    $('#wilayah').innerHTML = '<option value="">Seluruh wilayah</option>' + [...new Set(App.D.ev.map(e => e[8]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'id', { numeric: true })).map(w => `<option>${w}</option>`).join('');
    $('#wilayah').onchange = e => Panel.wilayahKe(e.target.value);
    $('#sdata').textContent = 'Kejadian sampai ' + tglId(App.D.sd);
    $('#skondisi').onclick = e => { const t = e.target.closest('[data-t]')?.dataset.t; if (t == null) return; App.saringData = t < 2 ? { thi: +t } : null; Panel.menu('data', 'petak'); };
    Panel.laci(); Panel.ringkasSisi(); Panel.menu('ringkas');
    try { Peta.buat(); } catch (e) { $('#peta').textContent = 'Peta tidak dapat ditampilkan di peramban ini. Tabel dan profil lintas tetap dapat dipakai.'; console.warn(e); }
    $('#periode').onchange = e => { App.periode = +e.target.value; Panel.saring(); };
    $('#bgelap').onclick = () => { const g = document.documentElement.dataset.mode !== 'dark'; mode(g); simpan('mode', g ? 'dark' : 'light'); if (Peta.siap) Peta.tema(); if (PENUH[App.menu]) Panel.saring(); else { Panel.isi(); Profil.gambar(); } };
    $('#bhuruf').onclick = () => { const n = (+document.documentElement.dataset.huruf + 1) % 3; huruf(n); simpan('huruf', n); setTimeout(ukur, 50); };
    $('#blipat').onclick = () => { $('#sisi').classList.toggle('lipat'); setTimeout(() => { App.map?.resize(); ukur(); }, 220); };
    $('#bmenu').onclick = () => Panel.sisi(true); $('#tirai').onclick = () => Panel.sisi(false); $('#btur').onclick = panduan;
    $('#alat').addEventListener('click', e => { const z = e.target.closest('[data-z]')?.dataset.z, m = App.map; if (!z || !m) return; if (z === '0') Panel.keWilayah(); else if (z === '3') Dasar.miring(!Dasar.d3); else m.zoomTo(m.getZoom() + +z, { duration: 250 * gerak() }); }); if (!Dasar.hidup()) $('#b3d').remove();
    const dc = $('#dcari'), bukaCari = () => { $('#cari').value = ''; cari(); if (!dc.open) dc.showModal(); $('#cari').focus(); }; $('#bcari').onclick = bukaCari; $('#tcari').onclick = () => dc.close(); dc.onclick = e => { if (e.target === dc) dc.close(); }; $('#cari').oninput = cari;
    $('#cari').onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); dc.close(); } if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); const b = $('#hasil button'); if (b) e.key === 'Enter' ? b.click() : b.focus(); } };
    $('#hasil').onkeydown = e => { const L = $$('#hasil button'), i = L.indexOf(document.activeElement); if (e.key === 'ArrowDown') { e.preventDefault(); L[i + 1]?.focus(); } if (e.key === 'ArrowUp') { e.preventDefault(); (L[i - 1] || $('#cari')).focus(); } };
    $('#hasil').onclick = e => { const b = e.target.closest('button'); if (!b) return; dc.close(); const { j, v } = b.dataset; if (j === 'k') Kereta.kartu(v); else if (j === 'u') Sarana.kartu(+v); else if (j === 'p') Rincian.petak(+v); else if (j === 's') { const s = App.st[v].s; if (!document.body.classList.contains('penuh')) Peta.ke([[s[3] - .05, s[4] - .05], [s[3] + .05, s[4] + .05]]); Rincian.stasiun(v); } else { Panel.kePeta(); App.warna = 'resor'; Panel.laci(); Panel.legenda(); Peta.segar(); Peta.kePetak(App.D.petak.filter(p => p.r === v)); } };
    addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); bukaCari(); } });
    let u; addEventListener('resize', () => { clearTimeout(u); u = setTimeout(ukur, 150); });
  })();
}

"""Okupansi dinamis relasi harian (xlsx bulanan, ±550 ribu baris) → ringkasan untuk web app + arsip mentah csv.gz.
Keputusan pemilik 10 Des 2026: ringkas di Sheets, mentah asal–tujuan diarsip csv.gz di Drive.

Keluaran per bulan (folder <out>):
  mentah_<ym>.csv.gz            semua baris apa adanya (arsip)
  ka_hari_<ym>.csv              tanggal, no_ka, nama_ka, kelas, pnp, pendapatan, pnp_km, td, km_maks, n_relasi
  ka_relasi_<ym>.csv            no_ka, nama_ka, kelas, relasi, asal, tujuan, km, pnp, pendapatan, pnp_km, hari
Kolom sumber: TANGGAL, NAMA_KA, NO_KA, KELAS, RELASI ('SBI - SMC'), PNP, PENDAPATAN, TARIF_RATA, KM, PNP_KM, TD, TD_KM, ...
TD (tempat duduk) tetap per tanggal × KA × kelas (diperiksa: satu nilai di semua relasi).
Pakai: python3 -I tools/okupansi/agregat_okupansi.py <out> <xlsx...>"""
import sys, os, csv, gzip, collections, openpyxl, datetime as dt


def main(out, files):
    os.makedirs(out, exist_ok=True)
    for f in files:
        wb = openpyxl.load_workbook(f, read_only=True, data_only=True)
        ws = wb.worksheets[0]; it = ws.iter_rows(values_only=True); H = [str(h).strip() for h in next(it)]
        ix = {h: i for i, h in enumerate(H)}
        kh = {}; kr = {}; ym = None; n = 0; tdbeda = 0
        gzf = None
        for r in it:
            if r[ix['TANGGAL']] is None: continue
            t = r[ix['TANGGAL']]; t = t.strftime('%Y-%m-%d') if isinstance(t, (dt.date, dt.datetime)) else str(t)[:10]
            if ym is None:
                ym = t[:7]; gzf = gzip.open(os.path.join(out, 'mentah_%s.csv.gz' % ym), 'wt', newline='', compresslevel=9); gw = csv.writer(gzf); gw.writerow(H)
            gw.writerow([t if i == ix['TANGGAL'] else v for i, v in enumerate(r)]); n += 1
            no = str(r[ix['NO_KA']]).strip().upper(); kel = str(r[ix['KELAS']] or '').strip().upper()
            pnp = r[ix['PNP']] or 0; pend = r[ix['PENDAPATAN']] or 0; pk = r[ix['PNP_KM']] or 0; km = r[ix['KM']] or 0; td = r[ix['TD']] or 0
            k = (t, no, kel); a = kh.get(k)
            if a is None: a = kh[k] = [r[ix['NAMA_KA']], 0, 0.0, 0.0, td, 0.0, 0]
            elif a[4] != td: tdbeda += 1
            a[1] += pnp; a[2] += pend; a[3] += pk; a[5] = max(a[5], km); a[6] += 1
            rel = str(r[ix['RELASI']] or '').strip()
            k2 = (no, kel, rel); b = kr.get(k2)
            if b is None: b = kr[k2] = [r[ix['NAMA_KA']], km, 0, 0.0, 0.0, set()]
            b[2] += pnp; b[3] += pend; b[4] += pk; b[5].add(t)
        gzf.close()
        with open(os.path.join(out, 'ka_hari_%s.csv' % ym), 'w', newline='') as fo:
            w = csv.writer(fo); w.writerow(['tanggal', 'no_ka', 'nama_ka', 'kelas', 'pnp', 'pendapatan', 'pnp_km', 'td', 'km_maks', 'n_relasi'])
            for (t, no, kel), a in sorted(kh.items()): w.writerow([t, no, a[0], kel, a[1], round(a[2]), round(a[3], 1), a[4], a[5], a[6]])
        with open(os.path.join(out, 'ka_relasi_%s.csv' % ym), 'w', newline='') as fo:
            w = csv.writer(fo); w.writerow(['no_ka', 'nama_ka', 'kelas', 'relasi', 'asal', 'tujuan', 'km', 'pnp', 'pendapatan', 'pnp_km', 'hari'])
            for (no, kel, rel), b in sorted(kr.items()):
                p = [x.strip() for x in rel.split('-')]
                w.writerow([no, b[0], kel, rel, p[0] if len(p) == 2 else '', p[1] if len(p) == 2 else '', b[1], b[2], round(b[3]), round(b[4], 1), len(b[5])])
        print(os.path.basename(f), ym, 'baris', n, 'ka_hari', len(kh), 'ka_relasi', len(kr), 'TD berbeda', tdbeda, flush=True)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2:])

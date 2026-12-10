"""COPA per nomor KA (xlsx 'COPA Noka <periode>') → copa_bulan.csv + copa_nomor.csv.
Kolom sumber apa adanya (Bulan, Nama KA, Jenis KA, Pemilik, No KA, Pendapatan, BLT, BTLT, BLTT, Laba/Rugi, Frekuensi, Terjual,
Kapasitas, Pnp-Km, Km, Nomor Komersial). Laba/Rugi diperiksa = Pendapatan − BLT − BTLT − BLTT (dicatat bila tidak).
Nomor Komersial dipecah (koma/titik koma/spasi) → satu baris per nomor di copa_nomor.csv untuk tautan ke okupansi.
Angka 0 dibiarkan 0 di berkas; web app memperlakukan Pendapatan/Kapasitas/Km = 0 sebagai "tidak tercatat".
Pakai: python3 -I tools/okupansi/build_copa.py <xlsx> <tahun> <out>"""
import sys, os, csv, re, openpyxl


def main(f, tahun, out):
    wb = openpyxl.load_workbook(f, read_only=True, data_only=True)
    ws = wb.worksheets[0]; R = list(ws.iter_rows(values_only=True)); H = [str(h).strip() for h in R[0]]
    os.makedirs(out, exist_ok=True)
    cols = ['bulan', 'nama_ka', 'jenis_ka', 'pemilik', 'grup', 'pendapatan', 'blt', 'btlt', 'bltt', 'laba_rugi', 'frekuensi', 'terjual', 'kapasitas', 'pnp_km', 'km', 'nomor_komersial']
    src = ['Bulan', 'Nama KA', 'Jenis KA', 'Pemilik', 'No KA', 'Pendapatan', 'BLT', 'BTLT', 'BLTT', 'Laba/Rugi', 'Frekuensi', 'Terjual', 'Kapasitas', 'Pnp-Km', 'Km', 'Nomor Komersial']
    ix = [H.index(s) for s in src]
    rows, nom, beda = [], [], 0
    for r in R[1:]:
        if r[ix[0]] is None: continue
        v = [r[i] for i in ix]
        v[0] = '%s-%02d' % (tahun, int(v[0]))
        v = [x if x is not None else '' for x in v]
        num = lambda x: float(x or 0)
        if abs(num(v[5]) - num(v[6]) - num(v[7]) - num(v[8]) - num(v[9])) > 5: beda += 1
        rows.append(v)
        for n in re.split(r'[,;\s]+', str(v[15] or '')):
            n = n.strip().upper()
            if n: nom.append([v[0], v[4], v[1], n])
    with open(os.path.join(out, 'copa_bulan.csv'), 'w', newline='') as fo:
        w = csv.writer(fo); w.writerow(cols); w.writerows(rows)
    with open(os.path.join(out, 'copa_nomor.csv'), 'w', newline='') as fo:
        w = csv.writer(fo); w.writerow(['bulan', 'grup', 'nama_ka', 'nomor']); w.writerows(nom)
    print('copa baris', len(rows), '· nomor', len(nom), '· laba tidak cocok', beda)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], sys.argv[3])

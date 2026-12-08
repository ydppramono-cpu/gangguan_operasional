#!/usr/bin/env python3
"""
tools/impor/staging_bulanan.py — siapkan berkas staging (xlsx) untuk pembaruan bulanan basis data web app, tanpa mengarang.

Subperintah:
  pendapatan --pass P.json --frei F.json --out DIR
      P.json/F.json = hasil Sheets get_values tab "Passenger_<mm-yyyy>" / "Freight_<mm-yyyy>" (ekspor bulan penuh).
      Keluaran stg_pendapatan.xlsx: STG_PASS, STG_FREI dengan bentuk SAMA dengan tab Passenger/Freight lama:
        Tanggal = tanggal 1 bulan (format yyyy-mm) · angka = angka (#,##0 / #,##0.00) · % Porsi = teks "56,7%" (gaya tab lama)
        · Nomor KA angka bila seluruhnya digit (gaya tab lama), selain itu teks · Volume teks "2103611.18" → angka.
      Baris bulan yang sama di tab lama DIGANTI (bukan ditambah) agar tidak ganda.
  bambab --csv A.csv [B.csv …] --tabel REAL_TERMINAL.json --out DIR
      Ekspor freight_bam_bab (no_bam unik). Baris yang no_bam-nya belum ada di REAL_TERMINAL → STG_BAMBAB (21 kolom REAL_TERMINAL):
        id_bam=no_bam, id_bab=no_bab, relasi=stasiun_muat-stasiun_bongkar (BAB belum ada → relasi_peta: realisasi lama nomor KA sama / stasiun muat), waktu "YYYY-MM-DD HH:MM",
        muat/bongkar = selesai − mulai (menit, bila keduanya ada). datang/berangkat & pra/pasca (dari Rolink perjalanan) KOSONG.
  sumber --rolink R.csv --sipoka-sarana S.csv --out DIR
      stg_sumber_gangguan.xlsx: ROLINK_GANGGUAN, SIPOKA_GANGGUAN_SARANA (apa adanya, ditambah kunci & SHA-256 baris), KETERANGAN.
Pakai: python3 -I tools/impor/staging_bulanan.py <subperintah> …
"""
import argparse, csv, datetime as dt, hashlib, json, os, re, sys
from openpyxl import Workbook


def vals(p): return json.load(open(p))['values']


def num(s):
    s = str(s).strip()
    if s in ('', '-'): return None
    if re.fullmatch(r'-?\d{1,3}(\.\d{3})+(,\d+)?', s): s = s.replace('.', '').replace(',', '.')
    elif ',' in s and '.' not in s: s = s.replace(',', '.')
    return float(s)


def ym_date(s):
    m = re.match(r'(\d{4})-(\d{2})', str(s));
    if not m: sys.exit('Tanggal tidak dikenali: %r' % s)
    return dt.date(int(m.group(1)), int(m.group(2)), 1)


def put(ws, row, fmts):
    ws.append(row)
    for c, f in fmts.items():
        if row[c] is not None and not isinstance(row[c], str): ws.cell(ws.max_row, c + 1).number_format = f


def pendapatan(a):
    P, F = vals(a.passenger), vals(a.freight)
    wb = Workbook(); wb.remove(wb.active)
    ws = wb.create_sheet('STG_PASS'); ws.append(P[0]); n = 0; ym = set()
    for r in P[1:]:
        if not any(r): continue
        r = (r + [''] * 17)[:17]; d = ym_date(r[0]); ym.add(d.strftime('%Y-%m'))
        no = str(r[2]).strip(); no = int(no) if no.isdigit() else no
        row = [d, num(r[1]), no, r[3], r[4], r[5], num(r[6]), num(r[7]), num(r[8]), num(r[9]),
               ('%.1f%%' % (float(str(r[10]).replace('%', '').replace(',', '.')))).replace('.', ','),
               ('%.1f%%' % (float(str(r[11]).replace('%', '').replace(',', '.')))).replace('.', ','),
               ('%.1f%%' % (float(str(r[12]).replace('%', '').replace(',', '.')))).replace('.', ','),
               r[13], num(r[14]), num(r[15]), num(r[16])]
        put(ws, row, {0: 'yyyy-mm', 1: '#,##0', 6: '#,##0', 7: '#,##0', 8: '#,##0', 9: '#,##0', 14: '#,##0', 15: '#,##0', 16: '#,##0'}); n += 1
    print('STG_PASS', n, 'baris, bulan', sorted(ym))
    ws = wb.create_sheet('STG_FREI'); ws.append(F[0]); m = 0; ym2 = set()
    for r in F[1:]:
        if not any(r): continue
        r = (r + [''] * 9)[:9]; d = ym_date(r[0]); ym2.add(d.strftime('%Y-%m'))
        row = [d, num(r[1]), r[2], r[3], r[4], r[5], num(r[6]), r[7], num(r[8])]
        put(ws, row, {0: 'yyyy-mm', 1: '#,##0', 6: '#,##0.00', 8: '#,##0'}); m += 1
    print('STG_FREI', m, 'baris, bulan', sorted(ym2))
    os.makedirs(a.out, exist_ok=True); wb.save(os.path.join(a.out, 'stg_pendapatan.xlsx'))


TCOLS = ['id_bam', 'id_bab', 'no_ka', 'nama_ka', 'relasi', 'stasiun_muat', 'stasiun_bongkar', 'datang_kosong', 'mulai_muat', 'selesai_muat',
         'berangkat_isi', 'datang_isi', 'mulai_bongkar', 'selesai_bongkar', 'berangkat_kosong', 'pra_muat', 'muat', 'pasca_muat', 'pra_bongkar', 'bongkar', 'pasca_bongkar']


def hm(s): return str(s)[:16] if s else ''


def mins(a, b):
    if not a or not b: return None
    t = lambda x: dt.datetime.strptime(x[:16], '%Y-%m-%d %H:%M')
    d = (t(b) - t(a)).total_seconds() / 60
    return int(round(d)) if d >= 0 else None


def relasi_peta(tab):
    """Relasi BAM tanpa BAB (v3.31.1): relasi terbanyak nomor KA yang sama di REAL_TERMINAL lama
    (nomor berakhiran P → nomor dasar / dasar+F), lalu relasi terbanyak stasiun muat. Web app memakai relasi
    untuk saringan; relasi kosong membuat halaman Batubara gagal tampil (8 Des 2026)."""
    from collections import Counter, defaultdict
    h = tab[0]; i = {c: h.index(c) for c in ('no_ka', 'relasi', 'stasiun_muat')}
    byka, byst = defaultdict(Counter), defaultdict(Counter)
    for r in tab[1:]:
        if len(r) > i['relasi'] and r[i['relasi']]:
            byka[str(r[i['no_ka']])][r[i['relasi']]] += 1; byst[r[i['stasiun_muat']]][r[i['relasi']]] += 1

    def f(ka, sm):
        for k in ([ka] + ([ka[:-1], ka[:-1] + 'F'] if ka.endswith('P') else [])):
            if byka[k]:
                v = byka[k].most_common(1)[0][0]
                if v.startswith(sm): return v
        return byst[sm].most_common(1)[0][0] if byst[sm] else ''
    return f


def bambab(a):
    tab = vals(a.tabel); have = set(r[0] for r in tab[1:] if r); rel_of = relasi_peta(tab)
    rows, seen = [], set()
    for p in a.csv:
        for b in csv.DictReader(open(p, encoding='utf-8-sig')):
            k = b['no_bam'].strip()
            if k in seen: sys.exit('no_bam ganda di ekspor: ' + k)
            seen.add(k)
            if k in have: continue
            sb = b['stasiun_bongkar'].strip()
            rows.append([k, b['no_bab'].strip(), b['no_ka'].strip(), b['nama_ka'].strip(), (b['stasiun_muat'].strip() + '-' + sb) if sb else rel_of(b['no_ka'].strip(), b['stasiun_muat'].strip()),
                         b['stasiun_muat'].strip(), sb, '', hm(b['tgl_mulai_muat']), hm(b['tgl_selesai_muat']), '', '', hm(b['tgl_mulai_bongkar']),
                         hm(b['tgl_selesai_bongkar']), '', None, mins(b['tgl_mulai_muat'], b['tgl_selesai_muat']), None, None,
                         mins(b['tgl_mulai_bongkar'], b['tgl_selesai_bongkar']), None])
    rows.sort(key=lambda r: r[8])
    wb = Workbook(); ws = wb.active; ws.title = 'STG_BAMBAB'; ws.append(TCOLS)
    for r in rows: ws.append(r)
    os.makedirs(a.out, exist_ok=True); wb.save(os.path.join(a.out, 'stg_bambab.xlsx'))
    print('STG_BAMBAB', len(rows), 'baris baru dari', len(seen), 'no_bam; sudah ada', len(seen & have), '· rentang', rows[0][8] if rows else '-', 's.d.', rows[-1][8] if rows else '-')


def sumber(a):
    wb = Workbook(); wb.remove(wb.active); info = []
    for tab, p, key in (('ROLINK_GANGGUAN', a.rolink, ('judul_gangguan', 'waktu_awal')), ('SIPOKA_GANGGUAN_SARANA', a.sipoka_sarana, None)):
        rd = list(csv.reader(open(p, encoding='utf-8-sig'))); h = rd[0]; ws = wb.create_sheet(tab); ws.append(h + ['kunci_baris', 'sha256_baris']); seen = set(); n = 0
        for r in rd[1:]:
            if not any(r): continue
            sha = hashlib.sha256('\x1f'.join(r).encode()).hexdigest()
            if sha in seen: continue
            seen.add(sha); n += 1; ws.append(r + ['%s:%d' % (tab, n), sha])
        info.append((tab, os.path.basename(p).split('-', 1)[-1] if os.path.basename(p)[8:9] == '-' else os.path.basename(p), n, len(rd) - 1 - n))
    ws = wb.create_sheet('KETERANGAN'); ws.append(['Tab', 'Berkas sumber', 'Baris', 'Ganda persis dibuang', 'Catatan'])
    for t, f, n, d in info: ws.append([t, f, n, d, 'Apa adanya dari ekspor; belum dibaca web app (sumber pembanding Gangguan_Induk).'])
    os.makedirs(a.out, exist_ok=True); wb.save(os.path.join(a.out, 'stg_sumber_gangguan.xlsx')); print(info)


def main():
    ap = argparse.ArgumentParser(); sp = ap.add_subparsers(dest='cmd', required=True)
    p = sp.add_parser('pendapatan'); p.add_argument('--passenger', required=True); p.add_argument('--freight', required=True); p.add_argument('--out', required=True)
    p = sp.add_parser('bambab'); p.add_argument('--csv', nargs='+', required=True); p.add_argument('--tabel', required=True); p.add_argument('--out', required=True)
    p = sp.add_parser('sumber'); p.add_argument('--rolink', required=True); p.add_argument('--sipoka-sarana', required=True); p.add_argument('--out', required=True)
    a = ap.parse_args(); {'pendapatan': pendapatan, 'bambab': bambab, 'sumber': sumber}[a.cmd](a)


if __name__ == '__main__':
    main()

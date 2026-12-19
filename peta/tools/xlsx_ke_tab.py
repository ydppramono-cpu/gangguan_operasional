"""xlsx_ke_tab.py — ubah ekspor xlsx Basis Data Prasarana menjadi JSON {tab: [[judul...], [nilai...]]},
bentuk yang sama dengan Range.getValues() di Apps Script. Dipakai alat lokal; keluaran data asli disimpan
di luar repo (repo publik).

Pemakaian: python3 -I peta/tools/xlsx_ke_tab.py prasarana.xlsx keluar.json [--blok I-3-S2,II-2-S1]
           python3 -I peta/tools/xlsx_ke_tab.py referensi.xlsx ref.json --referensi   (KAI_Referensi_Turunan)
  --blok : hanya simpan baris milik blok tertentu (untuk data contoh).
"""
import json, sys
import openpyxl

TAB = ['lembar_blok', 'stasiun', 'titik_km', 'petak', 'profil_segmen', 'batas_kecepatan', 'tinggi_profil',
       'catatan_titik', 'emplasemen', 'emplasemen_jalur']

TAB_REF = ['depo_ka_2025', 'duksar_lok_depo', 'jpl', 'resor_meta', 'resor_stasiun', 'resor_petak', 'stasiun_koordinat']


def main():
    src, out = sys.argv[1], sys.argv[2]
    blok = None
    if '--blok' in sys.argv:
        blok = set(sys.argv[sys.argv.index('--blok') + 1].split(','))
    wb = openpyxl.load_workbook(src, read_only=True, data_only=True)
    hasil = {}
    daftar = TAB_REF if '--referensi' in sys.argv else TAB
    for n in daftar:
        rows = [list(r) for r in wb[n].iter_rows(values_only=True) if any(c is not None for c in r)]
        h = [str(c or '') for c in rows[0]]
        data = [['' if c is None else c for c in r[:len(h)]] for r in rows[1:]]
        if blok:
            if 'blok_id' in h:
                i = h.index('blok_id'); data = [r for r in data if r[i] in blok]
            elif n == 'stasiun':
                pass
            elif 'emplasemen_id' in h or 'titik_id' in h:
                key = 'emplasemen_id' if 'emplasemen_id' in h else 'titik_id'
                i = h.index(key); data = [r for r in data if any(('|' + b + '-') in str(r[i]) or str(r[i]).startswith(b + '-') for b in blok)]
        hasil[n] = [h] + data
    if blok:
        kode = set()
        tk = hasil['titik_km']; ik = tk[0].index('kode')
        for r in tk[1:]:
            if r[ik]: kode.add(r[ik])
        s = hasil['stasiun']; i = s[0].index('kode')
        hasil['stasiun'] = [s[0]] + [r for r in s[1:] if r[i] in kode]
    json.dump(hasil, open(out, 'w', encoding='utf-8'), ensure_ascii=False, default=str)
    print({k: len(v) - 1 for k, v in hasil.items()})


if __name__ == '__main__':
    main()

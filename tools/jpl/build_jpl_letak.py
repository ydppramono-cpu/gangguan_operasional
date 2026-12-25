"""Petak JPL Divre IV menurut km (v5/data/jpl_petak.csv) → src/41_SeedJplLetak.gs (SEED_JPL_LETAK).

Kolom Antara di daftar 1.404 JPL untuk Divre IV tergeser dari baris km dan kabupatennya (hanya 5 dari 123 yang dapat diuji cocok; wilayah lain
sekitar 98%). Petak ditentukan ulang dari km papan stasiun GAPEKA, kabupaten, dan deret nomor JPL (v5/alat/urai_jpl.py). Kosong = km sama ada di
lintas utama dan cabang Tarahan, tidak ditebak. Pakai: python3 -I tools/jpl/build_jpl_letak.py
"""
import csv, json, os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
R = {r['no']: r['letak'].replace('ST:', '') for r in csv.DictReader(open(os.path.join(ROOT, 'v5/data/jpl_petak.csv'), encoding='utf-8')) if r['wilayah'] == 'Divre 4'}
open(os.path.join(ROOT, 'src/41_SeedJplLetak.gs'), 'w', encoding='utf-8').write(
    '/**\n * 41_SeedJplLetak.gs — petak JPL Divre IV menurut km (dibuat otomatis oleh tools/jpl/build_jpl_letak.py). Jangan disunting tangan.\n'
    ' * Kunci = nomor urut daftar 1.404 JPL; nilai = petak KODE-KODE, kosong = tidak dapat dipastikan.\n */\nvar SEED_JPL_LETAK = ' + json.dumps(R, separators=(',', ':')) + ';\n')
print(len(R), 'JPL Divre IV,', sum(not v for v in R.values()), 'tanpa petak')

# Ringkasan rilis Peta Prasarana v1.1.1 (20 Des 2026)

Perbaikan `sinkronFasilitasOsm` (galat 20 Des 2026 09.54: overpass-api.de & lz4 "Address unavailable", lalu `SyntaxError: Unexpected token '<'` karena cermin menjawab XML).
- Lima cermin Overpass dicoba berurutan: kumi.systems, private.coffee, maps.mail.ru, overpass-api.de, lz4 (instans utama sering menolak alamat server Google). POST dulu, lalu GET; host yang tak terjangkau tidak dicoba ulang; berhenti sebelum batas 6 menit Apps Script.
- Jawaban XML kini diurai (`Model.elemenOverpass`), remark galat Overpass dan halaman HTML dilaporkan dengan pesannya, bukan galat JSON.
- Semua cermin gagal → tidak melempar galat: data OSM lama dipertahankan, log menyebut rincian tiap cermin, `segarkanPeta` tetap jalan (depo tampil di kompleks stasiun induk).
- Uji: `test_model.js` (JSON, XML, remark, HTML); QC peta lulus.

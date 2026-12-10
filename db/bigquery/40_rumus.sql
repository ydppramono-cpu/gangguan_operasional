-- 40_rumus.sql — rumus web app dalam SQL BigQuery (keputusan pemilik 10 Des 2026; dokumen "Inventaris web app" bagian 2).
-- DITULIS TANGAN. Dibaca tools/bigquery/gen_agregat.py → platform/Agregat.gs bersama 30_agregat.sql; dijalankan agregatBigQuery() (pemicu harian).
-- Sumber: tabel asli kai_snap.* (salinan view bertipe kai.*). Hasil: tabel kai_agg.r04_*, r06_*, r14_*_kasar, r27_*, r38_*.
-- Uji tanpa BigQuery: tools/bigquery/uji_rumus.py (DuckDB) lalu banding_rumus.js (R27, R38, data asli) dan banding_r04.js (R4/R6, pipeline
-- server emulator). R4, R6, R27, R38 = angka web app. R14 berlabel KASAR karena web app memulihkan sel sumber yang tidak dapat ditiru SQL.
-- R4 tidak memakai isian yang diturunkan web app dari teks (wilayah/jam/km kosong di sumber) dan koreksi M_KOREKSI: baris itu bisa berbeda.

-- R4. Frekuensi & menit gangguan per bulan × Daop/Divre (setelah R3: kejadian ganda JASUM ↔ V2 dan baris V2 kembar dihitung sekali).
-- Kelas tidak dihitung di sini: kelas turunan teks (R2) hanya ada di mesin web app.
CREATE OR REPLACE TABLE `${PROJECT}.kai_agg.r04_gangguan_bulanan`
OPTIONS(description="R4: kejadian & Total Andil Kelka per bulan × Daop/Divre, kejadian ganda lintas sumber dihitung sekali (R3)") AS
WITH b AS (
  SELECT kunci_asal AS id, baris_asal, sumber_data, judul_gangguan, nomor_kereta_api_terkait AS ka_teks, kilometer,
    -- tanggal: kolom Tanggal kejadian; bila kosong → Hari/Bulan/Tahun (tahun 2020–2030)
    COALESCE(FORMAT_DATE('%Y-%m', tanggal_kejadian),
      IF(tahun BETWEEN 2020 AND 2030 AND STRPOS('janfebmaraprmeijunjulagusepoktnovdes', LOWER(SUBSTR(TRIM(bulan), 1, 3))) > 0,
         FORMAT('%d-%02d', CAST(tahun AS INT64), DIV(STRPOS('janfebmaraprmeijunjulagusepoktnovdes', LOWER(SUBSTR(TRIM(bulan), 1, 3))) - 1, 3) + 1), NULL)) AS ym,
    COALESCE(EXTRACT(DAY FROM tanggal_kejadian), SAFE_CAST(hari AS INT64)) AS d,
    CASE WHEN REGEXP_CONTAINS(TRIM(IFNULL(wilayah_kejadian, '')), r'(?i)^(daop|divre)\s*([0-9]+|iv|i{1,3})\b') THEN
      CONCAT(IF(REGEXP_CONTAINS(LOWER(wilayah_kejadian), r'^\s*daop'), 'Daop ', 'Divre '),
        CASE UPPER(REGEXP_EXTRACT(wilayah_kejadian, r'(?i)^\s*(?:daop|divre)\s*([0-9]+|iv|i{1,3})\b')) WHEN 'I' THEN '1' WHEN 'II' THEN '2' WHEN 'III' THEN '3' WHEN 'IV' THEN '4'
          ELSE CAST(SAFE_CAST(REGEXP_EXTRACT(wilayah_kejadian, r'(?i)^\s*(?:daop|divre)\s*([0-9]+)') AS INT64) AS STRING) END)
      ELSE TRIM(IFNULL(wilayah_kejadian, '')) END AS wilayah,
    IF(total_andil_kelka_menit >= 0, total_andil_kelka_menit, 0) AS menit,
    -- jam mulai → menit sejak tengah malam: "17:53", pecahan hari "0,708", "18,08" (= 18:08)
    CASE
      WHEN REGEXP_CONTAINS(TRIM(jam_mulai), r'^\d{1,2}[:.]\d{2}(:\d{2})?$') THEN CAST(REGEXP_EXTRACT(TRIM(jam_mulai), r'^(\d{1,2})') AS INT64) * 60 + CAST(REGEXP_EXTRACT(TRIM(jam_mulai), r'^\d{1,2}[:.](\d{2})') AS INT64)
      WHEN REGEXP_CONTAINS(TRIM(jam_mulai), r'^0,\d+$') THEN LEAST(1439, CAST(ROUND(CAST(REPLACE(TRIM(jam_mulai), ',', '.') AS FLOAT64) * 1440) AS INT64))
      WHEN REGEXP_CONTAINS(TRIM(jam_mulai), r'^\d{1,2},\d{2}$') THEN CAST(REGEXP_EXTRACT(TRIM(jam_mulai), r'^(\d{1,2})') AS INT64) * 60 + CAST(REGEXP_EXTRACT(TRIM(jam_mulai), r',(\d{2})$') AS INT64)
    END AS hm,
    -- km: "397+1/2" → 397,15 · "239+700" → 239,7
    CASE WHEN REGEXP_CONTAINS(LOWER(REPLACE(IFNULL(kilometer, ''), ' ', '')), r'^(km\.?)?\d{1,4}\+\d{1,3}') THEN
      CAST(REGEXP_EXTRACT(LOWER(REPLACE(kilometer, ' ', '')), r'(\d{1,4})\+') AS FLOAT64)
      + IF(REGEXP_CONTAINS(REPLACE(kilometer, ' ', ''), r'\+\d{1,3}/\d'), (CAST(REGEXP_EXTRACT(REPLACE(kilometer, ' ', ''), r'\+(\d{1,3})') AS FLOAT64) + 0.5) / 10,
           CAST(REGEXP_EXTRACT(REPLACE(kilometer, ' ', ''), r'\+(\d{1,3})') AS FLOAT64) / POW(10, LENGTH(REGEXP_EXTRACT(REPLACE(kilometer, ' ', ''), r'\+(\d{1,3})')))) END AS km,
    ARRAY(SELECT DISTINCT REGEXP_REPLACE(x, r'[A-Z]$', '') FROM UNNEST(REGEXP_EXTRACT_ALL(UPPER(CONCAT(IFNULL(nomor_kereta_api_terkait, ''), ' ', IFNULL(judul_gangguan, ''))), r'\b\d{3,5}[A-Z]?\b')) x) AS kas,
    LOWER(TRIM(REGEXP_REPLACE(IFNULL(judul_gangguan, ''), r'\s+', ' '))) AS judul_n,
    IF(REGEXP_CONTAINS(IFNULL(sumber_data, ''), r'(?i)JASUM'), 'JASUM', 'GOOGLE') AS sumber
  FROM `${PROJECT}.kai_snap.gangguan_induk`
  WHERE kunci_asal IS NOT NULL
    AND NOT (judul_gangguan IS NULL AND wilayah_kejadian IS NULL AND kategori_gangguan IS NULL AND subgangguan IS NULL)
),
k AS (SELECT * EXCEPT(ym), IF(ym > FORMAT_DATE('%Y-%m', CURRENT_DATE('Asia/Jakarta')), NULL, ym) AS ym FROM b),
-- (b) baris V2 kembar: tanggal, jam, wilayah, menit, judul sama + nomor KA beririsan → baris berikutnya tidak dihitung
kembar AS (
  SELECT DISTINCT y.id FROM k x JOIN k y
    ON x.sumber = 'GOOGLE' AND y.sumber = 'GOOGLE' AND x.ym = y.ym AND x.d = y.d AND x.wilayah = y.wilayah AND x.hm = y.hm AND x.menit = y.menit
   AND x.judul_n = y.judul_n AND x.judul_n != '' AND x.baris_asal < y.baris_asal
   AND EXISTS (SELECT 1 FROM UNNEST(x.kas) a JOIN UNNEST(y.kas) b2 ON a = b2)
),
-- (a) JASUM yang juga tercatat di V2: tanggal & wilayah sama, jam ±60 menit (lintas tengah malam), KA sama atau km ±2
jasum_ganda AS (
  SELECT DISTINCT j.id FROM k j JOIN k g
    ON j.sumber = 'JASUM' AND g.sumber = 'GOOGLE' AND j.ym = g.ym AND j.d = g.d AND j.wilayah = g.wilayah AND j.hm IS NOT NULL AND g.hm IS NOT NULL
   AND LEAST(ABS(j.hm - g.hm), 1440 - ABS(j.hm - g.hm)) <= 60
   AND (EXISTS (SELECT 1 FROM UNNEST(j.kas) a JOIN UNNEST(g.kas) b2 ON a = b2) OR ABS(j.km - g.km) <= 2)
  WHERE g.id NOT IN (SELECT id FROM kembar)
)
SELECT ym AS bulan, wilayah, COUNT(*) AS kejadian, ROUND(SUM(menit), 2) AS menit
FROM k
WHERE ym IS NOT NULL AND id NOT IN (SELECT id FROM kembar) AND id NOT IN (SELECT id FROM jasum_ganda)
GROUP BY bulan, wilayah;

-- R6. Peringkat kelambatan & frekuensi Daop/Divre per bulan (peringkat seri: nilai sama = peringkat sama) + Δ peringkat bulan lalu.
CREATE OR REPLACE TABLE `${PROJECT}.kai_agg.r06_peringkat_kelambatan`
OPTIONS(description="R6: peringkat menit & kejadian per Daop/Divre per bulan; delta = peringkat bulan lalu − peringkat kini") AS
WITH r AS (
  SELECT bulan, wilayah, kejadian, menit,
    RANK() OVER (PARTITION BY bulan ORDER BY menit DESC) AS peringkat_menit,
    RANK() OVER (PARTITION BY bulan ORDER BY kejadian DESC) AS peringkat_frekuensi
  FROM `${PROJECT}.kai_agg.r04_gangguan_bulanan` WHERE REGEXP_CONTAINS(wilayah, r'^(Daop|Divre) \d+$')
)
SELECT r.*, p.peringkat_menit - r.peringkat_menit AS delta_menit, p.peringkat_frekuensi - r.peringkat_frekuensi AS delta_frekuensi
FROM r LEFT JOIN r p ON p.wilayah = r.wilayah
 AND p.bulan = FORMAT_DATE('%Y-%m', DATE_SUB(PARSE_DATE('%Y-%m-%d', CONCAT(r.bulan, '-01')), INTERVAL 1 MONTH));

-- R14 (KASAR). Rate pendapatan KA penumpang per jam, metode hari kalender. TIDAK sama dengan web app, dan diberi label demikian:
-- web app (Js.Pendapatan + 16_Pendapatan.gs) memulihkan sel Passenger yang rusak (total ≠ Σ kelas, angka ×1000), memakai durasi dari
-- Daftar Waktu bila jam LIST KA kosong, mencocokkan nama & arah KA untuk nomor yang tidak ada di GAPEKA, dan hari jalan Laporan KA Jalan/Batal.
-- Di sini: Pendapatan (Rp) apa adanya, KA penumpang GAPEKA 2025 reguler (Jenis KA kosong/REG/PLB), nomor persis, bagian nomor gabungan, atau nomor dasar.
CREATE OR REPLACE TABLE `${PROJECT}.kai_agg.r14_rate_penumpang_kasar`
OPTIONS(description="R14 KASAR (tidak sama dengan web app): Σ Pendapatan (Rp) apa adanya ÷ Σ (durasi LIST KA × hari kalender), KA penumpang reguler") AS
WITH ka AS (
  SELECT UPPER(REGEXP_REPLACE(no_ka, r'[^A-Za-z0-9-]', '')) AS no_g,
    MOD(MOD((CAST(SPLIT(jam_dat, ':')[SAFE_OFFSET(0)] AS INT64) * 60 + CAST(SUBSTR(SPLIT(jam_dat, ':')[SAFE_OFFSET(1)], 1, 2) AS INT64))
          - (CAST(SPLIT(jam_ber, ':')[SAFE_OFFSET(0)] AS INT64) * 60 + CAST(SUBSTR(SPLIT(jam_ber, ':')[SAFE_OFFSET(1)], 1, 2) AS INT64)), 1440) + 1440, 1440) / 60 AS jam
  FROM `${PROJECT}.kai_snap.gapeka25_list_ka`
  WHERE UPPER(pnp_brg) = 'PENUMPANG' AND (jenis_ka IS NULL OR UPPER(jenis_ka) IN ('REG', 'PLB'))
    AND REGEXP_CONTAINS(jam_ber, r'^\d{1,2}:\d{2}') AND REGEXP_CONTAINS(jam_dat, r'^\d{1,2}:\d{2}')
),
kunci AS (   -- nomor perjalanan (utuh dan tiap bagian nomor gabungan "92-93") → perjalanan GAPEKA
  SELECT k AS no, ANY_VALUE(no_g) AS trip, ANY_VALUE(jam) AS jam FROM ka, UNNEST(ARRAY_CONCAT([REPLACE(no_g, '-', '')], SPLIT(no_g, '-'))) k
  WHERE jam > 0 AND k != '' GROUP BY k
),
p AS (
  SELECT tanggal_bulan AS bulan, UPPER(REGEXP_REPLACE(nomor_ka, r'[^A-Za-z0-9]', '')) AS no, SUM(pendapatan_rp) AS rev
  FROM `${PROJECT}.kai_snap.passenger` WHERE REGEXP_CONTAINS(tanggal_bulan, r'^\d{4}-\d{2}') GROUP BY bulan, no
),
cocok AS (
  SELECT SUBSTR(p.bulan, 1, 7) AS bulan, p.rev, COALESCE(a.trip, b.trip) AS trip, COALESCE(a.jam, b.jam) AS jam
  FROM p LEFT JOIN kunci a ON a.no = p.no LEFT JOIN kunci b ON a.no IS NULL AND b.no = REGEXP_EXTRACT(p.no, r'^(\d+)[A-Z]+$')
),
per_trip AS (SELECT bulan, trip, SUM(rev) AS rev, ANY_VALUE(jam) AS jam FROM cocok WHERE trip IS NOT NULL GROUP BY bulan, trip)
SELECT c.bulan, SUM(c.rev) AS pendapatan_semua, t.rev AS pendapatan_cocok, t.jam_perjalanan, SAFE_DIVIDE(t.rev, t.jam_perjalanan) AS rate_per_jam_kasar
FROM cocok c JOIN (
  SELECT bulan, SUM(rev) AS rev, SUM(jam * EXTRACT(DAY FROM LAST_DAY(PARSE_DATE('%Y-%m-%d', CONCAT(bulan, '-01'))))) AS jam_perjalanan FROM per_trip GROUP BY bulan
) t USING (bulan)
GROUP BY c.bulan, t.rev, t.jam_perjalanan;

-- R27. Okupansi dinamis per satuan COPA per hari = Σ penumpang-km ÷ (Σ kelas tempat duduk terbesar antarnomor × km rute terpanjang).
-- Tautan nomor → grup COPA (R26): sama bulan → bulan lain → satu-satunya grup dengan nomor dasar sama ("perkiraan").
CREATE OR REPLACE TABLE `${PROJECT}.kai_agg.r27_okupansi_dinamis`
OPTIONS(description="R27: okupansi dinamis per satuan COPA per tanggal; tautan nomor KA → grup COPA (nomor | perkiraan | tanpa)") AS
WITH h AS (
  SELECT FORMAT_DATE('%Y-%m-%d', tanggal) AS t, FORMAT_DATE('%Y-%m', tanggal) AS ym, UPPER(CAST(no_ka AS STRING)) AS no, IFNULL(kelas, '-') AS kelas,
    IFNULL(pnp, 0) AS pnp, IFNULL(pendapatan, 0) AS pend, IFNULL(pnp_km, 0) AS pkm, IFNULL(td, 0) AS td, IFNULL(km_maks, 0) AS km
  FROM `${PROJECT}.kai_snap.okup_ka_hari` WHERE tanggal IS NOT NULL
),
nb AS (SELECT DISTINCT bulan, UPPER(CAST(nomor AS STRING)) AS no, grup FROM `${PROJECT}.kai_snap.copa_nomor`),
n1 AS (SELECT no, ARRAY_AGG(grup ORDER BY bulan DESC LIMIT 1)[OFFSET(0)] AS grup FROM nb GROUP BY no),   -- nomor di bulan lain (bulan terbaru)
base AS (SELECT REGEXP_EXTRACT(no, r'^\d+') AS b, ANY_VALUE(grup) AS grup FROM nb GROUP BY b HAVING COUNT(DISTINCT grup) = 1),
peta AS (
  SELECT DISTINCT h.ym, h.no,
    COALESCE(m.grup, a.grup, c.grup, CONCAT('NO:', h.no)) AS satuan,
    CASE WHEN m.grup IS NOT NULL OR a.grup IS NOT NULL THEN 'nomor' WHEN c.grup IS NOT NULL THEN 'perkiraan' ELSE 'tanpa' END AS tautan
  FROM h LEFT JOIN nb m ON m.bulan = h.ym AND m.no = h.no LEFT JOIN n1 a ON a.no = h.no LEFT JOIN base c ON c.b = REGEXP_EXTRACT(h.no, r'^\d+')
),
kls AS (   -- per satuan × tanggal × kelas: tempat duduk terbesar antarnomor
  SELECT p.satuan, ANY_VALUE(p.tautan) AS tautan, h.t, h.ym, h.kelas, SUM(h.pnp) AS pnp, SUM(h.pend) AS pend, SUM(h.pkm) AS pkm, MAX(h.td) AS td, MAX(h.km) AS km
  FROM h JOIN peta p USING (ym, no) GROUP BY p.satuan, h.t, h.ym, h.kelas
)
SELECT satuan, ANY_VALUE(tautan) AS tautan, t AS tanggal, ym AS bulan, SUM(pnp) AS penumpang, SUM(pend) AS pendapatan_tiket, SUM(pkm) AS penumpang_km,
  SUM(td) AS tempat_duduk, MAX(km) AS km_rute, SAFE_DIVIDE(SUM(pkm), SUM(td) * MAX(km)) AS okupansi_dinamis
FROM kls GROUP BY satuan, t, ym;

-- R38. Siklus rangkaian (WPKA) per putaran trainset: KA isi X ← KA kosong K (EKS KA Pranopka X) ← KA isi Y (EKS KA Pranopka K).
-- Jam aktual KELKA: berangkat = tanggal + jam program + lambat berangkat; tiba = berangkat + lama perjalanan aktual.
-- Kandidat EKS = perjalanan bernomor sama (salah satu bagian nomor pasangan) yang tiba di stasiun berangkat X paling akhir,
-- tidak lebih dari 1 jam sesudah X berangkat dan tidak lebih dari 5 hari sebelumnya. Tidak wajar (komponen negatif, WPKA < 6 jam atau > 10 hari) dibuang.
CREATE OR REPLACE TABLE `${PROJECT}.kai_agg.r38_siklus`
OPTIONS(description="R38: satu baris per siklus rangkaian tertaut (menit): WPKA aktual, komponen, program SOP dan pola GAPEKA") AS
WITH tr0 AS (
  SELECT FORMAT_DATE('%Y-%m-%d', tanggal) AS t, no_ka AS no, asal, tujuan, muatan,
    UNIX_DATE(tanggal) * 1440 + CAST(REGEXP_EXTRACT(brk_prog, r'(\d{1,2}):\d{2}') AS INT64) * 60 + CAST(REGEXP_EXTRACT(brk_prog, r'\d{1,2}:(\d{2})') AS INT64) + lambat_brk AS dep,
    lama_real
  FROM `${PROJECT}.kai_snap.bb_real_perjalanan`
  WHERE batal IS NULL AND REGEXP_CONTAINS(brk_prog, r'\d{1,2}:\d{2}') AND lambat_brk IS NOT NULL AND tanggal IS NOT NULL
),
tr AS (SELECT t, no, asal, tujuan, muatan, dep, IF(lama_real > 0, dep + lama_real, NULL) AS arr FROM tr0),
trp AS (SELECT tr.*, prt FROM tr, UNNEST(SPLIT(UPPER(REPLACE(no, ' ', '')), '-')) prt WHERE prt != ''),
trk AS (SELECT * FROM tr QUALIFY ROW_NUMBER() OVER (PARTITION BY t, no ORDER BY dep DESC) = 1),   -- satu perjalanan per tanggal × nomor
pr AS (   -- baris Pranopka (tidak batal) yang punya perjalanan KELKA tanggal & nomor sama
  SELECT trk.*, p.eks_ka, p.stasiun_brk, p.trainset, p.kelompok, p.grup FROM `${PROJECT}.kai_snap.bb_real_pranopka` p
  JOIN trk ON trk.t = FORMAT_DATE('%Y-%m-%d', p.tanggal) AND trk.no = p.no_ka WHERE p.batal IS NULL
  QUALIFY ROW_NUMBER() OVER (PARTITION BY trk.t, trk.no ORDER BY p.trainset) = 1
),
eksk AS (   -- K untuk setiap X isi
  SELECT x.t AS xt, x.no AS xno, ARRAY_AGG(STRUCT(k.t AS t, k.no AS no, k.dep AS dep, k.arr AS arr) ORDER BY k.arr DESC LIMIT 1)[OFFSET(0)] AS k
  FROM pr x CROSS JOIN UNNEST(SPLIT(UPPER(REPLACE(x.eks_ka, ' ', '')), '-')) e JOIN trp k ON k.prt = e
  WHERE REGEXP_CONTAINS(LOWER(x.muatan), 'isi') AND k.arr IS NOT NULL AND (x.stasiun_brk IS NULL OR k.tujuan IS NULL OR k.tujuan = x.stasiun_brk)
    AND k.arr <= x.dep + 60 AND k.arr >= x.dep - 5 * 1440
  GROUP BY xt, xno
),
eksy AS (   -- Y untuk setiap K yang punya baris Pranopka
  SELECT kk.t AS kt, kk.no AS kno, ARRAY_AGG(STRUCT(y.t AS t, y.no AS no, y.dep AS dep, y.arr AS arr, y.asal AS asal, y.tujuan AS tujuan) ORDER BY y.arr DESC LIMIT 1)[OFFSET(0)] AS y
  FROM pr kk CROSS JOIN UNNEST(SPLIT(UPPER(REPLACE(kk.eks_ka, ' ', '')), '-')) e JOIN trp y ON y.prt = e
  WHERE y.arr IS NOT NULL AND (kk.stasiun_brk IS NULL OR y.tujuan IS NULL OR y.tujuan = kk.stasiun_brk)
    AND y.arr <= kk.dep + 60 AND y.arr >= kk.dep - 5 * 1440
  GROUP BY kt, kno
),
s AS (
  SELECT x.t, SUBSTR(x.t, 1, 7) AS bulan, x.no, REPLACE(UPPER(x.trainset), ' ', '') AS trainset, x.kelompok, x.grup, x.stasiun_brk AS st_muat, pk.stasiun_brk AS st_bongkar,
    a.k.no AS ka_kosong, b.y.no AS ka_isi_sebelumnya, b.y.asal AS y_asal, b.y.tujuan AS y_tujuan,
    x.dep - b.y.dep AS wpka, b.y.arr - b.y.dep AS isi, a.k.dep - b.y.arr AS bongkar, a.k.arr - a.k.dep AS kosong, x.dep - a.k.arr AS muat,
    IF(x.t >= '2026-12-01', 'GAPEKA 2026', 'GAPEKA 2025') AS versi
  FROM pr x JOIN eksk a ON a.xt = x.t AND a.xno = x.no
  JOIN pr pk ON pk.t = a.k.t AND pk.no = a.k.no
  JOIN eksy b ON b.kt = a.k.t AND b.kno = a.k.no
  WHERE b.y.arr - b.y.dep > 0 AND a.k.dep - b.y.arr >= 0 AND a.k.arr - a.k.dep > 0 AND x.dep - a.k.arr >= 0 AND x.dep - b.y.dep BETWEEN 360 AND 14400
),
pg AS (   -- PROGRAM_KA per versi × kunci (nomor utuh atau tiap bagian nomor)
  SELECT versi, kunci, ANY_VALUE(relasi) AS relasi, ANY_VALUE(dpi_menit) AS dpi, ANY_VALUE(dpk_menit) AS dpk,
    ANY_VALUE(sop_bongkar_min) AS sop_bongkar_min, ANY_VALUE(COALESCE(sop_bongkar_maks, sop_bongkar_min)) AS sop_bongkar,
    ANY_VALUE(sop_muat_min) AS sop_muat_min, ANY_VALUE(COALESCE(sop_muat_maks, sop_muat_min)) AS sop_muat,
    ANY_VALUE(pola_wtt_bongkar) AS pola_bongkar, ANY_VALUE(pola_wtt_muat) AS pola_muat
  FROM (SELECT p.*, k AS kunci FROM `${PROJECT}.kai_snap.bb_program_ka` p
        CROSS JOIN UNNEST(ARRAY_CONCAT([UPPER(no_ka_isi)], SPLIT(UPPER(REPLACE(no_ka_isi, ' ', '')), '-'))) k WHERE k != '')
  GROUP BY versi, kunci
),
pick AS (   -- nomor utuh dahulu, lalu bagian nomor pertama yang ada di PROGRAM_KA
  SELECT s.t, s.no, ARRAY_AGG(STRUCT(pg.relasi AS relasi, pg.dpi AS dpi, pg.dpk AS dpk, pg.sop_bongkar_min AS sbm, pg.sop_bongkar AS sb, pg.sop_muat_min AS smm,
    pg.sop_muat AS sm, pg.pola_bongkar AS pb, pg.pola_muat AS pm) ORDER BY o LIMIT 1)[OFFSET(0)] AS g
  FROM s CROSS JOIN UNNEST(ARRAY_CONCAT([UPPER(s.no)], SPLIT(UPPER(REPLACE(s.no, ' ', '')), '-'))) k WITH OFFSET o
  JOIN pg ON pg.versi = s.versi AND pg.kunci = k
  GROUP BY s.t, s.no
)
SELECT s.*, COALESCE(p.g.relasi, CONCAT(s.y_asal, '-', s.y_tujuan)) AS relasi,
  IF(p.g.dpi IS NOT NULL AND p.g.sbm IS NOT NULL AND p.g.dpk IS NOT NULL AND p.g.smm IS NOT NULL, p.g.dpi + p.g.sb + p.g.dpk + p.g.sm, NULL) AS sop_w,
  p.g.dpi + p.g.pb + p.g.dpk + p.g.pm AS gapeka_w
FROM s LEFT JOIN pick p ON p.t = s.t AND p.no = s.no;

-- R38 KPI utama per bulan: rata-rata per siklus yang punya SOP (sama dengan KPI Hari ini/Capaian/Ringkasan web app).
CREATE OR REPLACE TABLE `${PROJECT}.kai_agg.r38_kpi_bulanan`
OPTIONS(description="R38: KPI siklus rangkaian per bulan: rata-rata WPKA aktual dan SOP (menit), selisih, porsi dalam SOP, trainset; pola GAPEKA pembanding") AS
SELECT bulan, COUNTIF(sop_w IS NOT NULL) AS siklus_sop, COUNT(*) AS siklus_tertaut,
  AVG(IF(sop_w IS NOT NULL, wpka, NULL)) AS aktual_menit, AVG(sop_w) AS sop_menit,
  SAFE_DIVIDE(AVG(IF(sop_w IS NOT NULL, wpka, NULL)) - AVG(sop_w), AVG(sop_w)) AS selisih,
  SAFE_DIVIDE(COUNTIF(sop_w IS NOT NULL AND wpka <= sop_w), COUNTIF(sop_w IS NOT NULL)) AS porsi_dalam_sop,
  COUNT(DISTINCT IF(sop_w IS NOT NULL, trainset, NULL)) AS trainset,
  AVG(IF(gapeka_w IS NOT NULL, wpka, NULL)) AS aktual_menit_gapeka, AVG(gapeka_w) AS gapeka_menit
FROM `${PROJECT}.kai_agg.r38_siklus` GROUP BY bulan;

@echo off
REM Pasang jadwal tarik WKP bulanan (Windows Task Scheduler) di PC kantor yang terhubung jaringan KAI.
REM Jalan tiap hari 07.15; skrip hanya mengirim sekali per bulan (bulan lalu), jadi bila PC mati tanggal 1,
REM pengiriman terjadi di hari pertama PC menyala. Jalankan berkas ini sekali (klik ganda) dari folder tools\wkp.
set DIR=%~dp0
where py >nul 2>nul && (set PY=py -3) || (set PY=python)
schtasks /Create /F /SC DAILY /ST 07:15 /TN "KAI WKP bulanan" /TR "cmd /c cd /d \"%DIR%\" && %PY% tarik_wkp_web.py >> wkp_web_log.txt 2>&1"
echo.
echo Jadwal "KAI WKP bulanan" dipasang. Uji dulu: %PY% tarik_wkp_web.py --periksa
pause

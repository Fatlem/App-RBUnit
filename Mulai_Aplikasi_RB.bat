@echo off
title Aplikasi Penilaian RB Tematik - Kemenko Bidang Pangan
cd /d "%~dp0"
echo ==========================================================
echo  Aplikasi Penilaian RB Tematik - Kemenko Bidang Pangan
echo ==========================================================
echo.
echo Menjalankan server di http://localhost:3000 ...
echo Jangan tutup jendela ini selama aplikasi digunakan.
echo Untuk berhenti, tutup jendela ini atau tekan Ctrl+C.
echo.
start "" cmd /c "timeout /t 3 /nobreak >nul && start http://localhost:3000"
call npm.cmd run start
pause

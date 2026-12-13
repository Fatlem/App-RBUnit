@echo off
cd /d "%~dp0"
echo Memasang dependensi dan membangun ulang aplikasi...
call npm.cmd install
if errorlevel 1 goto gagal
call npm.cmd run build
if errorlevel 1 goto gagal
echo.
echo Selesai. Jalankan Mulai_Aplikasi_RB.bat seperti biasa.
pause
exit /b 0
:gagal
echo.
echo GAGAL. Salin pesan error di atas.
pause

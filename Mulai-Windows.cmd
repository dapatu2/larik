@echo off
setlocal
cd /d "%~dp0"
title Larik - Spotify Desktop
if exist ".venv\Scripts\python.exe" goto check
set "PY=py -3"
py -3 -V >nul 2>&1
if errorlevel 1 set "PY=python"
%PY% -c "import sys; sys.exit(not ((3,11) <= sys.version_info[:2] <= (3,14)))" >nul 2>&1
if errorlevel 1 goto python
echo Menyiapkan Python khusus Larik di folder .venv...
%PY% -m venv .venv
if errorlevel 1 goto failed
:check
".venv\Scripts\python.exe" -c "import spotify_windows; spotify_windows.backend()" >nul 2>&1
if not errorlevel 1 goto run
echo Memasang PyWinRT untuk membaca posisi Spotify Desktop dari Windows.
".venv\Scripts\python.exe" -m pip install --only-binary=:all: -r requirements-windows.txt
if errorlevel 1 goto failed
:run
".venv\Scripts\python.exe" larik.py --menu
if errorlevel 1 goto failed
exit /b 0
:python
echo Pasang Python 3.11 sampai 3.14 dari https://www.python.org/downloads/windows/
pause
exit /b 1
:failed
echo Periksa pesan kesalahan di atas. Pastikan folder sudah diekstrak dan dapat ditulis.
pause
exit /b 1

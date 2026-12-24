@echo off
setlocal
cd /d "%~dp0"
title F.R.I.D.A.Y.
echo.
echo   F.R.I.D.A.Y. wird vorbereitet
echo.

if not exist "backend\requirements.txt" goto unvollstaendig
if not exist "app\index.html" goto unvollstaendig
if not exist "package.json" goto unvollstaendig

where npm.cmd >nul 2>nul
if errorlevel 1 (
 echo Node.js fehlt. Bitte Node.js LTS installieren: https://nodejs.org/
 pause
 exit /b 1
)

set "PRUEFE=import sys;sys.exit(not(sys.maxsize>2**32 and (3,10)<=sys.version_info[:2]<=(3,14)))"
if exist "backend\.venv\Scripts\python.exe" goto pakete
set "PY="
for %%V in (3.13 3.12 3.11 3.10 3.14) do if not defined PY py -%%V -c "%PRUEFE%" >nul 2>nul && set "PY=py -%%V"
if not defined PY python -c "%PRUEFE%" >nul 2>nul && set "PY=python"
if not defined PY (
 echo Python fehlt oder ist zu alt. Bitte Python 3.13, 64 Bit, installieren: https://www.python.org/downloads/
 echo Beim Installieren den Haken bei "Add python.exe to PATH" setzen.
 pause
 exit /b 1
)
echo [1/4] Python-Umgebung anlegen
%PY% -m venv "backend\.venv"
if errorlevel 1 goto fehler

:pakete
set "VPY=%~dp0backend\.venv\Scripts\python.exe"
fc /b "backend\requirements.txt" "backend\.venv\installiert.txt" >nul 2>nul
if not errorlevel 1 goto modelle
echo [2/4] Python-Pakete installieren
"%VPY%" -m pip install --disable-pip-version-check -q -r "backend\requirements.txt"
if errorlevel 1 goto fehler
copy /y "backend\requirements.txt" "backend\.venv\installiert.txt" >nul

:modelle
echo [3/4] Sprachmodelle pruefen (beim ersten Mal rund 590 MB)
pushd backend
"%VPY%" -m friday.modelle
popd

if exist "node_modules\electron\cli.js" goto start
echo [4/4] Oberflaeche installieren
call npm ci --no-fund --no-audit
if errorlevel 1 goto fehler

:start
echo F.R.I.D.A.Y. startet. Dieses Fenster darf minimiert werden.
call npm start --silent
if errorlevel 1 goto fehler
exit /b 0

:fehler
echo.
echo Etwas ist schiefgegangen. Die Meldung steht direkt darueber.
pause
exit /b 1
:unvollstaendig
echo Neben Start.cmd fehlen Dateien. Wahrscheinlich wurde Start.cmd direkt im ZIP geoeffnet.
echo.
echo  1. Dieses Fenster schliessen
echo  2. Rechtsklick auf die ZIP-Datei, dann "Alle extrahieren..."
echo  3. Im entpackten Ordner Start.cmd doppelklicken
echo.
pause
exit /b 1

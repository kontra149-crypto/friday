@echo off
setlocal
cd /d "%~dp0"
title F.R.I.D.A.Y. Installer
where npm.cmd >nul 2>nul || (echo Node.js fehlt: https://nodejs.org/ & pause & exit /b 1)
if not exist "node_modules\electron\cli.js" call npm ci --no-fund --no-audit || goto fehler
py -m pip install --user -q --disable-pip-version-check uv || goto fehler
node installer\bauen.mjs || goto fehler
echo.
echo Fertig. Der Installer liegt in installer\fertig
start "" "installer\fertig"
pause
exit /b 0
:fehler
echo.
echo Etwas ist schiefgegangen. Die Meldung steht direkt darueber.
pause
exit /b 1

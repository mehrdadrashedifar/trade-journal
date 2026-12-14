@echo off
REM Launches the trade journal in the background (no terminal) and opens the browser.
set NODE_ENV=production
set PORT=3000
cd /d "%~dp0"

REM Start the standalone server hidden, then open the browser after a short delay.
start "" /min powershell -NoProfile -WindowStyle Hidden -Command ^
  "$env:NODE_ENV='production'; $env:PORT='3000'; ^
   try { Start-Sleep -Seconds 2 } catch {}; ^
   Start-Process 'http://localhost:3000'; ^
   node '.\next\standalone\server.js'"

exit
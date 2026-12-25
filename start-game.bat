@echo off
cd /d %~dp0
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install it from https://nodejs.org and run this file again.
  pause
  exit /b 1
)
echo Starting Seasons Out of Order at http://localhost:3000
echo Keep this window open while playing. Press Ctrl+C to stop.
start /b cmd /c "timeout /t 1 >nul & start http://localhost:3000"
node server.js
pause

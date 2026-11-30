@echo off
title Deploy HANS wiki usage collector
cd /d "%~dp0workers\usage"
if errorlevel 1 (echo Cannot find workers\usage folder & pause & exit /b 1)
echo.
echo [1/3] Deploying Worker. First time it will ask you to log in to Cloudflare.
call npx wrangler@4 deploy
if errorlevel 1 (echo Deploy failed. Copy the text above and send it to Claude. & pause & exit /b 1)
echo.
echo [2/3] Set the stats password.
set /p STATSKEY=Paste your stats password then press Enter: 
set SALT=%RANDOM%%RANDOM%%RANDOM%%RANDOM%%RANDOM%%RANDOM%
echo %STATSKEY%| call npx wrangler@4 secret put STATS_KEY
echo %SALT%| call npx wrangler@4 secret put HASH_SALT
echo.
echo [3/3] Done. Take the workers.dev address printed by the deploy step above
echo and send it to Claude. Stats page = that address + /stats?key=YOUR_PASSWORD
pause

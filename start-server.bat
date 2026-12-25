@echo off
cd /d "%~dp0"
title Slice Haven Common Server
echo ============================================================
echo   Slice Haven Common Server
echo   Website + Customer Accounts + Admin Panel + SQLite DB
echo ============================================================
echo.
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:3000"
node server.js
pause

@echo off
chcp 65001 >nul
title CS Operations Portal
cd /d "%~dp0"

echo.
echo  ========================================
echo   Network Cards System
echo   Database: server\data\store.json
echo  ========================================
echo.

if not exist "node_modules\" (
    echo  Installing dependencies...
    call npm install
    if errorlevel 1 (
        echo  Install failed. Install Node.js from https://nodejs.org
        pause
        exit /b 1
    )
)

echo  Starting server + web...
echo  Open: http://localhost:5173
echo  Do not close this window while working
echo.

start "" "http://localhost:5173"
call npm run dev

pause
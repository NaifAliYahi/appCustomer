@echo off
chcp 65001 >nul
title بناء وتشغيل النظام (إنتاج)
cd /d "%~dp0"

if not exist "node_modules\" call npm install

echo  جاري البناء...
call npm run build
if errorlevel 1 (
    echo  فشل البناء
    pause
    exit /b 1
)

echo.
echo  جاري التشغيل على http://localhost:4173
start "" "http://localhost:4173"
call npm run preview

pause
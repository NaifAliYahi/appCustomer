@echo off
chcp 65001 >nul
title نظام متابعة الشبكات — محفظة جيب
cd /d "%~dp0"

echo.
echo  ========================================
echo   نظام متابعة الشبكات — محفظة جيب
echo   قاعدة بيانات في ملف المشروع
echo  ========================================
echo.

if not exist "node_modules\" (
    echo  جاري تثبيت المتطلبات لأول مرة...
    call npm install
    if errorlevel 1 (
        echo  فشل التثبيت. تأكد من تثبيت Node.js من https://nodejs.org
        pause
        exit /b 1
    )
)

echo  جاري تشغيل الخادم + الواجهة...
echo  قاعدة البيانات: server\data\store.json
echo  لا تغلق هذه النافذة أثناء العمل
echo  افتح المتصفح على: http://localhost:5173
echo.

start "" "http://localhost:5173"
call npm run dev

pause
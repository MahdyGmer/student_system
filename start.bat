@echo off
setlocal enabledelayedexpansion
title School Management System
cd /d "%~dp0"

:: ========== [1] منع تشغيل أكثر من نسخة ==========
tasklist /fi "IMAGENAME eq cmd.exe" /v 2>nul | findstr /c:"School Management System" >nul 2>&1 && (
    echo [خطأ] يوجد نسخة أخرى من النظام قيد التشغيل بالفعل.
    echo أغلق النافذة الأخرى قبل تشغيل نسخة جديدة.
    pause
    exit /b 1
)

:: ========== [2] التحقق من صلاحيات المدير ==========
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo [تحذير] يُفضل تشغيل start.bat كمسؤول (Run as Administrator)
    echo          لضمان صلاحيات الكتابة والمجلدات المؤقتة.
    echo.
    choice /c yn /n /m "هل تريد المتابعة بدون صلاحيات المسؤول؟ (Y/N): "
    if errorlevel 2 (
        echo تم الإلغاء. يرجى إعادة التشغيل كمسؤول.
        pause
        exit /b 1
    )
)

:: ========== [3] التحقق من وجود PHP ومجلدات النظام ==========
if not exist "desktop\php\php.exe" (
    echo [خطأ] لم يتم العثور على PHP المدمج في desktop\php\php.exe
    echo يرجى التأكد من سلامة مجلد التطبيق.
    pause
    exit /b 1
)

if not exist "public\build\manifest.json" (
    echo [خطأ] ملفات النظام مفقودة!
    echo لم يتم العثور على public\build\manifest.json
    pause
    exit /b 1
)

:: ========== [4] الحصول على المسار الكامل ==========
for %%I in (.) do set "APP_DIR=%%~fI"
set "PHP_PATH=%APP_DIR%\desktop\php\php.exe"

:: ========== [5] البحث عن منفذ متاح (8123-8135) ==========
set "PORT=8123"
:check_port
netstat -ano | findstr /c:":%PORT% " >nul 2>&1
if not errorlevel 1 (
    set /a "PORT+=1"
    if !PORT! gtr 8135 (
        echo [خطأ] جميع المنافذ 8123-8135 مشغولة. يرجى إغلاق بعض البرامج.
        pause
        exit /b 1
    )
    goto check_port
)

:: ========== [6] حذف public/hot إن وجد ==========
if exist "public\hot" del /f /q "public\hot" >nul 2>&1

:: ========== [7] إعداد قاعدة البيانات الأساسية ==========
echo جاري تهيئة النظام...
"%PHP_PATH%" artisan storage:link --force >nul 2>&1
"%PHP_PATH%" artisan key:generate --force >nul 2>&1

:: ========== [8] إعداد قاعدة بيانات المهام (queue) ==========
"%PHP_PATH%" artisan app:setup-queue >nul 2>&1

:: ========== [9] تنظيف الجلسات القديمة (تلقائي عبر Laravel) ==========

:: ========== [10] قتل أي عملية PHP سابقة من نفس التطبيق ==========
for /f "tokens=5" %%a in ('netstat -aon ^| findstr /c:":%PORT% "') do (
    taskkill /f /pid %%a >nul 2>&1
)

:: ========== [11] تشغيل خادم Laravel ==========
echo.
echo تم التهيئة. بدء تشغيل الخادم على المنفذ %PORT%...
echo.
start "Laravel" /MIN "%PHP_PATH%" -S 127.0.0.1:%PORT% -t public server.php

:: ========== [12] السماح للسيرفر بالإقلاع ==========
timeout /t 8 /nobreak >nul

:: ========== [13] فتح المتصفح ==========
start msedge.exe --app=http://127.0.0.1:%PORT%/login
if %errorlevel% neq 0 (
    start chrome.exe --app=http://127.0.0.1:%PORT%/login
    if %errorlevel% neq 0 (
        start http://127.0.0.1:%PORT%/login
    )
)

echo.
echo تم تشغيل النظام بنجاح على http://127.0.0.1:%PORT%/login
echo أغلق هذه النافذة لإيقاف الخادم.
echo.

endlocal

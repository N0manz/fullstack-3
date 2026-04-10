@echo off
:: ============================================================
::  setup-https.bat  –  Настройка HTTPS для Windows
::  Практика 15: HTTPS + App Shell
::
::  Запускать от имени Администратора!
:: ============================================================

echo.
echo ================================================
echo   Настройка локального HTTPS (mkcert)
echo ================================================
echo.

:: Проверяем mkcert
where mkcert >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [*] mkcert не найден. Попытка установить через Chocolatey...
    echo.
    where choco >nul 2>&1
    if %ERRORLEVEL% NEQ 0 (
        echo [!] Chocolatey не найден.
        echo.
        echo Варианты установки mkcert:
        echo.
        echo  1. Через Chocolatey ^(https://chocolatey.org^):
        echo     choco install mkcert
        echo.
        echo  2. Вручную — скачайте mkcert-v*-windows-amd64.exe с:
        echo     https://github.com/FiloSottile/mkcert/releases
        echo     Переименуйте в mkcert.exe и поместите в папку из PATH
        echo.
        pause
        exit /b 1
    )
    choco install mkcert -y
    echo.
    echo [OK] mkcert установлен через Chocolatey
) else (
    echo [OK] mkcert найден
)

echo.

:: Устанавливаем корневой сертификат
echo [*] Устанавливаем корневой CA-сертификат...
mkcert -install

echo.

:: Переходим в папку скрипта
cd /d "%~dp0"

:: Генерируем сертификаты
echo [*] Генерируем сертификаты для localhost...
mkcert localhost 127.0.0.1 ::1

echo.
echo ================================================
echo   Готово!
echo ================================================
echo.
echo   Созданы файлы:
echo   * localhost.pem        (сертификат)
echo   * localhost-key.pem    (приватный ключ)
echo.
echo   Запустите сервер:
echo.
echo     node server.js
echo.
echo   Откройте в браузере:
echo     https://localhost:3000
echo.
pause

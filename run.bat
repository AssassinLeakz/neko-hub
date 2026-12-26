@echo off
setlocal
title NEKO HUB
cd /d "%~dp0"

echo ========================================
echo          NEKO HUB DEV SERVER
echo ========================================
echo.

where node >nul 2>&1
if errorlevel 1 (
    echo ERROR: Node.js was not found.
    echo Install Node.js 22.13 or newer from https://nodejs.org/
    pause
    exit /b 1
)

if not exist "node_modules\" (
    echo Installing dependencies...
    call npm install
    if errorlevel 1 goto failed
)

echo Starting the live development server with hot reload.
echo Keep this window open while working. Save files to see changes automatically.
echo Press Ctrl+C to stop the server.
echo.

start "" /min powershell.exe -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 3; Start-Process 'http://localhost:3000/'"
call npm run dev

echo.
echo The NEKO HUB development server has stopped.
pause
exit /b 0

:failed
echo.
echo ERROR: Dependency installation failed. Read the error above.
pause
exit /b 1

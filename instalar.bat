@echo off
cd /d "%~dp0"
call npm ci || exit /b 1
call npm run build || exit /b 1
pause

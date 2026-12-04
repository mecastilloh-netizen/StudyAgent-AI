@echo off
cd /d "%~dp0"
if not exist node_modules call npm ci || exit /b 1
if not exist dist\index.html call npm run build || exit /b 1
call npm start
pause

@echo off
chcp 65001 >nul
echo ========================================================
echo   กำลังเปิดหน้าเว็บ GPF NAV Remaster (Local Preview)...
echo ========================================================
cd /d "%~dp0"
start http://localhost:4173/
npx vite preview --port 4173
pause

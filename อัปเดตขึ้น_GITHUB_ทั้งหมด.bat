@echo off
chcp 65001 > nul
echo ========================================================
echo    กำลังเตรียมไฟล์และซิงค์ข้อมูลขึ้น GitHub
echo ========================================================
echo.
cd /d "C:\Users\TNKPTP\Documents\GPF-Remaster"

echo [1/3] กำลังทดสอบ Build ไฟล์เว็บลง dist...
call npm run build

echo.
echo [2/3] กำลังบันทึกไฟล์ทั้งหมดเข้า Git...
git add .
git commit -m "feat: complete companion apps sync, auto-copy plugin, and sw v2"

echo.
echo [3/3] กำลังส่งไฟล์ทั้งหมดขึ้น GitHub (origin main)...
git push origin main --force

echo.
echo ========================================================
echo    เสร็จสมบูรณ์! ไฟล์ทั้งหมดถูกอัปเดตขึ้น GitHub เรียบร้อย
echo    Cloudflare Pages จะเริ่มดึงไฟล์ไปขึ้นเว็บจริงใน 1-2 นาที
echo ========================================================
pause

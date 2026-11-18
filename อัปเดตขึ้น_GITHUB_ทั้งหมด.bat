@echo off
title GPF NAV Remaster - Sync to GitHub
cls
echo ========================================================
echo    GPF NAV Remaster - Syncing Files to GitHub
echo ========================================================
echo.
cd /d "%~dp0"

echo [1/3] Building production bundle (npm run build)...
call npm run build
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Build failed! Please check errors above.
    pause
    exit /b %errorlevel%
)

echo.
echo [2/3] Adding and committing all updated files to Git...
git add .
git commit -m "feat(sync): update NAV data to 16 Nov 2569, elevate on-curve badge, and optimize trend filter"

echo.
echo [3/3] Pushing all files to GitHub (origin main)...
git push origin main --force
if %errorlevel% neq 0 (
    echo.
    echo.
    echo [NOTICE] If Git asks for sign-in, please complete login in your browser.
    pause
    exit /b %errorlevel%
)

echo.
echo ========================================================
echo    SUCCESS! All files uploaded to GitHub successfully.
echo    Cloudflare Pages will deploy the live site in 1-2 min.
echo ========================================================
echo.
pause

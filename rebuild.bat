@echo off
echo ========================================
echo Rebuilding Iceflow EXE (Windows)
echo ========================================

echo Step 1: Building Angular Application...
call npm run build

echo.
echo Step 2: Copying web assets to Electron...
call npx cap copy electron

echo.
echo Step 3: Packaging Electron Application...
cd electron
call npm run electron:make

echo.
echo ========================================
echo Build Complete! Check the 'electron/dist' folder for your EXE.
echo ========================================
pause

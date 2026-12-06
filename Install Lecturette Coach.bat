@echo off
title Lecturette Coach setup
cd /d "%~dp0"
echo "%~dp0" | find /i "\AppData\Local\Temp\" >nul && goto notextracted
if not exist "setup\install.ps1" goto notextracted
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0setup\install.ps1"
echo.
pause
exit /b

:notextracted
echo.
echo   Please EXTRACT the zip first:
echo   right-click "Lecturette Coach.zip", choose "Extract All...", then open the
echo   extracted folder and double-click "Install Lecturette Coach.bat" there.
echo.
pause

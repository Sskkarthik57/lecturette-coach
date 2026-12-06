@echo off
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  echo.
  echo   Lecturette Coach is not installed yet.
  echo   Double-click "Install Lecturette Coach.bat" in this folder first.
  echo.
  pause
  exit /b
)
rem Stop any older copy of the coach that is still running, so the latest version always starts
powershell -NoProfile -Command "Get-NetTCPConnection -LocalPort 8765 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }"
start "" /min "%LOCALAPPDATA%\Programs\Ollama\ollama app.exe" 2>nul
".venv\Scripts\python.exe" run.py
pause

@echo off
title Make share zip
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0setup\make-share-zip.ps1"
echo.
pause

# Builds "Lecturette Coach.zip" on the desktop, ready to send to friends.
# Only the app itself goes in: your data folder (recordings, scores, records) and .venv are never included.
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
$include = @('app', 'static', 'setup\install.ps1', 'run.py', 'requirements.txt', 'requirements-lock.txt',
             'README.md', 'HOW TO INSTALL.txt', 'Start Coach.bat', 'Install Lecturette Coach.bat')

$stage = Join-Path $env:TEMP 'lecturette-share'
$dest = Join-Path $stage 'Lecturette Coach'
if (Test-Path $stage) { Remove-Item -Recurse -Force $stage }
New-Item -ItemType Directory -Force $dest | Out-Null
foreach ($item in $include) {
    $to = Join-Path $dest $item
    New-Item -ItemType Directory -Force (Split-Path $to) | Out-Null
    Copy-Item (Join-Path $Root $item) $to -Recurse
}
Get-ChildItem $dest -Recurse -Directory -Filter '__pycache__' | Remove-Item -Recurse -Force

$zip = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Lecturette Coach.zip'
if (Test-Path $zip) { Remove-Item -Force $zip }
Compress-Archive -Path $dest -DestinationPath $zip
Remove-Item -Recurse -Force $stage

$mb = [math]::Round((Get-Item $zip).Length / 1MB, 2)
Write-Host ''
Write-Host "  Created: $zip ($mb MB)" -ForegroundColor Green
Write-Host '  Send this file to your friends (WhatsApp, Google Drive, email...).'
Write-Host '  They follow "HOW TO INSTALL.txt" inside it. Your own records are NOT included.'

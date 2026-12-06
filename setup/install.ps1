# Lecturette Coach setup: installs everything the app needs on a Windows PC.
# Started by double-clicking "Install Lecturette Coach.bat" in the main folder.
# Safe to run again: steps that are already done are skipped.
param([switch]$Test)  # -Test: skip the desktop shortcut and do not launch the app

$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'
$Root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $Root

$cfg = Get-Content -Raw (Join-Path $Root 'app\config.py')
$OllamaModel = ([regex]::Match($cfg, 'OLLAMA_MODEL\s*=\s*"([^"]+)"')).Groups[1].Value
if (-not $OllamaModel) { $OllamaModel = 'qwen3:4b-instruct' }

$PyVersion = '3.12.10'
$PyUrl = "https://www.python.org/ftp/python/$PyVersion/python-$PyVersion-amd64.exe"
$OllamaUrl = 'https://ollama.com/download/OllamaSetup.exe'
$Venv = Join-Path $Root '.venv'
$VenvPy = Join-Path $Venv 'Scripts\python.exe'

function Write-Step($n, $text) { Write-Host ''; Write-Host "[$n/6] $text" -ForegroundColor Cyan }
function Write-Ok($text) { Write-Host "      $text" -ForegroundColor Green }
function Write-Note($text) { Write-Host "      $text" -ForegroundColor Yellow }
function Stop-Install($text) {
    Write-Host ''
    Write-Host "  SETUP STOPPED: $text" -ForegroundColor Red
    Write-Host "  Fix the problem, then double-click 'Install Lecturette Coach.bat' again." -ForegroundColor Red
    Write-Host '  Steps that already finished will be skipped.'
    exit 1
}
function Get-File($url, $out) {
    if (Get-Command curl.exe -ErrorAction SilentlyContinue) {
        & curl.exe -L --fail --retry 3 --progress-bar -o $out $url
        return ($LASTEXITCODE -eq 0 -and (Test-Path $out))
    }
    try { Invoke-WebRequest $url -OutFile $out -UseBasicParsing; return $true } catch { return $false }
}
function Find-Python312 {
    foreach ($c in @("$env:LOCALAPPDATA\Programs\Python\Python312\python.exe", "$env:ProgramFiles\Python312\python.exe")) {
        if (Test-Path $c) { return $c }
    }
    $py = Get-Command py.exe -ErrorAction SilentlyContinue
    if ($py) {
        $p = & $py.Source -3.12 -c "import sys; print(sys.executable)" 2>$null
        if ($LASTEXITCODE -eq 0 -and $p) { return "$p".Trim() }
    }
    return $null
}
function Find-Ollama {
    $c = Join-Path $env:LOCALAPPDATA 'Programs\Ollama\ollama.exe'
    if (Test-Path $c) { return $c }
    $g = Get-Command ollama.exe -ErrorAction SilentlyContinue
    if ($g) { return $g.Source }
    return $null
}
function Test-Ollama {
    try { Invoke-RestMethod 'http://127.0.0.1:11434/api/tags' -TimeoutSec 3 | Out-Null; return $true } catch { return $false }
}

Write-Host ''
Write-Host '  ==========================================' -ForegroundColor Cyan
Write-Host '    Lecturette Coach - setup' -ForegroundColor Cyan
Write-Host '  ==========================================' -ForegroundColor Cyan
Write-Host '  This downloads about 4 GB the first time and can take 15-30 minutes.'
Write-Host '  Keep this window open and stay connected to the internet.'

# ---------------------------------------------------------------- 1. checks
Write-Step 1 'Checking this PC'
if (-not [Environment]::Is64BitOperatingSystem) { Stop-Install 'Lecturette Coach needs 64-bit Windows.' }
if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64') { Write-Note 'This PC has an ARM processor. Setup may not work on it.' }
$ramGB = [math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory / 1GB)
if ($ramGB -lt 8) { Write-Note "Memory: $ramGB GB. The AI coach needs about 8 GB, so it may be very slow or fail." }
else { Write-Ok "Memory: $ramGB GB" }
$sysDrive = $env:SystemDrive.TrimEnd(':')
$sysFree = [math]::Round((Get-PSDrive $sysDrive).Free / 1GB, 1)
if ($sysFree -lt 10) { Write-Note "Only $sysFree GB free on drive $($sysDrive):. Setup needs about 10 GB and may fail partway." }
else { Write-Ok "Free space: $sysFree GB" }

# ---------------------------------------------------------------- 2. python
Write-Step 2 'Python 3.12'
$venvOk = $false
if (Test-Path $VenvPy) {
    $v = & $VenvPy -c "import sys; print(sys.version_info[:2] == (3, 12))" 2>$null
    $venvOk = ("$v".Trim() -eq 'True')
}
if ($venvOk) { Write-Ok 'Already set up.' }
else {
    $BasePy = Find-Python312
    if (-not $BasePy) {
        Write-Host '      Downloading Python 3.12 (about 25 MB)...'
        $inst = Join-Path $env:TEMP "python-$PyVersion-amd64.exe"
        if (-not (Get-File $PyUrl $inst)) { Stop-Install 'Could not download Python. Check the internet connection.' }
        Write-Host '      Installing Python for this Windows user...'
        $p = Start-Process $inst -ArgumentList '/quiet', 'InstallAllUsers=0', 'PrependPath=0', 'Include_test=0', 'Include_launcher=0' -Wait -PassThru
        if ($p.ExitCode -ne 0) { Stop-Install "The Python installer failed (code $($p.ExitCode))." }
        $BasePy = Find-Python312
        if (-not $BasePy) { Stop-Install 'Python was installed but could not be found.' }
    }
    Write-Ok "Using $BasePy"
}

# ---------------------------------------------------------------- 3. libraries
Write-Step 3 'App libraries (about 500 MB)'
if (-not $venvOk) {
    if (Test-Path $Venv) { Remove-Item -Recurse -Force $Venv }
    & $BasePy -m venv $Venv
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path $VenvPy)) { Stop-Install 'Could not create the Python environment.' }
}
& $VenvPy -m pip install --disable-pip-version-check --no-warn-script-location -r (Join-Path $Root 'requirements-lock.txt')
if ($LASTEXITCODE -ne 0) { Stop-Install 'Installing the app libraries failed. Check the internet connection.' }
Write-Ok 'Libraries ready.'

# ---------------------------------------------------------------- 4. ollama
Write-Step 4 'Ollama (runs the AI coach on this PC)'
$Ollama = Find-Ollama
if ($Ollama) { Write-Ok 'Already installed.' }
else {
    Write-Host '      Downloading Ollama (a large download, this can take a while)...'
    $inst = Join-Path $env:TEMP 'OllamaSetup.exe'
    if (-not (Get-File $OllamaUrl $inst)) { Stop-Install 'Could not download Ollama. Check the internet connection.' }
    Write-Host '      Installing Ollama...'
    Start-Process $inst -ArgumentList '/VERYSILENT', '/NORESTART', '/SUPPRESSMSGBOXES' -Wait | Out-Null
    $Ollama = Find-Ollama
    if (-not $Ollama) { Stop-Install 'Ollama did not install. Install it from https://ollama.com/download, then run setup again.' }
    Write-Ok 'Installed.'
}
if (-not (Test-Ollama)) {
    $app = Join-Path (Split-Path $Ollama) 'ollama app.exe'
    if (Test-Path $app) { Start-Process $app -WindowStyle Minimized }
    else { Start-Process $Ollama -ArgumentList 'serve' -WindowStyle Hidden }
    for ($i = 0; $i -lt 30 -and -not (Test-Ollama); $i++) { Start-Sleep -Seconds 2 }
    if (-not (Test-Ollama)) { Stop-Install 'Ollama did not start. Open Ollama from the Start menu, then run setup again.' }
}

# ---------------------------------------------------------------- 5. AI model
Write-Step 5 "AI coach model: $OllamaModel (about 2.5 GB)"
& $Ollama pull $OllamaModel
if ($LASTEXITCODE -ne 0) { Stop-Install "Could not download the AI model $OllamaModel. Check the internet connection." }
Write-Ok 'AI model ready.'

# ---------------------------------------------------------------- 6. speech model + shortcut
Write-Step 6 'Speech-recognition model and desktop shortcut'
& $VenvPy -c "from app import analysis; analysis.get_model()"
if ($LASTEXITCODE -ne 0) { Stop-Install 'Could not download the speech-recognition model.' }
Write-Ok 'Speech model ready.'
if (-not $Test) {
    $desk = [Environment]::GetFolderPath('Desktop')
    $lnk = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $desk 'Lecturette Coach.lnk'))
    $lnk.TargetPath = Join-Path $Root 'Start Coach.bat'
    $lnk.WorkingDirectory = $Root
    $lnk.Description = 'Practise the SSB Lecturette'
    $lnk.Save()
    Write-Ok "Shortcut 'Lecturette Coach' added to the desktop."
}

Write-Host ''
Write-Host '  ==========================================' -ForegroundColor Green
Write-Host '    Setup complete!' -ForegroundColor Green
Write-Host '  ==========================================' -ForegroundColor Green
Write-Host "  From now on, open the app with the 'Lecturette Coach' icon on your desktop."
Write-Host '  Do not move or delete this folder: the app runs from here.'
if (-not $Test) {
    Write-Host '  Starting it now...'
    Start-Process (Join-Path $Root 'Start Coach.bat') -WorkingDirectory $Root
}
exit 0

# ParentConnect – Backend Start Script (PowerShell)
# Run from parentconnect-backend: .\start-backend.ps1
#
# --host 0.0.0.0 is required so your phone on the same Wi-Fi can reach the API.

$ErrorActionPreference = "Stop"

if (-not (Test-Path ".\venv\Scripts\Activate.ps1")) {
    Write-Host "venv not found. Create it first: python -m venv venv" -ForegroundColor Red
    exit 1
}

$ip = (Get-NetIPAddress -AddressFamily IPv4 |
       Where-Object { $_.InterfaceAlias -like '*Wi-Fi*' -or $_.InterfaceAlias -like '*Ethernet*' } |
       Where-Object { $_.IPAddress -notlike '169.*' -and $_.IPAddress -notlike '192.168.56.*' } |
       Select-Object -First 1).IPAddress

Write-Host ""
Write-Host "Starting ParentConnect API on http://0.0.0.0:8000" -ForegroundColor Cyan
if ($ip) {
    Write-Host "Phone should use: http://${ip}:8000" -ForegroundColor Green
    Write-Host "Test in phone browser: http://${ip}:8000/api/health" -ForegroundColor Yellow
} else {
    Write-Host "Could not detect LAN IP. Run ipconfig and update ParentConnect/.env" -ForegroundColor Yellow
}
Write-Host ""

.\venv\Scripts\Activate.ps1
python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000

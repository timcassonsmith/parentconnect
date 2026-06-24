# ParentConnect – Dev Start Script (PowerShell)
# Run from the ParentConnect folder: .\start-dev.ps1

# Find LAN IP automatically
$ip = (Get-NetIPAddress -AddressFamily IPv4 |
       Where-Object { $_.InterfaceAlias -like '*Wi-Fi*' -or $_.InterfaceAlias -like '*Ethernet*' } |
       Where-Object { $_.IPAddress -notlike '169.*' } |
       Select-Object -First 1).IPAddress

if (-not $ip) {
    $ip = "localhost"
    Write-Host "⚠  Could not detect LAN IP. Defaulting to localhost (emulator only)." -ForegroundColor Yellow
} else {
    Write-Host "✓  Detected LAN IP: $ip" -ForegroundColor Green
}

# Write the IP into .env
$envContent = Get-Content .env -Raw
$envContent = $envContent -replace 'EXPO_PUBLIC_API_URL=.*', "EXPO_PUBLIC_API_URL=http://${ip}:8000"
Set-Content .env $envContent

Write-Host "✓  Updated .env: EXPO_PUBLIC_API_URL=http://${ip}:8000" -ForegroundColor Green
Write-Host ""
Write-Host "Starting Expo..." -ForegroundColor Cyan
npx expo start

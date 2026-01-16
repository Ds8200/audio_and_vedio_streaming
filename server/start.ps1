# PowerShell script להרצת השרת

Write-Host "================================================" -ForegroundColor Cyan
Write-Host "Starting WebRTC Server" -ForegroundColor Cyan
Write-Host "================================================" -ForegroundColor Cyan
Write-Host ""

# Activate virtual environment if exists
if (Test-Path "venv\Scripts\Activate.ps1") {
    Write-Host "Activating virtual environment..." -ForegroundColor Yellow
    & .\venv\Scripts\Activate.ps1
}

# Run the server
python run_server.py

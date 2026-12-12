# Start all three services in separate PowerShell windows
# Usage: .\scripts\start-all.ps1

Write-Host "Starting MongoDB..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd 'D:\projects\professional\freelance\Gymboxx'; node scripts/start-mongodb.mjs"

Start-Sleep -Seconds 5

Write-Host "Starting API server..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd 'D:\projects\professional\freelance\Gymboxx\server'; node src/index.js"

Start-Sleep -Seconds 3

Write-Host "Starting Next.js dev server..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd 'D:\projects\professional\freelance\Gymboxx\web'; npm run dev"

Write-Host "All services started!" -ForegroundColor Green
Write-Host "  MongoDB:    http://localhost:27017" -ForegroundColor Gray
Write-Host "  API:        http://localhost:4000/api/health" -ForegroundColor Gray
Write-Host "  Next.js:    http://localhost:3000" -ForegroundColor Gray
Write-Host "  Admin:      http://localhost:3000/admin/login" -ForegroundColor Gray
Write-Host ""
Write-Host "Admin credentials: admin@gymboxx.example / ChangeThis!2026" -ForegroundColor Yellow
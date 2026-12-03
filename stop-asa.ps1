$ports = @(5000, 5100, 5200, 5173, 5174)
$processNames = @("Hotel.API", "FoodOrder.API", "ApiGateway")

Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host "   ASA GRAND HOTEL PMS - STOP SERVICES" -ForegroundColor Cyan
Write-Host "=====================================================" -ForegroundColor Cyan

foreach ($port in $ports) {
    $connections = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
    if (-not $connections) {
        Write-Host "[INFO] Port $port is not running." -ForegroundColor DarkGray
        continue
    }

    $pids = $connections | Select-Object -ExpandProperty OwningProcess -Unique
    foreach ($procId in $pids) {
        try {
            $proc = Get-Process -Id $procId -ErrorAction SilentlyContinue
            $name = if ($proc) { $proc.ProcessName } else { "PID $procId" }
            Stop-Process -Id $procId -Force -ErrorAction Stop
            Write-Host "[STOPPED] Port $port ($name, PID $procId)" -ForegroundColor Green
        } catch {
            Write-Host "[WARN] Failed to stop PID $procId on port ${port}: $($_.Exception.Message)" -ForegroundColor Yellow
        }
    }
}

foreach ($procName in $processNames) {
    $procs = Get-Process -Name $procName -ErrorAction SilentlyContinue
    foreach ($proc in $procs) {
        try {
            Stop-Process -Id $proc.Id -Force -ErrorAction Stop
            Write-Host "[STOPPED] Process $procName (PID $($proc.Id))" -ForegroundColor Green
        } catch {
            Write-Host "[WARN] Failed to stop $procName (PID $($proc.Id)): $($_.Exception.Message)" -ForegroundColor Yellow
        }
    }
}

Write-Host "Done." -ForegroundColor Cyan

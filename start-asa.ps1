param(
    [switch]$NoFrontend,
    [switch]$NoBrowser,
    [switch]$SkipDocker
)

$ErrorActionPreference = "Stop"

if (Test-Path (Join-Path $PSScriptRoot "ApiGateway\ApiGateway.csproj")) {
    $SrcDir = $PSScriptRoot
    $RootDir = Split-Path -Parent $PSScriptRoot
} else {
    $RootDir = $PSScriptRoot
    $SrcDir = Join-Path $PSScriptRoot "src"
}

if (-not (Test-Path (Join-Path $SrcDir "ApiGateway\ApiGateway.csproj"))) {
    Write-Host "[ERROR] Cannot locate ASA src folder from: $PSScriptRoot" -ForegroundColor Red
    exit 1
}

function Test-PortListening {
    param([int]$Port)
    $conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
    return ($null -ne $conn)
}

function Start-ServiceWindow {
    param(
        [string]$Title,
        [int]$Port,
        [string]$WorkDir,
        [string]$Command
    )

    if (Test-PortListening -Port $Port) {
        Write-Host "[SKIP] $Title - Port $Port is already listening." -ForegroundColor Yellow
        return
    }

    $escapedWorkDir = $WorkDir.Replace("'", "''")
    $escapedTitle = $Title.Replace("'", "''")
    $fullCmd = "`$Host.UI.RawUI.WindowTitle = '$escapedTitle'; Set-Location -LiteralPath '$escapedWorkDir'; $Command"

    Start-Process -FilePath "powershell.exe" `
        -ArgumentList @("-NoExit", "-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", $fullCmd) `
        -WorkingDirectory $WorkDir | Out-Null

    Write-Host "[STARTED] $Title -> http://localhost:$Port" -ForegroundColor Green
}

Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host "   ASA GRAND HOTEL PMS - FULL STACK LAUNCHER" -ForegroundColor Cyan
Write-Host "=====================================================" -ForegroundColor Cyan

# 1. Start RabbitMQ via docker compose
$composeFile = Join-Path $RootDir "docker-compose.yml"
if (-not $SkipDocker -and (Test-Path $composeFile)) {
    Write-Host "[1/4] Starting RabbitMQ (docker compose up -d)..." -ForegroundColor Cyan
    try {
        Push-Location $RootDir
        docker compose up -d
        if ($LASTEXITCODE -ne 0) {
            Write-Host "[WARN] docker compose returned exit code $LASTEXITCODE. Continuing without Docker..." -ForegroundColor Yellow
        }
    } catch {
        Write-Host "[WARN] Docker Desktop may not be running: $($_.Exception.Message)" -ForegroundColor Yellow
    } finally {
        Pop-Location
    }
} else {
    Write-Host "[1/4] Skipping Docker Compose." -ForegroundColor DarkGray
}

# 2. Start Backend Microservices + API Gateway
Write-Host "[2/4] Starting Backend Services & API Gateway..." -ForegroundColor Cyan

Start-ServiceWindow `
    -Title "[ASA] HotelService (5100)" `
    -Port 5100 `
    -WorkDir $SrcDir `
    -Command "dotnet run --project Services/HotelService/Hotel.API/Hotel.API.csproj --launch-profile http"

Start-ServiceWindow `
    -Title "[ASA] FoodOrderService POS (5200)" `
    -Port 5200 `
    -WorkDir $SrcDir `
    -Command "dotnet run --project Services/FoodOrderService/FoodOrder.API/FoodOrder.API.csproj --launch-profile http"

Start-ServiceWindow `
    -Title "[ASA] ApiGateway (5000)" `
    -Port 5000 `
    -WorkDir $SrcDir `
    -Command "dotnet run --project ApiGateway/ApiGateway.csproj"

# 3. Start WebClient (React + Vite)
if (-not $NoFrontend) {
    Write-Host "[3/4] Starting WebClient (5173)..." -ForegroundColor Cyan
    $webDir = Join-Path $SrcDir "WebClient"
    Start-ServiceWindow `
        -Title "[ASA] WebClient (5173)" `
        -Port 5173 `
        -WorkDir $webDir `
        -Command "npm run dev -- --port 5173 --strictPort"
} else {
    Write-Host "[3/4] Skipping WebClient (-NoFrontend)." -ForegroundColor DarkGray
}

# 4. Wait for Gateway + HotelService readiness
Write-Host "[4/4] Waiting for ApiGateway (5000) & HotelService (5100) to respond..." -ForegroundColor Cyan
$deadline = (Get-Date).AddSeconds(45)
$gatewayReady = $false
$hotelReady = $false

while ((Get-Date) -lt $deadline) {
    if (-not $gatewayReady) {
        try {
            $res = Invoke-WebRequest -Uri "http://localhost:5000/health" -UseBasicParsing -TimeoutSec 2
            if ($res.StatusCode -eq 200) { $gatewayReady = $true }
        } catch {}
    }
    if (-not $hotelReady) {
        try {
            $res2 = Invoke-WebRequest -Uri "http://localhost:5100/api/rooms/public" -UseBasicParsing -TimeoutSec 2
            if ($res2.StatusCode -eq 200) { $hotelReady = $true }
        } catch {}
    }
    if ($gatewayReady -and $hotelReady) { break }
    Start-Sleep -Seconds 2
}

Write-Host ""
Write-Host "==================== SUMMARY ========================" -ForegroundColor Cyan
if ($gatewayReady) {
    Write-Host "  ApiGateway     : READY  -> http://localhost:5000/health" -ForegroundColor Green
} else {
    Write-Host "  ApiGateway     : STARTING (check [ASA] ApiGateway window)" -ForegroundColor Yellow
}
if ($hotelReady) {
    Write-Host "  HotelService   : READY  -> http://localhost:5100/swagger" -ForegroundColor Green
} else {
    Write-Host "  HotelService   : STARTING (check [ASA] HotelService window)" -ForegroundColor Yellow
}
Write-Host "  FoodOrder POS  : http://localhost:5200/swagger" -ForegroundColor White
Write-Host "  RabbitMQ UI    : http://localhost:15672 (guest / guest)" -ForegroundColor White
if (-not $NoFrontend) {
    Write-Host "  Guest Portal   : http://localhost:5173" -ForegroundColor White
    Write-Host "  Staff PMS      : http://localhost:5173/?portal=staff" -ForegroundColor White
}
Write-Host "=====================================================" -ForegroundColor Cyan

if (-not $NoFrontend -and -not $NoBrowser) {
    Start-Sleep -Seconds 1
    Start-Process "http://localhost:5173" | Out-Null
}

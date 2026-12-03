param(
    [switch]$NoFrontend,
    [switch]$NoBrowser,
    [switch]$SkipDocker,
    [switch]$Restart
)

$ErrorActionPreference = "Stop"

if (Test-Path (Join-Path $PSScriptRoot "ApiGateway\ApiGateway.csproj")) {
    $SrcDir = $PSScriptRoot
    $RootDir = Split-Path -Parent $PSScriptRoot
} else {
    $RootDir = $PSScriptRoot
    $SrcDir = Join-Path $PSScriptRoot "src"
}

$HotelCsproj = Join-Path $SrcDir "Services\HotelService\Hotel.API\Hotel.API.csproj"
$FoodCsproj = Join-Path $SrcDir "Services\FoodOrderService\FoodOrder.API\FoodOrder.API.csproj"
$GatewayCsproj = Join-Path $SrcDir "ApiGateway\ApiGateway.csproj"
$WebDir = Join-Path $SrcDir "WebClient"
$WebPkg = Join-Path $WebDir "package.json"

foreach ($requiredPath in @($HotelCsproj, $FoodCsproj, $GatewayCsproj, $WebPkg)) {
    if (-not (Test-Path $requiredPath)) {
        Write-Host "[ERROR] Missing expected project file: $requiredPath" -ForegroundColor Red
        exit 1
    }
}

if ($Restart) {
    $stopScript = Join-Path $RootDir "stop-asa.ps1"
    if (Test-Path $stopScript) {
        & $stopScript
        Start-Sleep -Seconds 1
    }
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
Write-Host "Root: $RootDir" -ForegroundColor DarkGray
Write-Host "Src : $SrcDir" -ForegroundColor DarkGray

# 1. Start RabbitMQ via docker compose only when Docker daemon is running
$composeFile = Join-Path $RootDir "docker-compose.yml"
if (-not $SkipDocker -and (Test-Path $composeFile)) {
    $dockerCmd = Get-Command docker -ErrorAction SilentlyContinue
    if ($dockerCmd) {
        $dockerReady = $false
        try {
            & docker info *> $null
            if ($LASTEXITCODE -eq 0) { $dockerReady = $true }
        } catch {
            $dockerReady = $false
        }

        if ($dockerReady) {
            Write-Host "[1/4] Starting RabbitMQ (docker compose up -d)..." -ForegroundColor Cyan
            Push-Location $RootDir
            try {
                & docker compose up -d
                if ($LASTEXITCODE -ne 0) {
                    Write-Host "[WARN] docker compose returned exit code $LASTEXITCODE. POS HTTP fallback remains active." -ForegroundColor Yellow
                }
            } finally {
                Pop-Location
            }
        } else {
            Write-Host "[1/4] Docker Desktop is not running -> skipping RabbitMQ (POS HTTP fallback is active)." -ForegroundColor Yellow
        }
    } else {
        Write-Host "[1/4] Docker CLI not installed -> skipping RabbitMQ (POS HTTP fallback is active)." -ForegroundColor DarkGray
    }
} else {
    Write-Host "[1/4] Skipping Docker Compose." -ForegroundColor DarkGray
}

# 2. Start Backend Microservices + API Gateway (explicit ports, no launchBrowser Swagger tabs)
Write-Host "[2/4] Starting Backend Services & API Gateway..." -ForegroundColor Cyan

Start-ServiceWindow `
    -Title "[ASA] HotelService (5100)" `
    -Port 5100 `
    -WorkDir $SrcDir `
    -Command "`$env:ASPNETCORE_ENVIRONMENT = 'Development'; `$env:ASPNETCORE_URLS = 'http://localhost:5100'; dotnet run --no-launch-profile --project '$($HotelCsproj.Replace("'", "''"))'"

Start-ServiceWindow `
    -Title "[ASA] FoodOrderService POS (5200)" `
    -Port 5200 `
    -WorkDir $SrcDir `
    -Command "`$env:ASPNETCORE_ENVIRONMENT = 'Development'; `$env:ASPNETCORE_URLS = 'http://localhost:5200'; dotnet run --no-launch-profile --project '$($FoodCsproj.Replace("'", "''"))'"

Start-ServiceWindow `
    -Title "[ASA] ApiGateway (5000)" `
    -Port 5000 `
    -WorkDir $SrcDir `
    -Command "`$env:ASPNETCORE_ENVIRONMENT = 'Development'; `$env:ASPNETCORE_URLS = 'http://localhost:5000'; dotnet run --no-launch-profile --project '$($GatewayCsproj.Replace("'", "''"))'"

# 3. Start WebClient (React + Vite) locked to port 5173
$frontendPort = 5173
if (-not $NoFrontend) {
    Write-Host "[3/4] Starting WebClient (5173)..." -ForegroundColor Cyan
    if (Test-PortListening -Port 5173) {
        Write-Host "[SKIP] [ASA] WebClient - Port 5173 is already listening." -ForegroundColor Yellow
    } elseif (Test-PortListening -Port 5174) {
        Write-Host "[INFO] Existing WebClient detected on port 5174. Stopping stale 5174 process would require stop-asa.bat." -ForegroundColor Yellow
        $frontendPort = 5174
    } else {
        Start-ServiceWindow `
            -Title "[ASA] WebClient (5173)" `
            -Port 5173 `
            -WorkDir $WebDir `
            -Command "npx vite --port 5173 --host localhost --strictPort"
    }
} else {
    Write-Host "[3/4] Skipping WebClient (-NoFrontend)." -ForegroundColor DarkGray
}

# 4. Wait for Gateway, HotelService, FoodOrderService & WebClient readiness
Write-Host "[4/4] Waiting for services to respond (up to 60s)..." -ForegroundColor Cyan
$deadline = (Get-Date).AddSeconds(60)
$gatewayReady = $false
$hotelReady = $false
$posReady = $false
$webReady = $NoFrontend.IsPresent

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
    if (-not $posReady) {
        try {
            $res3 = Invoke-WebRequest -Uri "http://localhost:5200/api/pos/menu/public" -UseBasicParsing -TimeoutSec 2
            if ($res3.StatusCode -eq 200) { $posReady = $true }
        } catch {}
    }
    if (-not $webReady) {
        if (Test-PortListening -Port $frontendPort) { $webReady = $true }
    }
    if ($gatewayReady -and $hotelReady -and $posReady -and $webReady) { break }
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
if ($posReady) {
    Write-Host "  FoodOrder POS  : READY  -> http://localhost:5200/swagger" -ForegroundColor Green
} else {
    Write-Host "  FoodOrder POS  : STARTING (check [ASA] FoodOrderService POS window)" -ForegroundColor Yellow
}
Write-Host "  RabbitMQ UI    : http://localhost:15672 (guest / guest)" -ForegroundColor White
if (-not $NoFrontend) {
    $webStatus = if ($webReady) { "READY " } else { "STARTING" }
    Write-Host "  Guest Portal   : $webStatus -> http://localhost:$frontendPort" -ForegroundColor Green
    Write-Host "  Staff PMS      : http://localhost:$frontendPort/?portal=staff" -ForegroundColor White
}
Write-Host "=====================================================" -ForegroundColor Cyan

if (-not $NoFrontend -and -not $NoBrowser) {
    Start-Sleep -Seconds 1
    Start-Process "http://localhost:$frontendPort" | Out-Null
}

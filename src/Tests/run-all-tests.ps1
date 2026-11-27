$ErrorActionPreference = 'Stop'

$SrcRoot = Split-Path -Parent $PSScriptRoot
$env:DOTNET_CLI_TELEMETRY_OPTOUT = '1'
$env:DOTNET_NOLOGO = '1'

$Results = @()

Write-Host ''
Write-Host '============================================================' -ForegroundColor Cyan
Write-Host '  ASA_PMS — MASTER AUTOMATION TEST RUNNER' -ForegroundColor Cyan
Write-Host '============================================================' -ForegroundColor Cyan

# Tier 1: .NET 8 Backend Automated Tests
Push-Location $SrcRoot
try {
    Write-Host "`n[1/3] Build & Run Backend Tests (AsaPms.BackendTests)..." -ForegroundColor Yellow

    $runningApi = Get-Process -Name 'Hotel.API','FoodOrder.API' -ErrorAction SilentlyContinue
    $hasCompiledFoodDll = Test-Path 'Services\FoodOrderService\FoodOrder.API\bin\Debug\net8.0\FoodOrder.API.dll'
    $hasCompiledHotelDll = Test-Path 'Services\HotelService\Hotel.Infrastructure\bin\Debug\net8.0\Hotel.Infrastructure.dll'
    $hasTestAssets = Test-Path 'Tests\AsaPms.BackendTests\obj\project.assets.json'

    if ($runningApi -and $hasCompiledFoodDll -and $hasCompiledHotelDll -and $hasTestAssets) {
        Write-Host '  Detected live Hotel.API/FoodOrder.API running -> building test project with --no-dependencies to avoid exe file lock.' -ForegroundColor DarkGray
        dotnet build 'Tests\AsaPms.BackendTests\AsaPms.BackendTests.csproj' --no-restore --no-dependencies -m:1 -p:UseSharedCompilation=false -p:EnableSourceControlManagerQueries=false
    } else {
        dotnet restore 'Tests\AsaPms.BackendTests\AsaPms.BackendTests.csproj' --source "$env:USERPROFILE\.nuget\packages"
        if ($LASTEXITCODE -ne 0) { throw 'Backend test restore failed.' }

        dotnet build 'Tests\AsaPms.BackendTests\AsaPms.BackendTests.csproj' --no-restore -m:1 -p:UseSharedCompilation=false -p:EnableSourceControlManagerQueries=false
    }
    if ($LASTEXITCODE -ne 0) { throw 'Backend test build failed.' }

    dotnet run --project 'Tests\AsaPms.BackendTests\AsaPms.BackendTests.csproj' --no-build
    if ($LASTEXITCODE -ne 0) { throw 'Backend tests failed.' }

    $Results += [PSCustomObject]@{ Tier = 'Tier 1: Backend (.NET 8 Domain/App/POS)'; Status = 'PASS' }
}
finally {
    Pop-Location
}

# Tier 2: Frontend Unit, Schema, Store, Config Tests + Lint + Build
Push-Location (Join-Path $SrcRoot 'WebClient')
try {
    Write-Host "`n[2/3] Run Frontend Unit Tests, ESLint & Vite Build..." -ForegroundColor Yellow
    npm test
    if ($LASTEXITCODE -ne 0) { throw 'Frontend unit tests failed.' }

    npm run lint
    if ($LASTEXITCODE -ne 0) { throw 'Frontend lint failed.' }

    npm run build
    if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed.' }

    $Results += [PSCustomObject]@{ Tier = 'Tier 2: Frontend (Unit/Schema/Store/Lint/Build)'; Status = 'PASS' }
}
finally {
    Pop-Location
}

# Tier 3: Live Full-Stack E2E API Suite (runs if ApiGateway on 5000 is online)
Push-Location $SrcRoot
try {
    Write-Host "`n[3/3] Run Live E2E API Suite (ApiGateway 5000)..." -ForegroundColor Yellow
    node --test 'Tests\run-e2e-api-tests.mjs'
    if ($LASTEXITCODE -ne 0) { throw 'Live E2E API suite failed.' }

    $Results += [PSCustomObject]@{ Tier = 'Tier 3: Live E2E API Suite (Gateway 5000)'; Status = 'PASS_OR_SKIPPED' }
}
finally {
    Pop-Location
}

Write-Host ''
Write-Host '============================================================' -ForegroundColor Green
Write-Host '  TEST SUMMARY' -ForegroundColor Green
Write-Host '============================================================' -ForegroundColor Green
$Results | Format-Table -AutoSize

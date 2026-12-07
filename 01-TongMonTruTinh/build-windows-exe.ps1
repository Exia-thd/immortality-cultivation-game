$ErrorActionPreference = "Stop"

$rootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$webDir = Join-Path $rootDir "web-3d-rpg"
$exeProj = Join-Path $rootDir "desktop-exe\ThanhVanBiCanh3D.csproj"
$outDir = Join-Path $rootDir "release-win-x64"
$distSrc = Join-Path $webDir "dist"
$distDst = Join-Path $outDir "dist"

Write-Host "=== [1/3] Building Web 3D RPG Production Bundle (Vite + TypeScript) ===" -ForegroundColor Cyan
Push-Location $webDir
try {
    npm run build
    if ($LASTEXITCODE -ne 0) { throw "npm run build failed with exit code $LASTEXITCODE" }
} finally {
    Pop-Location
}

Write-Host "=== [2/3] Publishing Windows Desktop EXE (.NET 9 WPF + WebView2) ===" -ForegroundColor Cyan
dotnet publish $exeProj -c Release -r win-x64 --no-self-contained -o $outDir
if ($LASTEXITCODE -ne 0) { throw "dotnet publish failed with exit code $LASTEXITCODE" }

Write-Host "=== [3/3] Copying Production Assets (dist/) next to ThanhVanBiCanh3D.exe ===" -ForegroundColor Cyan
if (Test-Path $distDst) {
    Remove-Item -Recurse -Force $distDst
}
Copy-Item -Recurse -Force $distSrc $distDst

$exePath = Join-Path $outDir "ThanhVanBiCanh3D.exe"
if (-not (Test-Path $exePath)) {
    throw "Expected EXE not found at $exePath"
}

Write-Host ""
Write-Host "BUILD SUCCESSFUL!" -ForegroundColor Green
Write-Host "Double-click to play: $exePath" -ForegroundColor Yellow

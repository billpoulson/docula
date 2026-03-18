param(
    [Parameter(Mandatory=$true, Position=0, HelpMessage="Path to the directory to scan")]
    [string]$Directory,

    [Parameter(HelpMessage="Port to expose the UI on")]
    [int]$Port = 3000
)

$ErrorActionPreference = "Stop"

$resolvedDir = (Resolve-Path -Path $Directory -ErrorAction Stop).Path

if (-not (Test-Path $resolvedDir -PathType Container)) {
    Write-Error "'$Directory' is not a valid directory."
    exit 1
}

$scriptDir = $PSScriptRoot
$imageName = "docula"

Write-Host ""
Write-Host "  Docula - Documentation Health Scanner" -ForegroundColor Cyan
Write-Host "  Scanning: $resolvedDir" -ForegroundColor DarkGray
Write-Host "  UI:       http://localhost:$Port" -ForegroundColor DarkGray
Write-Host ""

$needsBuild = $false
$existingImage = docker images -q $imageName 2>$null
if (-not $existingImage) {
    $needsBuild = $true
} else {
    $imageCreated = docker inspect -f '{{.Created}}' "${imageName}:latest" 2>$null
    if ($imageCreated) {
        $imageDate = [DateTime]::Parse($imageCreated)
        $dockerfileDate = (Get-Item "$scriptDir\Dockerfile").LastWriteTime
        if ($dockerfileDate -gt $imageDate) {
            $needsBuild = $true
        }
        $srcFiles = Get-ChildItem -Path "$scriptDir\src" -Recurse -File | Sort-Object LastWriteTime -Descending | Select-Object -First 1
        if ($srcFiles -and $srcFiles.LastWriteTime -gt $imageDate) {
            $needsBuild = $true
        }
    }
}

if ($needsBuild) {
    Write-Host "  Building image..." -ForegroundColor Yellow
    docker build -t $imageName $scriptDir
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    Write-Host ""
}

$runArgs = @(
    "run", "--rm", "-it",
    "-p", "${Port}:3000",
    "-v", "${resolvedDir}:/data:ro"
)

if ($env:OPENAI_API_KEY)    { $runArgs += "-e"; $runArgs += "OPENAI_API_KEY=$($env:OPENAI_API_KEY)" }
if ($env:ANTHROPIC_API_KEY) { $runArgs += "-e"; $runArgs += "ANTHROPIC_API_KEY=$($env:ANTHROPIC_API_KEY)" }

$runArgs += $imageName

Write-Host "  Starting container... (Ctrl+C to stop)" -ForegroundColor Green
Write-Host ""

& docker @runArgs

# Start Docula dev server with Cursor agent path set so "Cursor agent (CLI)" works.
# Usage: .\dev.ps1 [port]   OR  run dev.cmd (avoids "open with" when double-clicking).
# Optional: set CURSOR_CLI_PATH or CURSOR_AGENT_PATH yourself before running to override.
# Cursor CLI docs: https://cursor.com/docs/cli/using

param(
    [Parameter(Position=0)]
    [int]$Port = 3000
)

$ErrorActionPreference = "Stop"
$scriptDir = $PSScriptRoot

# Resolve agent executable for Cursor agent provider
function Find-AgentPath {
    # 1. Explicit env (user override)
    if ($env:CURSOR_CLI_PATH) {
        $p = $env:CURSOR_CLI_PATH.Trim()
        if (Test-Path -Path $p -PathType Leaf) { return $p }
    }

    # 2. On PATH
    $cmd = Get-Command agent -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }

    # 3. Common install locations (Windows)
    $candidates = @(
        "$env:LOCALAPPDATA\Programs\cursor\agent.exe",
        "$env:USERPROFILE\.cursor\bin\agent.exe",
        "$env:USERPROFILE\AppData\Local\Programs\cursor\agent.exe"
    )
    foreach ($c in $candidates) {
        if ($c -and (Test-Path -Path $c -PathType Leaf)) { return $c }
    }

    return $null
}

$agentPath = Find-AgentPath
if ($agentPath) {
    $env:CURSOR_CLI_PATH = $agentPath
    Write-Host "  CURSOR_CLI_PATH = $agentPath" -ForegroundColor DarkGray
} else {
    Write-Host "  Cursor agent not found on PATH or in common locations." -ForegroundColor Yellow
    Write-Host "  Set CURSOR_CLI_PATH or CURSOR_AGENT_PATH to use Cursor agent (CLI)." -ForegroundColor Yellow
}

Write-Host ""
Write-Host "  Docula - Dev server" -ForegroundColor Cyan
Write-Host "  UI: http://localhost:$Port" -ForegroundColor DarkGray
Write-Host ""

Set-Location $scriptDir
$env:PORT = [string]$Port
npm run dev

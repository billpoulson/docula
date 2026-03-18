@echo off
REM Start Docula dev server. Sets CURSOR_CLI_PATH to the installed agent command (not .ps1).
REM Usage: dev.cmd [port] [scan-path]
REM   port      default 3000
REM   scan-path default docs directory (e.g. C:\workspace\personal\docula\test-docs)
REM Example: dev.cmd 8081 C:\workspace\personal\docula\test-docs

set "PORT=%~1"
set "DOCULA_DEFAULT_SCAN_PATH=%~2"
if "%PORT%"=="" set PORT=3000

if not defined CURSOR_CLI_PATH goto find_agent
goto run_server

:find_agent
REM Prefer the installed agent command (where agent returns .exe or real path)
for /f "delims=" %%i in ('where agent 2^>nul') do (
  set "CURSOR_CLI_PATH=%%i"
  goto run_server
)
REM Fallback: common locations for agent.exe only (not .ps1)
if exist "%LOCALAPPDATA%\Programs\cursor\agent.exe" (
  set "CURSOR_CLI_PATH=%LOCALAPPDATA%\Programs\cursor\agent.exe"
  goto run_server
)
if exist "%USERPROFILE%\.cursor\bin\agent.exe" (
  set "CURSOR_CLI_PATH=%USERPROFILE%\.cursor\bin\agent.exe"
  goto run_server
)
if exist "%USERPROFILE%\AppData\Local\Programs\cursor\agent.exe" (
  set "CURSOR_CLI_PATH=%USERPROFILE%\AppData\Local\Programs\cursor\agent.exe"
  goto run_server
)

:run_server
if defined CURSOR_CLI_PATH echo   CURSOR_CLI_PATH = %CURSOR_CLI_PATH%
if not defined CURSOR_CLI_PATH echo   Agent not found. Set CURSOR_CLI_PATH to the installed agent executable.
if defined DOCULA_DEFAULT_SCAN_PATH echo   Scan path  = %DOCULA_DEFAULT_SCAN_PATH%

echo.
echo   Docula - Dev server
echo   UI: http://localhost:%PORT%
echo.

cd /d "%~dp0"
set "PORT=%PORT%"
call npm run dev

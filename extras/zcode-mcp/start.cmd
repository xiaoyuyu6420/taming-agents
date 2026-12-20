@echo off
title ZCode MCP (LAN)
cd /d "%~dp0"

rem ==================== settings (all optional) ====================
rem PORT          port to listen on
rem HOST          0.0.0.0 = LAN can connect (default) / 127.0.0.1 = local only
rem DEFAULT_MODE  guarded = autonomous mode, the default (asks when risky,
rem               but nobody is here to approve, so risky actions are refused)
rem               plan = planning mode. yolo needs FULL_ACCESS=on, see below.
rem FULL_ACCESS   off (default): callers cannot use yolo (full access).
rem               on: YOU authorize callers to use yolo (full access) per task.
rem ALLOW_ROOTS   extra project dirs the agent may work in, separated by ;
rem               (the built-in "workspace" folder is always allowed)
rem MAX_MINUTES   max minutes per task before it is killed
if not defined PORT set PORT=8000
if not defined HOST set HOST=0.0.0.0
if not defined DEFAULT_MODE set DEFAULT_MODE=guarded
if not defined FULL_ACCESS set FULL_ACCESS=off
if not defined ALLOW_ROOTS set ALLOW_ROOTS=
if not defined MAX_MINUTES set MAX_MINUTES=30
rem ZCODE_REMOTE_MODEL  default model for tasks: "provider/model"; the provider can be its
rem               name or id (e.g. octopus/deepseek-v4.1-flash). Empty = ZCode's own default.
rem               Only personal providers can be picked; "node server.mjs --doctor" lists them.
if not defined ZCODE_REMOTE_MODEL set ZCODE_REMOTE_MODEL=
rem ZCODE_REMOTE_MODEL_ALLOW  optional allowlist: which models callers may use, written as
rem               "provider/model" and separated by ; . Empty = every enabled personal model.
if not defined ZCODE_REMOTE_MODEL_ALLOW set ZCODE_REMOTE_MODEL_ALLOW=
rem ZCODE_REMOTE_ZCODE_CLI  full path to zcode.cjs, only needed when ZCode is not
rem               installed under "C:\Program Files\ZCode"
rem ==================================================================

rem Machine-specific settings go in local.cmd (kept out of git). Example line:
rem               set ZCODE_REMOTE_MODEL=octopus/deepseek-v4.1-flash
if exist local.cmd call local.cmd

set ZCODE_REMOTE_DEFAULT_MODE=%DEFAULT_MODE%
set ZCODE_REMOTE_FULL_ACCESS=%FULL_ACCESS%
set ZCODE_REMOTE_ALLOW_ROOTS=%ALLOW_ROOTS%
set ZCODE_REMOTE_MAX_MINUTES=%MAX_MINUTES%
set ZCODE_REMOTE_MODEL=%ZCODE_REMOTE_MODEL%
set ZCODE_REMOTE_MODEL_ALLOW=%ZCODE_REMOTE_MODEL_ALLOW%

if not exist api-key.txt (
  echo [ERROR] api-key.txt is missing. It holds the key the other machine must use.
  pause
  exit /b 1
)
if not exist supergateway\supergateway.exe (
  echo [ERROR] supergateway\supergateway.exe is missing.
  pause
  exit /b 1
)
if not exist launcher.exe (
  echo [ERROR] launcher.exe is missing. Rebuild it with:
  echo         powershell -ExecutionPolicy Bypass -File build-launcher.ps1
  pause
  exit /b 1
)
where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] node.exe was not found in PATH. Install Node.js or add it to PATH.
  pause
  exit /b 1
)

echo ============================================================
echo   ZCode MCP service is running. Close this window to stop.
echo.
echo   Default permission: %DEFAULT_MODE% (autonomous mode)
echo   Full access (yolo):  %FULL_ACCESS%
if defined ZCODE_REMOTE_MODEL (echo   Default model:        %ZCODE_REMOTE_MODEL%) else (echo   Default model:        ZCode's own default)
echo.
echo   Other machine connects to:  http://THIS-PC-IP:%PORT%/mcp
echo   Other machine uses key from: api-key.txt
echo ------------------------------------------------------------
echo   If Windows asks "Allow access?" now, click CANCEL, then run
echo   open-firewall.ps1 to allow only the other machine.
echo ------------------------------------------------------------
echo   This PC's IPv4 addresses (pick the one on the same LAN):
node -e "const o=require('os').networkInterfaces();for(const a of Object.values(o))for(const x of a)if(x.family==='IPv4'&&!x.internal)console.log('       '+x.address)"
echo ============================================================
echo.

"%~dp0supergateway\supergateway.exe" --stdio "node server.mjs" --outputTransport streamableHttp --host %HOST% --port %PORT% --apiKeyFile api-key.txt

echo.
echo Service stopped.
pause

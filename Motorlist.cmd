@echo off
setlocal
cd /d "%~dp0"
set "runtime=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies"
set "shell=powershell.exe"
where pwsh.exe >nul 2>nul && set "shell=pwsh.exe"
if exist "%runtime%\native\powershell\pwsh.exe" set "shell=%runtime%\native\powershell\pwsh.exe"
if exist "%runtime%\node\bin\node.exe" set "PATH=%PATH%;%runtime%\node\bin;%runtime%\bin\fallback"
"%shell%" -NoProfile -File "%~dp0menu.ps1"
if errorlevel 1 pause

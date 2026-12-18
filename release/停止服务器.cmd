@echo off
chcp 65001 >nul
cd /d "%~dp0"
if not exist "data\service.json" exit /b 0
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop';$file=(Resolve-Path -LiteralPath 'server.cjs').Path;$state=Get-Content -LiteralPath 'data/service.json' -Raw|ConvertFrom-Json;$p=Get-CimInstance Win32_Process -Filter ('ProcessId='+[int]$state.pid);if($p -and $p.Name -eq 'node.exe' -and $p.CommandLine.Contains($file)){Stop-Process -Id $state.pid}"

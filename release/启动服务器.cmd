@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
set "engine=%~dp0runtime\node.exe"
if exist "%engine%" goto start
where.exe node.exe >nul 2>&1
if errorlevel 1 (
  echo 未找到 Node.js。请安装 Node.js 24 或下载 Windows x64 免安装包。
  pause
  exit /b 1
)
set "engine=node.exe"
:start
"%engine%" --no-warnings "%~dp0server.cjs" %*
if errorlevel 1 pause

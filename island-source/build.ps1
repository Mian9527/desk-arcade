param([string]$Sdk=$env:WASI_SDK_PATH,[string]$Destination='')
$ErrorActionPreference='Stop'
if(!$Sdk){$Sdk=Join-Path $PSScriptRoot 'sdk'}
if(!$Destination){$Destination=Join-Path $PSScriptRoot 'release'}
$compiler=Join-Path $Sdk 'bin/clang++.exe'
if(!(Test-Path -LiteralPath $compiler)){throw 'Set WASI_SDK_PATH to the unpacked WASI SDK 35 folder.'}
New-Item -Path (Join-Path $Destination 'public') -ItemType Directory -Force | Out-Null
$here=(Resolve-Path -LiteralPath $Destination).Path
$options=@('-std=c++20','-mexec-model=reactor','-O3','-DNDEBUG','-fno-exceptions','-fno-rtti','-fno-math-errno','-fvisibility=hidden','-Wall','-Wextra','-Wno-missing-field-initializers','-Wl,--strip-all','-Wl,-z,stack-size=262144')
Push-Location -LiteralPath $PSScriptRoot
try{
  & $compiler @options 'src/race.cpp' '-Wl,--initial-memory=1048576' '-Wl,--max-memory=8388608' '-o' (Join-Path $here 'race.wasm')
  if($LASTEXITCODE){throw "Failed to build the match simulation"}
  & $compiler @options 'src/main.cpp' '-Wl,--initial-memory=33554432' '-Wl,--max-memory=268435456' '-o' (Join-Path $here 'public/game.wasm')
  if($LASTEXITCODE){throw "Failed to build the game"}
  Get-Item -LiteralPath (Join-Path $here 'race.wasm'),(Join-Path $here 'public/game.wasm') | Select-Object Name,Length,LastWriteTime
}finally{Pop-Location}

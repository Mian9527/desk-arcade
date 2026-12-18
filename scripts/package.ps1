#requires -Version 7.0
param([string] $NodeZip)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$server = Join-Path $root 'release'
$outDir = Join-Path $root 'dist'
$version = (Get-Content -Raw -LiteralPath (Join-Path $root 'package.json') | ConvertFrom-Json).version
$name = "desk-arcade-v$version-windows-x64.zip"
$nodeName = 'node-v24.24.0-win-x64'
# https://nodejs.org/dist/v24.24.0/SHASUMS256.txt
$digest = '97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc'
[IO.Directory]::CreateDirectory($outDir) | Out-Null
if (!$NodeZip) {
    $NodeZip = Join-Path $outDir "$nodeName.zip"
    if (!(Test-Path -LiteralPath $NodeZip -PathType Leaf)) {
        Invoke-WebRequest "https://nodejs.org/dist/v24.24.0/$nodeName.zip" -OutFile $NodeZip
    }
}
$NodeZip = (Resolve-Path -LiteralPath $NodeZip).Path
if ((Get-FileHash -Algorithm SHA256 -LiteralPath $NodeZip).Hash -ne $digest) {
    throw "Unexpected SHA-256 for $nodeName.zip"
}

# Only server code, browser assets and bundled dependencies belong in a release.
$files = Get-ChildItem -File -LiteralPath $server | Where-Object {
    $_.Extension -eq '.cjs' -or $_.Name -in 'package.json','puffer-extra.json','启动服务器.cmd','停止服务器.cmd'
}
foreach ($folder in 'auction','island','public','vendor') {
    $files += Get-ChildItem -LiteralPath (Join-Path $server $folder) -File -Recurse
}
$entries = [ordered]@{}
foreach ($file in ($files | Sort-Object FullName)) {
    $rel = [IO.Path]::GetRelativePath($server, $file.FullName).Replace('\','/')
    if ($rel -match '(^|/)(\.|data(-\d+)?/|node_modules/)' -or
        ($file.Name -notin 'THREE-LICENSE','LICENSE' -and
         $file.Extension -notin '.cjs','.cmd','.json','.js','.mjs','.css','.html','.jpg','.jpeg','.webp','.png','.svg','.ico','.wasm','.md','.txt')) {
        throw "Unexpected release file $rel"
    }
    $entries[$rel] = $file.FullName
}
$entries['使用说明.txt'] = Join-Path $root '使用说明.txt'
function Add-ReleaseEntry([IO.Compression.ZipArchive]$Archive, [string]$Path, [IO.Stream]$Source) {
    try {
        $entry = $Archive.CreateEntry("desk-arcade/$Path")
        $entry.LastWriteTime = [datetimeoffset]'2000-01-01T00:00:00Z'
        $outputStream = $entry.Open()
        try { $Source.CopyTo($outputStream) }
        finally { $outputStream.Dispose() }
    } finally { $Source.Dispose() }
}
$target = Join-Path $outDir $name
$temp = "$target.$([guid]::NewGuid()).tmp"
$runtime = [IO.Compression.ZipFile]::OpenRead($NodeZip)
try {
    $zip = [IO.Compression.ZipFile]::Open($temp, 'Create')
    try {
        foreach ($key in $entries.Keys) {
            Add-ReleaseEntry $zip $key ([IO.File]::OpenRead($entries[$key]))
        }
        foreach ($key in 'node.exe','LICENSE') {
            $src = $runtime.GetEntry("$nodeName/$key")
            if (!$src) { throw "Missing $key" }
            Add-ReleaseEntry $zip "runtime/$key" ($src.Open())
        }
    } finally { $zip.Dispose() }
    [IO.File]::Move($temp, $target, $true)
} finally {
    $runtime.Dispose()
    if ([IO.File]::Exists($temp)) { [IO.File]::Delete($temp) }
}
$hash = (Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash.ToLowerInvariant()
"$hash  $name" | Set-Content -LiteralPath (Join-Path $outDir 'SHA256SUMS.txt') -Encoding ascii
Get-Item -LiteralPath $target

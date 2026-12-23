# Ruta en el proyecto: scripts/renombrar-a-hestia.ps1
# Cambia Cadentia/Cadencia por Hestia en los ficheros de texto versionados con git.

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

$utf8 = New-Object System.Text.UTF8Encoding($false)   # UTF-8 sin BOM
$extensiones = '\.(ts|js|mjs|html|scss|css|json|webmanifest|yml|yaml|md|sql)$'

$ficheros = git ls-files | Where-Object { $_ -match $extensiones }

foreach ($fichero in $ficheros) {
    $ruta = Join-Path $root $fichero
    if (-not (Test-Path -LiteralPath $ruta)) { continue }

    $texto = [System.IO.File]::ReadAllText($ruta, $utf8)
    # Replace distingue mayusculas y minusculas
    $nuevo = $texto.Replace('Cadentia', 'Hestia').Replace('cadentia', 'hestia').Replace('CADENTIA', 'HESTIA')
    $nuevo = $nuevo.Replace('Cadencia', 'Hestia').Replace('cadencia', 'hestia').Replace('CADENCIA', 'HESTIA')

    if ($nuevo -cne $texto) {
        [System.IO.File]::WriteAllText($ruta, $nuevo, $utf8)
        Write-Host "Modificado: $fichero"
    }
}

Write-Host ''
Write-Host 'Referencias pendientes (no deberia aparecer ninguna):'
git grep -n -i -E 'cadentia|cadencia' -- . ':!scripts/renombrar-a-hestia.ps1'
#Requires -Version 5.1

<#
.SYNOPSIS
  Aligne le dossier modules/ du site sur le depot panormiq/gdri-modules.

.DESCRIPTION
  A lancer apres le pull du CMS.
  Si le depot CMS versionne encore modules/, la sync ne fait rien
  (c'est le cas de la production tant que master n'a pas bascule).
  Si des modules sont deja installes, ils ne sont pas reecrits.
  Un dossier modules vide recoit seulement la liste par defaut.
#>

[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$ProjectRoot,

    [Parameter(Mandatory = $true)]
    [string]$Branch
)

$ErrorActionPreference = 'Stop'
$ModulesUrl = 'https://github.com/panormiq/gdri-modules.git'

function Write-Msg {
    param(
        [string]$Message,
        [string]$Color = 'Cyan'
    )
    Write-Host $Message -ForegroundColor $Color
}

Set-Location $ProjectRoot
$tracked = git ls-files -- 'modules/MODULE.md'
if ($tracked) {
    Write-Msg 'Modules encore versionnes dans le depot CMS. Sync separee ignoree.' 'Yellow'
    exit 0
}

$modulesPath = Join-Path $ProjectRoot 'modules'
if (-not (Test-Path $modulesPath)) {
    New-Item -ItemType Directory -Path $modulesPath | Out-Null
}

$gitMeta = Join-Path $modulesPath '.git'
if (-not (Test-Path $gitMeta)) {
    Write-Msg ("Initialisation du depot modules dans {0}" -f $modulesPath)
    git -C $modulesPath init
    if ($LASTEXITCODE -ne 0) { throw 'git init modules a echoue' }
    git -C $modulesPath remote add origin $ModulesUrl
    if ($LASTEXITCODE -ne 0) { throw 'git remote add modules a echoue' }
}

if ((Split-Path $ProjectRoot -Leaf) -ne 'gdri-dev') {
    Write-Msg 'Sync selective reservee a gdri-dev.' 'Yellow'
    exit 0
}

$nodeScript = Join-Path $ProjectRoot 'backend\scripts\test-modules.js'
if (-not (Test-Path $nodeScript)) {
    throw 'Script introuvable: backend\scripts\test-modules.js'
}

Write-Msg 'Verification des modules (sans reecrire ceux deja installes)...' 'Cyan'
& node $nodeScript ensure "--root=$ProjectRoot"
if ($LASTEXITCODE -ne 0) { throw 'Verification des modules echouee.' }
Write-Msg 'Modules verifies.' 'Green'

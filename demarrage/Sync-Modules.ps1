#Requires -Version 5.1

<#
.SYNOPSIS
  Aligne le dossier modules/ du site sur le depot panormiq/gdri-modules.

.DESCRIPTION
  A lancer apres le pull du CMS.
  Si le depot CMS versionne encore modules/, la sync ne fait rien
  (c'est le cas de la production tant que master n'a pas bascule).
  Les fichiers ignores deja presents (uploads, audio) sont conserves.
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

Write-Msg ("Fetch modules origin/{0}..." -f $Branch) 'Cyan'
git -C $modulesPath fetch origin $Branch
if ($LASTEXITCODE -ne 0) { throw 'git fetch modules a echoue' }

Write-Msg ("Checkout modules {0}..." -f $Branch) 'Cyan'
git -C $modulesPath checkout -B $Branch ("origin/{0}" -f $Branch)
if ($LASTEXITCODE -ne 0) { throw 'git checkout modules a echoue' }

git -C $modulesPath log -1 --oneline
Write-Msg ("Modules a jour ({0})" -f $Branch) 'Green'

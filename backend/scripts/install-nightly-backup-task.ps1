# Enregistre la sauvegarde MongoDB dans le Planificateur de tâches Windows.
# Tous les jours à 00:00. Si le PC était éteint, la tâche part au prochain démarrage de session.

$ErrorActionPreference = 'Stop'

$node = (Get-Command node -ErrorAction Stop).Source
$scriptPath = Join-Path $PSScriptRoot 'backup-mongo-nightly.js'
$backend = Split-Path $PSScriptRoot -Parent
$taskName = 'GDRI-Sauvegarde-MongoDB'

if (-not (Test-Path $scriptPath)) {
  throw "Script introuvable : $scriptPath"
}

$action = New-ScheduledTaskAction -Execute $node -Argument "`"$scriptPath`"" -WorkingDirectory $backend
$trigger = New-ScheduledTaskTrigger -Daily -At '00:00'
$settings = New-ScheduledTaskSettingsSet `
  -StartWhenAvailable `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -MultipleInstances IgnoreNew `
  -ExecutionTimeLimit (New-TimeSpan -Hours 2)
$principal = New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" -LogonType Interactive -RunLevel Limited

Register-ScheduledTask `
  -TaskName $taskName `
  -Action $action `
  -Trigger $trigger `
  -Settings $settings `
  -Principal $principal `
  -Description 'Sauvegarde des bases MongoDB GDRI tous les soirs à minuit.' `
  -Force | Out-Null

Write-Output "Tâche planifiée enregistrée : $taskName"
Write-Output "Heure : tous les jours à 00:00"
Write-Output "Script : $scriptPath"
Get-ScheduledTaskInfo -TaskName $taskName | Select-Object TaskName, NextRunTime, LastTaskResult

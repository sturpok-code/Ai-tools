<#
.SYNOPSIS
Creates an MI Tools JSON snapshot using an approved signed-in Graph PowerShell session.
.DESCRIPTION
Read-only. Requires Microsoft.Graph.DeviceManagement and an existing delegated
DeviceManagementManagedDevices.Read.All session. The caller supplies an explicit test scope
of managed device IDs. IDs and names are sensitive. Store outputs privately. No Graph writes.
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory)][guid[]]$ManagedDeviceId,
    [Parameter(Mandatory)][string]$OutputPath
)
$ErrorActionPreference = 'Stop'
if ($ManagedDeviceId.Count -lt 1 -or $ManagedDeviceId.Count -gt 500) { throw 'Supply 1 to 500 approved managed device IDs.' }
if (Test-Path -LiteralPath $OutputPath) { throw 'Choose a new private export path.' }
Import-Module Microsoft.Graph.DeviceManagement
$context = Get-MgContext
if (-not $context -or $context.AuthType -ne 'Delegated' -or 'DeviceManagementManagedDevices.Read.All' -notin $context.Scopes) {
    throw 'An approved delegated read-only Graph session is required.'
}
$records = foreach ($deviceId in ($ManagedDeviceId | Select-Object -Unique)) {
    $device = Get-MgDeviceManagementManagedDevice -ManagedDeviceId $deviceId -Property 'deviceName,operatingSystem,osVersion,complianceState,lastSyncDateTime'
    if (-not $device.DeviceName -or -not $device.LastSyncDateTime) { throw 'Device record incomplete.' }
    [ordered]@{
        deviceName = $device.DeviceName
        operatingSystem = $device.OperatingSystem
        osVersion = $device.OsVersion
        complianceState = [string]$device.ComplianceState
        lastSyncDateTime = $device.LastSyncDateTime.UtcDateTime.ToString('o')
    }
}
$snapshot = [ordered]@{
    mode = 'intune'
    asOf = [DateTime]::UtcNow.ToString('yyyy-MM-dd')
    data = @($records)
}
$snapshot | ConvertTo-Json -Depth 6 | Out-File -LiteralPath $OutputPath -Encoding utf8 -NoClobber

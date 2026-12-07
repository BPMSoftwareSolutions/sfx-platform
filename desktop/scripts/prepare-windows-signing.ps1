[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$ModuleRoot,
    [switch]$VerifyOnly
)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$version = '0.5.8'
$ModuleRoot = [IO.Path]::GetFullPath($ModuleRoot)
$manifest = Join-Path $ModuleRoot "TrustedSigning/$version/TrustedSigning.psd1"
$env:PSModulePath = $ModuleRoot + [IO.Path]::PathSeparator + $env:PSModulePath

if (!$VerifyOnly) {
    if (!(Test-Path -LiteralPath $manifest)) {
        New-Item -ItemType Directory -Path $ModuleRoot -Force | Out-Null
        Save-Module -Name TrustedSigning -RequiredVersion $version -Repository PSGallery -Path $ModuleRoot -Force -ErrorAction Stop
    }
    # Probe autoload in a fresh, noninteractive copy of this shell, the one electron-builder signs through
    # (windows-signing.mjs windowsSigningShell). Importing the module only in this process would hide a
    # broken child-process path.
    & ([Diagnostics.Process]::GetCurrentProcess().MainModule.FileName) -NoProfile -NonInteractive -File $PSCommandPath -ModuleRoot $ModuleRoot -VerifyOnly
    if ($LASTEXITCODE -ne 0) { throw 'WINDOWS_SIGNING_MODULE_NOT_READY' }
    exit 0
}

$command = Get-Command Invoke-TrustedSigning -ErrorAction Stop
$expectedModule = Join-Path (Split-Path $manifest) 'TrustedSigning.psm1'
if ($command.Module.Version.ToString() -ne $version -or $command.Module.Path -ne $expectedModule) {
    throw "WINDOWS_SIGNING_MODULE_MISMATCH: expected TrustedSigning $version at $expectedModule; resolved $($command.Module.Version) at $($command.Module.Path)"
}
Write-Host "WINDOWS_SIGNING_READY: TrustedSigning $version; $($command.Module.Path)"

param([Parameter(ValueFromRemainingArguments=$true)][string[]]$rest)
$ErrorActionPreference = 'Stop'
if ($null -eq $rest) { $rest = @() }
$savedArgs = $env:SFX_DESKTOP_ARGV_B64
$savedElectron = $env:ELECTRON_RUN_AS_NODE
try {
    $runtime = $env:SFX_DESKTOP_NODE
    if (-not $runtime) {
        $command = Get-Command node -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($command) { $runtime = $command.Source }
    }
    if (-not $runtime) {
        $runtime = Join-Path $PSScriptRoot 'desktop\node_modules\electron\dist\electron.exe'
        if (-not (Test-Path -LiteralPath $runtime -PathType Leaf)) {
            [Console]::Error.WriteLine('sfx: Install Node 22.12 or newer, then run .\sfx desktop install and .\sfx desktop setup. You can also open the installed SideFX app from the Start menu.')
            exit 1
        }
        $env:ELECTRON_RUN_AS_NODE = '1'
    }
    $env:SFX_DESKTOP_ARGV_B64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes((ConvertTo-Json -InputObject @($rest) -Compress)))
    & $runtime (Join-Path $PSScriptRoot 'desktop\scripts\cli.mjs')
    $result = $LASTEXITCODE
} finally {
    $env:SFX_DESKTOP_ARGV_B64 = $savedArgs
    $env:ELECTRON_RUN_AS_NODE = $savedElectron
}
exit $result

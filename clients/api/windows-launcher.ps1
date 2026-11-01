[CmdletBinding(PositionalBinding=$false)]
param(
    [Parameter(ValueFromRemainingArguments=$true)][string[]]$rest,
    [Parameter(ValueFromPipeline=$true)][AllowEmptyString()][string]$PipelineText
)
# SFX_AUTH_WRAPPER
begin {
    $ErrorActionPreference = 'Stop'
    $pipelineInput = [Text.StringBuilder]::new()
    $pipelineCount = 0
    $hasPipeline = $MyInvocation.ExpectingInput
}
process {
    if ($hasPipeline) {
        if ($pipelineCount -gt 0) { [void]$pipelineInput.Append([Environment]::NewLine) }
        [void]$pipelineInput.Append($PipelineText)
        $pipelineCount++
    }
}
end {
    if ($null -eq $rest) { $rest = @() }
    # __DISPATCH__
    $savedArgs = $env:SFX_API_ARGV_B64
    $savedConfig = $env:SFX_API_CONFIG
    $savedOutputEncoding = $OutputEncoding
    try {
        if (-not $env:SFX_API_CONFIG) { $env:SFX_API_CONFIG = '__CONFIG__' }
        if ($rest[0] -in @('login', 'enroll')) {
            # Hidden password input needs the original terminal. These commands
            # have no capability input; retain their existing argv-only bridge.
            $env:SFX_API_ARGV_B64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes((ConvertTo-Json -InputObject @($rest) -Compress)))
            & '__NODE__' '__ENTRY__'
        } else {
            $standardInput = $null
            $readsInput = $rest -contains '--input=-'
            for ($i = 0; $i -lt $rest.Count - 1; $i++) {
                if ($rest[$i] -eq '--input' -and $rest[$i + 1] -eq '-') { $readsInput = $true }
            }
            if ($readsInput) {
                if ($hasPipeline -and $pipelineCount -gt 0) { $standardInput = $pipelineInput.ToString() }
                elseif ([Console]::IsInputRedirected) {
                    $reader = [IO.StreamReader]::new([Console]::OpenStandardInput(), [Text.UTF8Encoding]::new($false), $true, 4096, $true)
                    try { $standardInput = $reader.ReadToEnd() } finally { $reader.Dispose() }
                } else { throw 'INPUT_STDIN_REQUIRED: pipe text to --input -.' }
            }
            # UTF-8 stdin keeps JSON quotes and Unicode intact on PowerShell 5.1
            # without environment-variable or native-command-line payload limits.
            $env:SFX_API_ARGV_B64 = $null
            $OutputEncoding = [Text.UTF8Encoding]::new($false)
            $packet = ConvertTo-Json -InputObject @{ argv = @($rest); stdin = $standardInput } -Depth 4 -Compress
            $packet | & '__NODE__' '__ENTRY__' --argv-stdin
        }
        $result = $LASTEXITCODE
    } finally {
        $env:SFX_API_ARGV_B64 = $savedArgs
        $env:SFX_API_CONFIG = $savedConfig
        $OutputEncoding = $savedOutputEncoding
    }
    exit $result
}

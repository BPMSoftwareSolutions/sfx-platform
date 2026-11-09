$ErrorActionPreference='Stop'
node --test (Join-Path $PSScriptRoot 'packet.test.mjs')
exit $LASTEXITCODE

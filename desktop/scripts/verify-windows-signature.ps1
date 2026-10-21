param(
    [Parameter(Mandatory=$true)][string]$Path,
    [Parameter(Mandatory=$true)][string]$Publisher
)
$ErrorActionPreference = 'Stop'
$OutputEncoding = [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
# Node can inherit PowerShell 7 module paths while launching Windows PowerShell 5.
# This verification process needs only the modules shipped with its own runtime.
$env:PSModulePath = Join-Path $PSHOME 'Modules'
$file = Get-Item -LiteralPath $Path
$signature = Get-AuthenticodeSignature -LiteralPath $file.FullName
if ($signature.Status -ne 'Valid') {
    throw "WINDOWS_SIGNATURE_INVALID: $($file.Name): $($signature.Status)"
}
$actualPublisher = $signature.SignerCertificate.GetNameInfo(
    [System.Security.Cryptography.X509Certificates.X509NameType]::SimpleName, $false)
if ($actualPublisher -cne $Publisher) {
    throw "WINDOWS_SIGNATURE_PUBLISHER_MISMATCH: $($file.Name): $actualPublisher"
}
if (-not $signature.TimeStamperCertificate) {
    throw "WINDOWS_TIMESTAMP_REQUIRED: $($file.Name)"
}
[ordered]@{
    filename = $file.Name
    sha256 = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
    status = $signature.Status.ToString()
    publisher = $actualPublisher
    subject = $signature.SignerCertificate.Subject
    signerThumbprint = $signature.SignerCertificate.Thumbprint
    timestampThumbprint = $signature.TimeStamperCertificate.Thumbprint
} | ConvertTo-Json -Compress

param([switch]$Delivery)
$ErrorActionPreference = 'Stop'
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
    $testSecret = Read-Host 'Paste Paystack TEST secret (sk_test_ only)' -AsSecureString
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($testSecret)
    try {
        $qaArgs = @('scripts/qa-growth-isolated.mjs','--sandbox')
        if ($Delivery) {
            $binary = Get-ChildItem -Path (Join-Path $env:TEMP 'brilla-hook-*\cloudflared.exe') -File |
                Where-Object { (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash -eq '6957105acaf646bd45a85f651057bde93738a7124dc41d6324f8abfe530a7264' } |
                Select-Object -First 1
            if (-not $binary) { throw 'Verified cloudflared 2026.12.2 binary not found. Stop before checkout.' }
            $qaArgs += @('--delivery', $binary.FullName)
        }
        [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) | & node @qaArgs
        if ($LASTEXITCODE -ne 0) { throw 'Sandbox QA failed. Release remains blocked.' }
    } finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
        $testSecret.Dispose()
    }
} finally {
    Pop-Location
}

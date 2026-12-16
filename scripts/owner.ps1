$ErrorActionPreference = 'Stop'
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    $ownerEmail = Read-Host 'Owner email (local test address)'
    $ownerName = Read-Host 'Owner display name'
    $ownerSecurePassword = Read-Host 'Owner password (14–128 characters)' -AsSecureString
    $ownerPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($ownerSecurePassword)
    try {
        $ownerPlainPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ownerPointer)
        @{ email = $ownerEmail; name = $ownerName; password = $ownerPlainPassword } | ConvertTo-Json -Compress | docker compose --profile tools run --rm -T identity-tools npm run owner
        if ($LASTEXITCODE -ne 0) { throw 'Owner setup did not complete. Check existing setup and local email configuration.' }
    } finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ownerPointer)
        $ownerPlainPassword = $null
    }
} finally { Pop-Location }

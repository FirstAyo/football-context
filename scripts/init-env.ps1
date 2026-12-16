$ErrorActionPreference = 'Stop'
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
    if (Test-Path -LiteralPath '.env') {
        Write-Output 'Existing .env preserved. Validate it before starting Compose.'
        return
    }
    $bytes = New-Object byte[] 32
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    $password = ([BitConverter]::ToString($bytes)).Replace('-', '').ToLowerInvariant()
    $content = [IO.File]::ReadAllText((Join-Path (Get-Location) '.env.example')).Replace('POSTGRES_PASSWORD=', "POSTGRES_PASSWORD=$password")
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    $bootstrapPassword = ([BitConverter]::ToString($bytes)).Replace('-', '').ToLowerInvariant()
    $content = $content.Replace('POSTGRES_BOOTSTRAP_PASSWORD=', "POSTGRES_BOOTSTRAP_PASSWORD=$bootstrapPassword")
    $stream = [IO.File]::Open((Join-Path (Get-Location) '.env'), [IO.FileMode]::CreateNew)
    try {
        $encoded = [Text.Encoding]::UTF8.GetBytes($content)
        $stream.Write($encoded, 0, $encoded.Length)
    } finally { $stream.Dispose() }
    Write-Output 'Created .env with a random local-only password. No values printed.'
} finally { Pop-Location }

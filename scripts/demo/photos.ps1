$ErrorActionPreference = "Stop"
$dir = Join-Path $PSScriptRoot '../../.test-fixtures/local-demo'
[void][IO.Directory]::CreateDirectory($dir)
foreach ($photo in (Get-Content -Raw -Encoding UTF8 "$PSScriptRoot/photos.json" | ConvertFrom-Json)) {
  if ($photo.url -notmatch '^https://images\.unsplash\.com/(photo-[a-z0-9-]+)$') { throw "Invalid photo URL" }
  $target = Join-Path $dir ($Matches[1]+'.jpg')
  if (Test-Path -LiteralPath $target) { continue }
  curl.exe --silent --fail --max-time 18 --retry 1 -o "$target.part" ($photo.url+'?w=1280&q=80&fit=max&fm=jpg')
  if ($LASTEXITCODE -eq 0) { Move-Item -LiteralPath "$target.part" -Destination $target }
  else { Write-Warning "Unavailable: $($photo.source)" }
}
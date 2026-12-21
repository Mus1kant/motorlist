param([switch]$DatabaseOnly,[switch]$Stop)
$ErrorActionPreference="Stop"
Set-Location $PSScriptRoot
$bin="C:\Program Files\PostgreSQL\18\bin"
if($Stop){
 if(Test-Path .local/api.pid){
 $api=Get-Process -Id (Get-Content .local/api.pid) -ErrorAction SilentlyContinue
 if($api -and $api.Path -eq "$PSScriptRoot\garage.exe"){Stop-Process -Id $api.Id}
 }
 & "$bin\pg_ctl.exe" stop -D .local/db -m fast
 return
}
New-Item -Force -Type Directory .local | Out-Null
if(!(Test-Path .local/password)){
 $bytes=New-Object byte[] 32
 [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
 [BitConverter]::ToString($bytes).Replace('-','') | Set-Content .local/password -Encoding ascii
}
$env:PGPASSWORD=Get-Content .local/password
if(!(Test-Path .local/db/PG_VERSION)){
 & "$bin\initdb.exe" -D .local/db -U garage -A scram-sha-256 --pwfile=.local/password -E UTF8 --locale=C
 if($LASTEXITCODE){throw 'initdb failed'}
}
& "$bin\pg_ctl.exe" status -D .local/db
if($LASTEXITCODE){
 & "$bin\pg_ctl.exe" start -D .local/db -l .local/postgres.log -o "-p 55483 -h 127.0.0.1" -w
 if($LASTEXITCODE){throw 'pg_ctl failed'}
}
$env:DATABASE_URL="postgres://garage:$env:PGPASSWORD@127.0.0.1:55483/postgres?sslmode=disable"
$psqlargs=@('-h','127.0.0.1','-p','55483','-U','garage','-d','postgres','-X','-v','ON_ERROR_STOP=1')
$env:PGCLIENTENCODING="UTF8"
if((& "$bin\psql.exe" @psqlargs -Atc "SELECT to_regclass('registry.users')") -ne 'registry.users'){
 & "$bin\psql.exe" @psqlargs -f schema.sql
 if($LASTEXITCODE){throw 'schema failed'}
}
if($DatabaseOnly){return}
if(!(Test-Path dist/index.html)){
 pnpm.cmd install --frozen-lockfile
 if($LASTEXITCODE){throw 'install failed'}
 pnpm.cmd exec vite build
 if($LASTEXITCODE){throw 'build failed'}
}
if(!(Test-Path garage.exe)){
 go build -o garage.exe ./cmd/server
 if($LASTEXITCODE){throw 'go build failed'}
}
$proc=Start-Process -FilePath "$PSScriptRoot\garage.exe" -WindowStyle Hidden -RedirectStandardError .local/api.log -PassThru
$proc.Id | Set-Content .local/api.pid
Start-Sleep -Seconds 1
if($proc.HasExited){throw 'Check .local/api.log'}
Write-Host 'http://127.0.0.1:8086'

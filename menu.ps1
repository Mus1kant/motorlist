Set-Location $PSScriptRoot
$ErrorActionPreference='Stop'
if(!(Get-Command docker.exe -ErrorAction SilentlyContinue)){
 $env:Path+=";$env:ProgramFiles\Docker\Docker\resources\bin"
}
function Start-MotorlistCompose {
 if(!(Test-Path .env)){
  (Get-Content .env.example).Replace('POSTGRES_PASSWORD=', 'POSTGRES_PASSWORD=' + [guid]::NewGuid().ToString('N')) | Set-Content .env -Encoding ascii
 }
 docker compose up -d --build --wait
 if($LASTEXITCODE){throw 'Проверьте, что Docker Desktop запущен. Для диагностики выполните docker compose logs.'}
 $address=docker compose port app 8086
 if($LASTEXITCODE -or $address -notmatch ':(\d+)$'){throw 'Не удалось определить порт приложения'}
 $url="http://localhost:$($Matches[1])"
 foreach($attempt in 1..20){
  try{
   $response=Invoke-WebRequest -UseBasicParsing -Uri "$url/" -TimeoutSec 2
   if($response.StatusCode -eq 200){Start-Process $url;return}
  } catch { Start-Sleep -Seconds 1 }
 }
 throw 'Сервер не ответил. Проверьте docker compose logs app.'
}
while($true){
 if(![Console]::IsOutputRedirected){ Clear-Host }
 Write-Host "  МОТОРЛИСТ   /   Управление приложением" -ForegroundColor Cyan
 Write-Host @"

  1   Запустить и открыть в браузере
  2   Проверить состояние сервера и PostgreSQL
  3   Показать последние 20 записей в базе
  4   Выполнить тесты Go
  5   Открыть папку проекта
  6   Пересобрать и перезапустить
  7   Остановить приложение и базу
  8   Docker — запустить и открыть отдельный гараж
  9   Docker — остановить контейнеры, сохранив данные
  0   Закрыть меню, оставить приложение как есть

"@
 try {
  $choice=Read-Host "Выберите номер"
  if($null -eq $choice){return}
  switch($choice){
   '1' { & .\local.ps1; Start-Process 'http://127.0.0.1:8086' }
   '2' { & .\local.ps1 -Status }
   '3' { & .\local.ps1 -Database }
   '4' { go test -count=1 -v -cover ./backend }
   '5' { Invoke-Item $PSScriptRoot }
   '6' { & .\local.ps1 -Rebuild }
   '7' { & .\local.ps1 -Stop }
   '8' { Start-MotorlistCompose }
   '9' { docker compose stop }
   '0' { return }
  }
 } catch { Write-Host $_.Exception.Message -ForegroundColor Red }
 Read-Host "Нажмите Enter для возврата в меню"
}

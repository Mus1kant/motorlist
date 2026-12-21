Set-Location $PSScriptRoot
$ErrorActionPreference='Stop'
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
   '0' { return }
  }
 } catch { Write-Host $_.Exception.Message -ForegroundColor Red }
 Read-Host "Нажмите Enter для возврата в меню"
}

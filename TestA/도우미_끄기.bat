@echo off
chcp 65001 >nul
title 도우미 끄기
powershell -NoProfile -Command "$n=0; Get-CimInstance Win32_Process -Filter \"Name='powershell.exe'\" | Where-Object { $_.CommandLine -like '*osmu_helper.ps1*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force; $n++ }; if ($n) { Write-Host ('도우미 ' + $n + '개를 껐어요.') } else { Write-Host '켜져 있는 도우미가 없어요.' }"
pause

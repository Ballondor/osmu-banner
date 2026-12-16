@echo off
chcp 65001 >nul
title 대시보드 웹에 올리기 (osmu-banner.web.app)
cd /d "%~dp0"
where firebase.cmd >nul 2>nul
if errorlevel 1 (
  echo firebase 도구가 아직 없어요. 웹_올리기_안내.txt 의 [처음 한 번] 을 먼저 해 주세요.
  pause
  exit /b 1
)
echo public\index.html 을 https://osmu-banner.web.app 에 올려요...
call firebase.cmd deploy --only hosting --project osmu-banner
echo.
echo 끝났어요. 위에 "Deploy complete!" 가 보이면 성공이에요.
pause

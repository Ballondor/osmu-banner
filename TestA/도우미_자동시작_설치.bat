@echo off
chcp 65001 >nul
title 도우미 자동 켜기 설치
cd /d "%~dp0"
if not exist "%~dp0osmu_helper_hidden.vbs" (
  echo osmu_helper_hidden.vbs 가 이 폴더에 없어요. TestA 폴더에서 실행해 주세요.
  pause
  exit /b 1
)
reg add "HKCU\Software\Classes\osmu-helper" /ve /d "URL:OSMU Helper" /f >nul
reg add "HKCU\Software\Classes\osmu-helper" /v "URL Protocol" /d "" /f >nul
reg add "HKCU\Software\Classes\osmu-helper\shell\open\command" /ve /d "wscript.exe \"%~dp0osmu_helper_hidden.vbs\" \"%%1\"" /f >nul
if errorlevel 1 (
  echo 설치하지 못했어요. 이 창을 사진 찍어 보내 주세요.
  pause
  exit /b 1
)
echo.
echo 설치했어요. 이제 웹 대시보드의 [도우미 켜기] 버튼으로 도우미를 화면에 안 보이게 켤 수 있어요.
echo (이 PC, 지금 로그인한 사용자에게만 등록돼요. 관리자 권한은 쓰지 않아요.)
echo.
echo 등록된 내용:
reg query "HKCU\Software\Classes\osmu-helper\shell\open\command" /ve
pause

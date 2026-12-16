@echo off
chcp 65001 >nul
title 도우미 자동 켜기 지우기
reg delete "HKCU\Software\Classes\osmu-helper" /f >nul 2>nul
echo 자동 켜기 등록을 지웠어요. 도우미는 예전처럼 osmu_helper_start.bat 로 켤 수 있어요.
pause

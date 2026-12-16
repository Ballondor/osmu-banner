@echo off
chcp 65001 >nul
title 배너 자동화 도우미 v2.2
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0osmu_helper.ps1"
pause

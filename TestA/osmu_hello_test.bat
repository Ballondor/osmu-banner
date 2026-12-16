@echo off
chcp 65001 >nul
setlocal
set "JSX=%~dp0osmu_hello.jsx"
set "PSEXE="
for /d %%D in ("C:\Program Files\Adobe\Adobe Photoshop*") do if exist "%%D\Photoshop.exe" set "PSEXE=%%D\Photoshop.exe"
if not defined PSEXE goto nops
echo 찾은 포토샵: %PSEXE%
powershell -NoProfile -ExecutionPolicy Bypass -Command "Write-Output ('PowerShell OK ' + (Get-Date))" > "%~dp0osmu_hello_powershell.txt" 2>&1
start "" "%PSEXE%" "%JSX%"
echo.
echo 포토샵에 시험 스크립트를 보냈어요.
echo 포토샵에 "도우미 시험 성공" 창이 뜨는지 봐 주세요. (포토샵이 꺼져 있었으면 켜지는 데 시간이 걸려요)
echo.
pause
exit /b 0
:nops
echo 포토샵 실행 파일을 못 찾았어요. C:\Program Files\Adobe 안에 Adobe Photoshop 폴더가 있는지 알려 주세요.
pause
exit /b 1

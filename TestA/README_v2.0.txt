배너 자동화 v2.0 (웹 대시보드 + PC 도우미)  · 2026-12-15

[이 폴더에 든 것]
  osmu_helper.ps1, osmu_helper_start.bat  → 도우미 v2.0 (TestA에 덮어쓰기)
  osmu_auto.jsx, resize_from_pc_v1.0.jsx  → v1.0과 같음 (바꾼 것 없음)
  b_dashboard.html                        → 대시보드 v2.0 (TestA에서 파일로 열어도 예전처럼 동작)
  web\                                    → Firebase Hosting에 올릴 폴더 (web\public\index.html = 대시보드 v2.0)

[처음 한 번]
  1) TestA의 기존 도우미 창을 닫고, 이 폴더의 osmu_helper.ps1 / osmu_helper_start.bat / b_dashboard.html 을 TestA에 덮어써요.
  2) 기존 기획전 입력 옮기기: TestA\b_dashboard.html(파일)로 열어 [기획전 파일로 저장] → 웹 주소에서 [파일에서 불러오기].
  3) 배포: 명령 프롬프트에서
       cd (이 폴더)\web
       firebase.cmd deploy --only hosting
     끝나면 https://osmu-banner.web.app 에서 열려요.

[매일 쓰기]
  1) TestA\osmu_helper_start.bat 켜기 (검은 창은 열어 둠)
  2) Chrome이나 Edge에서 https://osmu-banner.web.app 열기 (Photoshop이 있는 이 PC에서)
  3) 처음 한 번 "로컬 네트워크 접근" 창이 뜨면 [허용]
  4) 상태 칸이 "도우미 켜짐 · 웹 연결"이면 1단계/2단계 실행 버튼을 쓰면 돼요.
     연결이 안 되면 상태 칸의 [연결 테스트]를 눌러 이유를 확인해요.

[보안]
  도우미는 이 PC(localhost:47615)에서만 받고, osmu-banner.web.app / osmu-banner.firebaseapp.com 에서 온 요청만 처리해요.
  결과 이미지는 클라우드에 올라가지 않아요. 결과 보기는 variations\osmu_review_data.js 목록에 있는 이미지만 보내요.

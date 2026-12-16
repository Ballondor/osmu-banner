배너 자동화 v2.1 (처음부터 진행하는 흐름으로 정리) · 2026-12-16

[바뀐 점]
  - 대시보드 순서를 실제 작업 순서로 바꿨어요:
      + 새 기획전 시작 → 1 이름·사이즈 → 2 대표 정하기 → 3 대표 PSD 넣기 → 4 1단계 미리보기
      → 5 검수(OK) → 6 2단계 최종 → 7 결과 받기
  - 맨 위에 "PC 도우미 연결" 칸을 항상 보여 줘요. [연결 테스트] 버튼은 늘 그 칸 오른쪽에 있어요.
  - 3번에서 TestA 폴더의 PSD를 크기로 찾아 "찾음 / 아직 없음"을 보여 줘요. [TestA 폴더 열기] 버튼도 있어요.
  - 만들 배너가 없는 대표(예: Mall_M 980×950)는 "같은 묶음에 다른 사이즈가 없어서"라고 이유를 적어 줘요.
  - 6번에 "대표 배너도 최종 파일로 같이 저장" 체크를 만들고, 누르기 전에 "OK 4종 + 대표 3종 = 최종 7종"처럼 개수를 보여 줘요.
  - report.txt가 대표마다 덮어써지던 것을, 이번 실행의 대표 전부를 한 파일에 모아 쓰게 고쳤어요 (osmu_auto.jsx v1.1).
    7번에서 리포트를 바로 볼 수 있어요.
  - 새 기획전에는 다른 기획전 결과 그림이 섞여 들어오지 않아요 (기획전 이름으로 시작하는 파일만 씀).

[이 폴더에 든 것]
  osmu_helper.ps1, osmu_helper_start.bat → 도우미 v2.1 (TestA에 덮어쓰기)
  osmu_auto.jsx                         → v1.1 (TestA에 덮어쓰기)
  resize_from_pc_v1.0.jsx               → 바꾼 것 없음
  b_dashboard.html                      → 대시보드 v2.1
  web\public\index.html                 → 웹에 올릴 대시보드 (b_dashboard.html과 같음)

[회사 PC (Photoshop 있는 PC)]
  1) 켜져 있는 도우미 검은 창을 닫아요.
  2) 이 폴더의 osmu_helper.ps1 / osmu_helper_start.bat / osmu_auto.jsx / b_dashboard.html 을 TestA에 덮어써요.
  3) osmu_helper_start.bat 을 다시 켜요. 창 제목과 첫 줄이 v2.1 이면 성공이에요.

[노트북 (웹 배포)]
  1) 이 폴더의 web\public\index.html 을 노트북 C:\Users\shuju\OneDrive\Desktop\web\public\index.html 에 덮어써요.
  2) 명령 프롬프트에서
       cd C:\Users\shuju\OneDrive\Desktop\web
       firebase.cmd deploy --only hosting
  3) 회사 PC 브라우저에서 https://osmu-banner.web.app 을 열고 Ctrl+F5 (새로고침).
     제목이 "배너 사이즈 자동 만들기"로 바뀌었으면 성공이에요.

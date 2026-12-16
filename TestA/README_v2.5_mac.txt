배너 자동화 v2.5-mac · 2026-12-16  (Mac에서도 웹 대시보드로 돌리기)

Windows 도우미(osmu_helper.ps1)와 똑같은 일을 하는 Mac용 도우미예요.
웹 대시보드(https://osmu-banner.web.app)는 그대로 쓰고, 고칠 것도 없어요.

[이 폴더에 든 것]
  osmu_helper_mac.py               → Mac 도우미 (macOS 기본 python3 로 돌아요)
  도우미_자동시작_설치_mac.command  → [도우미 켜기] 버튼이 Mac에서 되게 등록 (처음 한 번)
  도우미_켜기_mac.command           → 터미널 창을 열어 두는 방식으로 켜기 (확인용)
  도우미_끄기_mac.command           → 웹이 안 될 때 끄기
  도우미_자동시작_지우기_mac.command → 등록 지우기
  osmu_auto.jsx, resize_from_pc_v1.0.jsx, osmu_config.txt → Windows와 같이 써요

[처음 한 번만]
  1) 포토샵을 설치해요. (/Applications/Adobe Photoshop 20xx)
  2) TestA 의 "도우미_자동시작_설치_mac.command" 를 더블클릭해요.
     - python3 가 없다고 나오면 뜨는 창에서 [설치] (명령어 라인 도구) 후 다시 더블클릭.
     - "확인되지 않은 개발자" 경고가 뜨면: 파일을 오른쪽 클릭 → [열기].
     - TestA 안에 "OSMU Helper.app" 이 생기고, osmu-helper:// 주소가 이 Mac 에 등록돼요.
     - TestA 폴더를 옮기면 다시 한 번 실행해요.

[매일 쓰기]
  1) Chrome 에서 https://osmu-banner.web.app 을 열어요.
  2) 맨 위 [도우미 켜기] 를 눌러요.
     - 처음엔 "OSMU Helper 을(를) 여시겠어요?" → "항상 허용" 체크 후 [열기].
     - 처음엔 "로컬 네트워크 접근" 도 물어요 → [허용].
  3) "PC 도우미 연결됨" 이 되면 끝. 창은 안 떠요.
  4) 처음 1단계를 돌릴 때 macOS 가 물어보는 것들은 모두 [허용]:
     - "OSMU Helper"(또는 python3)가 데스크탑·다운로드·iCloud Drive 폴더에 접근
     - "Adobe Photoshop"을 제어 (자동화)
     실수로 [허용 안 함]을 눌렀으면: 시스템 설정 → 개인정보 보호 및 보안 → 자동화 / 파일 및 폴더 에서 켜 주세요.

[확인용으로 창을 띄워 켜기]
  "도우미_켜기_mac.command" 더블클릭. 터미널 창에 대표 PSD 폴더·포토샵 위치가 보여요.
  창을 닫거나 Ctrl+C 하면 꺼져요.

[대표 PSD 폴더]
  osmu_config.txt 의 psd_dir= 줄을 Windows와 같이 써요. 여러 줄이면 이 Mac 에 실제로 있는 첫 폴더를 써요.
  Mac 경로 예: psd_dir=/Users/이름/Library/Mobile Documents/com~apple~CloudDocs/Desktop/형준/PSD_TEST

[기록]
  창 없이 켠 도우미의 기록은 TestA/variations/osmu_helper_log.txt 에 남아요.

[알아 두세요]
  - 대시보드 화면의 안내 글(.bat, TestA 폴더 등)은 Windows 기준 그대로예요. Mac 에서는 위 .command 파일을 쓰면 돼요.
  - Windows 도우미와 같은 포트(47615)를 써요. 한 컴퓨터에서 하나만 켜져요.

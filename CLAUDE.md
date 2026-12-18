# 배너 자동화 (osmu-banner)

## PC를 옮겨 이어서 작업할 때

사용자가 "나 회사PC야"라고 하면 아래 "회사 PC에서 할 일"을 순서대로 다시 알려 준다.
먼저 확인할 수 있는 것(현재 브랜치와 최신 여부, 도우미 버전, `TestA/master` 안의 폴더)은 직접 확인하고, 이미 끝난 항목은 끝났다고 표시한다.
Pull, 도우미 재시작, 배포는 사용자가 하라고 할 때만 한다.

### 회사 PC에서 할 일 (2026-12-17 노트북 작업 기준)

1. SourceTree에서 `seori_dev`를 Pull한다.
2. 도우미를 껐다가 다시 켜고, 대시보드에 `v2.5`로 나오는지 확인한다.
   - [도우미 켜기]를 눌렀을 때 예전 버전이 켜지면, 이 저장소의 `TestA/도우미_자동시작_설치.bat`을 한 번 실행한다.
3. 노트북에서 가져온 `NewProm261217` 폴더(대표 PSD)를 `TestA/master` 안에 넣는다.
4. https://osmu-banner.web.app 의 기획전 관리 → [파일에서 불러오기]로 `osmu_dashboard_backup.json`을 불러온다.
5. 최종 이미지도 가져왔으면 `TestA/variations/export/NewProm261217`에 넣는다.
6. `NewProm261217`에서 [1단계 실행]을 눌러 이 PC에 미리보기를 다시 만든다.

### 남은 일

- 웹사이트와 저장소 모두 v2.6.3이다 (2026-12-18 회사 PC에서 배포). 만들 배너가 없는 대표도 1단계에서 원본 미리보기를 만든다 (osmu_auto.jsx v1.3). 회사 PC 사이트에서 NewPromo_2로 실제 실행해 980x950 대표 원본 미리보기가 만들어지는 것을 확인했다.

## 알아 둘 것

- PSD(`*.psd`)는 GitHub에 올리지 않는다. PC 사이에는 직접 복사한다.
- 기획전 목록과 OK 기록은 브라우저마다 따로 저장된다. 옮길 때는 기획전 관리의 파일 저장·불러오기를 쓴다.
- `TestA/b_dashboard.html`과 `TestA/web/public/index.html`은 항상 같은 내용이어야 한다.
- `resize_from_pc_v1.0.jsx`의 사본이 대시보드 안 `const JSX=` 줄에도 들어 있다. 스크립트를 고치면 함께 고친다.
- 로컬(`http://localhost:5000`)에서 쓸 때는 환경 변수 `OSMU_EXTRA_ORIGIN=http://localhost:5000`을 넣고 도우미를 켠다.

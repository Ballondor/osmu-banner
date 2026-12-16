#!/bin/bash
# 웹 대시보드의 [도우미 켜기] 버튼(osmu-helper:// 주소)이 이 Mac 에서 도우미를 창 없이 켜게 해요.
# TestA 폴더 안에 "OSMU Helper.app" 을 만들고 이 Mac 에 등록해요. 관리자 권한은 쓰지 않아요.
# TestA 폴더를 다른 곳으로 옮기면 다시 한 번 실행해요.
set -e
cd "$(dirname "$0")"
D="$(pwd)"
APP="$D/OSMU Helper.app"
if [ ! -f "$D/osmu_helper_mac.py" ]; then echo "osmu_helper_mac.py 가 이 폴더에 없어요. TestA 폴더에서 실행해 주세요."; read -n 1 -s; exit 1; fi
if ! /usr/bin/python3 -c 'import sys' >/dev/null 2>&1; then
  echo "python3 가 아직 없어요. 뜨는 창에서 [설치]를 눌러 '명령어 라인 도구'를 설치한 뒤 이 파일을 다시 실행해 주세요."
  xcode-select --install 2>/dev/null || true
  read -n 1 -s; exit 1
fi
TMP="$(mktemp -d)"
cat > "$TMP/helper.applescript" <<'AS'
on run
	startHelper()
end run
on open location theURL
	startHelper()
end open location
on startHelper()
	set appPath to POSIX path of (path to me)
	do shell script "d=$(dirname " & quoted form of appPath & "); cd \"$d\" && /usr/bin/python3 osmu_helper_mac.py --quiet > /dev/null 2>&1 &"
end startHelper
AS
rm -rf "$APP"
osacompile -o "$APP" "$TMP/helper.applescript"
PL="$APP/Contents/Info.plist"
/usr/libexec/PlistBuddy -c "Set :CFBundleIdentifier com.osmu.helper" "$PL" 2>/dev/null || /usr/libexec/PlistBuddy -c "Add :CFBundleIdentifier string com.osmu.helper" "$PL"
/usr/libexec/PlistBuddy -c "Add :LSUIElement bool true" "$PL" 2>/dev/null || true
/usr/libexec/PlistBuddy -c "Delete :CFBundleURLTypes" "$PL" 2>/dev/null || true
/usr/libexec/PlistBuddy -c "Add :CFBundleURLTypes array" \
  -c "Add :CFBundleURLTypes:0 dict" \
  -c "Add :CFBundleURLTypes:0:CFBundleURLName string 'OSMU Helper'" \
  -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes array" \
  -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes:0 string osmu-helper" "$PL"
codesign --force --deep -s - "$APP" >/dev/null 2>&1 || true
/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$APP"
rm -rf "$TMP"
echo
echo "설치했어요. 이제 웹 대시보드의 [도우미 켜기] 버튼으로 도우미를 화면에 안 보이게 켤 수 있어요."
echo "  앱 위치: $APP"
echo "  처음 켤 때 macOS 가 폴더 접근, 포토샵 제어를 물으면 [허용]을 눌러 주세요."
echo
read -n 1 -s -r -p "아무 키나 누르면 닫혀요"

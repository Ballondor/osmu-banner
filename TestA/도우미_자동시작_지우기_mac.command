#!/bin/bash
# [도우미 켜기] 버튼용 "OSMU Helper.app" 등록을 지워요.
cd "$(dirname "$0")"
APP="$(pwd)/OSMU Helper.app"
if [ -d "$APP" ]; then
  /System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -u "$APP" 2>/dev/null || true
  rm -rf "$APP"
  echo "지웠어요."
else
  echo "설치된 앱이 없어요."
fi
sleep 2

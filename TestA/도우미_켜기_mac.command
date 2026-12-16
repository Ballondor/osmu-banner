#!/bin/bash
# 배너 자동화 도우미 (Mac) - 이 창을 열어 두는 방식. 창을 닫거나 Ctrl+C 하면 꺼져요.
cd "$(dirname "$0")"
printf '\033]0;배너 자동화 도우미 v2.6-mac\007'
/usr/bin/python3 osmu_helper_mac.py
echo
read -n 1 -s -r -p "아무 키나 누르면 닫혀요"

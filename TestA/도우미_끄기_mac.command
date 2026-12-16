#!/bin/bash
# 켜져 있는 Mac 도우미를 모두 꺼요 (웹 [도우미 끄기]가 안 될 때)
if pkill -f "osmu_helper_mac.py"; then echo "도우미를 껐어요."; else echo "켜져 있는 도우미가 없어요."; fi
sleep 2

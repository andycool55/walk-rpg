#!/bin/bash
# 雲端 Mac 用：bash test/simulator.sh <App.app 路徑> <輸出資料夾>
# 每個指令都有時間上限，模擬器卡住時會說明卡在哪裡，不會一直等
set -uo pipefail
APP=$1; OUT=$2; ID=io.github.andycool55.walkrpg; HERE=$(cd "$(dirname "$0")" && pwd); mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
say() { echo "[$(date +%T)] $*"; }
limit() { local s=$1; shift; perl -e 'alarm shift; exec @ARGV or die' "$s" "$@"; }
try() { say "${*:2}"; limit "$@" </dev/null || { say "失敗或逾時（$1 秒）"; return 1; }; }
shot() { limit 120 xcrun simctl io "$DEV" screenshot "$OUT/$1.png" </dev/null 2>&1 | tail -2; ls -la "$OUT/$1.png" || say "截圖失敗：$1"; }
# 每個 iOS 版本挑一台 iPhone，新版優先；新版的模擬器卡住時換舊版
DEVS=$(limit 120 xcrun simctl list devices available -j | python3 -c "
import json,sys
v=json.load(sys.stdin)['devices']
for k in sorted((k for k in v if 'iOS' in k),reverse=True):
    d=[x for x in v[k] if x['name'].startswith('iPhone')]; d=[x for x in d if x['name']=='iPhone 17'] or d
    if d: print(d[0]['udid']); print(k,d[0]['name'],file=sys.stderr)")
prepare() { # 開機、安裝、允許定位
  limit 60 xcrun simctl boot "$1"; try 420 xcrun simctl bootstatus "$1" -b && try 240 xcrun simctl install "$1" "$APP" || return 1
  for _ in 1 2; do try 120 xcrun simctl privacy "$1" grant location "$ID" && return 0; done; return 1
}
DEV=""; for D in $DEVS; do if prepare "$D"; then DEV=$D; break; fi; limit 60 xcrun simctl shutdown "$D"; done
[ -n "$DEV" ] || { say "沒有能用的模擬 iPhone"; exit 1; }
# 從台北市區的公開地點往北走，每秒 1.4 公尺
say 模擬定位; xcrun simctl location "$DEV" start --speed=1.4 --interval=1 25.0408,121.5215 25.0450,121.5215 </dev/null >"$OUT/location.log" 2>&1 &
FAILED=0
for PHASE in play restore; do
  LOG="$OUT/$PHASE.log"; : > "$LOG"; limit 30 xcrun simctl terminate "$DEV" "$ID" >/dev/null 2>&1; say "執行 $PHASE"
  SIMCTL_CHILD_WALK_TEST_JS=$(sed "s/__PHASE__/$PHASE/" "$HERE/simulator.js") perl -e 'alarm 380; exec @ARGV' xcrun simctl launch --console "$DEV" "$ID" </dev/null > "$LOG" 2>&1 &
  PID=$!; SHOTS=""; END=$((SECONDS + 360))
  while [ $SECONDS -lt $END ]; do
    for S in $(grep -ao 'WALKTEST SHOT [a-z]*' "$LOG" | awk '{print $3}'); do case " $SHOTS " in *" $S "*) ;; *) shot "$S"; SHOTS="$SHOTS $S";; esac; done
    grep -aqE 'WALKTEST (DONE|FAIL 測試中斷)' "$LOG" && break; sleep 1
  done
  grep -aq 'WALKTEST DONE' "$LOG" || shot "stuck-$PHASE"
  kill $PID 2>/dev/null; say "== $PHASE"; grep -a 'WALKTEST' "$LOG"
  if ! grep -aq 'WALKTEST DONE' "$LOG" || grep -aq 'WALKTEST FAIL' "$LOG"; then FAILED=1; say "-- 完整記錄"; tail -c 6000 "$LOG"; fi
done
exit $FAILED

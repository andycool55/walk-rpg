#!/bin/bash
# 雲端 Mac 用：bash test/simulator.sh <App.app 路徑> <輸出資料夾>
set -euo pipefail
APP=$1; OUT=$2; ID=io.github.andycool55.walkrpg; HERE=$(cd "$(dirname "$0")" && pwd); mkdir -p "$OUT"
DEV=$(xcrun simctl list devices available -j | python3 -c "
import json,sys
d=[(k,x) for k,v in json.load(sys.stdin)['devices'].items() if 'iOS' in k for x in v if x['name'].startswith('iPhone')]
d=[q for q in d if q[1]['name']=='iPhone 17'] or d
print(sorted(d,key=lambda q:q[0])[-1][1]['udid'])")
xcrun simctl list devices | grep "$DEV"
xcrun simctl boot "$DEV" || true; xcrun simctl bootstatus "$DEV" -b >/dev/null
xcrun simctl install "$DEV" "$APP"; xcrun simctl privacy "$DEV" grant location "$ID"
# 從台北市區的公開地點往北走，每秒 1.4 公尺
xcrun simctl location "$DEV" start --speed=1.4 --interval=1 25.0408,121.5215 25.0450,121.5215
FAILED=0
for PHASE in play restore; do
  LOG="$OUT/$PHASE.log"; : > "$LOG"; xcrun simctl terminate "$DEV" "$ID" 2>/dev/null || true
  SIMCTL_CHILD_WALK_TEST_JS=$(sed "s/__PHASE__/$PHASE/" "$HERE/simulator.js") xcrun simctl launch --console-pty "$DEV" "$ID" > "$LOG" 2>&1 &
  PID=$!; SHOTS=""
  for _ in $(seq 1 240); do
    for S in $(grep -ao 'WALKTEST SHOT [a-z]*' "$LOG" | awk '{print $3}' || true); do case " $SHOTS " in *" $S "*) ;; *) xcrun simctl io "$DEV" screenshot "$OUT/$S.png" >/dev/null 2>&1 || true; SHOTS="$SHOTS $S";; esac; done
    grep -aqE 'WALKTEST (DONE|FAIL 測試中斷)' "$LOG" && break; sleep 1
  done
  kill $PID 2>/dev/null || true
  echo "== $PHASE"; grep -a 'WALKTEST' "$LOG" || true
  if ! grep -aq 'WALKTEST DONE' "$LOG" || grep -aq 'WALKTEST FAIL' "$LOG"; then FAILED=1; echo "-- 完整記錄"; tail -c 6000 "$LOG"; fi
done
exit $FAILED

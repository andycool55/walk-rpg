#!/bin/bash
# 雲端 Mac 用：bash test/simulator.sh <App.app 路徑> <輸出資料夾>
# 每個指令都有時間上限，模擬器卡住時會說明卡在哪裡，不會一直等
set -uo pipefail
APP=$1; OUT=$2; ID=io.github.andycool55.walkrpg; HERE=$(cd "$(dirname "$0")" && pwd); mkdir -p "$OUT"
say() { echo "[$(date +%T)] $*"; }
limit() { local s=$1; shift; perl -e 'alarm shift; exec @ARGV or die' "$s" "$@"; }
must() { say "$2"; limit "$@" </dev/null || { say "失敗或逾時（$1 秒）：${*:2}"; exit 1; }; }
DEV=$(limit 120 xcrun simctl list devices available -j | python3 -c "
import json,sys
d=[(k,x) for k,v in json.load(sys.stdin)['devices'].items() if 'iOS' in k for x in v if x['name'].startswith('iPhone')]
d=[q for q in d if q[1]['name']=='iPhone 17'] or d
q=sorted(d,key=lambda q:q[0])[-1]; print(q[1]['udid']); print(q[0],q[1]['name'],file=sys.stderr)")
[ -n "$DEV" ] || { say "找不到模擬 iPhone"; exit 1; }
say 開機; limit 60 xcrun simctl boot "$DEV"; must 420 xcrun simctl bootstatus "$DEV" -b
must 120 xcrun simctl install "$DEV" "$APP"; must 60 xcrun simctl privacy "$DEV" grant location "$ID"
# 從台北市區的公開地點往北走，每秒 1.4 公尺
say 模擬定位; xcrun simctl location "$DEV" start --speed=1.4 --interval=1 25.0408,121.5215 25.0450,121.5215 </dev/null >"$OUT/location.log" 2>&1 &
FAILED=0
for PHASE in play restore; do
  LOG="$OUT/$PHASE.log"; : > "$LOG"; limit 30 xcrun simctl terminate "$DEV" "$ID" >/dev/null 2>&1; say "執行 $PHASE"
  SIMCTL_CHILD_WALK_TEST_JS=$(sed "s/__PHASE__/$PHASE/" "$HERE/simulator.js") perl -e 'alarm 260; exec @ARGV' xcrun simctl launch --console "$DEV" "$ID" </dev/null > "$LOG" 2>&1 &
  PID=$!; SHOTS=""; END=$((SECONDS + 240))
  while [ $SECONDS -lt $END ]; do
    for S in $(grep -ao 'WALKTEST SHOT [a-z]*' "$LOG" | awk '{print $3}'); do case " $SHOTS " in *" $S "*) ;; *) limit 30 xcrun simctl io "$DEV" screenshot "$OUT/$S.png" >/dev/null 2>&1; SHOTS="$SHOTS $S";; esac; done
    grep -aqE 'WALKTEST (DONE|FAIL 測試中斷)' "$LOG" && break; sleep 1
  done
  grep -aq 'WALKTEST DONE' "$LOG" || limit 30 xcrun simctl io "$DEV" screenshot "$OUT/stuck-$PHASE.png" >/dev/null 2>&1
  kill $PID 2>/dev/null; say "== $PHASE"; grep -a 'WALKTEST' "$LOG"
  if ! grep -aq 'WALKTEST DONE' "$LOG" || grep -aq 'WALKTEST FAIL' "$LOG"; then FAILED=1; say "-- 完整記錄"; tail -c 6000 "$LOG"; fi
done
exit $FAILED

#!/bin/sh
# sechan-study 진도·오답·메모 읽기/쓰기 도우미 (Supabase board_state, id='study')
#
#   ./scripts/study.sh get                → data + updated_at (JSON)
#   ./scripts/study.sh data               → data만 보기 좋게 (JSON)
#   ./scripts/study.sh put FILE.json      → FILE.json(data 객체)을 그대로 저장
#   ./scripts/study.sh memo "TEXT"        → 클피(who=clpi) 메모 추가
#   ./scripts/study.sh reply             → stdin에서 읽어 클피 메모로 추가
#   ./scripts/study.sh progress           → 단원별 진도 요약(텍스트)
#   ./scripts/study.sh wrong              → 오답노트 요약(텍스트)
#
# 접속 정보는 저장소에 올리지 않는 sechan-study/.supabase.json 에서 읽습니다.
set -e
DIR=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
CFG="$DIR/.supabase.json"
[ -f "$CFG" ] || { echo '{"error":"missing .supabase.json"}'; exit 1; }

URL=$(python3 -c "import json,sys;print(json.load(open(sys.argv[1]))['url'])" "$CFG")
KEY=$(python3 -c "import json,sys;print(json.load(open(sys.argv[1]))['publishable_key'])" "$CFG")
ROW=$(python3 -c "import json,sys;print(json.load(open(sys.argv[1])).get('row_id','study'))" "$CFG")

H1="apikey: $KEY"
H2="Authorization: Bearer $KEY"

get_raw() {
  curl -s "$URL/rest/v1/board_state?id=eq.$ROW&select=data,updated_at" -H "$H1" -H "$H2"
}

case "$1" in
  get)
    get_raw
    ;;
  data)
    get_raw | python3 -c "import json,sys; rows=json.load(sys.stdin); print(json.dumps(rows[0]['data'] if rows else {}, ensure_ascii=False, indent=2))"
    ;;
  put)
    SRC="$2"
    [ -f "$SRC" ] || { echo '{"error":"usage: study.sh put FILE.json"}'; exit 1; }
    BODY=$(python3 - "$SRC" "$ROW" <<'PY'
import json, sys, datetime
data = json.load(open(sys.argv[1]))
if not isinstance(data, dict):
    raise SystemExit('{"error":"data must be a JSON object"}')
now = datetime.datetime.now(datetime.timezone.utc).isoformat().replace('+00:00', 'Z')
data['savedAt'] = now
print(json.dumps({"id": sys.argv[2], "data": data, "updated_at": now}, ensure_ascii=False))
PY
)
    curl -s -o /dev/null -w '{"status":%{http_code}}\n' -X POST "$URL/rest/v1/board_state" \
      -H "$H1" -H "$H2" -H "Content-Type: application/json" \
      -H "Prefer: resolution=merge-duplicates,return=minimal" \
      --data-binary "$BODY"
    ;;
  memo|reply)
    TEXT="$2"
    if [ "$1" = "reply" ] || [ -z "$TEXT" ]; then TEXT=$(cat); fi
    [ -n "$TEXT" ] || { echo '{"error":"empty memo"}'; exit 1; }
    get_raw | python3 - "$TEXT" "$ROW" <<'PY' > "$DIR/scripts/.memo_body.json"
import json, sys, datetime
rows = json.load(sys.stdin)
data = (rows[0]['data'] if rows else {}) or {}
memo = data.get('memo') or []
now = datetime.datetime.now(datetime.timezone.utc).isoformat().replace('+00:00', 'Z')
memo.append({"who": "clpi", "text": sys.argv[1], "at": now})
data['memo'] = memo[-400:]
data['savedAt'] = now
print(json.dumps({"id": sys.argv[2], "data": data, "updated_at": now}, ensure_ascii=False))
PY
    curl -s -o /dev/null -w '{"status":%{http_code}}\n' -X POST "$URL/rest/v1/board_state" \
      -H "$H1" -H "$H2" -H "Content-Type: application/json" \
      -H "Prefer: resolution=merge-duplicates,return=minimal" \
      --data-binary @"$DIR/scripts/.memo_body.json"
    rm -f "$DIR/scripts/.memo_body.json"
    ;;
  progress)
    get_raw | python3 -c "
import json,sys
rows=json.load(sys.stdin)
d=(rows[0]['data'] if rows else {}) or {}
p=d.get('progress') or {}
if not p:
    print('아직 학습 기록이 없습니다.')
else:
    for k,v in sorted(p.items(), key=lambda kv: kv[1].get('at',''), reverse=True):
        print(f\"{k}: 개념 {len(v.get('slides',[]))}장 · 문제 {v.get('best',0)}/{v.get('total',0)} · 완료 {bool(v.get('done'))} · {v.get('at','')[:16]}\")
"
    ;;
  wrong)
    get_raw | python3 -c "
import json,sys
rows=json.load(sys.stdin)
d=(rows[0]['data'] if rows else {}) or {}
w=d.get('wrong') or []
if not w:
    print('오답이 없습니다.')
else:
    for x in w[-30:]:
        print(f\"[{x.get('unitId')}] {x.get('q')}\n   내 답: {x.get('chosenText')} / 정답: {x.get('answerText')} ({x.get('at','')[:16]})\")
"
    ;;
  *)
    echo "usage: study.sh get | data | put FILE.json | memo \"TEXT\" | reply < file | progress | wrong"
    exit 1
    ;;
esac

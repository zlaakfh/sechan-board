#!/bin/sh
# 세찬 보드(Supabase board_state) 읽기/쓰기 도우미
#   ./scripts/board.sh get            → 현재 저장된 data + updated_at (JSON)
#   ./scripts/board.sh data           → data만 (JSON)
#   ./scripts/board.sh put FILE.json  → FILE.json(data 객체)을 그대로 서버에 저장 (전체 덮어쓰기 — 위험)
#   ./scripts/board.sh patch FILE.json→ 최신 서버 데이터에 FILE.json을 병합해 저장 (권장)
#   ./scripts/board.sh exec-status ID 대기|진행|완료|실패 ["결과 한 줄"]
#                                     → ✈️ 실행 요청 메모 한 건의 상태·결과만 갱신 (병합 저장)
#
# 접속 정보는 저장소에 올리지 않는 sechan-board/.supabase.json 에서 읽습니다.
set -e
DIR=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
CFG="$DIR/.supabase.json"
[ -f "$CFG" ] || { echo "{\"error\":\"missing .supabase.json\"}"; exit 1; }

URL=$(python3 -c "import json,sys;print(json.load(open(sys.argv[1]))['url'])" "$CFG")
KEY=$(python3 -c "import json,sys;print(json.load(open(sys.argv[1]))['publishable_key'])" "$CFG")

case "$1" in
  get)
    curl -s "$URL/rest/v1/board_state?id=eq.main&select=data,updated_at" \
      -H "apikey: $KEY" -H "Authorization: Bearer $KEY"
    ;;
  data)
    curl -s "$URL/rest/v1/board_state?id=eq.main&select=data" \
      -H "apikey: $KEY" -H "Authorization: Bearer $KEY" \
      | python3 -c "import json,sys; print(json.dumps(json.load(sys.stdin)[0]['data'], ensure_ascii=False, indent=2))"
    ;;
  put)
    SRC="$2"
    [ -f "$SRC" ] || { echo "{\"error\":\"usage: board.sh put FILE.json\"}"; exit 1; }
    BODY=$(python3 - "$SRC" <<'PY'
import json, sys, datetime
data = json.load(open(sys.argv[1]))
if not isinstance(data, dict) or not isinstance(data.get('categories'), list):
    raise SystemExit('{"error":"data must be an object with categories[]"}')
now = datetime.datetime.now(datetime.timezone.utc).isoformat().replace('+00:00', 'Z')
data['savedAt'] = now
print(json.dumps({"id": "main", "data": data, "updated_at": now}, ensure_ascii=False))
PY
)
    curl -s -o /dev/null -w '{"status":%{http_code}}\n' -X POST "$URL/rest/v1/board_state" \
      -H "apikey: $KEY" -H "Authorization: Bearer $KEY" \
      -H "Content-Type: application/json" \
      -H "Prefer: resolution=merge-duplicates,return=minimal" \
      --data-binary "$BODY"
    ;;
  patch)
    SRC="$2"
    [ -f "$SRC" ] || { echo "{\"error\":\"usage: board.sh patch FILE.json\"}"; exit 1; }
    TMP=$(mktemp)
    trap 'rm -f "$TMP"' EXIT
    curl -s "$URL/rest/v1/board_state?id=eq.main&select=data" \
      -H "apikey: $KEY" -H "Authorization: Bearer $KEY" > "$TMP"
    BODY=$(python3 - "$TMP" "$SRC" <<'PY'
import json, sys, datetime

try:
    rows = json.load(open(sys.argv[1]))
    latest = rows[0].get('data') if rows else None
except Exception:
    raise SystemExit('{"error":"failed to read latest server data"}')
patch = json.load(open(sys.argv[2]))
if not isinstance(patch, dict):
    raise SystemExit('{"error":"patch must be a JSON object"}')

LIST_KEYS = ('todos', 'checklist', 'progress', 'memos', 'wrongNotes', 'archive')

def item_key(it):
    if not isinstance(it, dict):
        return None
    if it.get('id'):
        return 'id:' + str(it.get('id'))
    if it.get('date') is not None and it.get('text') is not None:
        return 'dt:' + str(it.get('date')) + '|' + str(it.get('time') or '') + '|' + str(it.get('text'))[:120]
    if it.get('text') is not None:
        return 't:' + str(it.get('text'))
    return None

def merge_list(base, patch):
    if not isinstance(base, list):
        base = []
    out = [json.loads(json.dumps(x)) for x in base]
    index = {}
    for i, it in enumerate(out):
        k = item_key(it)
        if k:
            index[k] = i
    for it in patch or []:
        k = item_key(it)
        if k and k in index:
            out[index[k]] = merge_obj(out[index[k]], it)
        else:
            out.append(json.loads(json.dumps(it)))
            if k:
                index[k] = len(out) - 1
    return out

def merge_categories(base, patch):
    out = [json.loads(json.dumps(x)) for x in (base or [])]
    index = {c.get('id'): i for i, c in enumerate(out) if isinstance(c, dict) and c.get('id')}
    for pc in patch or []:
        if not isinstance(pc, dict):
            continue
        cid = pc.get('id')
        if cid and cid in index:
            out[index[cid]] = merge_obj(out[index[cid]], pc)
        else:
            out.append(json.loads(json.dumps(pc)))
            if cid:
                index[cid] = len(out) - 1
    return out

def merge_deadlines(base, patch):
    out = [json.loads(json.dumps(x)) for x in (base or [])]
    def dk(d):
        return (str(d.get('cat') or ''), str(d.get('label') or ''), str(d.get('date') or ''))
    index = {dk(d): i for i, d in enumerate(out) if isinstance(d, dict)}
    for d in patch or []:
        if not isinstance(d, dict):
            continue
        k = dk(d)
        if k in index:
            out[index[k]] = merge_obj(out[index[k]], d)
        else:
            out.append(json.loads(json.dumps(d)))
            index[k] = len(out) - 1
    return out

def merge_obj(base, patch):
    if isinstance(base, dict) and isinstance(patch, dict):
        out = json.loads(json.dumps(base))
        for k, v in patch.items():
            if k == 'categories':
                out[k] = merge_categories(out.get(k), v)
            elif k == 'deadlines':
                out[k] = merge_deadlines(out.get(k), v)
            elif isinstance(v, dict) and isinstance(out.get(k), dict):
                out[k] = merge_obj(out[k], v)
            elif isinstance(v, list) and k in LIST_KEYS:
                out[k] = merge_list(out.get(k), v)
            else:
                out[k] = json.loads(json.dumps(v))
        return out
    return json.loads(json.dumps(patch))

if not isinstance(latest, dict) or not isinstance(latest.get('categories'), list):
    # 서버에 아직 행이 없으면 patch를 그대로 첫 데이터로 쓴다.
    data = patch
else:
    data = merge_obj(latest, patch)
if not isinstance(data.get('categories'), list):
    raise SystemExit('{"error":"merged data must have categories[]"}')
now = datetime.datetime.now(datetime.timezone.utc).isoformat().replace('+00:00', 'Z')
data['savedAt'] = now
print(json.dumps({"id": "main", "data": data, "updated_at": now}, ensure_ascii=False))
PY
)
    echo "$BODY" | grep -q '"error"' && { echo "$BODY"; exit 1; }
    curl -s -o /dev/null -w '{"status":%{http_code}}\n' -X POST "$URL/rest/v1/board_state" \
      -H "apikey: $KEY" -H "Authorization: Bearer $KEY" \
      -H "Content-Type: application/json" \
      -H "Prefer: resolution=merge-duplicates,return=minimal" \
      --data-binary "$BODY"
    ;;
  exec-status)
    ID="$2"; ST="$3"; RESULT="$4"
    case "$ST" in
      대기|진행|완료|실패|wait|run|done|fail) ;;
      *) echo '{"error":"status must be 대기|진행|완료|실패"}'; exit 1 ;;
    esac
    [ -n "$ID" ] || { echo '{"error":"usage: board.sh exec-status ID STATUS [RESULT]"}'; exit 1; }
    TMP=$(mktemp)
    trap 'rm -f "$TMP"' EXIT
    curl -s "$URL/rest/v1/board_state?id=eq.main&select=data" \
      -H "apikey: $KEY" -H "Authorization: Bearer $KEY" > "$TMP"
    BODY=$(python3 - "$TMP" "$ID" "$ST" "$RESULT" <<'PY'
import json, sys, datetime
rows = json.load(open(sys.argv[1]))
data = rows[0].get('data') if rows else None
if not isinstance(data, dict):
    raise SystemExit('{"error":"no board row"}')
mid, st, result = sys.argv[2], sys.argv[3], (sys.argv[4] if len(sys.argv) > 4 else '')
label = {'wait': '대기', 'run': '진행', 'done': '완료', 'fail': '실패'}.get(st, st)
found = None
for c in data.get('categories') or []:
    for m in c.get('memos') or []:
        if isinstance(m, dict) and m.get('id') == mid:
            found = (c, m)
            break
    if found:
        break
if not found:
    raise SystemExit(json.dumps({"error": "memo id not found: " + mid}, ensure_ascii=False))
cat, memo = found
if memo.get('tag') != 'execute':
    raise SystemExit(json.dumps({"error": "memo is not an execute request: " + mid}, ensure_ascii=False))
now = datetime.datetime.now(datetime.timezone.utc).isoformat().replace('+00:00', 'Z')
memo['status'] = label
memo['statusAt'] = now
if result:
    memo['result'] = result
data['savedAt'] = now
print(json.dumps({"id": "main", "data": data, "updated_at": now}, ensure_ascii=False))
print(json.dumps({"ok": True, "memoId": mid, "status": label, "result": memo.get('result') or '', "category": cat.get('id')}, ensure_ascii=False), file=sys.stderr)
PY
)
    echo "$BODY" | grep -q '"error"' && { echo "$BODY"; exit 1; }
    curl -s -o /dev/null -w '{"status":%{http_code}}\n' -X POST "$URL/rest/v1/board_state" \
      -H "apikey: $KEY" -H "Authorization: Bearer $KEY" \
      -H "Content-Type: application/json" \
      -H "Prefer: resolution=merge-duplicates,return=minimal" \
      --data-binary "$BODY"
    ;;
  *)
    echo "usage: board.sh get | data | put FILE.json | patch FILE.json | exec-status ID STATUS [RESULT]"
    exit 1
    ;;
esac

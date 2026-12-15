#!/bin/sh
# Runs every tag in scripts/tag-cases.json through a deployed readTag function, AI and token search included,
# then every reply case through checkParent (the token search stood in for by an empty one: BTC and GOLD are perps),
# and compares what it made of each with what is wanted. Use on a preview: sh scripts/check-tags.sh <appId> [round] [stub]
# With "stub" the tag cases use a stand-in token search (WIF and BONK only), for when the preview's keyless search is down.
APP="$1"; ROUND="${2:-1}"; STUB="${3:-}"
python3 - "$APP" "$ROUND" "$STUB" <<'PY'
import json, subprocess, sys
app, rnd = sys.argv[1], sys.argv[2]
f = json.load(open("scripts/tag-cases.json"))
stub = {"searches": {"wif": [{"mint": f["WIF"], "symbol": "WIF", "name": "dogwifhat", "liquidityUsd": 5000000}], "bonk": [{"mint": f["BONK"], "symbol": "Bonk", "name": "Bonk", "liquidityUsd": 5000000}]}} if len(sys.argv) > 3 and sys.argv[3] == "stub" else {}
bad = 0; cost = 0; ai = 0
for c in f["cases"]:
    out = subprocess.run(["openapps", "functions", "invoke", "readTag", "--app-id", app, "--data", json.dumps({"text": c["text"], "id": f'{c["id"]}-{rnd}', **stub}), "--idempotency-key", f'check-{c["id"]}-{rnd}', "--json"], capture_output=True, text=True).stdout
    try: r = json.loads(out[out.index("{"):]).get("reading", {})
    except Exception: r = {"kind": "error", "raw": out[:200]}
    w = c["want"]
    if w in ("long", "short"): ok = r.get("kind") == "call" and r.get("direction") == w and r.get("mint") == f[c["mint"]]
    elif w.startswith("ask:"): ok = r.get("kind") == "ask" and r.get("ask") == w[4:]
    elif w.startswith("ask-or:"): ok = r.get("kind") == "ask" or (r.get("kind") == "call" and r.get("mint") == f[w[7:]] and r.get("direction") == c["direction"])
    elif w.startswith("not-a-call-on:"): ok = not (r.get("kind") == "call" and r.get("mint") == f[w.split(":")[1]])
    else: ok = r.get("kind") == w
    if c.get("code"): ok = ok and r.get("readBy") == "code"
    bad += 0 if ok else 1
    if r.get("readBy") == "ai": ai += 1; cost += r.get("costMicroUsd") or 0
    print("ok  " if ok else "FAIL", c["id"], "->", r.get("kind"), r.get("direction") or r.get("ask") or r.get("why") or "", (r.get("mint") or "")[:6], r.get("readBy"), r.get("costMicroUsd", ""))
for c in f.get("replyCases", []):
    out = subprocess.run(["openapps", "functions", "invoke", "checkParent", "--app-id", app, "--data", json.dumps({"tag": c["tag"], "parentText": c["parent"], "id": f'{c["id"]}-{rnd}', "searches": c.get("searches", {})}), "--idempotency-key", f'check-{c["id"]}-{rnd}', "--json"], capture_output=True, text=True).stdout
    whole = {}
    try: whole = json.loads(out[out.index("{"):]); r = whole.get("reading", {})
    except Exception: r = {"kind": "error", "raw": out[:200]}
    w = c["want"]
    if w in ("long", "short"): ok = r.get("kind") == "call" and r.get("direction") == w and any(k.lower() in ((r.get("perp") or "") + " " + (r.get("mint") or "")).lower() for k in (c["token"] if isinstance(c["token"], list) else [c["token"]]))
    elif w.startswith("ask:"): ok = r.get("kind") == "ask" and r.get("ask") == w[4:]
    else: ok = r.get("kind") == w
    if "thesis" in c: ok = ok and whole.get("thesis") == c["thesis"]
    if "by" in c: ok = ok and r.get("tokenBy") == c["by"]
    bad += 0 if ok else 1
    if r.get("readBy") == "ai": ai += 1; cost += r.get("costMicroUsd") or 0
    print("ok  " if ok else "FAIL", c["id"], "->", r.get("kind"), r.get("direction") or r.get("ask") or r.get("why") or r.get("raw") or "", (r.get("mint") or "")[:10], r.get("readBy"), r.get("costMicroUsd", ""))
print(f"{bad} FAILED" if bad else "all passed", f"| {ai} AI reads, ${cost/1e6:.6f} in all, ${cost/1e6/max(ai,1):.6f} each")
sys.exit(1 if bad else 0)
PY

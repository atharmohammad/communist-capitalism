#!/usr/bin/env python3
"""The closer look at a liked call, in one command, so the buy is not kept waiting.

  python3 agent/fast/look.py <callId> [--app-id <id>]

Prints the call, the fund's cash, the open trades and a fresh market read (the numbers the verdict needs), and saves
the whole market answer beside it as $TMPDIR/look-<callId>-<mint>.json: take.py keeps it on the trade as the second read. It reads only; it never writes and never trades.
Run it in the same step as the funding move (docs/trading.md, "The fast path"), not after it.
"""
import json, os, subprocess, sys, time

APP = "9d975d710234fd0e52829af6"
args = sys.argv[1:]
if "--app-id" in args:
    i = args.index("--app-id"); APP = args[i + 1]; del args[i:i + 2]
if not args:
    sys.exit("usage: look.py <callId> [--app-id <id>]")
call_id = args[0]
t0 = time.time()

def cli(*a):
    out = subprocess.run(["openapps", *a, "--app-id", APP, "--json"], capture_output=True, text=True).stdout
    try:
        return json.loads(out[out.index("{"):])
    except Exception:
        return {"error": out[:400]}

def get(path, *more):
    return cli("data", "get", "--path", path, *more).get("data")

call = get(f"calls/{call_id}") or sys.exit("no such call")
stats = get("stats/official") or {}
trades = [t for t in (get("trades", "--limit", "50") or []) if t.get("status") in ("open", "closing")]
caller = get(f"callers/{call.get('handle')}") or {}

legs = []
try:
    legs = [l for l in json.loads(call.get("legs") or "[]") if l.get("state") == "liked" and l.get("mint")]
except Exception:
    pass
mints = [l["mint"] for l in legs] or [call.get("mint")]

print(f"CALL {call_id} status={call.get('status')} by @{call.get('handle')} {call.get('direction')} {call.get('token')} tokenBy={call.get('tokenBy')}")
print("TEXT", json.dumps(call.get("text")))
if call.get("thesisBy"):
    print("THESIS by", call["thesisBy"], json.dumps(call.get("thesisText")))
print("QUICK", call.get("quickVerdict"))
print("FIRST REPLY", call.get("replyId"), json.dumps(call.get("replyText")), "at", call.get("repliedAt"), f"({int(time.time()) - (call.get('repliedAt') or 0)}s ago)")
print(f"CALLER calls={caller.get('calls', 0)} taken={caller.get('taken', 0)} wins={caller.get('wins', 0)} losses={caller.get('losses', 0)}")
print(f"FUND fundUsd={stats.get('fundUsd')} cashUsd={stats.get('cashUsd')} taken={stats.get('taken')} calls={stats.get('calls')}")
for t in trades:
    left = (t.get("deadline") or 0) - int(time.time())
    print(f"OPEN {t.get('_id')} {t.get('direction')} {t.get('token')} ${t.get('sizeUsd')} entry {t.get('entryPrice')} last {t.get('lastPrice')} stop {t.get('stop')} target {t.get('target')} {left // 60}m left")
if not trades:
    print("OPEN none")
closed = sorted([t for t in (get("trades", "--limit", "50") or []) if t.get("status") == "closed" and t.get("review")], key=lambda t: -(t.get("closedAt") or 0))[:6]
for t in closed:
    print(f"NOTE {t.get('token')} {t.get('direction')} {t.get('gainPct')}%: {t.get('review')}")

for mint in mints:
    data = {"perp": mint[5:]} if str(mint).startswith("perp:") else {"mint": mint}
    out = cli("functions", "invoke", "marketData", "--data", json.dumps(data), "--idempotency-key", f"look-{call_id}-{int(time.time())}")
    m = out.get("market") or out.get("result", {}).get("market") if isinstance(out, dict) else None
    if not m:
        print("MARKET FAILED", json.dumps(out)[:400]); continue
    path = os.path.join(os.environ.get("TMPDIR", "/tmp"), f"look-{call_id}-{str(mint).replace(':', '_')}.json")
    json.dump(m, open(path, "w"))
    print(f"\nMARKET {m.get('symbol')} ({m.get('name')}) {mint} read at {m.get('at')} saved {path}")
    for k, v in m.items():
        if k.startswith("candles"):
            print(k, "last 10 (t o h l c v):")
            for c in v[-10:]:
                print("  ", time.strftime("%H:%M", time.gmtime(c["t"])), c["o"], c["h"], c["l"], c["c"], c["v"], f"unfinished {c.get('secondsIn')}s" if c.get("unfinished") else "")
        elif k not in ("mint", "symbol", "name", "at"):
            print(" ", k, json.dumps(v)[:1500])
    if call.get("market"):
        try:
            was = json.loads(call["market"]).get("price", {}).get("usd")
            now = m.get("price", {}).get("usd")
            if was and now:
                print(f"SINCE THE QUICK LOOK price {was} -> {now} ({(now - was) / was * 100:+.2f}%)")
        except Exception:
            pass
print(f"\nlook took {time.time() - t0:.1f}s")

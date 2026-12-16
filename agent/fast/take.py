#!/usr/bin/env python3
"""The records of a spot call just taken, in one batch, the moment its buy is on chain.

  python3 agent/fast/take.py <callId> --tokens <tokens received> --stop <price> --target <price> \\
      --alarm-low <price> --alarm-high <price> --hours <time limit> --reason "<one line>" [--second] [--app-id <id>]

It refuses unless the buy record `fundbuys/<tradeId>` is on chain with its hook done. The stake and the handle are read
from that record and the call, never typed. Entry price = stake / tokens received (the tokens as people read them:
489.68562, not base units). It writes, in one batch: the trade (`open`), the call (`taken`, a short verdict that keeps
the quick look's reasons), the totals, the caller's count and the doorbell as handled.
The full verdict is written right after the reply, with `openapps data set` on the call: the reply does not wait for it.
The market look.py read before the buy is saved on the trade as `market`, the second read the call's page shows. A read
of another token, or one made after the buy, is never saved: the trade is recorded without it and the output says so.
`--second` is the second leg of a call with two (`t-<postId>-2`).
"""
import json, os, subprocess, sys, time

APP = "9d975d710234fd0e52829af6"
a = sys.argv[1:]
def opt(name, default=None, flag=False):
    if name not in a:
        return False if flag else default
    i = a.index(name)
    if flag:
        del a[i]; return True
    v = a[i + 1]; del a[i:i + 2]; return v
APP = opt("--app-id", APP)
tokens = float(opt("--tokens") or 0)
stop, target = float(opt("--stop") or 0), float(opt("--target") or 0)
alarm_low, alarm_high = float(opt("--alarm-low") or 0), float(opt("--alarm-high") or 0)
hours = float(opt("--hours") or 0)
reason = opt("--reason") or ""
second = opt("--second", flag=True)
dry = opt("--dry", flag=True)  # print the batch, write nothing
if not a or not (tokens > 0 and stop > 0 and target > 0 and alarm_low > 0 and alarm_high > 0 and 0 < hours <= 48 and reason):
    sys.exit(__doc__)
call_id = a[0]
trade_id = f"t-{call_id}" + ("-2" if second else "")

def cli(*args, stdin=None):
    out = subprocess.run(["openapps", *args, "--app-id", APP, "--json"], capture_output=True, text=True, input=stdin).stdout
    try:
        return json.loads(out[out.index("{"):])
    except Exception:
        return {"error": out[:400]}
get = lambda path: cli("data", "get", "--path", path).get("data")

buy = get(f"fundbuys/{trade_id}")
if not buy or buy.get("_error_message") or not buy.get("_hook_completed"):
    sys.exit(f"the buy is not on chain yet: {json.dumps(buy)[:300]}")
call = get(f"calls/{call_id}") or sys.exit("no such call")
if get(f"trades/{trade_id}") and not dry:
    sys.exit("this trade is already recorded")
if call.get("handle") != buy.get("handle"):
    sys.exit("the buy record's handle is not the call's")
stats = get("stats/official") or {}
caller = get(f"callers/{call['handle']}") or {}
market = {}
try:
    market = json.loads(call.get("market") or "{}")
except Exception:
    pass

stake = buy["usdcIn"] / 1e6
entry = float(f"{stake / tokens:.6g}")
opened = int((buy.get("_createdAt") or time.time() * 1000) / 1000)
now = int(time.time())
long = call.get("direction") != "short"
if not (stop < entry < target if long else target < entry < stop):
    sys.exit(f"stop {stop} and target {target} do not sit either side of the entry {entry}")
first = not call.get("tradeId")
trade = {
    "botId": "official", "callId": call_id, "handle": call["handle"], "token": market.get("symbol") or call.get("token"), "mint": buy["mint"],
    "pool": (market.get("pool") or {}).get("address"), "direction": "long", "venue": "spot", "status": "open", "sizeUsd": stake, "stakeUsdc": buy["usdcIn"],
    "entryPrice": entry, "stop": stop, "target": target, "alarmLow": alarm_low, "alarmHigh": alarm_high, "deadline": opened + int(hours * 3600),
    "openedAt": opened, "openRef": f"fundbuys/{trade_id}",
}
second_read = None
look = os.path.join(os.environ.get("TMPDIR", "/tmp"), f"look-{call_id}-{buy['mint']}.json")
try:
    m = json.load(open(look))
    if m.get("mint") == buy["mint"] and m.get("at") and m["at"] <= opened:
        second_read = json.dumps(m, separators=(",", ":"), ensure_ascii=False)
except Exception:
    pass
if not second_read:
    print(f"WARNING: no market read from before the buy at {look}: the trade is recorded without its second read", file=sys.stderr)
trade["market"] = second_read
trade = {k: v for k, v in trade.items() if v is not None}
verdict = (
    f"Taken. {reason}\n\nHow it was bought: ${stake:.2f} became {tokens:g} {trade.get('token')} at {time.strftime('%H:%M', time.gmtime(opened))} UTC, in at ${entry:g}. "
    f"Stop ${stop:g}, target ${target:g}, time limit {hours:g} hours. Spot, 1x. The full reasons follow in a moment.\n\nThe quick look:\n\n{call.get('verdict') or ''}"
)
call_doc = {"status": "taken", "reason": reason[:200], "judgedAt": now}
if first:
    call_doc.update({"verdict": verdict, "sizeUsd": stake, "tradeId": trade_id})
else:
    call_doc.update({"tradeIds": f"{call['tradeId']},{trade_id}", "sizeUsd": round((call.get("sizeUsd") or 0) + stake, 6)})
docs = [
    {"path": f"trades/{trade_id}", "document": trade},
    {"path": f"calls/{call_id}", "document": call_doc},
    {"path": "stats/official", "document": {**({"calls": (stats.get("calls") or 0) + 1, "taken": (stats.get("taken") or 0) + 1} if first else {}), "cashUsd": round((stats.get("cashUsd") or 0) - stake, 6), "updatedAt": now}},
]
if first:
    docs.append({"path": f"callers/{call['handle']}", "document": {"taken": (caller.get("taken") or 0) + 1, "updatedAt": now}})
bells = cli("data", "get", "--path", "doorbells", "--limit", "100").get("data") or []
for b in bells:
    if not b.get("handledAt") and b.get("kind") == "calls" and call_id in str(b.get("refs", "")).split(","):
        docs.append({"path": b["_id"], "document": {"handledAt": now}})
if dry:
    print(json.dumps(docs, indent=1)); sys.exit(0)
out = cli("data", "set-many", "--from-json", "/dev/stdin", stdin=json.dumps(docs))
print(json.dumps({"written": [d["path"] for d in docs], "entry": entry, "stake": stake, "deadline": trade["deadline"], "result": out}))

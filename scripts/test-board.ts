// Checks the callers' ranking: node --experimental-strip-types scripts/test-board.ts
import assert from "node:assert/strict"
import { payouts, rank, totalPaid, weekStart } from "../src/lib/board.ts"

// Thursday 2026-12-10 12:00 UTC is in the week that began Monday 2026-12-07 00:00 UTC.
const monday = Date.UTC(2026, 11, 7) / 1000
assert.equal(weekStart(Date.UTC(2026, 11, 10, 12)), monday)
assert.equal(weekStart(Date.UTC(2026, 11, 7, 0, 0, 0)), monday)
assert.equal(weekStart(Date.UTC(2026, 11, 13, 23, 59, 59)), monday)
assert.equal(weekStart(Date.UTC(2026, 11, 14, 0, 0, 0)), monday + 7 * 86400)

const t = (id: string, handle: string, closedAt: number, payoutUsd: number, pnlUsd = payoutUsd * 2, status = "closed") =>
  ({ id, callId: "c" + id, handle, status, closedAt, payoutUsd, pnlUsd, token: "SOL" }) as any
const trades = [
  t("1", "ann", monday + 100, 10),
  t("2", "ann", monday + 200, 0, -3),
  t("3", "bob", monday + 50, 5),
  t("4", "bob", monday + 300, 5),
  t("5", "cy", monday + 10, 10), // same paid and wins as ann, paid earlier: ahead of ann
  t("6", "dee", monday - 10, 99), // last week
  t("7", "eve", monday + 400, 50, 100, "open"), // open profit never counts
  t("8", "fay", monday + 500, 0, -1),
]
const week = rank(trades, monday)
assert.deepEqual(week.map((r) => [r.handle, r.place, r.paidUsd, r.won, r.taken]), [
  ["bob", 1, 10, 2, 2], // tie on paid: more wins first
  ["cy", 2, 10, 1, 1], // then who was paid first
  ["ann", 3, 10, 1, 2],
  ["fay", null, 0, 0, 1],
])
assert.equal(totalPaid(week), 30)
assert.equal(rank(trades)[0].handle, "dee")
assert.deepEqual(payouts(trades, monday).map((p) => p.id), ["4", "1", "3", "5"])
assert.equal(totalPaid(rank([t("a", "x", 1, 0.1), t("b", "x", 2, 0.2)])), 0.3)
console.log("board: all checks passed")

// Checks the call finder's plain parts: which posts are worth a read, what a post about a found call may say,
// and one whole round on stand-ins (search, AI, market), with tagged calls first and everything off by default.
// Run: node --experimental-strip-types --import ./scripts/ts-resolve.mjs scripts/test-find.ts
import findCalls from "../functions/findCalls.ts"
import { worthReading } from "../functions/lib/find.ts"
import { checkReply } from "../functions/lib/voice.ts"

let bad = 0
const check = (name: string, ok: boolean, detail?: unknown) => {
  if (!ok) bad++
  console.log(ok ? "ok  " : "FAIL", name, ok || detail === undefined ? "" : JSON.stringify(detail))
}
const now = Math.floor(Date.now() / 1000)
const post = (o: any = {}) => ({ type: "tweet", tweet_id: "2133072818820833733", text: "Shorted $BTC here $45,060\n\nStops 45,510", lang: "en", created_at: new Date((now - 600) * 1000).toUTCString(), views: "4000", author: { screen_name: "SomeTrader", followers_count: 13000 }, ...o })
const keeps = (o: any) => worthReading([post(o)], now, "trycommunist").length === 1
check("a fresh, clear post is kept", keeps({}))
check("older than three hours: left", !keeps({ created_at: new Date((now - 4 * 3600) * 1000).toUTCString() }))
check("a reply: left", !keeps({ conversation_id: "1" }))
check("two tokens: left", !keeps({ text: "longed $HYPE and $LIT" }))
check("a small account: left", !keeps({ author: { screen_name: "a", followers_count: 20 } }))
check("an advert: left", !keeps({ text: "Longed $BTC, join my telegram" }))
check("no direction: left", !keeps({ text: "$BTC looking spicy" }))
check("the bot's own post: left", !keeps({ author: { screen_name: "trycommunist", followers_count: 9000 } }))

const found = { token: "BTC", handle: "sometrader", sizeUsd: 12 }
const fine = (k: any, text: string) => check(`may be posted: ${text}`, checkReply(k, text, { found }).length === 0, checkReply(k, text, { found }))
const refused = (k: any, text: string) => check(`refused: ${text}`, checkReply(k, text, { found }).length > 0)
fine("no", "Someone is short BTC after the drop already happened. Pass.")
fine("yes", "Someone shorted BTC in public and I'm in for $12. If it wins, they score. They never asked.")
refused("no", "Somebody's short is late. Pass.")
refused("no", "sometrader is short BTC. Pass.")
refused("no", "@sometrader short BTC? Pass.")
refused("yes", "I'm in on that BTC short for $50. If it wins, they score.")
refused("yes", "I'm in on that BTC short for $12.")

// One round on stand-ins.
const perp = { perpOnly: true }
const run = async (o: { perDay?: number; calls?: Record<string, any>; args?: any; answer?: any }) => {
  const db: Record<string, any> = { "bots/official": { status: "live", xHandle: "trycommunist", ...perp, ...(o.perDay == null ? {} : { findPerDay: o.perDay }) }, "stats/official": { cashUsd: 100, fundUsd: 100, calls: 22, dropped: 17 }, ...(o.calls ?? {}) }
  let searches = 0
  const writes: string[] = []
  const put = (path: string, d: any) => { writes.push(path); db[path] = { ...(db[path] ?? {}), ...d } }
  const ctx = {
    bounded: {
      get: async (path: string, q?: any) => {
        if (!q) return db[path] ?? null
        return Object.entries(db).filter(([k, v]) => k.startsWith(path + "/") && Object.entries(q.filter ?? {}).every(([f, want]) => (v as any)[f] === want)).map(([, v]) => v)
      },
      set: async (path: string, d: any) => put(path, d),
      setMany: async (list: any[]) => list.forEach((w) => put(w.path, w.document)),
    },
    services: { invoke: async () => (searches++, { status: "succeeded", result: { timeline: [post()] } }) },
    ai: { run: async () => ({ response: JSON.stringify({ call: false, direction: "none", tokens: [] }) }) },
  }
  const out: any = await findCalls(o.args ?? {}, ctx)
  return { out, searches, writes }
}
let r = await run({})
check("no setting: off, no search, no write", r.out.skipped === "off" && !r.searches && !r.writes.length, r)
r = await run({ perDay: 0 })
check("0 a day: off", r.out.skipped === "off" && !r.searches)
r = await run({ perDay: 10, calls: { "calls/1": { status: "liked", createdAt: now } } })
check("a tagged call is waiting: it comes first", r.out.skipped === "calls_waiting" && !r.searches, r)
r = await run({ perDay: 10 })
check("on: one search, and a post that is not a call leaves no record", r.searches === 1 && r.out.judged.length === 0 && !r.writes.some((w) => w.startsWith("calls/")), r)
r = await run({ args: { dry: true } })
check("a dry round writes nothing", r.searches === 1 && !r.writes.length, r)
r = await run({ perDay: 10, calls: Object.fromEntries([1, 2, 3, 4, 5].map((i) => [`calls/${i}`, { postId: String(i), found: true, status: "dropped", createdAt: now - 60 }])) })
check("five passes waiting: the agent is rung once", r.writes.filter((w) => w.startsWith("doorbells/found-")).length === 1, r.writes)
console.log(bad ? `${bad} FAILED` : "all passed")
process.exit(bad ? 1 : 0)

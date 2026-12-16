// Checks the call finder's plain parts: which posts are worth a read, what a post about a found call may say,
// and one whole round on stand-ins (search, AI, market), with tagged calls first and everything off by default.
// Run: node --experimental-strip-types --import ./scripts/ts-resolve.mjs scripts/test-find.ts
import findCalls from "../functions/findCalls.ts"
import { worthReading } from "../functions/lib/find.ts"
import checkReplyFn from "../functions/checkReply.ts"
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
check("a buy in other words: kept", keeps({ text: "aped $WIF here" }) && keeps({ text: "been accumulating $HYPE" }) && keeps({ text: "$WIF EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm" }))
check("the same post from two searches: once", worthReading([post(), post()], now, "trycommunist").length === 1)
check("a big name with no cashtag: kept, two of them: left", keeps({ text: "Longed bitcoin here, BTC looks done falling" }) && !keeps({ text: "Longed BTC, shorted ETH" }))
check("a curly apostrophe: kept", keeps({ text: "I’m short gold from here" }))
check("two tokens: left", !keeps({ text: "longed $HYPE and $LIT" }))
check("a small account: left", !keeps({ author: { screen_name: "a", followers_count: 20 } }))
check("an advert: left", !keeps({ text: "Longed $BTC, join my telegram" }))
check("no direction: left", !keeps({ text: "$BTC looking spicy" }))
check("the bot's own post: left", !keeps({ author: { screen_name: "trycommunist", followers_count: 9000 } }))

const found = { token: "BTC", handle: "sometrader", sizeUsd: 12 }
const fine = (k: any, text: string) => check(`may be posted: ${text}`, checkReply(k, text, { found }).length === 0, checkReply(k, text, { found }))
const refused = (k: any, text: string) => check(`refused: ${text}`, checkReply(k, text, { found }).length > 0)
fine("no", "You are shorting the part that already happened. Pass.")
fine("yes", "I'm in. $12 on this BTC short. You score if it wins, and you never even asked.")
refused("no", "sometrader is short BTC. Pass.")
refused("no", "@sometrader short BTC? Pass.")
refused("no", "Late short. Pass. https://x.com/sometrader/status/1")
refused("no", `${"Late and loud. ".repeat(12)}Pass.`)
refused("yes", "I'm in on that BTC short for $50. If it wins, you score. You never asked.")
refused("yes", "I'm in on that BTC short for $12. You never asked.")
refused("yes", "I'm in on that BTC short for $12. If it wins, you score.")

// What checkReply hands back to post: the line, then the caller's post link, and nothing after it.
const gate = async (call: any, args: any) => checkReplyFn(args, { bounded: { get: async (p: string) => (p === "calls/77" ? call : p === "bots/official" ? { status: "live" } : p === "trades/t-77" ? { status: "closed", gainPct: 4.2 } : null) } }) as Promise<any>
const callOf = (o: any = {}) => ({ postId: "77", handle: "sometrader", text: "Shorted $BTC", token: "BTC", found: true, status: "dropped", ...o })
let g = await gate(callOf(), { callId: "77", kind: "no", text: "Late short. Pass." })
check("a pass goes out with the caller's post link at the end", g.ok && g.post === "Late short. Pass. https://x.com/sometrader/status/77" && g.replyTo === null, g)
g = await gate(callOf({ found: false }), { callId: "77", kind: "no", text: "Late short. Pass." })
check("a tagged call is still a reply, with no link", g.ok && !g.post && g.replyTo === "77", g)
g = await gate(callOf({ status: "closed", replyId: "900", tradeId: "t-77" }), { callId: "77", kind: "win", text: "Closed green, +4.2%. Annoying." })
check("the result goes under the bot's own post, with no link", g.ok && !g.post && g.replyTo === "900", g)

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
check("on: four searches, and a post that is not a call leaves no record", r.searches === 4 && r.out.judged.length === 0 && !r.writes.some((w) => w.startsWith("calls/")), r)
r = await run({ args: { dry: true } })
check("a dry round writes nothing", r.searches === 4 && !r.writes.length, r)
const gone = (o: any) => Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => [`calls/${i}`, { postId: String(i), found: true, createdAt: now, ...o }]))
r = await run({ perDay: 10, calls: gone({ status: "dropped", replyId: "1" }) })
check("ten posts today: the day is full", r.out.skipped === "enough_today" && !r.searches, r)
r = await run({ perDay: 10, calls: gone({ status: "dropped" }) })
check("likes refused without a post do not count against the day", r.searches > 0, r)

console.log(bad ? `${bad} FAILED` : "all passed")
process.exit(bad ? 1 : 0)

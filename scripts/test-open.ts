// Checks the open bot: anyone's call is taken with no sign-in, the score key is the handle, a tag with no trade
// gets no reply, and the daily caps hold under a flood. Runs the real tag reader on made-up tags; only X, the
// data store, the AI and the market data are stood in for.
// Run: node --experimental-strip-types --import ./scripts/ts-resolve.mjs scripts/test-open.ts
import readMentions from "../functions/readMentions.ts"
import { CALLS_TO_JUDGE_PER_DAY, READER_REPLIES_PER_DAY, REPLIES_PER_HANDLE_DAY, TAGS_PER_HANDLE_DAY, utcDay } from "../functions/lib/caps.ts"

const M = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263"
const M2 = "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm"
const GOOD = { symbol: "TEST", hardRules: { pass: true, long: { venue: "spot" }, short: { pass: false } } }
const THIN = { symbol: "THIN", hardRules: { pass: false, liquidity: { pass: false, floor: 50000 } } }
let n = 1000
const tag = (authorUsername: string, text = `@trycommunist long ${M}`) => ({ id: String(++n), authorUsername, text, createdAt: new Date().toISOString() })
const bot = { name: "fund manager", xHandle: "trycommunist", official: true, callerShareBps: 0, status: "live", listen: "anyone", note: "" }

async function run(posts: any[], seed: [string, any][] = [], theBot: any = bot) {
  const store = new Map<string, any>([["bots/official", theBot], ["stats/official", { fundUsd: 100, cashUsd: 100 }], ...seed])
  const replies: { postId: string; text: string }[] = []
  let aiReads = 0
  let marketReads = 0
  const ctx = {
    bounded: {
      // A list read ("calls" filtered by mint) answers nothing: every call here is the first on its token.
      get: async (path: string) => (path.includes("/") ? (store.get(path) ?? null) : []),
      set: async (path: string, doc: any) => void store.set(path, { ...store.get(path), ...doc }),
      setMany: async (items: any[]) => items.forEach((i) => store.set(i.path, { ...store.get(i.path), ...i.document })),
    },
    x: { mentions: async () => ({ posts: posts.slice().reverse(), newestId: posts.at(-1)?.id }), reply: async ({ postId, text }: any) => (replies.push({ postId, text }), { postId: "r" + postId }) },
    // The AI stand-in: "gm" and thanks are not calls.
    ai: { run: async () => (aiReads++, { response: JSON.stringify({ call: false, direction: "none", tokens: [] }) }) },
    secrets: { get: async () => null },
    marketData: async (mint: string) => (marketReads++, mint === M2 ? THIN : GOOD),
  }
  const out: any = await readMentions(null, ctx)
  return { out, replies, store, aiReads: () => aiReads, marketReads: () => marketReads }
}

let bad = 0
const check = (name: string, ok: boolean, detail?: unknown) => {
  if (!ok) bad++
  console.log(ok ? "ok  " : "FAIL", name, detail === undefined ? "" : JSON.stringify(detail))
}
const day = utcDay()

// 1. Anyone can call, with no sign-in: the call is stored under the handle, with no wallet, and the agent is rung.
let a = tag("Never_SignedIn")
let r = await run([a])
let call = r.store.get(`calls/${a.id}`)
check("a stranger who never signed in: call stored as new", call?.status === "new" && call?.handle === "never_signedin", call)
check("it carries no wallet, and none was needed", call?.wallet === undefined && call?.callerId === undefined, call)
check("the caller's record is kept under the X handle", r.store.get("callers/never_signedin")?.calls === 1, r.store.get("callers/never_signedin"))
check("code posts nothing: the verdict reply is the agent's", r.replies.length === 0, r.replies)
check("the agent is rung once", [...r.store.keys()].filter((k) => k.startsWith("doorbells/calls-")).length === 1)
check("nobody is told to connect", !r.replies.some((x) => /connect|sign in/i.test(x.text)), r.replies)

// 2. A handle whose owner already claimed it: the wallet is saved on the call, for the record.
a = tag("claimed")
r = await run([a], [["handles/claimed", { userId: "u1", wallet: "WalletOfClaimed11111111111111111111111111111" }]])
check("a claimed handle: the call carries the claimed wallet", r.store.get(`calls/${a.id}`)?.wallet === "WalletOfClaimed11111111111111111111111111111")

// 3. A tag with no trade in it: no reply, no record, no strike.
a = tag("chatty", "@trycommunist gm, love this")
r = await run([a])
check("a tag with no trade: no reply", r.replies.length === 0, r.replies)
check("a tag with no trade: no call and no caller record", !r.store.has(`calls/${a.id}`) && !r.store.has("callers/chatty"))

// 4. One handle floods: only the day's first tags are looked at; the rest are skipped unread.
let flood = Array.from({ length: TAGS_PER_HANDLE_DAY + 15 }, () => tag("flooder", "@trycommunist gm gm gm"))
r = await run(flood)
check(`one handle, ${flood.length} tags: only ${TAGS_PER_HANDLE_DAY} are read by AI`, r.aiReads() === TAGS_PER_HANDLE_DAY, r.aiReads())
check("the flood gets no reply at all", r.replies.length === 0)
check("the count is kept for the day", r.store.get(`botstate/h-flooder-${day}`)?.n === TAGS_PER_HANDLE_DAY, r.store.get(`botstate/h-flooder-${day}`))

// 5. One handle sends many calls the hard rules refuse: it gets a few set replies, then silence, and the calls stay on record.
flood = Array.from({ length: 8 }, () => tag("thinpools", `@trycommunist long ${M2}`))
r = await run(flood, [[`botstate/hr-thinpools-${day}`, { n: REPLIES_PER_HANDLE_DAY - 3 }]])
check(`one handle, 8 refused calls with 3 replies left of ${REPLIES_PER_HANDLE_DAY}: 3 replies`, r.replies.length === 3, r.replies.length)
check("all 8 are on record as dropped", flood.every((p) => r.store.get(`calls/${p.id}`)?.status === "dropped"))
check("the totals count all 8, hard-rule passes included", r.store.get("stats/official")?.calls === 8 && r.store.get("stats/official")?.dropped === 8, r.store.get("stats/official"))

// 6. The day's reply cap for everyone: once reached, drops are recorded without a reply.
a = tag("late", `@trycommunist long ${M2}`)
r = await run([a], [[`botstate/replies-${day}`, { n: READER_REPLIES_PER_DAY }]])
check("day's replies used up: dropped on record, nothing posted", r.store.get(`calls/${a.id}`)?.status === "dropped" && r.replies.length === 0, r.replies)

// 7. The day's market reads: once used up, a call is skipped with no record and no reply.
a = tag("later")
r = await run([a], [[`botstate/market-${day}`, { n: 400 }]])
check("day's market reads used up: no read, no record, no reply", r.marketReads() === 0 && !r.store.has(`calls/${a.id}`) && r.replies.length === 0)

// 8. The day's calls for the agent to judge: past it a good call is dropped and told so, and the agent is not rung.
a = tag("pastline")
r = await run([a], [[`botstate/judge-${day}`, { n: CALLS_TO_JUDGE_PER_DAY }]])
check("day's judging used up: the call is dropped and told so", r.store.get(`calls/${a.id}`)?.status === "dropped" && r.replies.length === 1 && /tomorrow/.test(r.replies[0].text), r.replies)
check("day's judging used up: the agent is not rung", ![...r.store.keys()].some((k) => k.startsWith("doorbells/")))

// 9. The switch: with the gate back on, a stranger gets nothing and a listed handle is still read.
const s1 = tag("stranger")
const s2 = tag("friend")
r = await run([s1, s2], [], { ...bot, status: "closed", note: "friend" })
check("gate on: the stranger is ignored, the listed handle is read", !r.store.has(`calls/${s1.id}`) && r.store.get(`calls/${s2.id}`)?.status === "new" && r.replies.length === 0)

// 10. A handle X could not have issued is never used as a record key.
a = tag("bad/handle")
r = await run([a])
check("a malformed handle is ignored", !r.store.has(`calls/${a.id}`) && r.out.ignored === 1, r.out)

// 11. After the goal the bot stops, open or not.
r = await run([tag("anyone")], [["stats/official", { fundUsd: 100000, cashUsd: 100000, goalReachedAt: 1 }]])
check("goal reached: nothing is read", r.out.skipped === "goal_reached", r.out)

console.log(bad ? `${bad} failed` : "all passed")
process.exit(bad ? 1 : 0)

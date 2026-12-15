// Checks the gate (the switch that brings the listed handles back): with it on, the bot ignores a stranger's tag. Runs the real tag reader against
// made-up tags, with stand-ins for the data store and for X that record every write and every reply.
// Run: node --experimental-strip-types --import ./scripts/ts-resolve.mjs scripts/test-closed.ts
import readMentions, { listedHandles } from "../functions/readMentions.ts"

const M = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263"
const tag = (id: string, authorUsername: string, text = `@trycommunist long ${M}`) => ({ id, authorUsername, text, createdAt: new Date().toISOString() })

/** A market that passes the hard rules, so a test never reaches the network. */
const GOOD = { symbol: "TEST", hardRules: { pass: true, long: { venue: "spot" }, short: { pass: false } } }

async function run(bot: Record<string, unknown>, posts: any[], mentions?: () => Promise<any>, seed: [string, any][] = []) {
  const store = new Map<string, any>([...seed, ["bots/official", bot], ["stats/official", { fundUsd: 100, cashUsd: 100 }]])
  const writes: string[] = []
  const replies: string[] = []
  const ctx = {
    bounded: {
      get: async (path: string) => (path.includes("/") ? (store.get(path) ?? null) : []),
      set: async (path: string, doc: any) => void (writes.push(path), store.set(path, { ...store.get(path), ...doc })),
      setMany: async (items: any[]) => items.forEach((i) => (writes.push(i.path), store.set(i.path, i.document))),
    },
    x: {
      mentions: mentions ?? (async () => ({ posts: posts.slice().reverse(), newestId: posts.at(-1)?.id })),
      reply: async ({ postId }: any) => (replies.push(postId), { postId: "r" + postId }),
    },
    secrets: { get: async () => null },
    marketData: async () => GOOD,
  }
  const out: any = await readMentions(null, ctx)
  return { out, writes, replies, store }
}

let bad = 0
const check = (name: string, ok: boolean, detail?: unknown) => {
  if (!ok) bad++
  console.log(ok ? "ok  " : "FAIL", name, detail === undefined ? "" : JSON.stringify(detail))
}
const base = { name: "Communist Capitalism fund manager", xHandle: "trycommunist", official: true, callerShareBps: 5000 }
const onlyCursor = (writes: string[]) => writes.every((w) => w === "botstate/mentions")

// X refuses the read (the 09:03 UTC tag on 2026-12-11: the account link had stopped working). Never "no new tags".
const open = { name: "Communist Capitalism fund manager", xHandle: "trycommunist", official: true, callerShareBps: 5000, status: "closed", note: "friend" }
let f = await run(open, [], async () => ({ ok: false, error: "x_account_relink_required" }))
check("X refuses the read, as an answer: the run says so", f.out.ok === false && f.out.error === "x_account_relink_required", f.out)
check("X refuses the read: the reason is recorded", f.store.get("botstate/reader")?.value === "x_read:x_account_relink_required" && f.store.get("botstate/reader")?.n === 1, f.store.get("botstate/reader"))
f = await run(open, [], async () => { throw Object.assign(new Error("link revoked"), { code: "x_account_relink_required" }) })
check("X refuses the read, as an error: the run says so", f.out.ok === false && f.store.get("botstate/reader")?.n === 1, f.out)
f = await run(open, [], async () => ({ ok: false, error: "x_account_relink_required" }), [["botstate/reader", { value: "x_read:x_account_relink_required", n: 2 }]])
check("third failed read in a row rings the agent once", f.writes.filter((w) => w.startsWith("doorbells/reader-")).length === 1, f.writes)
f = await run(open, [], async () => ({ ok: false, error: "x_account_relink_required" }), [["botstate/reader", { value: "x_read:x_account_relink_required", n: 3 }]])
check("fourth failed read does not ring again", !f.writes.some((w) => w.startsWith("doorbells/")), f.writes)
f = await run(open, [], undefined, [["botstate/reader", { value: "x_read:x_account_relink_required", n: 5 }]])
check("a good read clears the record", f.out.ok === true && f.store.get("botstate/reader")?.value === "", f.store.get("botstate/reader"))
f = await run(open, [])
check("a good empty read writes nothing", f.writes.length === 0, f.writes)

// Not open, empty list: a full call, an unreadable tag and plain chatter from strangers.
let r = await run({ ...base, status: "closed", listen: "anyone", note: "" }, [tag("1", "stranger"), tag("2", "Other_One", "@trycommunist buy this"), tag("3", "third", "gm")])
check("closed, empty list: three strangers ignored", r.out.ignored === 3 && r.out.passed === 0 && r.out.dropped === 0 && r.out.incomplete === 0, r.out)
check("closed, empty list: no reply sent", r.replies.length === 0, r.replies)
check("closed, empty list: no call, caller or day record, no doorbell", onlyCursor(r.writes), r.writes)

// Not open, with a list: the stranger is still ignored, the listed handle is read.
r = await run({ ...base, status: "closed", listen: "anyone", note: "@Friend, second" }, [tag("4", "stranger"), tag("5", "friend")])
check("closed, with a list: stranger gets no reply", !r.replies.includes("4"), r.replies)
check("closed, with a list: stranger leaves no record", !r.writes.some((w) => w.includes("stranger") || w === "calls/4"), r.writes)
check("closed, with a list: the listed handle is acted on", r.out.passed === 1 && r.out.ignored === 1, r.out)

// A missing or empty author never passes.
r = await run({ ...base, status: "closed", listen: "anyone", note: "friend" }, [{ id: "6", text: `long ${M}` }])
check("closed: a tag with no author is not acted on", r.replies.length === 0 && onlyCursor(r.writes), r)

// Setup: the reader does not even read.
r = await run({ ...base, status: "setup", listen: "anyone" }, [tag("7", "stranger")])
check("setup: reader skips", r.out.skipped === "bot_not_live" && !r.writes.length && !r.replies.length, r.out)

// Open: the same stranger's call is stored for the agent, with no wallet and no sign-in, so the test can tell the two states apart.
r = await run({ ...base, status: "live", listen: "anyone" }, [tag("8", "stranger")])
check("live: a stranger's call is stored as new, with no reply from code", r.out.passed === 1 && r.store.get("calls/8")?.status === "new" && r.replies.length === 0, r.out)

check("list reading", JSON.stringify(listedHandles("@A, b\n@@c")) === '["a","b","c"]')

// A reply that tags the bot with no trade of its own: the post it answers is the thesis (one hop up).
async function runReply(post: any, lookups: Record<string, any>, seed: [string, any][] = []) {
  const store = new Map<string, any>([...seed, ["bots/official", { ...base, status: "live", listen: "anyone", xHandle: "trycommunist" }], ["stats/official", { fundUsd: 100, cashUsd: 100 }]])
  const replies: string[] = []
  const texts: string[] = []
  const asked: string[] = []
  const ctx = {
    bounded: {
      get: async (path: string) => (path.includes("/") ? (store.get(path) ?? null) : []),
      set: async (path: string, doc: any) => void store.set(path, { ...store.get(path), ...doc }),
      setMany: async (items: any[]) => items.forEach((i) => store.set(i.path, i.document)),
    },
    x: { mentions: async () => ({ posts: [post], newestId: post.id }), reply: async ({ postId, text }: any) => (replies.push(postId), texts.push(text), { postId: "r" + postId }) },
    services: {
      invoke: async (_slug: string, args: any) => (asked.push(args.tweet_id), { jobId: "j" + args.tweet_id, status: "succeeded", result: lookups[args.tweet_id] ?? null }),
      getJob: async () => ({ status: "failed" }),
    },
    ai: { run: async (_m: string, body: any) => ({ response: JSON.stringify(/replied to someone else/.test(body.messages[0].content) ? (/gm everyone/.test(body.messages[1].content) ? { call: true, direction: "none", tokens: [] } : { call: true, direction: "long", tokens: [M] }) : { call: true, direction: "none", tokens: [] }) }) },
    secrets: { get: async () => null },
    marketData: async () => GOOD,
  }
  const out: any = await readMentions(null, ctx)
  return { out, replies, texts, asked, store }
}
const reply = (id: string, text = "@trycommunist take this") => ({ id, authorUsername: "stranger", text, createdAt: new Date().toISOString() })
let q = await runReply(reply("1310000000000000900"), { "1310000000000000900": { in_reply_to_status_id_str: "1310000000000000800", in_reply_to_screen_name: "thesisguy" }, "1310000000000000800": { display_text: `long ${M}, volume is picking up`, author: { screen_name: "thesisguy" } } })
const rc = q.store.get("calls/1310000000000000900")
check("reply tag: both posts looked up, parent read, tagger is the caller, stored as new with the thesis", q.asked.join() === "1310000000000000900,1310000000000000800" && rc?.status === "new" && rc?.handle === "stranger" && rc?.thesisBy === "thesisguy" && rc?.mint === M && q.texts.length === 0, { asked: q.asked, texts: q.texts, rc })
q = await runReply(reply("1310000000000000901"), { "1310000000000000901": { in_reply_to_status_id_str: "1310000000000000801", in_reply_to_screen_name: "thesisguy" }, "1310000000000000801": { display_text: "gm everyone, great weather", author: { screen_name: "thesisguy" } } })
check("reply tag: a parent with no token gets the no-token reply", q.texts.length === 1 && /names no token/.test(q.texts[0]), q.texts)
q = await runReply(reply("1310000000000000902"), { "1310000000000000902": { in_reply_to_status_id_str: null } })
check("reply tag: not a reply, one lookup, the old ask", q.asked.join() === "1310000000000000902" && q.texts.length === 1 && /can't read this as a call/.test(q.texts[0]), { asked: q.asked, texts: q.texts })
q = await runReply(reply("1310000000000000903"), { "1310000000000000903": { in_reply_to_status_id_str: "1310000000000000803", in_reply_to_screen_name: "trycommunist" } })
check("reply tag: a reply to the bot's own post is not followed up", q.asked.join() === "1310000000000000903", q.asked)
const up = (id: string, text: string) => ({ [id]: { in_reply_to_status_id_str: "1310000000000000804", in_reply_to_screen_name: "thesisguy" }, "1310000000000000804": { display_text: text.slice(0, 280), text, author: { screen_name: "thesisguy" } } })
const long = `${"It held the range low all week. ".repeat(12)}Load up here.`
q = await runReply(reply("1310000000000000904", `@trycommunist long ${M}`), up("1310000000000000904", long))
const named = q.store.get("calls/1310000000000000904")
check("a tag with its own trade and no reason: the whole post above is the thesis", q.asked.length === 2 && named?.mint === M && named?.direction === "long" && named?.thesisBy === "thesisguy" && named?.thesisText === long, named)
q = await runReply({ ...reply("1310000000000000906", `@trycommunist long ${M}`), inReplyToUserId: null }, {})
check("the same tag when it is not a reply: nothing looked up, judged alone", q.asked.length === 0 && q.store.get("calls/1310000000000000906")?.status === "new", q.asked)
q = await runReply(reply("1310000000000000907", `@trycommunist long ${M}`), {}, [[`botstate/parents-${new Date().toISOString().slice(0, 10)}`, { n: 150 }]])
check("the day's lookups used up: judged on its own words", q.asked.length === 0 && q.store.get("calls/1310000000000000907")?.status === "new" && !q.store.get("calls/1310000000000000907")?.thesisBy, q.asked)
q = await runReply(reply("1310000000000000905", "@trycommunist " + "x".repeat(200)), {})
check("a long reply is not treated as take this: no lookup", q.asked.length === 0, q.asked)
console.log(bad ? `${bad} failed` : "all passed")
process.exit(bad ? 1 : 0)

// Checks that a bot that is not open yet ignores a stranger's tag. Runs the real tag reader against
// made-up tags, with stand-ins for the data store and for X that record every write and every reply.
// Run: node --experimental-strip-types --import ./scripts/ts-resolve.mjs scripts/test-closed.ts
import readMentions, { listedHandles } from "../functions/readMentions.ts"

const M = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263"
const tag = (id: string, authorUsername: string, text = `@shillmebot long ${M}`) => ({ id, authorUsername, text, createdAt: new Date().toISOString() })

async function run(bot: Record<string, unknown>, posts: any[]) {
  const store = new Map<string, any>([["bots/official", bot], ["stats/official", { fundUsd: 100, cashUsd: 100 }]])
  const writes: string[] = []
  const replies: string[] = []
  const ctx = {
    bounded: {
      get: async (path: string) => (path.includes("/") ? (store.get(path) ?? null) : []),
      set: async (path: string, doc: any) => void (writes.push(path), store.set(path, { ...store.get(path), ...doc })),
      setMany: async (items: any[]) => items.forEach((i) => (writes.push(i.path), store.set(i.path, i.document))),
    },
    x: {
      mentions: async () => ({ posts: posts.slice().reverse(), newestId: posts.at(-1)?.id }),
      reply: async ({ postId }: any) => (replies.push(postId), { postId: "r" + postId }),
    },
    secrets: { get: async () => null },
  }
  const out: any = await readMentions(null, ctx)
  return { out, writes, replies }
}

let bad = 0
const check = (name: string, ok: boolean, detail?: unknown) => {
  if (!ok) bad++
  console.log(ok ? "ok  " : "FAIL", name, detail === undefined ? "" : JSON.stringify(detail))
}
const base = { name: "Shill Me fund manager", xHandle: "shillmebot", official: true, callerShareBps: 5000 }
const onlyCursor = (writes: string[]) => writes.every((w) => w === "botstate/mentions")

// Not open, empty list: a full call, an unreadable tag and plain chatter from strangers.
let r = await run({ ...base, status: "closed", listen: "anyone", note: "" }, [tag("1", "stranger"), tag("2", "Other_One", "@shillmebot buy this"), tag("3", "third", "gm")])
check("closed, empty list: three strangers ignored", r.out.ignored === 3 && r.out.passed === 0 && r.out.dropped === 0 && r.out.incomplete === 0, r.out)
check("closed, empty list: no reply sent", r.replies.length === 0, r.replies)
check("closed, empty list: no call, caller or day record, no doorbell", onlyCursor(r.writes), r.writes)

// Not open, with a list: the stranger is still ignored, the listed handle is read.
r = await run({ ...base, status: "closed", listen: "anyone", note: "@Friend, second" }, [tag("4", "stranger"), tag("5", "friend")])
check("closed, with a list: stranger gets no reply", !r.replies.includes("4"), r.replies)
check("closed, with a list: stranger leaves no record", !r.writes.some((w) => w.includes("stranger") || w === "calls/4"), r.writes)
check("closed, with a list: the listed handle is acted on", r.replies.includes("5") && r.out.ignored === 1, r.out)

// A missing or empty author never passes.
r = await run({ ...base, status: "closed", listen: "anyone", note: "friend" }, [{ id: "6", text: `long ${M}` }])
check("closed: a tag with no author is not acted on", r.replies.length === 0 && onlyCursor(r.writes), r)

// Setup: the reader does not even read.
r = await run({ ...base, status: "setup", listen: "anyone" }, [tag("7", "stranger")])
check("setup: reader skips", r.out.skipped === "bot_not_live" && !r.writes.length && !r.replies.length, r.out)

// Open: the same stranger is acted on (here: told to connect), so the test can tell the two states apart.
r = await run({ ...base, status: "live", listen: "anyone" }, [tag("8", "stranger")])
check("live: a stranger's call is acted on", r.replies.includes("8"), r)

check("list reading", JSON.stringify(listedHandles("@A, b\n@@c")) === '["a","b","c"]')
console.log(bad ? `${bad} failed` : "all passed")
process.exit(bad ? 1 : 0)

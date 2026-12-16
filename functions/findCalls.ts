import { MIN_TRADE_USD } from "./lib/calls"
import { MARKET_READS_PER_DAY, counter } from "./lib/caps"
import { AI_READS_PER_DAY, lookupsWith, readTag } from "./lib/read"
import { marketData, perpMarket, perpSymbolOf } from "./lib/market"
import { numbersLine, quickJudge } from "./lib/judge"
import { quotePost } from "./lib/voice"
import { READS_PER_ROUND, RING_AFTER_SECONDS, RING_AT, SAME_PERSON_SECONDS, SAME_TOKEN_SECONDS, searchPosts, worthReading } from "./lib/find"

// The call finder: one round looks for one clear public trade call on X that nobody sent the bot, and gives it the
// same quick look and the same hard rules as a tagged call. `bots/official.findPerDay` is the one setting: how many a
// day, and 0 or missing is off. Tagged calls come first: while one is waiting, a round does nothing.
// It posts nothing: a function may only answer tags. So the line is saved as `draft`, and the agent posts it as a post of
// the bot's own with the caller's post link at the end, which X shows as a quote (the creator's word, 2026-12-16).
// A yes rings the agent at once, like any liked call. Passes are posted together, so ten of them do not cost ten runs.
// `{ dry: true }` writes nothing and counts nothing: it answers what the round would have judged, up to `want` calls.

const BOT_ID = "official"
const rows = (raw: any): any[] => (Array.isArray(raw) ? raw : raw?.data || raw?.documents || [])
const now = () => Math.floor(Date.now() / 1000)

export default async function (args: { dry?: boolean; want?: number }, ctx: any) {
  const db = ctx.bounded
  const dry = args?.dry === true
  const read = (path: string) => db.get(path).catch(() => null)
  const list = async (path: string, query: any) => rows(await db.get(path, query))
  const bot = await read(`bots/${BOT_ID}`)
  const stats = await read(`stats/${BOT_ID}`)
  if (bot?.status !== "live" || stats?.goalReachedAt) return { ok: true, skipped: "not_live" }
  const perDay = Math.max(0, Number(bot.findPerDay ?? 0))
  if (!dry && !perDay) return { ok: true, skipped: "off" }
  if (!dry) await ringForPasses(db, list)

  const found = counter(db, "found", perDay)
  const ai = counter(db, "ai", AI_READS_PER_DAY)
  const marketReads = counter(db, "market", MARKET_READS_PER_DAY)
  if (!dry) {
    if (!(await found.left())) return { ok: true, skipped: "enough_today" }
    if ((stats?.cashUsd ?? 0) < MIN_TRADE_USD) return { ok: true, skipped: "no_cash" }
    const waiting = [...(await list("calls", { filter: { status: "new" }, limit: 1 })), ...(await list("calls", { filter: { status: "liked" }, limit: 1 }))]
    if (waiting.length) return { ok: true, skipped: "calls_waiting" }
  }

  const t = now()
  const own = String(bot.xHandle ?? "").toLowerCase()
  let posts
  let seen = 0
  try {
    const timeline = await searchPosts(ctx, t)
    seen = timeline.length
    posts = worthReading(timeline, t, own)
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "search_failed" }
  }
  const key = (await ctx.secrets?.get?.("COINGECKO_API_KEY")) || null
  const skipped: string[] = []
  const judged: any[] = []
  const want = dry ? Math.min(3, Math.max(1, Number(args?.want ?? 1))) : 1
  const mintsHere = new Set<string>()
  let reads = 0
  for (const post of posts) {
    if (judged.length >= want || reads >= READS_PER_ROUND) break
    const skip = (why: string) => void skipped.push(`${post.id}:${why}`)
    if (await read(`calls/${post.id}`)) { skip("seen"); continue }
    if (((await read(`callers/${post.handle}`))?.blockedUntil ?? 0) > t) { skip("opted_out"); continue }
    const theirs = await list("calls", { filter: { handle: post.handle }, sort: { createdAt: -1 }, limit: 1 })
    if (theirs[0] && t - (theirs[0].createdAt ?? 0) < SAME_PERSON_SECONDS) { skip("same_person"); continue }
    if (!dry && !(await ai.take())) break
    reads++
    const reading = await readTag(post.text, { postId: `found-${post.id}`, key, ai: ctx.ai, ageSeconds: t - post.postedAt, lookups: lookupsWith(db), found: true })
    // Only a clear one: one token, one direction, and no guess about which token the name means.
    if (reading.kind !== "call" || (reading.tokenBy === "name" && !reading.tokenSure)) { skip(reading.kind === "call" ? "unsure_token" : reading.kind === "ignore" ? reading.why : reading.kind); continue }
    const { mint, direction } = reading
    const perp = perpSymbolOf(mint)
    if (mintsHere.has(mint) || (perp && bot.perpOnly !== true)) { skip("token"); continue }
    const same = await list("calls", { filter: { mint }, sort: { createdAt: -1 }, limit: 10 })
    if (same.some((c) => ["new", "liked", "taken"].includes(c.status) || (c.found && t - (c.createdAt ?? 0) < SAME_TOKEN_SECONDS))) { skip("token_busy"); continue }
    if (!dry && !(await marketReads.take())) break
    let market: any
    try {
      market = perp ? await perpMarket(perp, stats?.fundUsd ?? null, key) : await marketData(mint, key, stats?.fundUsd ?? null)
    } catch (error) {
      skip(`market:${error instanceof Error ? error.message : "failed"}`)
      continue
    }
    if (!market.hardRules?.pass || (direction === "short" && !market.hardRules?.short?.pass)) { skip("hard_rules"); continue }
    const caller = (await read(`callers/${post.handle}`)) ?? {}
    const closes = await list("trades", { filter: { status: "closed" }, sort: { closedAt: -1 }, limit: 6 }).catch(() => [])
    const notes = closes.filter((c) => c.review).map((c) => `${c.token} ${c.direction}: ${c.review}`)
    const quick = await quickJudge(ctx.ai, { postId: `found-${post.id}`, text: post.text, token: market.symbol ?? null, direction, market, caller, fundUsd: stats?.fundUsd ?? null, cashUsd: stats?.cashUsd ?? null, notes, found: { handle: post.handle } })
    if ("failed" in quick) { skip(`judge:${quick.failed}`); continue }
    mintsHere.add(mint)
    judged.push({ postId: post.id, handle: post.handle, text: post.text, token: market.symbol, direction, take: quick.take, line: quick.reply, ...(quick.reply ? { post: quotePost(quick.reply, post.handle, post.id) } : {}), gate: quick.gate, reasons: quick.reasons, costMicroUsd: (quick.costMicroUsd ?? 0) + (reading.costMicroUsd ?? 0) })
    if (dry) continue

    // A tag on this very post may have come in meanwhile: it wins.
    if (await read(`calls/${post.id}`)) return { ok: true, skipped: "tagged_meanwhile" }
    await found.take()
    const at = now()
    const numbers = numbersLine(market)
    const dayPath = `days/${BOT_ID}-${new Date().toISOString().slice(0, 10)}`
    const day = await read(dayPath)
    await db.setMany([
      {
        path: `calls/${post.id}`,
        document: {
          botId: BOT_ID, postId: post.id, handle: post.handle, text: post.text.slice(0, 600), mint, direction, found: true,
          readBy: reading.readBy, tokenBy: reading.tokenBy, ...(reading.tokenSure ? { tokenSure: true } : {}),
          token: market.symbol ?? null, market: JSON.stringify(market), postedAt: post.postedAt, createdAt: at,
          judgedBy: "quick", quickTake: quick.take, quickVerdict: quick.reasons,
          ...(quick.take
            ? { status: "liked", likedAt: at, verdict: `Liked at the quick look. Nothing is bought yet: the fund manager is looking closer and sizing it.\n\n${quick.reasons}\n\n${numbers}` }
            : { status: "dropped", judgedAt: at, reason: quick.reply || "Passed at the quick look.", verdict: `Passed at the quick look. ${quick.reasons}\n\n${numbers}`, ...(quick.reply ? { draft: quick.reply } : {}) }),
        },
      },
      { path: `callers/${post.handle}`, document: { calls: (caller.calls ?? 0) + 1, lastCallAt: at, updatedAt: at } },
      { path: dayPath, document: { botId: BOT_ID, day: dayPath.slice(-10), calls: (day?.calls ?? 0) + 1, updatedAt: at } },
    ])
    if (quick.take) await db.set(`doorbells/calls-${at}-${post.id}`, { kind: "calls", count: 1, refs: post.id, createdAt: at })
    else {
      const s = (await read(`stats/${BOT_ID}`)) ?? {}
      await db.set(`stats/${BOT_ID}`, { calls: (s.calls ?? 0) + 1, dropped: (s.dropped ?? 0) + 1, updatedAt: at })
    }
  }
  return { ok: true, ...(dry ? { dry } : {}), seen, worth: posts.length, reads, judged, skipped }
}

/** Rings the agent once for the passes waiting to be posted: at five of them, or once the oldest has waited six hours. */
async function ringForPasses(db: any, list: (path: string, query: any) => Promise<any[]>) {
  const t = now()
  const waiting = (await list("calls", { filter: { found: true, status: "dropped" }, sort: { createdAt: -1 }, limit: 30 })).filter((c) => !c.replyId && !c.rungAt)
  if (!waiting.length) return
  const oldest = Math.min(...waiting.map((c) => c.createdAt ?? t))
  if (waiting.length < RING_AT && t - oldest < RING_AFTER_SECONDS) return
  for (const c of waiting) await db.set(`calls/${c.postId}`, { rungAt: t })
  await db.set(`doorbells/found-${t}`, { kind: "found", count: waiting.length, refs: waiting.map((c) => c.postId).join(",").slice(0, 900), createdAt: t })
}

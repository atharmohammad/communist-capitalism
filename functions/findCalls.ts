import { MIN_TRADE_USD } from "./lib/calls"
import { MARKET_READS_PER_DAY, counter } from "./lib/caps"
import { AI_READS_PER_DAY, type Reading, lookupsWith, readTag } from "./lib/read"
import { marketData, perpMarket, perpSymbolOf } from "./lib/market"
import { numbersLine, quickJudge } from "./lib/judge"
import { quotePost } from "./lib/voice"
import { type Found, JUDGED_PER_DAY, JUDGED_PER_ROUND, MIN_VIEWS_TO_ROAST, PASS_SHARE, READS_PER_ROUND, SAME_PERSON_SECONDS, SAME_TOKEN_SECONDS, searchPosts, worthReading } from "./lib/find"

// The call finder: a round searches public X posts for clear trade calls nobody sent the bot, and gives the few best seen
// the same quick look and the same hard rules as a tagged call. `bots/official.findPerDay` is the one setting: how many
// posts a day, and 0 or missing is off. Tagged calls come first: while one is waiting, a round does nothing.
// Most of what it judges is dropped in silence. Every like goes to the agent. With no like, one pass may be posted: the
// most seen call whose line the judge itself calls funny. A pass nobody would miss leaves no call and no count, only its
// id in `botstate/foundseen`, so no post is ever looked at twice.
// It posts nothing: a function may only answer tags. So the line is saved as `draft` and the agent is rung at once, and
// posts it with the caller's post link at the end, which X shows as a quote (the creator's word, 2026-12-16).
// `{ dry: true }` writes nothing and counts nothing: it answers everything the round judged, and which it would post.

const BOT_ID = "official"
/** Posts already looked at. A post is only read while it is under three hours old, so the last few hundred are enough. */
const SEEN = "botstate/foundseen"
const SEEN_KEPT = 300
const rows = (raw: any): any[] => (Array.isArray(raw) ? raw : raw?.data || raw?.documents || [])
const now = () => Math.floor(Date.now() / 1000)

export default async function (args: { dry?: boolean }, ctx: any) {
  const db = ctx.bounded
  const dry = args?.dry === true
  const read = (path: string) => db.get(path).catch(() => null)
  const list = async (path: string, query: any) => rows(await db.get(path, query))
  const bot = await read(`bots/${BOT_ID}`)
  const stats = await read(`stats/${BOT_ID}`)
  if (bot?.status !== "live" || stats?.goalReachedAt) return { ok: true, skipped: "not_live" }
  const perDay = Math.max(0, Number(bot.findPerDay ?? 0))
  if (!dry && !perDay) return { ok: true, skipped: "off" }

  const t = now()
  const ai = counter(db, "ai", AI_READS_PER_DAY)
  const marketReads = counter(db, "market", MARKET_READS_PER_DAY)
  const judges = counter(db, "foundjudged", JUDGED_PER_DAY)
  const ours = await list("calls", { filter: { found: true }, sort: { createdAt: -1 }, limit: 60 })
  const lines = ours.map((c) => c.replyText || c.draft).filter(Boolean).slice(0, 10)
  // What went out today, read from the calls themselves: a like the agent refused without a post is not a post.
  const today = ours.filter((c) => (c.createdAt ?? 0) >= t - (t % 86_400))
  const passes = today.filter((c) => c.status === "dropped" && (c.replyId || c.draft)).length
  const room = perDay - passes - today.filter((c) => c.status !== "dropped").length
  const passRoom = Math.min(room, Math.floor(perDay * PASS_SHARE) - passes)
  if (!dry) {
    if (room <= 0) return { ok: true, skipped: "enough_today" }
    if ((stats?.cashUsd ?? 0) < MIN_TRADE_USD) return { ok: true, skipped: "no_cash" }
    const waiting = [...(await list("calls", { filter: { status: "new" }, limit: 1 })), ...(await list("calls", { filter: { status: "liked" }, limit: 1 }))]
    if (waiting.length) return { ok: true, skipped: "calls_waiting" }
  }

  const own = String(bot.xHandle ?? "").toLowerCase()
  const before = String((await read(SEEN))?.value ?? "").split(",").filter(Boolean)
  let posts: Found[]
  let seen = 0
  let looked: unknown[] = []
  try {
    const timeline = await searchPosts(ctx, t)
    seen = timeline.length
    posts = worthReading(timeline, t, own)
    if (dry) looked = timeline.map((p: any) => ({ id: p?.tweet_id, views: p?.views, followers: p?.author?.followers_count, text: String(p?.text ?? "").slice(0, 160), kept: posts.some((k) => k.id === String(p?.tweet_id)) }))
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "search_failed" }
  }
  const key = (await ctx.secrets?.get?.("COINGECKO_API_KEY")) || null
  const skipped: string[] = []
  const skip = (post: Found, why: string) => void skipped.push(`${post.id}:${why}`)

  // Most seen first. The reads run side by side: the function has minutes, not the day.
  const fresh: Found[] = []
  const people = new Set<string>()
  for (const post of posts) {
    if (fresh.length >= READS_PER_ROUND) break
    if (before.includes(post.id) || (await read(`calls/${post.id}`))) { skip(post, "seen"); continue }
    if (((await read(`callers/${post.handle}`))?.blockedUntil ?? 0) > t) { skip(post, "opted_out"); continue }
    const theirs = await list("calls", { filter: { handle: post.handle }, sort: { createdAt: -1 }, limit: 1 })
    if (people.has(post.handle) || (theirs[0] && t - (theirs[0].createdAt ?? 0) < SAME_PERSON_SECONDS)) { skip(post, "same_person"); continue }
    if (!dry && !(await ai.take())) break
    people.add(post.handle)
    fresh.push(post)
  }
  const readings = await Promise.all(fresh.map((post) => readTag(post.text, { postId: `found-${post.id}`, key, ai: ctx.ai, ageSeconds: t - post.postedAt, lookups: lookupsWith(db), found: true })))

  // Only clear ones: one token, one direction, and no guess about which token the name means.
  const picked: { post: Found; reading: Extract<Reading, { kind: "call" }>; market: any }[] = []
  // A read that found the token search down is tried again next round.
  const tooWeak = new Set<string>()
  const done = fresh.filter((_, i) => readings[i].kind !== "retry").map((post) => post.id)
  for (const [i, post] of fresh.entries()) {
    const reading = readings[i]
    if (picked.length >= JUDGED_PER_ROUND) { if (done.includes(post.id)) done.splice(done.indexOf(post.id), 1); continue }
    if (reading.kind !== "call" || (reading.tokenBy === "name" && !reading.tokenSure)) { skip(post, reading.kind === "call" ? "unsure_token" : reading.kind === "ignore" ? reading.why : reading.kind === "ask" ? `ask_${reading.ask}` : reading.kind); continue }
    const { mint, direction } = reading
    if (tooWeak.has(mint)) { skip(post, "hard_rules"); continue }
    const perp = perpSymbolOf(mint)
    // The switch for assets with no Solana pool, the same one tagged calls are held to. It is on.
    if (perp && bot.perpOnly !== true) { skip(post, "perp_only_off"); continue }
    const same = await list("calls", { filter: { mint }, sort: { createdAt: -1 }, limit: 10 })
    if (picked.some((p) => p.reading.mint === mint && p.reading.direction === direction) || same.some((c) => ["new", "liked", "taken"].includes(c.status) || (c.found && t - (c.createdAt ?? 0) < SAME_TOKEN_SECONDS))) { skip(post, "token_busy"); continue }
    if (!dry && !(await marketReads.take())) break
    let market: any
    try {
      market = perp ? await perpMarket(perp, stats?.fundUsd ?? null, key) : await marketData(mint, key, stats?.fundUsd ?? null)
    } catch (error) {
      skip(post, `market:${error instanceof Error ? error.message : "failed"}`)
      continue
    }
    if (!market.hardRules?.pass) tooWeak.add(mint)
    if (!market.hardRules?.pass || (direction === "short" && !market.hardRules?.short?.pass)) { skip(post, "hard_rules"); continue }
    if (!dry && !(await judges.take())) break
    picked.push({ post, reading, market })
  }
  const closes = picked.length ? await list("trades", { filter: { status: "closed" }, sort: { closedAt: -1 }, limit: 6 }).catch(() => []) : []
  const notes = closes.filter((c) => c.review).map((c) => `${c.token} ${c.direction}: ${c.review}`)
  const judged = (
    await Promise.all(
      picked.map(async (p) => {
        const caller = (await read(`callers/${p.post.handle}`)) ?? {}
        const quick = await quickJudge(ctx.ai, { postId: `found-${p.post.id}-${t}`, text: p.post.text, token: p.market.symbol ?? null, direction: p.reading.direction, market: p.market, caller, fundUsd: stats?.fundUsd ?? null, cashUsd: stats?.cashUsd ?? null, notes, found: { handle: p.post.handle, views: p.post.views, lines } })
        if ("failed" in quick) { skip(p.post, `judge:${quick.failed}`); if (done.includes(p.post.id)) done.splice(done.indexOf(p.post.id), 1); return null }
        return { ...p, caller, quick }
      }),
    )
  ).filter((j) => j !== null)

  // Every like goes on, one per token. With none, the most seen call whose line is worth posting. The rest is silence.
  const likes = judged.filter((j, i) => j.quick.take && judged.findIndex((o) => o.quick.take && o.reading.mint === j.reading.mint) === i).slice(0, Math.max(0, dry ? 99 : room))
  const roast = judged.find((j) => !j.quick.take && j.quick.worthPosting && j.quick.reply && j.post.views >= MIN_VIEWS_TO_ROAST)
  const going = likes.length ? likes : roast && (dry || passRoom > 0) ? [roast] : []
  const report = judged.map(({ post, reading, market, quick }) => ({ postId: post.id, handle: post.handle, views: post.views, text: post.text, token: market.symbol, direction: reading.direction, take: quick.take, worthPosting: quick.worthPosting ?? false, goes: going.some((g) => g.post.id === post.id), ...(quick.reply ? { post: quotePost(quick.reply, post.handle, post.id) } : {}), gate: quick.gate, reasons: quick.reasons, costMicroUsd: quick.costMicroUsd ?? null }))
  const answer = { ok: true, ...(dry ? { dry } : {}), seen, worth: posts.length, reads: fresh.length, readCostMicroUsd: readings.reduce((sum, r) => sum + (("costMicroUsd" in r && r.costMicroUsd) || 0), 0), judged: report, skipped }
  if (dry) return { ...answer, looked, read: fresh.map((post, i) => ({ ...post, reading: readings[i] })) }

  await db.set(SEEN, { value: [...before, ...done].slice(-SEEN_KEPT).join(","), updatedAt: t })
  for (const { post, reading, market, caller, quick } of going) {
    // A tag on this very post may have come in meanwhile: it wins.
    if (await read(`calls/${post.id}`)) continue
    const at = now()
    const numbers = numbersLine(market)
    const dayPath = `days/${BOT_ID}-${new Date().toISOString().slice(0, 10)}`
    const day = await read(dayPath)
    await db.setMany([
      {
        path: `calls/${post.id}`,
        document: {
          botId: BOT_ID, postId: post.id, handle: post.handle, text: post.text.slice(0, 600), mint: reading.mint, direction: reading.direction, found: true,
          readBy: reading.readBy, tokenBy: reading.tokenBy, ...(reading.tokenSure ? { tokenSure: true } : {}),
          token: market.symbol ?? null, market: JSON.stringify(market), postedAt: post.postedAt, createdAt: at,
          judgedBy: "quick", quickTake: quick.take, quickVerdict: quick.reasons,
          ...(quick.take
            ? { status: "liked", likedAt: at, verdict: `Liked at the quick look. Nothing is bought yet: the fund manager is looking closer and sizing it.\n\n${quick.reasons}\n\n${numbers}` }
            : { status: "dropped", judgedAt: at, reason: quick.reply, draft: quick.reply, verdict: `Passed at the quick look. ${quick.reasons}\n\n${numbers}` }),
        },
      },
      { path: `callers/${post.handle}`, document: { calls: (caller.calls ?? 0) + 1, lastCallAt: at, updatedAt: at } },
      { path: dayPath, document: { botId: BOT_ID, day: dayPath.slice(-10), calls: (day?.calls ?? 0) + 1, updatedAt: at } },
    ])
    if (!quick.take) {
      const s = (await read(`stats/${BOT_ID}`)) ?? {}
      await db.set(`stats/${BOT_ID}`, { calls: (s.calls ?? 0) + 1, dropped: (s.dropped ?? 0) + 1, updatedAt: at })
    }
    // Rung at once, take or pass: the caller is notified, so a late roast is a stale one.
    await db.set(`doorbells/${quick.take ? "calls" : "found"}-${at}-${post.id}`, { kind: quick.take ? "calls" : "found", count: 1, refs: post.id, createdAt: at })
  }
  return answer
}

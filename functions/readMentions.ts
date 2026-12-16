import { BLOCK_SECONDS, MIN_TRADE_USD, STRIKES_BEFORE_WARNING, replies } from "./lib/calls"
import { CALLS_TO_JUDGE_PER_DAY, MARKET_READS_PER_DAY, READER_REPLIES_PER_DAY, REPLIES_PER_HANDLE_DAY, TAGS_PER_HANDLE_DAY, counter } from "./lib/caps"
import { AI_READS_PER_DAY, lookupsWith, needsParent, readReply, readTag, strip, underPost } from "./lib/read"
import { MAX_TAG_CHARS, PARENT_READS_PER_DAY, parentOf, type Parent } from "./lib/parent"
import { marketData, perpMarket, perpSymbolOf } from "./lib/market"
import { numbersLine, planJudge, quickJudge, type PlanLegIn } from "./lib/judge"
import { REMEMBERED, ownPost, typedAtBot, writeRoast } from "./lib/roast"

// The tag reader. Reads the bot's new tags on X, works out which token and direction each asks for
// (code for the plainest, AI for the rest: functions/lib/read.ts), asks when it cannot tell,
// drops what the bot cannot trade and says why, and gives every call that passes the hard rules its first judgement
// on the spot (functions/lib/judge.ts): one AI call on the market numbers already read, and the reply posted at once,
// each call as soon as it is judged. A no ends there, with the verdict and full reasons on the call's page, and the
// agent is not rung. A yes says the fund manager likes the call and is sizing it up, never that it bought, and rings
// the agent to look closer, size and place the trade, or refuse it. It never trades.
// A burst of tags is read side by side: the slow steps (reading a tag, reading the market, judging) run together,
// while every record is still written in the order the tags were posted.
// Anyone on X can call: a caller is their X handle, and no sign-in or wallet is needed. Signing in on the site
// and connecting X is only how the owner of a handle claims what it earned.
// The gate is a switch: `bots/official.status` `closed` (or `listen` `list`) brings back the listed handles only.
// Daily caps (functions/lib/caps.ts) keep a flood of tags from draining the credits.

const BOT_ID = "official"
const rows = (raw: any): any[] => (Array.isArray(raw) ? raw : raw?.data || raw?.documents || [])
const now = () => Math.floor(Date.now() / 1000)
/** A live call holds its token. One the bot found itself holds it only once it is a trade: tagged calls come first. */
const holdsToken = (c: any) => c.status === "taken" || (!c.found && (c.status === "new" || c.status === "liked"))

export default async function (_args: unknown, ctx: any) {
  const db = ctx.bounded
  const read = (path: string) => db.get(path).catch(() => null)
  const state = await read("botstate/mentions")
  const bot = await read(`bots/${BOT_ID}`)
  // `closed`: the gate is on. The bot reads its tags so its place in the feed keeps up, and acts only on
  // handles in its list, whatever `listen` says. An empty list means nobody.
  const closed = bot?.status === "closed"
  if (!bot || (bot.status !== "live" && !closed)) return { ok: true, skipped: "bot_not_live" }
  // Once the goal is recorded the bot stops: no tag is read, stored or answered.
  const stats = await read(`stats/${BOT_ID}`)
  if (stats?.goalReachedAt) return { ok: true, skipped: "goal_reached" }

  let page: any
  try {
    page = await ctx.x.mentions({ ...(state?.value ? { sinceId: state.value } : {}), max: 20 })
  } catch (error) {
    const why = xProblem(error) ?? (error instanceof Error && error.message ? error.message : "x_read_failed")
    await health(db, `x_read:${why}`)
    return { ok: false, error: why }
  }
  // A read X refused can come back as an answer instead of an error. It is never "no new tags".
  const list = page?.posts ?? page?.data
  const refused = xProblem(page) ?? (Array.isArray(list) ? null : "x_read_no_list")
  if (refused) {
    await health(db, `x_read:${refused}`)
    return { ok: false, error: refused }
  }
  const posts: any[] = list.slice().reverse()
  if (!posts.length) {
    await health(db, null)
    const left = await staleNew(db)
    return left.length ? finish(db, state, left, { read: 0 }, null) : { ok: true, read: 0 }
  }

  const key = (await ctx.secrets?.get?.("COINGECKO_API_KEY")) || null
  const own = String(bot.xHandle ?? "").toLowerCase()
  // `ctx.lookups` is the test feed's stand-in; live, a name two tokens share is settled with the bot's own past trades.
  const lookups = ctx.lookups ?? lookupsWith(db)
  const listed = listedHandles(bot.note)
  const listOnly = closed || bot.listen === "list"
  const passed: string[] = []
  const counts = { read: posts.length, ignored: 0, incomplete: 0, dropped: 0, passed: 0, ai: 0, replyFailed: 0, quickYes: 0, quickNo: 0, roasted: 0, answered: 0 }

  // Calls a day: every tag that names a token and a direction counts once, on the UTC day it was read.
  // The count is written in the same batch as the call's own record, so a stored call is never counted twice.
  let dayCount: { path: string; day: string; calls: number } | null = null
  const dayWrite = async () => {
    const day = new Date().toISOString().slice(0, 10)
    if (dayCount?.day !== day) {
      const path = `days/${BOT_ID}-${day}`
      dayCount = { path, day, calls: (await read(path))?.calls ?? 0 }
    }
    dayCount.calls++
    return { path: dayCount.path, document: { botId: BOT_ID, day, calls: dayCount.calls, updatedAt: now() } }
  }

  // One counter per name for the whole read, so replies posted side by side count from the same number.
  const counters = new Map<string, ReturnType<typeof counter>>()
  const count = (name: string, cap: number) => counters.get(name) ?? (counters.set(name, counter(db, name, cap)), counters.get(name)!)
  const readerReplies = count("replies", READER_REPLIES_PER_DAY)
  const marketReads = count("market", MARKET_READS_PER_DAY)
  const toJudge = count("judge", CALLS_TO_JUDGE_PER_DAY)
  // A reply, inside the day's caps: per handle first, then for everyone together. Past a cap nothing is posted.
  const reply = async (postId: string, text: string, handle: string): Promise<string | null> => {
    if (!(await count(`hr-${handle}`, REPLIES_PER_HANDLE_DAY).take())) return null
    if (!(await readerReplies.take())) return null
    try {
      const out = await ctx.x.reply({ postId, text })
      const id = out?.postId ?? out?.id ?? null
      if (!id) counts.replyFailed++
      return id
    } catch {
      counts.replyFailed++
      return null
    }
  }

  // The two slow reads of a tag, each made once and kept: what the tag says, and the token's market numbers.
  const readings = new Map<string, Promise<any>>()
  const markets = new Map<string, Promise<any>>()
  const marketsUsed = new Set<string>()
  const quiet = <T,>(p: Promise<T>): Promise<T> => (p.catch(() => null), p)
  const readOnce = (post: any, ai: any, t: number): Promise<any> => {
    const id = String(post.id)
    if (!readings.has(id)) {
      const postedAt = Math.floor(Date.parse(post.createdAt ?? "") / 1000) || t
      readings.set(id, quiet(readTag(post.text, { postId: id, key, ai, ageSeconds: t - postedAt, lookups })))
    }
    return readings.get(id)!
  }
  // `ctx.marketData` exists only in the test-chain feed (functions/testFeed.ts), which hands in a snapshot read from
  // the live data source moments before; the platform never sets it.
  const marketOnce = (mint: string): Promise<any> => {
    // An asset traded as a perp alone ("perp:GOLD") is read from CoinGecko and Phoenix; a token from its busiest Solana pool.
    const perp = perpSymbolOf(mint)
    const readIt = () => (ctx.marketData ? ctx.marketData(mint, key, stats?.fundUsd ?? null) : perp ? perpMarket(perp, stats?.fundUsd ?? null, key) : marketData(mint, key, stats?.fundUsd ?? null))
    if (!markets.has(mint)) markets.set(mint, quiet(Promise.resolve().then(readIt)))
    return markets.get(mint)!
  }
  // Start the slow reads for the whole batch now, side by side, so a burst does not queue behind itself. Only for tags
  // the caps would let through, and never more than the day has left; the loop below still decides everything, in order.
  if (posts.length > 1) {
    const t0 = now()
    const day0 = new Date().toISOString().slice(0, 10)
    let aiLeft = ctx.ai ? AI_READS_PER_DAY - ((await read(`botstate/ai-${day0}`))?.n ?? 0) : 0
    let marketLeft = await marketReads.left()
    const looked = await Promise.all(
      posts.map(async (post) => {
        const handle = String(post.authorUsername ?? "").toLowerCase()
        if (!handle || handle === own || !/^[a-z0-9_]{1,15}$/.test(handle) || (listOnly && !listed.includes(handle))) return null
        const [known, caller, tagged] = await Promise.all([read(`calls/${String(post.id)}`), read(`callers/${handle}`), read(`botstate/h-${handle}-${day0}`)])
        if (known || (caller?.blockedUntil ?? 0) > t0 || (bot.listen === "follows" && caller?.follows !== true)) return null
        return { post, handle, tagged: tagged?.n ?? 0 }
      }),
    )
    const ahead = new Map<string, number>()
    for (const one of looked) {
      if (!one) continue
      const mine = (ahead.get(one.handle) ?? 0) + 1
      ahead.set(one.handle, mine)
      if (one.tagged + mine > TAGS_PER_HANDLE_DAY) continue
      void readOnce(one.post, aiLeft-- > 0 ? ctx.ai : null, t0).then((reading) => {
        if (reading?.kind === "call" && reading.mint && marketLeft-- > 0) void marketOnce(reading.mint)
      }).catch(() => null)
    }
  }

  // The quick judgements under way: each posts its reply the moment it is judged; the read waits for them all before it ends.
  const judging: Promise<void>[] = []
  // Calls the quick judge could not judge (no AI, no answer): they go to the agent as `new`, rung once for the batch.
  const unjudged: string[] = []
  // Replies the voice gate refused, with why (the set sentence went out instead), and judgements that failed, with why
  // (the call went to the agent). Answered with the read, for the logs.
  const gated: { postId: string; problems: string[] }[] = []
  // The fund manager's totals, moved one write at a time so two quick verdicts never start from the same count.
  let statsQueue: Promise<unknown> = Promise.resolve()
  const countDropped = () =>
    (statsQueue = statsQueue.then(async () => {
      const s = (await read(`stats/${BOT_ID}`)) ?? {}
      await db.set(`stats/${BOT_ID}`, { calls: (s.calls ?? 0) + 1, dropped: (s.dropped ?? 0) + 1, updatedAt: now() })
    }).catch(() => null))
  // The fund manager's notes from its latest closes, read once per read and only when a call is judged.
  let notesOnce: Promise<string[]> | null = null
  const closeNotes = () =>
    (notesOnce ??= Promise.resolve(db.get("trades", { filter: { status: "closed" }, sort: { closedAt: -1 }, limit: 6 }))
      .then((found: any) => rows(found).map((t: any) => (t.review ? `${t.token} ${t.direction}, ${typeof t.gainPct === "number" ? `${t.gainPct > 0 ? "+" : ""}${Number(t.gainPct.toFixed(1))}%` : (t.pnlUsd ?? 0) >= 0 ? "won" : "lost"}: ${t.review}` : "")).filter(Boolean))
      .catch(() => []))
  const judgeOne = async (job: { postId: string; handle: string; text: string; thesis: Parent | null; lead: string; token: string | null; direction: string; market: any; caller: any }) => {
    const { postId, handle } = job
    const quick = await quickJudge(ctx.ai, { postId, text: job.text, thesis: job.thesis, token: job.token, direction: job.direction, market: job.market, caller: job.caller, fundUsd: stats?.fundUsd ?? null, cashUsd: stats?.cashUsd ?? null, notes: await closeNotes() }).catch((error) => ({ failed: `error: ${error instanceof Error ? error.message : "unknown"}` }))
    if ("failed" in quick) {
      gated.push({ postId, problems: [quick.failed] })
      unjudged.push(postId)
      return
    }
    const text = job.lead + quick.reply
    if (quick.gate.length) gated.push({ postId, problems: quick.gate })
    const replyId = await reply(postId, text, handle)
    const t = now()
    const said = replyId ? { replyId, replyText: text, repliedAt: t } : {}
    const numbers = numbersLine(job.market)
    if (!quick.take) {
      await db.set(`calls/${postId}`, { status: "dropped", judgedBy: "quick", quickTake: false, reason: quick.reply, verdict: `Passed at the quick look. ${quick.reasons}\n\n${numbers}`, quickVerdict: quick.reasons, judgedAt: t, ...said })
      await countDropped()
      counts.quickNo++
      return
    }
    // Liked is not taken: nothing is bought here. The agent is rung for this one call, now.
    await db.set(`calls/${postId}`, { status: "liked", judgedBy: "quick", quickTake: true, verdict: `Liked at the quick look. Nothing is bought yet: the fund manager is looking closer and sizing it.\n\n${quick.reasons}\n\n${numbers}`, quickVerdict: quick.reasons, likedAt: t, ...said })
    await db.set(`doorbells/calls-${t}-${postId}`, { kind: "calls", count: 1, refs: postId, createdAt: t })
    counts.quickYes++
  }

  // A call that names several tokens, or a plan with several legs. Nobody is asked to post again: every token is read,
  // the ones the bot cannot trade are set aside with the reason, and one judgement works out which legs apply now and
  // which one or two are worth a closer look. Each taken leg becomes its own trade, at most two from one tweet.
  // It is judged once: nothing here re-checks a plan later.
  const planOne = async (job: { post: any; postId: string; handle: string; caller: any; reading: any; thesis: Parent | null; postedAt: number; t: number }): Promise<string | void> => {
    const { post, postId, handle, caller, reading, thesis, postedAt, t } = job
    const lead = thesis ? replies.thesisFrom(thesis.author) : ""
    const base = {
      botId: BOT_ID,
      postId,
      handle,
      text: String(post.text ?? "").slice(0, 600),
      readBy: reading.readBy,
      tokenBy: "plan",
      ...(thesis ? { thesisPostId: thesis.id, thesisBy: thesis.author, thesisText: thesis.text.slice(0, 600) } : {}),
      postedAt,
      createdAt: t,
    }
    type Leg = { token: string; mint: string | null; perp?: string; direction: string | null; state: "new" | "liked" | "passed" | "untradable"; why: string }
    const legs: Leg[] = []
    const ready: (PlanLegIn & { leg: Leg })[] = []
    const link = await read(`handles/${handle}`)
    for (const token of reading.tokens as any[]) {
      const leg: Leg = { token: String(token.as).replace(/^\$/, "").toUpperCase().slice(0, 44), mint: token.mint ?? null, ...(token.perp ? { perp: token.perp } : {}), direction: null, state: "untradable", why: "" }
      if (token.mint && token.tokenBy === "address") leg.token = token.mint.slice(0, 4) + "..." + token.mint.slice(-4)
      legs.push(leg)
      if (!token.mint) {
        leg.why = token.problem === "ambiguous" ? "More than one Solana token goes by that name, so it was not guessed." : "No tradable token or perp by that name was found."
        continue
      }
      if (token.perp && bot.perpOnly !== true) {
        leg.why = "It trades only as a perp, with no Solana pool, and the fund manager is not cleared for those yet."
        continue
      }
      const sameMint = rows(await db.get("calls", { filter: { mint: token.mint }, sort: { createdAt: -1 }, limit: 10 }).catch(() => []))
      if (sameMint.find(holdsToken)) {
        leg.why = "Another call on it is still live. One call per token."
        continue
      }
      if (!(await marketReads.take())) {
        leg.why = "The day's market reads were used up."
        continue
      }
      let market: any
      marketsUsed.add(token.mint)
      try {
        market = await marketOnce(token.mint)
      } catch (error) {
        const code = error instanceof Error ? error.message : ""
        if (code === "not_found" || code === "no_pool" || code === "bad_mint") {
          leg.why = "No market was found for it."
          continue
        }
        return `market_data:${code || "failed"}`
      }
      if (market.symbol) leg.token = String(market.symbol)
      if (!market.hardRules?.pass) {
        leg.why = market.perpOnly
          ? market.hardRules?.priceAgrees === false
            ? `The perp's price and CoinGecko's price are ${Math.abs(market.venue?.phoenix?.basisPct ?? 0)}% apart, and above 5% I trust neither.`
            : `It fails the hard rules on its perp market: open interest $${market.hardRules?.liquidity?.value ?? "unknown"} against a $50,000 floor, listed ${market.hardRules?.poolAge?.days ?? "unknown"} days against 7${market.hardRules?.open === false ? ", and the market is closed now" : ""}.`
          : `It fails the hard rules: ${!market.hardRules?.liquidity?.pass ? `$${market.hardRules?.liquidity?.value ?? "unknown"} of liquidity against a $50,000 floor` : `a pool ${market.hardRules?.poolAge?.days ?? "unknown"} days old against 7`}.`
        continue
      }
      const canLong = (market.hardRules?.long?.maxSizeUsd ?? market.hardRules?.maxSizeUsd ?? 0) >= MIN_TRADE_USD || market.hardRules?.maxSizeUsd == null
      const canShort = market.hardRules?.short?.pass === true
      leg.state = "new"
      leg.why = canShort ? "" : "Long only: it has no Phoenix perp to short on."
      ready.push({ token: leg.token, mint: token.mint, canLong, canShort, market, leg })
    }
    const legsJson = () => JSON.stringify(legs).slice(0, 6000)
    const title = legs.map((l) => l.token).join(" + ").slice(0, 60)
    const first = ready[0]
    const extra = {
      token: title,
      mint: first?.mint ?? legs.find((l) => l.mint)?.mint ?? null,
      ...(link?.wallet ? { wallet: link.wallet, callerId: link.userId } : {}),
      ...(first ? { market: JSON.stringify(first.market) } : {}),
    }
    const drop = async (reason: string, verdict: string) => {
      const replyId = await reply(postId, lead + reason, handle)
      await db.setMany([
        { path: `calls/${postId}`, document: { ...base, ...extra, legs: legsJson(), status: "dropped", reason, verdict, judgedAt: now(), ...(replyId ? { replyId, replyText: lead + reason } : {}) } },
        { path: `callers/${handle}`, document: { calls: (caller.calls ?? 0) + 1, lastCallAt: t, updatedAt: t } },
        await dayWrite(),
      ])
      await countDropped()
      counts.dropped++
    }
    const setAside = () => legs.filter((l) => l.state === "untradable").map((l) => `${l.token}: ${l.why}`).join(" ")
    if (!ready.length) {
      await drop(replies.planNone(), `Passed. Nothing this call names is tradable for the fund manager. ${setAside()}`)
      return
    }
    if ((stats?.cashUsd ?? 0) < MIN_TRADE_USD) {
      await drop(replies.noCash(), "Passed: the fund has no cash free for a new trade.")
      return
    }
    if (!(await toJudge.take())) {
      await drop(replies.fullToday(), "Passed: the day's judgements were used up.")
      return
    }
    await db.setMany([
      { path: `calls/${postId}`, document: { ...base, ...extra, legs: legsJson(), status: "new" } },
      { path: `callers/${handle}`, document: { calls: (caller.calls ?? 0) + 1, lastCallAt: t, updatedAt: t } },
      await dayWrite(),
    ])
    counts.passed++
    const judgePlan = async () => {
      const quick = await planJudge(ctx.ai, { postId, text: base.text, thesis, legs: ready, untradable: legs.filter((l) => l.state === "untradable").map((l) => ({ token: l.token, why: l.why })), caller, fundUsd: stats?.fundUsd ?? null, cashUsd: stats?.cashUsd ?? null, notes: await closeNotes() }).catch((error) => ({ failed: `error: ${error instanceof Error ? error.message : "unknown"}` }))
      if ("failed" in quick) {
        gated.push({ postId, problems: [quick.failed] })
        unjudged.push(postId)
        return
      }
      for (const r of ready) {
        const take = quick.takes.find((k) => k.mint === r.mint)
        const pass = quick.passed.find((k) => k.token === r.token)
        r.leg.state = take ? "liked" : "passed"
        r.leg.direction = take?.direction ?? pass?.direction ?? null
        r.leg.why = take?.why ?? pass?.why ?? "Not a leg the plan gives now."
      }
      const text = lead + quick.reply
      if (quick.gate.length) gated.push({ postId, problems: quick.gate })
      const replyId = await reply(postId, text, handle)
      const at = now()
      const said = replyId ? { replyId, replyText: text, repliedAt: at } : {}
      const perLeg = legs.map((l) => `${l.token}${l.direction ? " " + l.direction : ""}: ${l.state === "liked" ? "liked" : l.state === "passed" ? "passed" : "not tradable"}. ${l.why}`).join("\n")
      const numbers = ready.map((r) => numbersLine(r.market)).join("\n")
      const main = quick.takes[0]
      const mainLeg = main ? ready.find((r) => r.mint === main.mint) : null
      const shown = main ? { mint: main.mint, direction: main.direction, ...(mainLeg ? { market: JSON.stringify(mainLeg.market) } : {}) } : {}
      if (!quick.takes.length) {
        await db.set(`calls/${postId}`, { ...shown, legs: legsJson(), status: "dropped", judgedBy: "quick", quickTake: false, reason: quick.reply, verdict: `Passed at the quick look. Judged once, as every call is.\n\n${quick.reasons}\n\n${perLeg}\n\n${numbers}`, quickVerdict: quick.reasons, judgedAt: at, ...said })
        await countDropped()
        counts.quickNo++
        return
      }
      await db.set(`calls/${postId}`, { ...shown, legs: legsJson(), status: "liked", judgedBy: "quick", quickTake: true, verdict: `Liked at the quick look: ${quick.takes.map((k) => `${k.direction} ${k.token}`).join(" and ")}. Nothing is bought yet: the fund manager is looking closer and sizing each leg as its own trade. Judged once, as every call is.\n\n${quick.reasons}\n\n${perLeg}\n\n${numbers}`, quickVerdict: quick.reasons, likedAt: at, ...said })
      await db.set(`doorbells/calls-${at}-${postId}`, { kind: "calls", count: 1, refs: postId, createdAt: at })
      counts.quickYes++
    }
    judging.push(judgePlan().catch(() => void unjudged.push(postId)))
  }

  // A tag that is not a call: one line back, a roast of the tweet and "bring a trade", or a straight answer to a real
  // question about the bot. Only when the person typed the bot's handle (not when a reply chain carried it along), once
  // per person per thread, inside the same daily caps as every reply. Anything unsure ends in silence, never a set line.
  let roastQueue: Promise<unknown> = Promise.resolve()
  const roastOne = async (job: { postId: string; handle: string; day: string; aiPath: string }) => {
    const { postId, handle } = job
    const lookupPath = `botstate/parents-${job.day}`
    const used = (await read(lookupPath))?.n ?? 0
    if (used >= PARENT_READS_PER_DAY) return
    const mine = await ownPost(ctx, postId)
    if (mine === "waiting") return
    await db.set(lookupPath, { n: used + 1, updatedAt: now() }).catch(() => null)
    if (!mine || !typedAtBot(mine.typed, own)) return
    // One at a time from here: the thread check and the "last lines" list must not be read by two roasts at once.
    const turn = roastQueue.then(async () => {
      const threadPath = `botstate/roast-${handle}-${mine.thread}`
      if (await read(threadPath)) return
      const aiUsed = (await read(job.aiPath))?.n ?? 0
      if (aiUsed >= AI_READS_PER_DAY) return
      await db.set(job.aiPath, { n: aiUsed + 1, updatedAt: now() }).catch(() => null)
      let recent: string[] = []
      try {
        const list = JSON.parse((await read("botstate/roast-last"))?.value ?? "[]")
        if (Array.isArray(list)) recent = list.filter((l) => typeof l === "string")
      } catch {
        recent = []
      }
      const line = await writeRoast(ctx.ai, { postId, typed: mine.typed, recent })
      if (line.kind === "silent") {
        gated.push({ postId, problems: [`no line: ${line.why}`] })
        return
      }
      const replyId = await reply(postId, line.reply, handle)
      if (!replyId) return
      const t = now()
      await db.set(threadPath, { value: line.reply.slice(0, 200), updatedAt: t }).catch(() => null)
      await db.set("botstate/roast-last", { value: JSON.stringify([...recent, line.reply].slice(-REMEMBERED)), updatedAt: t }).catch(() => null)
      if (line.kind === "answer") counts.answered++
      else counts.roasted++
    })
    roastQueue = turn.catch(() => null)
    await turn
  }

  // The per-handle count taken for the tag in hand: given back when the tag has to wait for the next read,
  // so a tag that waits is counted once, not once a minute.
  let counted: ReturnType<typeof counter> | null = null
  const handleOne = async (post: any): Promise<string | void> => {
    const postId = String(post.id)
    const handle = String(post.authorUsername ?? "").toLowerCase()
    if (!handle || handle === own) return
    // A handle is the key a caller's record, score and share are kept under: only X's own form of one is taken.
    if (!/^[a-z0-9_]{1,15}$/.test(handle)) {
      counts.ignored++
      return
    }
    // The list comes before anything else: a tag from a handle outside it costs no reply, no record and no further read.
    if (listOnly && !listed.includes(handle)) {
      counts.ignored++
      return
    }
    if (await read(`calls/${postId}`)) return
    // One handle's tags a day: past the cap they are skipped unread, so one account cannot use up the day's reads.
    const tags = count(`h-${handle}`, TAGS_PER_HANDLE_DAY)
    if (!(await tags.take())) {
      counts.ignored++
      return
    }
    counted = tags
    const t = now()
    const caller = (await read(`callers/${handle}`)) ?? {}
    if ((caller.blockedUntil ?? 0) > t) {
      counts.ignored++
      return
    }
    if (bot.listen === "follows" && caller.follows !== true) {
      counts.ignored++
      return
    }
    // How many AI reads the day has left. Past the cap only tags code can read alone are taken.
    const day = new Date().toISOString().slice(0, 10)
    const aiPath = `botstate/ai-${day}`
    const aiUsed = (await read(aiPath))?.n ?? 0
    const postedAt = Math.floor(Date.parse(post.createdAt ?? "") / 1000) || t
    let reading = await readOnce(post, ctx.ai && aiUsed < AI_READS_PER_DAY ? ctx.ai : null, t)
    if (reading.kind === "retry") return `read:${reading.why}`
    let aiNow = aiUsed
    if (reading.readBy === "ai") {
      counts.ai++
      aiNow++
      await db.set(aiPath, { n: aiNow, updatedAt: t }).catch(() => null)
    }
    // A short tag that answers another post and names no trade ("take this"), or names one with no reason ("long RIV"):
    // that post is the thesis. One hop up only. The tagger stays the caller, and the tag's own token and direction win.
    let thesis: Parent | null = null
    const need = needsParent(reading)
    if ((need === "thesis" || (need === "read" && ctx.ai && aiNow < AI_READS_PER_DAY)) && post.inReplyToUserId !== null && strip(post.text).text.length <= MAX_TAG_CHARS) {
      const lookupPath = `botstate/parents-${day}`
      const used = (await read(lookupPath))?.n ?? 0
      if (used < PARENT_READS_PER_DAY) {
        const found = await parentOf(ctx, postId, own)
        if (found === "waiting" && t - postedAt < 900) return "parent_lookup"
        // The post above never came. A tag that names its own trade is still judged, on its own words.
        if (found === "waiting" && need === "read") return
        await db.set(lookupPath, { n: used + 1, updatedAt: t }).catch(() => null)
        if (found && found !== "waiting") {
          const opts = { postId, key, ai: ctx.ai, ageSeconds: t - postedAt, lookups }
          const again = need === "thesis" ? await underPost(reading, found.text, opts) : await readReply(post.text, found.text, opts)
          if (again.kind === "retry") return `read:${again.why}`
          if (need === "read" && again.readBy === "ai") {
            counts.ai++
            await db.set(aiPath, { n: aiNow + 1, updatedAt: t }).catch(() => null)
          }
          // The reading with the parent in view replaces the first one.
          reading = again
          thesis = found
        }
      }
    }
    // Not a call: no record and no strike. When the person typed the bot's handle themselves, the tweet gets one line
    // back (functions/lib/roast.ts), written on the side like a judgement so the next tag does not wait for it.
    if (reading.kind === "ignore") {
      counts.ignored++
      if (reading.why === "not_a_call" && ctx.ai) judging.push(roastOne({ postId, handle, day, aiPath }).catch(() => undefined))
      return
    }
    if (reading.kind === "ask") {
      const incomplete = (caller.incomplete ?? 0) + 1
      const update: Record<string, unknown> = { incomplete, updatedAt: t }
      if (incomplete <= STRIKES_BEFORE_WARNING) await reply(postId, replies.ask(reading.ask), handle)
      else if (incomplete === STRIKES_BEFORE_WARNING + 1) {
        await reply(postId, replies.warning(), handle)
        update.warned = true
      } else {
        update.blockedUntil = t + BLOCK_SECONDS
        update.incomplete = 0
        update.warned = false
      }
      await db.set(`callers/${handle}`, update).catch(() => null)
      counts.incomplete++
      return
    }
    if (reading.kind === "plan") return planOne({ post, postId, handle, caller, reading, thesis, postedAt, t })
    const parsed = { mint: reading.mint, direction: reading.direction }
    // When the token was guessed from a name, every set reply starts by saying which token the bot took it to be.
    // Not for SOL or a ticker only one tradable token carries: there was nothing to guess.
    const lead = (thesis ? replies.thesisFrom(thesis.author) : "") + (reading.tokenBy === "name" && !reading.tokenSure ? replies.readAs(reading.mint) : "")

    const base = {
      botId: BOT_ID,
      postId,
      handle,
      text: String(post.text ?? "").slice(0, 600),
      mint: parsed.mint,
      direction: parsed.direction,
      readBy: reading.readBy,
      tokenBy: reading.tokenBy,
      ...(reading.tokenSure ? { tokenSure: true } : {}),
      ...(thesis ? { thesisPostId: thesis.id, thesisBy: thesis.author, thesisText: thesis.text.slice(0, 600) } : {}),
      postedAt,
      createdAt: t,
    }
    const drop = async (reason: string, say: boolean, extra: Record<string, unknown> = {}) => {
      const replyId = say ? await reply(postId, lead + reason, handle) : null
      await db.setMany([
        { path: `calls/${postId}`, document: { ...base, ...extra, status: "dropped", reason, judgedAt: now(), ...(replyId ? { replyId, replyText: lead + reason } : {}) } },
        { path: `callers/${handle}`, document: { calls: (caller.calls ?? 0) + 1, lastCallAt: t, updatedAt: t } },
        await dayWrite(),
      ])
      await countDropped()
      counts.dropped++
    }

    // No wallet is needed to call. When the handle's owner has already signed in and connected X, the wallet they
    // claimed it with is saved on the call for the record; the score is kept under the handle either way.
    const link = await read(`handles/${handle}`)
    // A perp traded alone is taken only once the switch is on (`bots/official.perpOnly`): the hard rules were written for pools.
    if (perpSymbolOf(parsed.mint) && bot.perpOnly !== true) {
      await drop(replies.perpAloneOff(), true)
      return
    }
    const sameMint = rows(await db.get("calls", { filter: { mint: parsed.mint }, sort: { createdAt: -1 }, limit: 10 }).catch(() => []))
    const live = sameMint.find(holdsToken)
    if (live) {
      if (live.handle === handle) counts.ignored++
      else await drop(replies.calledFirst(), true)
      return
    }
    // The day's market reads are capped: past it the call is skipped with no record and no reply.
    if (!(await marketReads.take())) {
      counts.ignored++
      return
    }
    let market: any
    marketsUsed.add(parsed.mint)
    try {
      market = await marketOnce(parsed.mint)
    } catch (error) {
      const code = error instanceof Error ? error.message : ""
      if (code === "not_found" || code === "no_pool" || code === "bad_mint") await drop(perpSymbolOf(parsed.mint) ? replies.perpGone() : replies.notFound(), true)
      // The data source is down: leave the tag for the next read rather than judge blind.
      else return `market_data:${code || "failed"}`
      return
    }
    const snapshot = JSON.stringify(market)
    const extra = {
      token: market.symbol ?? null,
      ...(link?.wallet ? { wallet: link.wallet, callerId: link.userId } : {}),
      market: snapshot,
    }
    if (!market.hardRules?.pass) {
      await drop(replies.hardRule(market), true, extra)
      return
    }
    if (parsed.direction === "short" && !market.hardRules?.short?.pass) {
      const perp = market.venue?.phoenix
      // Phoenix gave no answer: say so rather than call it "no market".
      if (!perp) await drop(replies.shortUnknown(), true, extra)
      else if (perp.listed && perp.basisPct != null && !perp.priceAgrees) await drop(replies.shortMismatch(market), true, extra)
      else await drop(replies.noShort(), true, extra)
      return
    }
    if ((stats?.cashUsd ?? 0) < MIN_TRADE_USD) {
      await drop(replies.noCash(), true, extra)
      return
    }
    // A capped number of calls a day get a judgement; past it a good call is told so, not left hanging.
    if (!(await toJudge.take())) {
      await drop(replies.fullToday(), true, extra)
      return
    }
    await db.setMany([
      { path: `calls/${postId}`, document: { ...base, ...extra, status: "new" } },
      { path: `callers/${handle}`, document: { calls: (caller.calls ?? 0) + 1, lastCallAt: t, updatedAt: t } },
      await dayWrite(),
    ])
    counts.passed++
    // The record is in, as `new`, so the next tag on this token sees it. The judgement starts now and is not waited for:
    // the loop goes on to the next tag while this one is judged and answered.
    judging.push(
      judgeOne({ postId, handle, text: base.text, thesis, lead, token: market.symbol ?? null, direction: parsed.direction, market, caller }).catch(() => void unjudged.push(postId)),
    )
  }

  // Every judgement lands before the read ends. Reads made ahead and never used still count against the day's market reads.
  const settle = async () => {
    await Promise.all(judging)
    await statsQueue
    passed.push(...unjudged)
    for (const mint of markets.keys()) if (!marketsUsed.has(mint)) await marketReads.take()
  }
  passed.push(...(await staleNew(db)))

  let done: string | null = state?.value ?? null
  for (const post of posts) {
    // A step failing must not lose the tag or hide it: the tag waits for the next read, and the wait is recorded with its reason.
    let waiting: string | void
    counted = null
    try {
      waiting = await handleOne(post)
    } catch (error) {
      waiting = `error:${error instanceof Error && error.message ? error.message : "unknown"}`
    }
    if (waiting) {
      await (counted as ReturnType<typeof counter> | null)?.giveBack()
      await settle()
      await health(db, `tag_waiting:${waiting}`, String(post.id))
      return { ...(await finish(db, state, passed, counts, done)), waiting, postId: String(post.id) }
    }
    done = String(post.id)
  }
  await settle()
  await health(db, null)
  return { ...(await finish(db, state, passed, counts, page?.newestId ?? null)), ...(gated.length ? { gated } : {}) }
}

/** The handles a bot listens to, from its list: lower case, without the @, split on spaces and commas. */
export function listedHandles(note: unknown): string[] {
  return String(note ?? "").toLowerCase().split(/[\s,]+/).map((h) => h.replace(/^@+/, "")).filter(Boolean)
}

/** What X said was wrong, when a read or a reply came back refused; null when nothing says so. */
function xProblem(out: any): string | null {
  if (!out || typeof out !== "object") return null
  const code = out.code ?? (typeof out.error === "string" ? out.error : out.error?.code)
  if (out.ok === false || out.error || (out instanceof Error && code)) return String(code ?? out.message ?? "x_refused").slice(0, 80)
  return null
}

/** How many reads in a row a problem lasts before the agent is rung: three minutes at one read a minute. */
export const RING_AFTER = 3

/**
 * The reader's own record of trouble, at `botstate/reader`: `value` is what is wrong now ("" when nothing is),
 * `n` how many reads in a row it has lasted. The agent is rung once, when it has lasted RING_AFTER reads.
 */
async function health(db: any, problem: string | null, ref = ""): Promise<void> {
  const t = now()
  const before = await db.get("botstate/reader").catch(() => null)
  const was = String(before?.value ?? "")
  if (!problem) {
    if (was) await db.set("botstate/reader", { value: "", n: 0, updatedAt: t }).catch(() => null)
    return
  }
  const value = `${problem}${ref ? ` ${ref}` : ""}`.slice(0, 200)
  const n = was === value ? (before?.n ?? 0) + 1 : 1
  await db.set("botstate/reader", { value, n, updatedAt: t }).catch(() => null)
  if (n === RING_AFTER) {
    await db.set(`doorbells/reader-${t}`, { kind: "reader", count: 1, refs: value, createdAt: t }).catch(() => null)
  }
}

/**
 * Calls left `new` with no doorbell: a read that was cut short while a call was being judged. They are handed to the
 * agent, once each, so no call is ever left unanswered.
 */
async function staleNew(db: any): Promise<string[]> {
  const t = now()
  const found = rows(await db.get("calls", { filter: { status: "new" }, limit: 10 }).catch(() => [])).filter((c) => !c.rungAt && (c.createdAt ?? 0) < t - 180)
  return found.map((c) => String(c.postId ?? "")).filter(Boolean)
}

/** Save the place in the feed and ring the agent once for the whole batch. */
async function finish(db: any, state: any, passed: string[], counts: Record<string, number>, newestId: string | null) {
  const t = now()
  if (passed.length) {
    for (const id of passed) await db.set(`calls/${id}`, { rungAt: t }).catch(() => null)
    await db.set(`doorbells/calls-${t}-${passed[0]}`, { kind: "calls", count: passed.length, refs: passed.join(",").slice(0, 900), createdAt: t })
  }
  if (newestId && newestId !== state?.value) await db.set("botstate/mentions", { value: String(newestId), updatedAt: t })
  return { ok: true, ...counts }
}

import { BLOCK_SECONDS, MIN_TRADE_USD, STRIKES_BEFORE_WARNING, replies } from "./lib/calls"
import { CALLS_TO_JUDGE_PER_DAY, MARKET_READS_PER_DAY, READER_REPLIES_PER_DAY, REPLIES_PER_HANDLE_DAY, TAGS_PER_HANDLE_DAY, counter } from "./lib/caps"
import { AI_READS_PER_DAY, readReply, readTag, strip } from "./lib/read"
import { MAX_TAG_CHARS, PARENT_READS_PER_DAY, parentOf, type Parent } from "./lib/parent"
import { marketData } from "./lib/market"

// The tag reader. Reads the bot's new tags on X, works out which token and direction each asks for
// (code for the plainest, AI for the rest: functions/lib/read.ts), asks when it cannot tell,
// drops what the bot cannot trade and says why, stores the calls that pass, and rings the agent once
// for the batch. It never trades.
// Anyone on X can call: a caller is their X handle, and no sign-in or wallet is needed. Signing in on the site
// and connecting X is only how the owner of a handle claims what it earned.
// The gate is a switch: `bots/official.status` `closed` (or `listen` `list`) brings back the listed handles only.
// Daily caps (functions/lib/caps.ts) keep a flood of tags from draining the credits.

const BOT_ID = "official"
const rows = (raw: any): any[] => (Array.isArray(raw) ? raw : raw?.data || raw?.documents || [])
const now = () => Math.floor(Date.now() / 1000)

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
    return { ok: true, read: 0 }
  }

  const key = (await ctx.secrets?.get?.("COINGECKO_API_KEY")) || null
  const own = String(bot.xHandle ?? "").toLowerCase()
  const listed = listedHandles(bot.note)
  const listOnly = closed || bot.listen === "list"
  const passed: string[] = []
  const counts = { read: posts.length, ignored: 0, incomplete: 0, dropped: 0, passed: 0, ai: 0, replyFailed: 0 }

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

  const readerReplies = counter(db, "replies", READER_REPLIES_PER_DAY)
  const marketReads = counter(db, "market", MARKET_READS_PER_DAY)
  const toJudge = counter(db, "judge", CALLS_TO_JUDGE_PER_DAY)
  // A set reply, inside the day's caps: per handle first, then for everyone together. Past a cap nothing is posted.
  const reply = async (postId: string, text: string, handle: string): Promise<string | null> => {
    if (!(await counter(db, `hr-${handle}`, REPLIES_PER_HANDLE_DAY).take())) return null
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
    const tags = counter(db, `h-${handle}`, TAGS_PER_HANDLE_DAY)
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
    let reading = await readTag(post.text, { postId, key, ai: ctx.ai && aiUsed < AI_READS_PER_DAY ? ctx.ai : null, ageSeconds: t - postedAt })
    if (reading.kind === "retry") return `read:${reading.why}`
    let aiNow = aiUsed
    if (reading.readBy === "ai") {
      counts.ai++
      aiNow++
      await db.set(aiPath, { n: aiNow, updatedAt: t }).catch(() => null)
    }
    // A short tag with no token of its own ("take this") that answers another post: that post is the thesis.
    // One hop up only. The tagger stays the caller. A tag that names a trade itself never gets here.
    let thesis: Parent | null = null
    const bare = (reading.kind === "ask" && (reading.ask === "token" || reading.ask === "both")) || (reading.kind === "ignore" && reading.why === "not_a_call")
    if (bare && ctx.ai && aiNow < AI_READS_PER_DAY && post.inReplyToUserId !== null && strip(post.text).text.length <= MAX_TAG_CHARS) {
      const lookupPath = `botstate/parents-${day}`
      const used = (await read(lookupPath))?.n ?? 0
      if (used < PARENT_READS_PER_DAY) {
        const found = await parentOf(ctx, postId, own)
        if (found === "waiting") return t - postedAt < 900 ? "parent_lookup" : undefined
        await db.set(lookupPath, { n: used + 1, updatedAt: t }).catch(() => null)
        if (found) {
          const again = await readReply(post.text, found.text, { postId, key, ai: ctx.ai, ageSeconds: t - postedAt })
          if (again.kind === "retry") return `read:${again.why}`
          if (again.readBy === "ai") {
            counts.ai++
            await db.set(aiPath, { n: aiNow + 1, updatedAt: t }).catch(() => null)
          }
          // The reading with the parent in view replaces the first one, which had nothing to go on.
          reading = again
          thesis = found
        }
      }
    }
    // Chatter, thanks, a comment under a call already in hand: no reply and no strike.
    if (reading.kind === "ignore") {
      counts.ignored++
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
    const parsed = { mint: reading.mint, direction: reading.direction }
    // When the token came from a name, every set reply starts by saying which token the bot took it to be.
    const lead = (thesis ? replies.thesisFrom(thesis.author) : "") + (reading.tokenBy === "name" ? replies.readAs(reading.mint) : "")

    const base = {
      botId: BOT_ID,
      postId,
      handle,
      text: String(post.text ?? "").slice(0, 600),
      mint: parsed.mint,
      direction: parsed.direction,
      readBy: reading.readBy,
      tokenBy: reading.tokenBy,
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
      counts.dropped++
    }

    // No wallet is needed to call. When the handle's owner has already signed in and connected X, the wallet they
    // claimed it with is saved on the call for the record; the score is kept under the handle either way.
    const link = await read(`handles/${handle}`)
    const sameMint = rows(await db.get("calls", { filter: { mint: parsed.mint }, sort: { createdAt: -1 }, limit: 10 }).catch(() => []))
    const live = sameMint.find((c) => c.status === "new" || c.status === "taken")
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
    try {
      // `ctx.marketData` exists only in the test-chain feed (functions/testFeed.ts), which hands in a snapshot read from
      // the live data source moments before; the platform never sets it.
      market = await (ctx.marketData ?? marketData)(parsed.mint, key, stats?.fundUsd ?? null)
    } catch (error) {
      const code = error instanceof Error ? error.message : ""
      if (code === "not_found" || code === "no_pool" || code === "bad_mint") await drop(replies.notFound(), true)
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
    // The agent judges a capped number of calls a day; past it a good call is told so, not left hanging.
    if (!(await toJudge.take())) {
      await drop(replies.fullToday(), true, extra)
      return
    }
    await db.setMany([
      { path: `calls/${postId}`, document: { ...base, ...extra, status: "new" } },
      { path: `callers/${handle}`, document: { calls: (caller.calls ?? 0) + 1, lastCallAt: t, updatedAt: t } },
      await dayWrite(),
    ])
    passed.push(postId)
    counts.passed++
  }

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
      await health(db, `tag_waiting:${waiting}`, String(post.id))
      return { ...(await finish(db, state, passed, counts, done)), waiting, postId: String(post.id) }
    }
    done = String(post.id)
  }
  await health(db, null)
  return finish(db, state, passed, counts, page?.newestId ?? null)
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

/** Save the place in the feed and ring the agent once for the whole batch. */
async function finish(db: any, state: any, passed: string[], counts: Record<string, number>, newestId: string | null) {
  const t = now()
  if (passed.length) {
    await db.set(`doorbells/calls-${t}-${passed[0]}`, { kind: "calls", count: passed.length, refs: passed.join(",").slice(0, 900), createdAt: t })
  }
  if (newestId && newestId !== state?.value) await db.set("botstate/mentions", { value: String(newestId), updatedAt: t })
  return { ok: true, ...counts }
}

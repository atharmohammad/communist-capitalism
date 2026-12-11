import { BLOCK_SECONDS, MIN_TRADE_USD, PLATFORM_API, STRIKES_BEFORE_WARNING, replies } from "./lib/calls"
import { AI_READS_PER_DAY, readTag } from "./lib/read"
import { marketData } from "./lib/market"

// The tag reader. Reads the bot's new tags on X, works out which token and direction each asks for
// (code for the plainest, AI for the rest: functions/lib/read.ts), asks when it cannot tell,
// drops what the bot cannot trade and says why, stores the calls that pass, and rings the agent once
// for the batch. It never trades.

const BOT_ID = "official"
const rows = (raw: any): any[] => (Array.isArray(raw) ? raw : raw?.data || raw?.documents || [])
const now = () => Math.floor(Date.now() / 1000)

export default async function (_args: unknown, ctx: any) {
  const db = ctx.bounded
  const read = (path: string) => db.get(path).catch(() => null)
  const state = await read("botstate/mentions")
  const bot = await read(`bots/${BOT_ID}`)
  // `closed`: the X account is linked but the bot is not open to everyone yet. It reads its tags so its place
  // in the feed keeps up, and acts only on handles in its list, whatever `listen` says. An empty list means nobody.
  const closed = bot?.status === "closed"
  if (!bot || (bot.status !== "live" && !closed)) return { ok: true, skipped: "bot_not_live" }

  let page: any
  try {
    page = await ctx.x.mentions({ ...(state?.value ? { sinceId: state.value } : {}), max: 20 })
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "x_read_failed" }
  }
  const posts: any[] = (page?.posts ?? page?.data ?? []).slice().reverse()
  if (!posts.length) return { ok: true, read: 0 }

  const key = (await ctx.secrets?.get?.("COINGECKO_API_KEY")) || null
  const stats = await read(`stats/${BOT_ID}`)
  const own = String(bot.xHandle ?? "").toLowerCase()
  const listed = listedHandles(bot.note)
  const listOnly = closed || bot.listen === "list"
  const passed: string[] = []
  const counts = { read: posts.length, ignored: 0, incomplete: 0, dropped: 0, passed: 0, ai: 0 }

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

  const reply = async (postId: string, text: string): Promise<string | null> => {
    try {
      const out = await ctx.x.reply({ postId, text })
      return out?.postId ?? out?.id ?? null
    } catch {
      return null
    }
  }

  const handleOne = async (post: any): Promise<"retry" | void> => {
    const postId = String(post.id)
    const handle = String(post.authorUsername ?? "").toLowerCase()
    if (!handle || handle === own) return
    // The list comes before anything else: a tag from a handle outside it costs no reply, no record and no further read.
    if (listOnly && !listed.includes(handle)) {
      counts.ignored++
      return
    }
    if (await read(`calls/${postId}`)) return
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
    const reading = await readTag(post.text, { postId, key, ai: ctx.ai && aiUsed < AI_READS_PER_DAY ? ctx.ai : null, ageSeconds: t - postedAt })
    if (reading.kind === "retry") return "retry"
    if (reading.readBy === "ai") {
      counts.ai++
      await db.set(aiPath, { n: aiUsed + 1, updatedAt: t }).catch(() => null)
    }
    // Chatter, thanks, a comment under a call already in hand: no reply and no strike.
    if (reading.kind === "ignore") {
      counts.ignored++
      return
    }
    if (reading.kind === "ask") {
      const incomplete = (caller.incomplete ?? 0) + 1
      const update: Record<string, unknown> = { incomplete, updatedAt: t }
      if (incomplete <= STRIKES_BEFORE_WARNING) await reply(postId, replies.ask(reading.ask))
      else if (incomplete === STRIKES_BEFORE_WARNING + 1) {
        await reply(postId, replies.warning())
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
    const lead = reading.tokenBy === "name" ? replies.readAs(reading.mint) : ""

    const base = {
      botId: BOT_ID,
      postId,
      handle,
      text: String(post.text ?? "").slice(0, 600),
      mint: parsed.mint,
      direction: parsed.direction,
      readBy: reading.readBy,
      tokenBy: reading.tokenBy,
      postedAt,
      createdAt: t,
    }
    const drop = async (reason: string, say: boolean, extra: Record<string, unknown> = {}) => {
      const replyId = say ? await reply(postId, lead + reason) : null
      await db.setMany([
        { path: `calls/${postId}`, document: { ...base, ...extra, status: "dropped", reason, judgedAt: now(), ...(replyId ? { replyId } : {}) } },
        { path: `callers/${handle}`, document: { calls: (caller.calls ?? 0) + 1, lastCallAt: t, updatedAt: t, ...(extra.told ? { toldToConnect: true } : {}) } },
        await dayWrite(),
      ])
      counts.dropped++
    }

    // Shill Me holds the wallet each handle is paid at. The fund manager reads its own list;
    // a bot made from the template asks Shill Me for it.
    const link = bot.official === false ? await platformWallet(handle) : await read(`handles/${handle}`)
    // Shill Me did not answer: leave the tag for the next read rather than take a call with no wallet to pay.
    if (link === "unreachable") return "retry"
    if (!link?.wallet) {
      // One reply per unconnected handle; later calls are dropped quietly.
      const first = caller.toldToConnect !== true
      if (first) {
        await reply(postId, replies.notConnected())
        await db.set(`callers/${handle}`, { toldToConnect: true, updatedAt: t }).catch(() => null)
      }
      // A call from a handle with no wallet is still a call the bot got. It keeps no record of its own, so it is counted here.
      const count = await dayWrite()
      await db.set(count.path, count.document).catch(() => null)
      counts.dropped++
      return
    }
    const sameMint = rows(await db.get("calls", { filter: { mint: parsed.mint }, sort: { createdAt: -1 }, limit: 10 }).catch(() => []))
    const live = sameMint.find((c) => c.status === "new" || c.status === "taken")
    if (live) {
      if (live.handle === handle) counts.ignored++
      else await drop(replies.calledFirst(), true)
      return
    }
    let market: any
    try {
      market = await marketData(parsed.mint, key, stats?.fundUsd ?? null)
    } catch (error) {
      const code = error instanceof Error ? error.message : ""
      if (code === "not_found" || code === "no_pool" || code === "bad_mint") await drop(replies.notFound(), true)
      // The data source is down: leave the tag for the next read rather than judge blind.
      else return "retry"
      return
    }
    const snapshot = JSON.stringify(market)
    const extra = {
      token: market.symbol ?? null,
      ...(link.wallet ? { wallet: link.wallet, callerId: link.userId } : {}),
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
    if ((await handleOne(post)) === "retry") return finish(db, state, passed, counts, done)
    done = String(post.id)
  }
  return finish(db, state, passed, counts, page?.newestId ?? null)
}

/** The handles a bot listens to, from its list: lower case, without the @, split on spaces and commas. */
export function listedHandles(note: unknown): string[] {
  return String(note ?? "").toLowerCase().split(/[\s,]+/).map((h) => h.replace(/^@+/, "")).filter(Boolean)
}

/** The wallet a handle connected on Shill Me, null when it has none, "unreachable" when Shill Me gave no answer. */
async function platformWallet(handle: string): Promise<{ wallet: string; userId: string | null } | null | "unreachable"> {
  if (!/^[a-z0-9_]{1,15}$/.test(handle)) return null
  try {
    const res = await fetch(`${PLATFORM_API}/wallet/${handle}`, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(8000) })
    if (res.status === 404) return null
    if (!res.ok) return "unreachable"
    const body: any = await res.json()
    return body?.connected === true && typeof body.wallet === "string" && body.wallet ? { wallet: body.wallet, userId: body.userId ?? null } : "unreachable"
  } catch {
    return "unreachable"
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

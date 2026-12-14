// The records the site reads, and small formatters for them.

import { typedText } from "./call-text"

export const OFFICIAL = "official"

/** The fund manager's X handle, used while its record loads. */
export const BOT_HANDLE = "trycommunist"

/** The name people read. */
export const APP_NAME = "Communist Capitalism"

export type Bot = {
  id: string
  name: string
  xHandle?: string | null
  official: boolean
  status: string
  callerShareBps: number
  listen: string
  note?: string | null
}

/** The X account is linked but the bot is not open yet: it acts on no tag from the public. */
export const notOpenYet = (bot: Bot | null | undefined) => bot?.status === "closed"

export type Call = {
  id: string
  botId: string
  postId: string
  handle: string
  text?: string | null
  /** When the call was a reply tagging the bot: the post it replied to, which was taken as the thesis. */
  thesisPostId?: string | null
  thesisBy?: string | null
  thesisText?: string | null
  token?: string | null
  mint?: string | null
  direction?: string | null
  /** `liked`: the quick look said yes and the fund manager is sizing it; nothing is bought yet. */
  status: "new" | "liked" | "taken" | "dropped" | "closed" | string
  reason?: string | null
  verdict?: string | null
  market?: string | null
  sizeUsd?: number | null
  tradeId?: string | null
  /** The fund manager's reply on X: its post id and the exact text posted. */
  replyId?: string | null
  replyText?: string | null
  /** After a call it liked at the quick look: its reply once it looked closer, saying what it did or that it passed. */
  followReplyId?: string | null
  followReplyText?: string | null
  /** When the quick look liked the call. Set once and kept, also after the call is taken or passed. */
  likedAt?: number | null
  /** Its reply at the close of the trade. */
  closeReplyId?: string | null
  /** The win picture the `card` function drew for this call: a public file. */
  shareImage?: string | null
  closeReplyText?: string | null
  /** A call that named several tokens or a plan: its legs as JSON (see `callLegs`), and up to two trades, one per leg taken. */
  legs?: string | null
  tradeIds?: string | null
  /** The reply at the close of the call's second trade. */
  closeReply2Id?: string | null
  closeReply2Text?: string | null
  createdAt: number
  judgedAt?: number | null
}

/** One leg of a call that named several tokens: what became of it and why. */
export type Leg = { token: string; mint: string | null; perp?: string; direction: string | null; state: "new" | "liked" | "taken" | "passed" | "untradable" | string; why: string }

/** The legs of a call that named several tokens or a plan; empty for an ordinary call. */
export function callLegs(call: Pick<Call, "legs"> | null | undefined): Leg[] {
  if (!call?.legs) return []
  try {
    const list = JSON.parse(call.legs)
    return Array.isArray(list) ? list.filter((l) => l && typeof l.token === "string") : []
  } catch {
    return []
  }
}

/** "long ETCHY", or for a call with several legs the ones it liked or took ("short BTC + long GOLD"), or just the tokens. */
export function callHead(call: Pick<Call, "legs" | "token" | "direction"> | null | undefined): string {
  if (!call) return ""
  const legs = callLegs(call)
  const clean = (token: unknown) => String(token ?? "").replace(/^\$/, "")
  if (legs.length) {
    const live = legs.filter((l) => (l.state === "liked" || l.state === "taken") && l.direction)
    return live.length ? live.map((l) => `${l.direction} ${clean(l.token)}`).join(" + ") : legs.map((l) => clean(l.token)).join(" + ")
  }
  return call.token ? `${call.direction ?? ""} ${clean(call.token)}`.trim() : ""
}

export type Trade = {
  id: string
  callId: string
  handle: string
  token: string
  mint: string
  direction: string
  venue: string
  /** The money put in: the stake. A leveraged perp's position is this times `leverage`. */
  sizeUsd: number
  /** Perps only, 1 to 3. Missing means 1. */
  leverage?: number | null
  entryPrice: number
  stop: number
  target: number
  deadline: number
  /** "closing": the sale is on chain (or the agent said so) and the result is not written yet. */
  status: "open" | "closing" | "closed" | string
  /** When the sale landed, for a trade shown as closing. */
  soldAt?: number | null
  exitPrice?: number | null
  pnlUsd?: number | null
  /** What the trade returned on its stake, in percent. The score it added is `points`: its profit over the whole pot. */
  gainPct?: number | null
  /** What a win added to its caller's score, in hundredths of a percent of the pot, as on chain. */
  points?: number | null
  note?: string | null
  lastPrice?: number | null
  lastCheckedAt?: number | null
  /** The price trail the watcher saves: "seconds since open:price" pairs split by commas. */
  ticks?: string | null
  openedAt: number
  closedAt?: number | null
}

/** Who linked an X handle. `imageUrl` is their X picture, saved when they open the site with X connected. */
export type Handle = {
  userId: string
  wallet: string
  imageUrl?: string | null
}

export type Caller = {
  id: string
  calls?: number | null
  taken?: number | null
  wins?: number | null
  losses?: number | null
  pnlUsd?: number | null
  /** Every winning call's points (its profit as a percent of the pot when it closed), added up. Their share so far is this over everyone's. */
  score?: number | null
  lastCallAt?: number | null
}

export type Stats = {
  fundUsd?: number | null
  cashUsd?: number | null
  realisedUsd?: number | null
  paidUsd?: number | null
  keptUsd?: number | null
  calls?: number | null
  taken?: number | null
  dropped?: number | null
  wins?: number | null
  losses?: number | null
  creditDays?: number | null
  /** Every caller's score added up. */
  score?: number | null
  /** Set when the goal is reached and written on chain. Until then shares are locked. */
  goalReachedAt?: number | null
  updatedAt?: number | null
}

/** One UTC day of a bot's calls: every tag that named a token and a direction. */
export type Day = {
  id: string
  botId: string
  day: string
  calls?: number | null
}

/** The last seven UTC days, oldest first, and the average a day since the bot's first counted call (seven days at most). */
export function callsADay(days: Day[] | null | undefined, nowMs = Date.now()) {
  const byDay = new Map((days ?? []).map((d) => [d.day, d.calls ?? 0]))
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(nowMs - (6 - i) * 86400000)
    const day = date.toISOString().slice(0, 10)
    return { day, label: ["S", "M", "T", "W", "T", "F", "S"][date.getUTCDay()], calls: byDay.get(day) ?? 0 }
  })
  const first = [...byDay.keys()].sort()[0]
  const span = first ? week.filter((d) => d.day >= first) : []
  const total = span.reduce((sum, d) => sum + d.calls, 0)
  return { week, today: week[6].calls, average: span.length ? total / span.length : null, spanDays: span.length }
}

export const HARD_RULES: { rule: string; number: string }[] = [
  { rule: "Liquidity floor", number: "$50k in the pool" },
  { rule: "Minimum pool age", number: "7 days" },
  { rule: "Size against the pool", number: "2% of pool depth at most" },
  { rule: "Cap per trade", number: "The fund itself" },
  { rule: "Shorts", number: "Only tokens with a Phoenix perp" },
  { rule: "Leverage on perps", number: "1x to 3x, never above" },
  { rule: "Hold time", number: "48 hours at most" },
  { rule: "After a trade", number: "Everything goes back to the fund" },
  { rule: "Payout to callers", number: "None before $100,000" },
  { rule: "At $100,000", number: "The whole pot, paid out by share. Then the bot stops" },
]

export function usd(value: number | null | undefined, signed = false): string {
  if (value == null || !Number.isFinite(value)) return "-"
  const abs = Math.abs(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  if (!signed) return (value < 0 ? "-$" : "$") + abs
  return (value < 0 ? "-$" : "+$") + abs
}

export function price(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "-"
  if (value >= 1) return "$" + value.toLocaleString("en-US", { maximumFractionDigits: 4 })
  return "$" + Number(value.toPrecision(4)).toString()
}

export function pct(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "-"
  return (value > 0 ? "+" : "") + value.toFixed(1) + "%"
}

export function count(value: number | null | undefined): string {
  return value == null ? "-" : value.toLocaleString("en-US")
}

export function ago(seconds: number | null | undefined): string {
  if (!seconds) return ""
  const s = Math.max(0, Math.floor(Date.now() / 1000) - seconds)
  if (s < 60) return "just now"
  if (s < 3600) return Math.floor(s / 60) + "m ago"
  if (s < 86400) return Math.floor(s / 3600) + "h ago"
  return Math.floor(s / 86400) + "d ago"
}

export function tradeReturnPct(t: Trade, at?: number | null): number | null {
  // An open trade the watcher has not priced yet stands at its entry: nothing made, nothing lost, from the first second.
  const exit = at ?? t.exitPrice ?? t.lastPrice ?? (t.status === "open" ? t.entryPrice : null)
  if (!exit || !t.entryPrice) return null
  const move = ((exit - t.entryPrice) / t.entryPrice) * 100
  // On the stake: a leveraged perp moves its stake by the price move times the leverage.
  const leverage = t.leverage && t.leverage > 1 ? t.leverage : 1
  return (t.direction === "short" ? -move : move) * leverage
}

/** A trade's leverage as people read it: "3x", or nothing for a plain 1x trade. */
export function leverageLabel(t: Pick<Trade, "leverage">): string | null {
  return t.leverage && t.leverage > 1 ? `${Number(t.leverage.toFixed(1))}x` : null
}

/** A trade's price since entry, oldest first: the entry, every price the watcher saved, and the exit once closed. */
export function tradePoints(t: Trade): { s: number; p: number }[] {
  const points = [{ s: 0, p: t.entryPrice }]
  for (const pair of (t.ticks ?? "").split(",")) {
    const [s, p] = pair.split(":").map(Number)
    if (Number.isFinite(s) && Number.isFinite(p) && p > 0 && s >= points[points.length - 1].s) points.push({ s, p })
  }
  const end = t.status === "closed" ? { s: (t.closedAt ?? 0) - t.openedAt, p: t.exitPrice } : { s: (t.lastCheckedAt ?? 0) - t.openedAt, p: t.lastPrice }
  if (end.p && end.s > points[points.length - 1].s) points.push({ s: end.s, p: end.p })
  else if (points.length === 1 && (end.p || t.status === "open")) points.push({ s: 1, p: end.p || t.entryPrice })
  return points
}

/**
 * Where a call's numbers came from, and when they were read: the snapshot the tag reader stored with the call.
 * Every pool number (price, candles, volume, buyers, liquidity, pool age) is CoinGecko's on-chain data for that
 * token's busiest Solana pool, the one with the most volume in the last 24 hours (`busiest` true; calls read before
 * 2026-12-14 used the pool holding the most). A perp's price and order book are read from Phoenix itself.
 */
export function marketSource(json: string | null | undefined): { name: string; pool: string | null; poolAddress: string | null; poolVolume24hUsd: number | null; busiest: boolean; at: number | null; perp: boolean } | null {
  if (!json) return null
  try {
    const m = JSON.parse(json)
    return {
      name: "CoinGecko",
      pool: typeof m.pool?.name === "string" ? m.pool.name : null,
      poolAddress: typeof m.pool?.address === "string" ? m.pool.address : null,
      poolVolume24hUsd: typeof m.pool?.volume24hUsd === "number" ? m.pool.volume24hUsd : null,
      busiest: m.pool?.pickedBy === "volume24h",
      at: typeof m.at === "number" ? m.at : null,
      perp: m.venue?.phoenix?.listed === true,
    }
  } catch {
    return null
  }
}

/** A few headline numbers from the market snapshot stored with a call. */
export function marketFacts(json: string | null | undefined): string[] {
  if (!json) return []
  try {
    const m = JSON.parse(json)
    const facts: string[] = []
    if (m.pool?.liquidityUsd != null) facts.push("Liquidity " + usd(m.pool.liquidityUsd).replace(/\.\d\d$/, ""))
    if (m.pool?.ageDays != null) facts.push("Pool age " + Math.floor(m.pool.ageDays) + "d")
    if (m.price?.change?.h1 != null) facts.push("1h " + pct(m.price.change.h1))
    // The value is everything after the last space: keep each value one word.
    if (m.computed?.volumeHourVsDayAvg != null) facts.push("Hour volume against the day's average " + m.computed.volumeHourVsDayAvg + "x")
    if (m.trades?.buys != null) facts.push("Buys and sells in the hour " + m.trades.buys + "/" + m.trades.sells)
    return facts
  } catch {
    return []
  }
}

/** Whole dollars for the big numbers once they are large; cents while the pot is small. */
export function potUsd(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "$-"
  const cents = value < 1000 && !Number.isInteger(value)
  return "$" + value.toLocaleString("en-US", { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 })
}

/**
 * The caller's own words, as plain text: the bot's tag dropped from the front, the token's name in place of a long
 * address, white space folded. Their text is never rendered as markup or a link.
 */
export function callWords(call: Call | null | undefined): string {
  return callTyped(call).replace(/\s+/g, " ")
}

/** The same, the way the person typed it (see `typedText`), with their own line breaks kept: for the call's page. */
export function callTyped(call: Call | null | undefined): string {
  if (!call?.text) return ""
  return typedText(call.text, [{ mint: call.mint, token: call.token }, ...callLegs(call).map((leg) => ({ mint: leg.mint, token: leg.token }))])
}

/** An open trade's price now: the last one the watcher saw, or its entry until the first one comes in. */
export function priceNow(t: Pick<Trade, "lastPrice" | "entryPrice">): number {
  return t.lastPrice || t.entryPrice
}

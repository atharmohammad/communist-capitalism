// The records the site reads, and small formatters for them.

export const OFFICIAL = "official"

/** The fund manager's X handle, used while its record loads. */
export const BOT_HANDLE = "shillmebot"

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
  token?: string | null
  mint?: string | null
  direction?: string | null
  status: "new" | "taken" | "dropped" | "closed" | string
  reason?: string | null
  verdict?: string | null
  market?: string | null
  sizeUsd?: number | null
  tradeId?: string | null
  /** The fund manager's reply on X: its post id and the exact text posted. */
  replyId?: string | null
  replyText?: string | null
  /** Its second reply, at the close of the trade. */
  closeReplyId?: string | null
  closeReplyText?: string | null
  createdAt: number
  judgedAt?: number | null
}

export type Trade = {
  id: string
  callId: string
  handle: string
  token: string
  mint: string
  direction: string
  venue: string
  sizeUsd: number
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
  shareBps?: number | null
  payoutUsd?: number | null
  payoutRef?: string | null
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
  paidUsd?: number | null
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
  { rule: "Leverage on perps", number: "1x" },
  { rule: "Hold time", number: "24 hours by default, 48 at most" },
  { rule: "Payout", number: "Only on realised profit, only to the caller" },
  { rule: "Caller's share", number: "50%" },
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
  const exit = at ?? t.exitPrice ?? t.lastPrice
  if (!exit || !t.entryPrice) return null
  const move = ((exit - t.entryPrice) / t.entryPrice) * 100
  return t.direction === "short" ? -move : move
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
  else if (end.p && points.length === 1) points.push({ s: 1, p: end.p })
  return points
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
    if (m.computed?.volumeHourVsDayAvg != null) facts.push("Hour volume " + m.computed.volumeHourVsDayAvg + "x avg")
    if (m.trades?.buys != null) facts.push(m.trades.buys + " buys / " + m.trades.sells + " sells")
    return facts
  } catch {
    return []
  }
}

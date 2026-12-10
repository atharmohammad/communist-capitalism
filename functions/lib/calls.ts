// Reading a tag as a call, and the set sentences the bot replies with.
// A reply never carries words from the tag or a link: only these sentences with numbers filled in.

/** AgentCalls' own API address: where a bot made from the template asks which wallet a caller is paid at.
 * A function cannot reach the site address, only this one. */
export const PLATFORM_API = "https://agentcalls-6sds-api.bounded.page"

export const MIN_TRADE_USD = 5
export const STRIKES_BEFORE_WARNING = 4
export const BLOCK_SECONDS = 7 * 86_400

export type Parsed = { mint: string | null; ticker: string | null; direction: "long" | "short" | null; callLike: boolean }

const MINT = /(?<![A-Za-z0-9])[1-9A-HJ-NP-Za-km-z]{32,44}(?![A-Za-z0-9])/g
const HAS_DIGIT_AND_MIX = /\d/

/** What a tag says, as far as code can tell: a mint address, a ticker and a direction. */
export function parseCall(raw: string): Parsed {
  const text = String(raw ?? "")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/@\w+/g, " ")
  const mints = (text.match(MINT) ?? []).filter((m) => HAS_DIGIT_AND_MIX.test(m) && /[a-z]/.test(m) && /[A-Z]/.test(m))
  const ticker = text.match(/\$([A-Za-z][A-Za-z0-9]{1,11})\b/)?.[1]?.toUpperCase() ?? null
  const word = text.match(/\b(long|short|buy|sell)\b/i)?.[1]?.toLowerCase() ?? null
  const direction = word === "long" || word === "buy" ? "long" : word === "short" || word === "sell" ? "short" : null
  const mint = mints[0] ?? null
  return { mint, ticker, direction, callLike: !!(mint || ticker || direction) }
}

const money = (n: number | null | undefined) =>
  n == null ? "unknown" : "$" + (n >= 1000 ? Math.round(n / 1000) + "k" : n.toFixed(n < 10 ? 2 : 0))

export const replies = {
  missing(p: Parsed): string {
    const need: string[] = []
    if (!p.mint) need.push("the token's Solana mint address")
    if (!p.direction) need.push("a direction, long or short")
    return `I can't read this as a call. It is missing ${need.join(" and ")}. Post it again with both and I will look.`
  },
  warning(): string {
    return "This is the fifth tag from you I could not read as a call. A call needs a Solana mint address and a direction. After the next one I stop reading your tags for 7 days."
  },
  notConnected(): string {
    return "I only trade calls from handles connected on AgentCalls, so I know which wallet to pay. Sign in on the AgentCalls site, connect X, then call again."
  },
  calledFirst(): string {
    return "Someone called this token before you and that call is still live. I take one call per token at a time. No trade from this one."
  },
  notFound(): string {
    return "I could not find a Solana pool for that mint address. Check the address and call again."
  },
  hardRule(m: any): string {
    const r = m?.hardRules
    if (r && !r.liquidity?.pass) return `No trade. The pool holds ${money(r.liquidity?.value)} and my floor is ${money(r.liquidity?.floor)} of liquidity.`
    return `No trade. The pool is ${r?.poolAge?.days ?? "under 7"} days old and my floor is ${r?.poolAge?.floor ?? 7} days.`
  },
  noCash(): string {
    return "No trade. My fund has no cash free for a new position right now. Call again when one of my trades has closed."
  },
  noShort(): string {
    return "No trade. I can't short this token yet: I have no perp market for it. I can look at a long."
  },
}

/** Which level an open trade has reached at this price and time, if any. */
export function reached(trade: any, price: number | null, t: number): string | null {
  if (trade.deadline && t >= trade.deadline) return "time"
  if (price == null) return null
  const long = trade.direction !== "short"
  const below = (level: unknown) => typeof level === "number" && price <= level
  const above = (level: unknown) => typeof level === "number" && price >= level
  if (long ? below(trade.stop) : above(trade.stop)) return "stop"
  if (long ? above(trade.target) : below(trade.target)) return "target"
  if (below(trade.alarmLow)) return "alarm_low"
  if (above(trade.alarmHigh)) return "alarm_high"
  return null
}

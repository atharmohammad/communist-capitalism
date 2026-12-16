// The set sentences the bot replies with, and the word reader kept as a fallback for when the AI cannot be asked
// (functions/lib/read.ts reads a tag).
// A reply never carries words from the tag or a link: only these sentences with numbers filled in.

/** This app's own API address: where a bot made from the parked template asked which wallet a caller connected.
 * A function cannot reach the site address, only this one. */
export const PLATFORM_API = "https://communistcapitalism-api.bounded.page"

export const MIN_TRADE_USD = 1
const RULE_FLOOR_USD = 50_000
export const STRIKES_BEFORE_WARNING = 4
export const BLOCK_SECONDS = 7 * 86_400

export type Parsed = {
  mint: string | null
  ticker: string | null
  direction: "long" | "short" | null
  /** The tag names both directions and neither is ruled out, so code will not pick one. */
  mixed: boolean
  callLike: boolean
}

const MINT = /(?<![A-Za-z0-9])[1-9A-HJ-NP-Za-km-z]{32,44}(?![A-Za-z0-9])/g
const HAS_DIGIT_AND_MIX = /\d/

const SIDE: Record<string, "long" | "short"> = { long: "long", longing: "long", buy: "long", buying: "long", short: "short", shorting: "short", sell: "short", selling: "short" }
// Words that turn the direction after them into the one the caller does not mean.
const NEGATORS = new Set(["not", "no", "never", "dont", "wont", "cant", "isnt", "wouldnt", "shouldnt", "nobody", "stop", "avoid", "instead", "than", "without"])
// Words that may sit between a negator and its direction: "not a short", "don't go long", "instead of buying".
const FILLERS = new Set(["a", "an", "the", "to", "go", "going", "be", "of", "it", "this", "that", "just", "even", "ever", "really", "want", "wanna", "try", "you", "i", "we", "should", "would", "open", "take", "taking", "my", "your", "here", "yet", "now"])
// Everyday phrases where long or short is not a direction.
const NOT_A_SIDE_AFTER = new Set(["term", "time", "run", "squeeze", "squeezes", "lived", "sellers", "seller", "liquidations", "interest", "covering", "way", "story", "wall", "pressure", "volume"])
const NOT_A_SIDE_BEFORE: Record<string, string[]> = { long: ["as", "so", "how", "too", "all", "day", "before", "very"], short: ["too", "very", "fall", "falls", "fell", "came", "come", "comes"] }

/** The direction a tag asks for. A direction the caller rules out ("not a short", "don't buy") does not count.
 * When both directions are left standing, or none is, code does not guess. */
export function readDirection(raw: string): { direction: "long" | "short" | null; mixed: boolean } {
  const words = String(raw ?? "")
    .toLowerCase()
    .replace(/[\u2018\u2019']/g, "")
    .split(/[^a-z0-9$]+/)
    .filter(Boolean)
  const meant = new Set<"long" | "short">()
  let named = 0
  for (let i = 0; i < words.length; i++) {
    const side = SIDE[words[i]]
    if (!side) continue
    const word = words[i]
    const plain = word === "long" || word === "short" || word === "buy" || word === "sell"
    if (plain && NOT_A_SIDE_AFTER.has(words[i + 1] ?? "")) continue
    if ((word === "long" || word === "short") && NOT_A_SIDE_BEFORE[word].includes(words[i - 1] ?? "")) continue
    named++
    // Walk back over filler words; a negator right before them rules this direction out.
    let j = i - 1
    let steps = 0
    while (j >= 0 && steps < 3 && FILLERS.has(words[j])) {
      j--
      steps++
    }
    if (j >= 0 && NEGATORS.has(words[j])) continue
    meant.add(side)
  }
  if (meant.size === 1) return { direction: [...meant][0], mixed: false }
  return { direction: null, mixed: meant.size === 2 || (named > 0 && meant.size === 0) }
}

/** What a tag says, as far as code can tell: a mint address, a ticker and a direction. */
export function parseCall(raw: string): Parsed {
  const text = String(raw ?? "")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/@\w+/g, " ")
  const mints = (text.match(MINT) ?? []).filter((m) => HAS_DIGIT_AND_MIX.test(m) && /[a-z]/.test(m) && /[A-Z]/.test(m))
  const ticker = text.match(/\$([A-Za-z][A-Za-z0-9]{1,11})\b/)?.[1]?.toUpperCase() ?? null
  // The address is swapped for a plain word first, so letters inside it are never read as a word
  // and the words on either side of it do not run together ("long <address>, volume" is not "long volume").
  const { direction, mixed } = readDirection(text.replace(MINT, " thetoken "))
  const mint = mints[0] ?? null
  return { mint, ticker, direction, mixed, callLike: !!(mint || ticker || direction || mixed) }
}

const money = (n: number | null | undefined) =>
  n == null ? "unknown" : "$" + (n >= 1000 ? Math.round(n / 1000) + "k" : n.toFixed(n < 10 ? 2 : 0))

export const replies = {
  /** What the bot asks for when a tag reads as a call but a part of it is missing or unsure. */
  ask(what: string): string {
    const again = "Post it again with one token and one direction and I will look."
    if (what === "token") return `I can't tell which token you mean. ${again} A name, a ticker or a Solana mint address all work.`
    if (what === "direction") return `I can't tell which direction you mean, long or short. ${again}`
    if (what === "many") return `I take one token per call and this names more than one. ${again}`
    if (what === "parent_token") return "No. I looked at the post you replied to and it names no token I can trade. Reply again with the token's name or mint address and a direction."
    if (what === "ambiguous") return "More than one Solana token goes by that name and I can't tell which you mean. Post it again with the token's mint address and I will look."
    if (what === "unknown_name") return `I could not find a Solana token by that name with at least ${money(RULE_FLOOR_USD)} of liquidity, my floor. If I missed it, post it again with the token's mint address.`
    return `I can't read this as a call. It needs a token and a direction, long or short. ${again}`
  },
  /** Said first when the token was guessed from a name, so the caller can see which token the bot took it to be.
   * Not said for SOL or a ticker that only one tradable token carries. */
  readAs(mint: string): string {
    return `I read that as the token at ${mint.slice(0, 4)}...${mint.slice(-4)}. `
  },
  /** Said first when the thesis is the post the caller replied to: names its author, no @, so it pings nobody. */
  thesisFrom(author: string): string {
    return `Taking ${author}'s post as your thesis. `
  },
  warning(): string {
    return "This is the fifth tag from you I could not read as a call. A call needs a token and a direction. After the next one I stop reading your tags for 7 days."
  },
  fullToday(): string {
    return "No. I have judged every call I can for today, and yours was past the line. Call again tomorrow."
  },
  calledFirst(): string {
    return "Someone beat you to this one and their call is still live. One call per token. No."
  },
  notFound(): string {
    return "I could not find a Solana pool for that mint address. Check the address and call again."
  },
  // Set replies in the bot's short voice: the verdict, one reason, one number at most. The full numbers are on the call's page.
  hardRule(m: any): string {
    const r = m?.hardRules
    if (m?.perpOnly) {
      if (r?.open === false) return "No. That market is closed right now, and I don't trade a market that is shut."
      if (r?.priceAgrees === false) return replies.shortMismatch(m)
      if (r && !r.liquidity?.pass) return `No. That perp market is too thin: I need ${money(r.liquidity?.floor)} of open interest in it before I get in.`
      return `No. That perp market is too new. I don't touch anything listed under ${r?.poolAge?.floor ?? 7} days.`
    }
    if (r && !r.liquidity?.pass) return `No. That pool is a puddle and I need ${money(r.liquidity?.floor)} in it before I get in.`
    return `No. That pool is too new. I don't touch anything younger than ${r?.poolAge?.floor ?? 7} days.`
  },
  planNone(): string {
    return "No. Nothing in that is tradable for me right now. The reason for each is on the call's page."
  },
  perpAloneOff(): string {
    return "No. That one trades only as a perp, with no Solana pool, and I am not cleared for those yet."
  },
  perpGone(): string {
    return "No. I could not find that perp market just now. Call again in a few minutes."
  },
  noCash(): string {
    return "No. Every dollar I have is already in a trade. Call again when one closes."
  },
  noShort(): string {
    return "No. I only short on Phoenix perps and this token has no market there. I'd look at a long."
  },
  shortMismatch(_m: any): string {
    return "No. The perp and the spot price disagree too much to trust either. Call again when they line up."
  },
  shortUnknown(): string {
    return "No short for now: I can't reach Phoenix to check for a perp. Try again in a few minutes."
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

/**
 * The price trail the site draws for a trade: "seconds since open:price" pairs split by commas.
 * At most 240 points: past that, it is thinned to 120 spread evenly over the whole trade, so a long trade keeps its shape.
 */
export function addTick(ticks: unknown, seconds: number, price: number): string {
  const points = typeof ticks === "string" && ticks ? ticks.split(",") : []
  points.push(`${Math.max(0, Math.round(seconds))}:${Number(price.toPrecision(6))}`)
  if (points.length <= 240) return points.join(",")
  const at = points.map((point) => Number(point.split(":")[0]))
  const first = at[0]
  const step = (at[at.length - 1] - first) / 119
  const kept: string[] = []
  let i = 0
  for (let k = 0; k < 120; k++) {
    const want = first + k * step
    while (i < at.length - 1 && Math.abs(at[i + 1] - want) <= Math.abs(at[i] - want)) i++
    if (kept[kept.length - 1] !== points[i]) kept.push(points[i])
  }
  return kept.join(",")
}

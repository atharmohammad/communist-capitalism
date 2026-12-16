// Finding calls nobody sent: one search of public X posts, and the plain checks a post passes before any AI reads it.
// The search is a lookup on the services menu (about $0.02 a page of 20), not an X API read.

export const SEARCH = "CAP_X_SEARCH"
/** A found post older than this is a stale trade: never judged. */
export const MAX_AGE_SECONDS = 3 * 3600
/** Accounts that post in public to an audience, not somebody's private corner. */
export const MIN_FOLLOWERS = 1000
/** The same person is judged uninvited at most once in this long. */
export const SAME_PERSON_SECONDS = 14 * 86_400
/** The same token is judged from a found post at most once in this long. */
export const SAME_TOKEN_SECONDS = 4 * 3600
/** Posts one round may hand to the AI reader, and calls it may judge. Judging more than is posted is the point. */
export const READS_PER_ROUND = 15
export const JUDGED_PER_ROUND = 5
/** Calls the finder may judge in a day, apart from the caps tagged calls live on. */
export const JUDGED_PER_DAY = 60
/** Of the day's posts, the most that may be passes: the rest are kept for takes, so a day with no good call posts less. */
export const PASS_SHARE = 0.7
/** A pass is only posted about a call this many people have seen. */
export const MIN_VIEWS_TO_ROAST = 500

/** A trader's own setup often runs long. Tags are read to 600 characters, found posts to this. */
export const MAX_TEXT = 1500

export type Found = { id: string; handle: string; text: string; postedAt: number; followers: number; views: number }

const SIDE = /\b(longing|longed|shorting|shorted|going (long|short)|(long|short) here|i['’]?m (long|short)|opened a (long|short)|bought|buying|aping|aped|loaded|loading|accumulating|accumulated|bidding)\b/i
const MINT = /(?<![A-Za-z0-9])[1-9A-HJ-NP-Za-km-z]{32,44}(?![A-Za-z0-9])/g
/** The big names people write with no cashtag. Each has a Phoenix perp or is SOL. */
const MAJORS = /\b(btc|bitcoin|eth|ethereum|sol|solana|hype|xrp|zec|doge|gold|bnb|sui)\b/gi
const ONE_NAME: Record<string, string> = { bitcoin: "btc", ethereum: "eth", solana: "sol" }
const SELLING = /\b(join|telegram|discord|whop|signals?|giveaway|referral|promo|use code|code:|link in bio|subscribe|copy ?trad|dm me|airdrop)\b/i
const CASHTAG = /\$[A-Za-z][A-Za-z0-9]{1,11}\b/g

/**
 * How people write a trade, one search each: a side beside a cashtag, a side beside a big name, a buy in the first
 * person, and a contract (X writes a token's contract as "solana:<address>"). Bare "bought" and "buying" find news
 * about funds and buybacks, so they are asked for the way somebody says it of their own trade.
 */
const SIDES = `(longing OR longed OR shorting OR shorted OR "going long" OR "going short" OR "long here" OR "short here" OR "i'm long" OR "i'm short")`
const WORDS = [
  `${SIDES} filter:cashtags min_faves:3`,
  `${SIDES} (btc OR bitcoin OR eth OR sol OR hype OR xrp OR zec OR doge OR gold) min_faves:5`,
  `("i bought" OR "just bought" OR "bought more" OR "i'm buying" OR "been buying" OR "buying more" OR "buying here" OR aping OR aped OR "loaded up" OR accumulating OR bidding) filter:cashtags min_faves:3`,
  `(bought OR buying OR aped OR aping OR entered OR long OR accumulating) (solana OR pump OR ca) filter:cashtags -"told you to buy" min_faves:5`,
]
export const searchWords = (nowSeconds: number) =>
  WORDS.map((words) => `${words} -filter:replies -filter:nativeretweets lang:en since_time:${nowSeconds - MAX_AGE_SECONDS}`)

/** One token: one contract, or one cashtag, or with neither one big name. A second cashtag beside a contract is too many. */
function oneToken(text: string): boolean {
  const several = (found: string[] | null) => new Set((found ?? []).map((t) => ONE_NAME[t.toLowerCase()] ?? t.toLowerCase())).size
  const mints = new Set(text.match(MINT) ?? []).size
  const tags = several(text.match(CASHTAG))
  if (mints) return mints === 1 && tags <= 1
  return tags ? tags === 1 : several(text.match(MAJORS)) === 1
}

/** The posts worth a read, most seen first: fresh, public, one token, a direction word, and not an advert. */
export function worthReading(timeline: unknown, nowSeconds: number, own: string): Found[] {
  const out: Found[] = []
  const ids = new Set<string>()
  for (const p of Array.isArray(timeline) ? (timeline as any[]) : []) {
    const id = String(p?.tweet_id ?? "")
    if (ids.has(id)) continue
    ids.add(id)
    const handle = String(p?.author?.screen_name ?? p?.screen_name ?? "").toLowerCase()
    const text = String(p?.text ?? "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    const postedAt = Math.floor(Date.parse(p?.created_at ?? "") / 1000)
    const followers = Number(p?.author?.followers_count ?? p?.user_info?.followers_count ?? 0)
    if (p?.type !== "tweet" || !/^\d{5,25}$/.test(id) || !/^[a-z0-9_]{1,15}$/.test(handle) || handle === own) continue
    if (p.lang !== "en" || p.sensitive === true || (p.conversation_id && String(p.conversation_id) !== id)) continue
    if (!Number.isFinite(postedAt) || nowSeconds - postedAt > MAX_AGE_SECONDS || followers < MIN_FOLLOWERS) continue
    if (text.length > MAX_TEXT || !(SIDE.test(text) || text.match(MINT)) || SELLING.test(text)) continue
    if (!oneToken(text)) continue
    out.push({ id, handle, text, postedAt, followers, views: Number(p.views ?? 0) })
  }
  return out.sort((a, b) => b.views - a.views)
}

/** Every search, side by side. One that does not answer is left out; throws with the reason when none did. */
export async function searchPosts(ctx: any, nowSeconds: number, waitMs = 50_000): Promise<unknown[]> {
  // One set of searches per ten minutes: the same key must always carry the same words, so the time in them is stepped too.
  const bucket = Math.floor(nowSeconds / 600)
  const pages = await Promise.allSettled(searchWords(bucket * 600).map((keyword, i) => searchOne(ctx, keyword, `findcalls:v5:${i}:${bucket}`, waitMs)))
  const good = pages.flatMap((p) => (p.status === "fulfilled" ? [p.value] : []))
  if (!good.length) throw (pages[0] as PromiseRejectedResult).reason
  return good.flat()
}

async function searchOne(ctx: any, keyword: string, idempotencyKey: string, waitMs: number): Promise<unknown[]> {
  let job = await ctx.services.invoke(SEARCH, { keyword, search_type: "Top", need_format: true }, { idempotencyKey })
  const until = Date.now() + waitMs
  while (job?.status !== "succeeded") {
    if (job?.status === "failed" || job?.status === "attention") throw new Error(`search_${job.status}`)
    if (!job?.jobId || Date.now() > until) throw new Error("search_slow")
    await new Promise((r) => setTimeout(r, 3000))
    job = await ctx.services.getJob(job.jobId)
  }
  const result = job.result ?? job.answer
  if (!Array.isArray(result?.timeline)) throw new Error("search_unreadable")
  return result.timeline
}

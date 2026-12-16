// Checks the code parts of reading a tag, with stand-ins for the AI and the token search.
// The AI itself is checked on a deployed app: scripts/check-tags.sh.
// Run: node --experimental-strip-types --import ./scripts/ts-resolve.mjs scripts/test-read.ts
import { readFileSync } from "node:fs"
import { parseCall, replies } from "../functions/lib/calls.ts"
import { needsParent, plain, readReply, readTag, strip, underPost } from "../functions/lib/read.ts"
import { findTokens } from "../functions/lib/market.ts"

const file = JSON.parse(readFileSync(new URL("./tag-cases.json", import.meta.url), "utf8"))
const { WIF, BONK } = file
let bad = 0
const check = (name: string, ok: boolean, detail?: unknown) => {
  if (!ok) bad++
  console.log(ok ? "ok  " : "FAIL", name, detail === undefined ? "" : JSON.stringify(detail))
}

// The token search, as the data source answers it: the real WIF, a small copy, and two look-alike tokens of equal size.
const ETCHY = "GM8EysYT8NRSsoULdeYShbRsUdhoUoiB9EN4eW3YETCH"
const pool = (liq: number, sym: string, name: string, address: string, vol = liq) => ({ liq, sym, name, address, vol })
const POOLS: Record<string, ReturnType<typeof pool>[]> = {
  wif: [pool(3_200_000, "$WIF", "dogwifhat", WIF), pool(60_000, "WIF", "fake wif", "9hdynudAhhWzuNFAnpz7NjvdKMfh9z8mcZKNYHuAUgJQ"), pool(900_000, "WIFE", "wifejak", "4y3oUrsJfSp431R3wJrWiaLxRPsnYtpkVJmoV2bYpBiy")],
  wife: [pool(3_200_000, "$WIF", "dogwifhat", WIF), pool(900_000, "WIFE", "wifejak", "4y3oUrsJfSp431R3wJrWiaLxRPsnYtpkVJmoV2bYpBiy")],
  bonk: [pool(5_000_000, "Bonk", "Bonk", BONK)],
  twin: [pool(400_000, "TWIN", "Twin A", "6Rwcmkz9yiYVM5EzyMcr4JsQPGEAWhcUvLvfBperYnUt"), pool(300_000, "TWIN", "Twin B", "EqpKp3bkjxmSCzGW8WHiu3GyjwRBQqjCKAEYQpPwVHg2")],
  // The Etchy case: a look-alike with a huge pool nobody trades, beside the real one.
  etchy: [pool(15_800_000, "Etchy", "Etchy", "HKiHKiHKiHKiHKiHKiHKiHKiHKiHKiHKiHKiHKi1gLeb", 4), pool(200_000, "Etchy", "Etchy", ETCHY, 600_000)],
  tiny: [pool(20_000, "TINY", "Tiny", "6JrR1iqPdinYTNvNPWTR2P7e2wSJ1rwdsrKGyhnzjUVr")],
}
let searchDown = false
globalThis.fetch = (async (url: string) => {
  const q = new URL(url).searchParams.get("query")?.toLowerCase() ?? ""
  if (searchDown) return new Response("{}", { status: 500 })
  const list = POOLS[q] ?? []
  return new Response(JSON.stringify({
    data: list.map((p, i) => ({ attributes: { reserve_in_usd: String(p.liq), volume_usd: { h24: String(p.vol) } }, relationships: { base_token: { data: { id: `t${q}${i}` } }, quote_token: { data: { id: "sol" } } } })),
    included: [...list.map((p, i) => ({ id: `t${q}${i}`, type: "token", attributes: { address: p.address, symbol: p.sym, name: p.name } })), { id: "sol", type: "token", attributes: { address: file.SOL, symbol: "SOL", name: "Wrapped SOL" } }],
  }), { status: 200 })
}) as any

const ai = (answer: unknown) => ({ calls: 0, async run() { this.calls++; if (answer === "down") throw new Error("down"); return { response: typeof answer === "string" ? answer : JSON.stringify(answer) } } })
// What Phoenix lists, stood in for: gold (a commodity), bitcoin (crypto, no Solana token), and WIF (crypto, the same coin as the Solana token).
const PERPS: Record<string, any> = {
  gold: { symbol: "GOLD", name: "Gold", assetClass: "commodities", coinGeckoId: "tether-gold" },
  xau: { symbol: "GOLD", name: "Gold", assetClass: "commodities", coinGeckoId: "tether-gold" },
  btc: { symbol: "BTC", name: "Bitcoin", assetClass: "crypto", coinGeckoId: "bitcoin" },
  bitcoin: { symbol: "BTC", name: "Bitcoin", assetClass: "crypto", coinGeckoId: "bitcoin" },
  wif: { symbol: "WIF", name: "dogwifhat", assetClass: "crypto", coinGeckoId: "dogwifcoin" },
}
const lookups = {
  perp: async (name: string) => PERPS[name.toLowerCase().replace(/[^a-z0-9]/g, "")] ?? null,
  coinId: async (mint: string) => (mint === WIF ? "dogwifcoin" : null),
  search: findTokens,
}
const read = (text: string, a: any, ageSeconds = 0) => readTag(text, { postId: "p", key: null, ai: a, ageSeconds, lookups })

// 1. The first real tag: the word reader alone now gets it, and the plain reader does not reject it.
const first = file.cases[0].text
check("first real tag: the word reader says long", parseCall(first).direction === "long", parseCall(first))
check("first real tag: goes to the AI, not rejected by code", plain(strip(first).text, strip(first).mints) === null)
let r: any = await read(first, ai({ call: true, direction: "long", tokens: [WIF] }))
check("first real tag: a long on WIF", r.kind === "call" && r.direction === "long" && r.mint === WIF && r.tokenBy === "address", r)

// 2. Every case marked `code` is read without the AI.
for (const c of file.cases.filter((c: any) => c.code)) {
  const a = ai("down")
  r = await read(c.text, a)
  const want = c.want === "plan" ? r.kind === "plan" : c.want.startsWith("ask:") ? r.kind === "ask" && r.ask === c.want.slice(4) : r.kind === "call" && r.direction === c.want && r.mint === file[c.mint]
  check(`code alone: ${c.id}`, want && a.calls === 0 && r.readBy === "code", r)
}

// 3. Code never rejects: anything it cannot read alone is handed to the AI.
for (const text of ["long live the king", "buy now", "long EKpQ, volume", "gm", "short squeeze", `not a short ${WIF}`]) {
  const a = ai({ call: false, direction: "none", tokens: [] })
  await read(text, a)
  check(`handed to the AI: "${text.replace(WIF, "<address>")}"`, a.calls === 1)
}

// 4. What the AI answers is checked.
r = await read("long this one", ai({ call: true, direction: "long", tokens: [WIF] }))
check("a token the tag does not name is not taken", r.kind === "ask" && r.ask === "token", r)
r = await read(`${WIF} thoughts?`, ai({ call: true, direction: "up", tokens: [WIF] }))
check("a direction outside long and short is not taken", r.kind === "ask" && r.ask === "direction", r)
r = await read(`long ${WIF} or maybe ${BONK}`, ai({ call: true, direction: "long", tokens: [WIF] }))
check("two addresses: a plan with both, nobody is asked to post again", r.kind === "plan" && r.tokens.length === 2 && r.tokens.every((t: any) => t.mint && t.tokenBy === "address"), r)
r = await read("long wif and bonk now", ai({ call: true, direction: "long", tokens: ["wif", "bonk"] }))
check("two names: a plan with both resolved", r.kind === "plan" && r.tokens.length === 2 && r.tokens[0].mint === WIF && r.tokens[1].mint === BONK, r)
r = await read("nice one", ai({ call: false, direction: "none", tokens: [] }))
check("not a call: ignored", r.kind === "ignore", r)
r = await read("i think it goes up", ai({ call: true, direction: "none", tokens: [] }))
check("a call with nothing in it: asks for both", r.kind === "ask" && r.ask === "both", r)
r = await read(`buy $BONK here ${BONK}`, ai({ call: true, direction: "long", tokens: ["$BONK", BONK] }))
check("a ticker beside its address: the address is used", r.kind === "call" && r.mint === BONK && r.tokenBy === "address", r)

// 5. Names: one clear token, or ask.
r = await read("wif is going to run, long", ai({ call: true, direction: "long", tokens: ["wif"] }))
check("name with one clear token (53x the copy): taken, marked as from a name", r.kind === "call" && r.mint === WIF && r.tokenBy === "name", r)
check("a token picked over a smaller look-alike is a guess: the reply says which address", r.kind === "call" && r.tokenSure === false, r)
r = await read("short sol", ai("down"))
check("SOL is never a guess: no read-as line", r.kind === "call" && r.tokenBy === "name" && r.tokenSure === true, r)
r = await read("long twin today", ai({ call: true, direction: "long", tokens: ["twin"] }))
check("name two tokens share: asks which", r.kind === "ask" && r.ask === "ambiguous", r)
r = await read("long etchy today", ai({ call: true, direction: "long", tokens: ["etchy"] }))
check("two tokens, one name: the one people trade, not the one with the bigger pool", r.kind === "call" && r.mint === ETCHY && r.tokenSure === false, r)
const twinB = "EqpKp3bkjxmSCzGW8WHiu3GyjwRBQqjCKAEYQpPwVHg2"
const withPast = (past: string[]) => readTag("long twin today", { postId: "p", key: null, ai: ai({ call: true, direction: "long", tokens: ["twin"] }), ageSeconds: 0, lookups: { ...lookups, traded: async () => past } })
r = await withPast([twinB])
check("a tie goes to the token the bot traded before", r.kind === "call" && r.mint === twinB && r.tokenSure === false, r)
r = await withPast([twinB, "6Rwcmkz9yiYVM5EzyMcr4JsQPGEAWhcUvLvfBperYnUt"])
check("both traded before: still asks", r.kind === "ask" && r.ask === "ambiguous", r)
r = await read("long tiny today", ai({ call: true, direction: "long", tokens: ["tiny"] }))
check("name whose only token is under the floor: says not found", r.kind === "ask" && r.ask === "unknown_name", r)
r = await read("short wife please", ai({ call: true, direction: "short", tokens: ["wife"] }))
check("a name is matched whole, never by part", r.kind === "call" && r.mint === "4y3oUrsJfSp431R3wJrWiaLxRPsnYtpkVJmoV2bYpBiy", r)

r = await read("long gold here", ai({ call: true, direction: "long", tokens: ["gold"] }))
check("gold is the commodity Phoenix lists: a perp alone", r.kind === "call" && r.mint === "perp:GOLD" && r.perp === "GOLD" && r.tokenSure === true, r)
r = await read("short $BTC", ai("down"))
check("BTC has no Solana token: a perp alone, read by code", r.kind === "call" && r.mint === "perp:BTC" && r.direction === "short" && r.readBy === "code", r)
r = await read("long wif, short tiny", ai({ call: true, direction: "unclear", tokens: ["wif", "tiny"] }))
check("a plan keeps a token it could not find, marked", r.kind === "plan" && r.tokens[0].mint === WIF && r.tokens[1].problem === "unknown_name", r)

// 6. When the AI or the search is down: wait, then let go. Never a guess, never a strike.
r = await read("wif is going to run, long", ai("down"))
check("AI down, new tag: read again next minute", r.kind === "retry", r)
r = await read("wif is going to run, long", ai("down"), 3600)
check("AI down, old tag: let go without a reply", r.kind === "ignore", r)
r = await read(first, ai("down"))
check("AI down, address and a clear direction: the word reader takes it", r.kind === "call" && r.direction === "long" && r.readBy === "code", r)
r = await read(first, null)
check("day's AI reads used up: the word reader takes what it can", r.kind === "call" && r.direction === "long", r)
r = await read("wif is going to run, long", null)
check("day's AI reads used up, needs AI: ignored, no reply", r.kind === "ignore", r)
r = await read("garbage", ai("not json at all"))
check("AI answers nonsense: read again next minute", r.kind === "retry", r)
searchDown = true
r = await read("long $WIF", ai("down"))
check("token search down: read again next minute", r.kind === "retry", r)
searchDown = false

// 7. A reply that tags the bot with no trade of its own: the post it answers is the thesis (one hop).
const reply = (tag: string, parent: string, a: any, ageSeconds = 0) => readReply(tag, parent, { postId: "r", key: null, ai: a, ageSeconds, lookups })
r = await reply("@trycommunist take this", `$WIF is basing, volume picking up, I am long ${WIF}`, ai({ call: true, direction: "long", tokens: [WIF] }))
check("reply: parent's address and direction make a call", r.kind === "call" && r.mint === WIF && r.direction === "long" && r.tokenBy === "address", r)
r = await reply("@trycommunist short this", `${WIF} is going to run`, ai({ call: true, direction: "short", tokens: [WIF] }))
check("reply: the tag's own direction wins over the parent's", r.kind === "call" && r.direction === "short", r)
r = await reply("@trycommunist check this", "gm everyone, great weather", ai({ call: true, direction: "none", tokens: [] }))
check("reply: a parent with no token is asked about, not guessed", r.kind === "ask" && r.ask === "parent_token", r)
r = await reply("@trycommunist check this", `${WIF} looks interesting`, ai({ call: true, direction: "unclear", tokens: [WIF] }))
check("reply: a parent with no stated view asks for the direction", r.kind === "ask" && r.ask === "direction", r)
r = await reply("@trycommunist lol", `${WIF} to the moon`, ai({ call: false, direction: "none", tokens: [] }))
check("reply: chatter is let go quietly", r.kind === "ignore", r)
r = await reply("@trycommunist take this", `${WIF} long, and ${BONK} too`, ai({ call: true, direction: "long", tokens: [WIF, BONK] }))
check("reply: two tokens in the parent is a plan, not a question", r.kind === "plan" && r.tokens.length === 2, r)
r = await reply("do this", "trade only GOLD and BTC. every 2h compare their 24h moves:\nGOLD up, BTC down: long GOLD (2.5x), short BTC (1.5x)", ai({ call: true, direction: "unclear", tokens: ["GOLD", "BTC"] }))
check("reply: a GOLD and BTC plan reads as two perps traded alone", r.kind === "plan" && r.tokens.length === 2 && r.tokens[0].mint === "perp:GOLD" && r.tokens[0].perp === "GOLD" && r.tokens[1].mint === "perp:BTC", r)
r = await reply("@trycommunist take this", "buy $ZZZNOTHING", ai({ call: true, direction: "long", tokens: ["$NOTWRITTEN"] }))
check("reply: a token the AI names but nobody wrote is dropped", r.kind === "ask" && r.ask === "parent_token", r)
r = await reply("@trycommunist take this", `long ${WIF}`, ai("down"))
check("reply: AI down, new tag: read again next minute", r.kind === "retry", r)
r = await reply("@trycommunist take this", `long ${WIF}`, null)
check("reply: day's AI reads used up: nothing taken", r.kind === "ignore", r)

// 8. A short reply that names its own trade and gives no reason: the post above is the thesis, and only its address counts.
for (const c of file.replyCases.filter((c: any) => c.searches)) {
  const own = { ...lookups, search: async (query: string) => c.searches[query.toLowerCase()] ?? [] }
  const token = c.id.includes("riv") || c.id === "r-own-direction" ? "RIV" : c.id.includes("etchy") ? "Etchy" : "$mihao"
  const alone = await readTag(c.tag, { postId: "u", key: null, ai: ai({ call: true, direction: c.want, tokens: [token], reason: !c.thesis }), ageSeconds: 0, lookups: own })
  const need = needsParent(alone)
  const u: any = need === "thesis" ? await underPost(alone, c.parent, { key: null, ageSeconds: 0, lookups: own }) : alone
  check(`under a post: ${c.id}`, (need === "thesis") === c.thesis && u.kind === "call" && u.direction === c.want && [c.token].flat().includes(u.mint) && (!c.by || u.tokenBy === c.by), u)
}
r = await read("long twin", ai({ call: true, direction: "long", tokens: ["twin"], reason: false }))
check("a name two tokens share, no reason: the post above is read", r.ask === "ambiguous" && needsParent(r) === "thesis", r)
const TWIN = "EqpKp3bkjxmSCzGW8WHiu3GyjwRBQqjCKAEYQpPwVHg2"
const byMint = { ...lookups, search: async (q: string) => (q === TWIN ? [{ mint: TWIN, symbol: "TWIN", name: "Twin B", liquidityUsd: 300_000 }] : []) }
check("its address above settles which one", ((u: any) => u.kind === "call" && u.mint === TWIN && u.direction === "long")(await underPost(r, `twin is ready ${TWIN}`, { key: null, ageSeconds: 0, lookups: byMint })))
check("no address above: still asked", (await underPost(r, "twin is ready", { key: null, ageSeconds: 0, lookups: byMint })).kind === "ask")
const downSearch = { ...lookups, search: async () => { throw new Error("down") } }
check("search down on the address above: read again next minute", (await underPost(r, `twin ${TWIN}`, { key: null, ageSeconds: 0, lookups: downSearch })).kind === "retry")
r = await read(`long ${WIF}`, ai("down"))
check("an address and a direction alone: the post above is the thesis, the address stays", needsParent(r) === "thesis" && ((await underPost(r, `buy ${BONK}`, { key: null, ageSeconds: 0, lookups })) as any).mint === WIF)
r = await read(first, ai({ call: true, direction: "long", tokens: [WIF], reason: true }))
check("a call with its own reason stands alone", needsParent(r) === null, r)
check("parent-token ask fits a post and has no link", replies.ask("parent_token").length <= 280 && !/https?:|www\./.test(replies.ask("parent_token")))
check("thesis line names the author without an @", replies.thesisFrom("someone") === "Taking someone's post as your thesis. ")

for (const what of ["token", "direction", "both", "many", "ambiguous", "unknown_name"]) {
  const text = replies.ask(what)
  check(`reply fits a post and has no link: ${what} (${text.length})`, text.length <= 280 && !/https?:|www\./.test(text))
}
check("read-as line", replies.readAs(WIF) === "I read that as the token at EKpQ...zcjm. ")
console.log(bad ? `${bad} FAILED` : "all passed")
process.exit(bad ? 1 : 0)

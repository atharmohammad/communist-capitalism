import { lookupsWith, readTag } from "./lib/read"

// Reads one tag's text the way the tag reader does and answers what it made of it. It writes nothing,
// replies to nobody and never trades: the agent uses it to check a reading. `id` keys the AI read.
// A preview has no CoinGecko key: `searches` (by the name searched, lower case) stands in for the token search there,
// and no name is then looked up as a perp.
export default async function (args: { text: string; id: string; searches?: Record<string, any[]> }, ctx: any) {
  const key = (await ctx.secrets?.get?.("COINGECKO_API_KEY")) || null
  const lookups = args?.searches ? { perp: async () => null, coinId: async () => null, search: async (query: string) => args.searches![String(query).toLowerCase()] ?? [] } : ctx.bounded ? lookupsWith(ctx.bounded) : null
  const reading = await readTag(String(args?.text ?? ""), { postId: `check-${String(args?.id ?? "x").slice(0, 60)}`, key, ai: ctx.ai ?? null, ageSeconds: 0, ...(lookups ? { lookups } : {}) })
  return { ok: true, reading }
}

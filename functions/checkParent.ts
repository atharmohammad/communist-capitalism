import { parentOf } from "./lib/parent"
import { perpByName } from "./lib/phoenix"
import { lookupsWith, needsParent, readReply, readTag, underPost } from "./lib/read"

// Checks the reply path the way the tag reader runs it, and writes nothing. With `postId` it looks up the post that
// post replies to and answers it. With `tag` as well it reads the tag, then the parent if the tag needs it (or `parentText`,
// when given, instead of a lookup); `thesis` says whether the parent goes to the judge; `id` keys the AI read when no post id is given. Needs an idempotency key: the lookups and the AI read are billed.
export default async function (args: { postId?: string; tag?: string; parentText?: string; own?: string; id?: string; searches?: Record<string, any[]> }, ctx: any) {
  const key = (await ctx.secrets?.get?.("COINGECKO_API_KEY")) || null
  const own = String(args?.own ?? "trycommunist").toLowerCase()
  const found = args?.parentText ? { id: "given", author: "given", text: String(args.parentText) } : await parentOf(ctx, String(args?.postId ?? ""), own)
  // A preview has no CoinGecko key: `searches` (by the name searched, lower case) stands in for the token search there.
  const lookups = args?.searches ? { perp: perpByName, coinId: async () => null, search: async (query: string) => args.searches![String(query).toLowerCase()] ?? [] } : ctx.bounded ? lookupsWith(ctx.bounded) : null
  if (!args?.tag || !found || found === "waiting") return { ok: true, found }
  const opts = { postId: `check-${String(args?.id ?? args?.postId ?? "x").slice(0, 60)}`, key, ai: ctx.ai ?? null, ageSeconds: 0, ...(lookups ? { lookups } : {}) }
  const alone = await readTag(args.tag, opts)
  const need = needsParent(alone)
  const reading = need === "read" ? await readReply(args.tag, found.text, opts) : need === "thesis" ? await underPost(alone, found.text, opts) : alone
  return { ok: true, found, reading, thesis: need !== null }
}

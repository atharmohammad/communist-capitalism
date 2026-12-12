import { parentOf } from "./lib/parent"
import { readReply } from "./lib/read"

// Checks the reply path the way the tag reader runs it, and writes nothing. With `postId` it looks up the post that
// post replies to and answers it. With `tag` as well it reads the tag with that parent (or `parentText`, when given,
// instead of a lookup). Needs an idempotency key: the lookups and the AI read are billed.
export default async function (args: { postId?: string; tag?: string; parentText?: string; own?: string }, ctx: any) {
  const key = (await ctx.secrets?.get?.("COINGECKO_API_KEY")) || null
  const own = String(args?.own ?? "trycommunist").toLowerCase()
  const found = args?.parentText ? { id: "given", author: "given", text: String(args.parentText) } : await parentOf(ctx, String(args?.postId ?? ""), own)
  if (!args?.tag || !found || found === "waiting") return { ok: true, found }
  const reading = await readReply(args.tag, found.text, { postId: `check-${String(args?.postId ?? "x").slice(0, 40)}`, key, ai: ctx.ai ?? null, ageSeconds: 0 })
  return { ok: true, found, reading }
}

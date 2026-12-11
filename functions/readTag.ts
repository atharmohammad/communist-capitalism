import { readTag } from "./lib/read"

// Reads one tag's text the way the tag reader does and answers what it made of it. It writes nothing,
// replies to nobody and never trades: the agent uses it to check a reading. `id` keys the AI read.
export default async function (args: { text: string; id: string }, ctx: any) {
  const key = (await ctx.secrets?.get?.("COINGECKO_API_KEY")) || null
  const reading = await readTag(String(args?.text ?? ""), { postId: `check-${String(args?.id ?? "x").slice(0, 60)}`, key, ai: ctx.ai ?? null, ageSeconds: 0 })
  return { ok: true, reading }
}

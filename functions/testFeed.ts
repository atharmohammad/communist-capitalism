import readMentions from "./readMentions"
import { perpByName } from "./lib/phoenix"

// Test chain only. Never declared in policy.json, so it is never deployed to the live app: scripts/preview-policy.mjs
// adds it to the copy of the policy a preview gets.
// It runs the real tag reader on made-up tags. Only X is stood in for: the tags come from `posts` (newest first, as X
// answers them), the post lookups for a reply tag come from `lookups` (by post id), and a reply is saved as
// `botstate/testreply-<postId>` instead of being posted. Everything else is the reader's own code on the preview's data.
// A preview has no CoinGecko key and the keyless address refuses the platform, so `markets` carries, by mint, the
// snapshot the live app's marketData answered moments before: real numbers, read with the real key.
// `searches` does the same for the token search (by the name searched, lower case) and `coinIds` for a token's CoinGecko
// listing (by mint). Phoenix needs no key, so perp markets and an asset traded as a perp alone are read live.
export default async function (args: { posts?: any[]; lookups?: Record<string, any>; markets?: Record<string, any>; searches?: Record<string, any[]>; coinIds?: Record<string, string> }, ctx: any) {
  const posts = Array.isArray(args?.posts) ? args.posts : []
  const lookups = args?.lookups ?? {}
  // Each reply with how long it took: `ms` from the start of this read, `sinceTweetMs` from the made-up tweet's own time.
  const started = Date.now()
  const said: { postId: string; text: string; ms: number; sinceTweetMs: number | null }[] = []
  const tweetedAt = (postId: string) => Date.parse(posts.find((p) => String(p.id) === postId)?.createdAt ?? "")
  const out = await readMentions(null, {
    ...ctx,
    bounded: ctx.bounded,
    ai: ctx.ai,
    secrets: ctx.secrets,
    ...(args?.searches
      ? {
          lookups: {
            perp: perpByName,
            coinId: async (mint: string) => args.coinIds?.[mint] ?? null,
            search: async (query: string) => args.searches![String(query).toLowerCase()] ?? [],
          },
        }
      : {}),
    ...(args?.markets
      ? {
          marketData: async (mint: string, _key: unknown, fundUsd: number | null) => {
            // An asset traded as a perp alone is read live from Phoenix unless a snapshot is handed in.
            if (!args.markets![mint] && mint.startsWith("perp:")) return (await import("./lib/market")).perpMarket(mint.slice(5), fundUsd, null)
            if (!args.markets![mint]) throw new Error("not_found")
            return args.markets![mint]
          },
        }
      : {}),
    x: {
      mentions: async () => ({ posts, newestId: posts[0]?.id ?? null }),
      reply: async ({ postId, text }: { postId: string; text: string }) => {
        said.push({ postId, text, ms: Date.now() - started, sinceTweetMs: Number.isFinite(tweetedAt(postId)) ? Date.now() - tweetedAt(postId) : null })
        await ctx.bounded.set(`botstate/testreply-${postId}`, { value: text, updatedAt: Math.floor(Date.now() / 1000) }).catch(() => null)
        return { postId: `testreply${postId}` }
      },
    },
    services: {
      invoke: async (_slug: string, a: any) => ({ jobId: "j" + a.tweet_id, status: "succeeded", result: lookups[a.tweet_id] ?? null }),
      getJob: async () => ({ status: "failed" }),
    },
  })
  return { ...out, said, tookMs: Date.now() - started }
}

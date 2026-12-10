import { marketData } from "./lib/market"

// The numbers the bot judges a token on. Called by the bot's agent before it opens or closes a trade.
export default async function (args: { mint: string; fundUsd?: number }, ctx: any) {
  const key = (await ctx.secrets?.get?.("COINGECKO_API_KEY")) ?? ctx.env?.COINGECKO_API_KEY ?? null
  const usable = typeof key === "string" && key.length > 0 ? key : null
  try {
    return { ok: true, market: await marketData(String(args?.mint ?? "").trim(), usable, args?.fundUsd ?? null) }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "failed" }
  }
}

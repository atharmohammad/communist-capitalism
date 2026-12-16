import { numbersLine, quickJudge } from "./lib/judge"

// Test chain only. Never declared in policy.json, so it is never deployed to the live app: scripts/preview-policy.mjs
// adds it to the copy of the policy a preview gets.
// Runs the quick judge on one call and a market snapshot handed in, and answers what it said. It writes nothing,
// posts nothing and opens nothing: the agent uses it to compare the quick judge's verdict with its own.
export default async function (args: { id?: string; text?: string; token?: string; direction?: string; market?: any; thesis?: { author: string; text: string } | null; caller?: any; fundUsd?: number; cashUsd?: number; notes?: string[]; found?: { handle: string; views: number; lines?: string[] } }, ctx: any) {
  const out = await quickJudge(ctx.ai, {
    postId: `judgetest-${String(args?.id ?? "x").slice(0, 40)}`,
    text: String(args?.text ?? ""),
    thesis: args?.thesis ?? null,
    token: args?.token ?? null,
    direction: String(args?.direction ?? "long"),
    market: args?.market ?? null,
    caller: args?.caller ?? {},
    fundUsd: args?.fundUsd ?? 10,
    cashUsd: args?.cashUsd ?? 10,
    ...(args?.found ? { found: args.found } : {}),
    notes: Array.isArray(args?.notes) ? args.notes : [],
  })
  return { ok: true, ...out, numbers: numbersLine(args?.market) }
}

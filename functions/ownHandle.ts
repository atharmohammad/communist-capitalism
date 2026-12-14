// Copies the wallet a handle's owner claimed it with onto the chain, so the withdrawal rule can read it.
//
// Why it exists: a caller withdraws their own part of the pot with their own wallet (`sharedraws/<handle>`), and the rule
// on chain must know which wallet owns the handle. `handles/<handle>` holds that, but it is kept off chain, where a rule
// on chain cannot read it. So this function copies `handles/<handle>.wallet` into `owners/<handle>`, as the bot's key.
//
// It takes a handle and nothing else. It never takes a wallet from the person asking: the only wallet it can write is the
// one in `handles/<handle>`, a record only the person X confirmed as that handle's owner can write. So it does not matter
// who calls it. The agent cannot write `owners` at all.
//
// It writes only after the goal, only for a handle with points that has not withdrawn, and only when the copy differs.

const HANDLE = /^[a-z0-9_]{1,15}$/

export default async function ownHandle(args: any, ctx: any) {
  const handle = String(args?.handle ?? "").replace(/^@/, "").toLowerCase()
  if (!HANDLE.test(handle)) return { ok: false, reason: "bad_handle" }
  const get = (path: string) => ctx.bounded.get(path).catch(() => null)

  const [pot, share, link, owner] = await Promise.all([get("pot/official"), get(`shares/${handle}`), get(`handles/${handle}`), get(`owners/${handle}`)])
  if (!pot || !(Number(pot.reachedUsdc) > 0)) return { ok: false, reason: "goal_not_reached" }
  if (!share || !(Number(share.points) > 0)) return { ok: false, reason: "no_points" }
  if (Number(share.paidUsdc) > 0) return { ok: false, reason: "already_withdrawn" }
  const wallet = typeof link?.wallet === "string" ? link.wallet : ""
  if (wallet.length < 32) return { ok: false, reason: "handle_not_claimed" }
  if (owner?.wallet === wallet) return { ok: true, wallet, changed: false }

  await ctx.bounded.set(`owners/${handle}`, { wallet })
  return { ok: true, wallet, changed: true }
}

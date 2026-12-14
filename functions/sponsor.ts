// Decides who pays the network fee of a person's own write on chain.
// The platform asks before it releases a transaction to sign; nobody else can call this.
//
// A person signs two writes here: a withdrawal of their own USDC, and after the goal the one withdrawal of their
// part of the pot (`sharedraws/<handle>`). They must not need SOL for either. So the app pays: the fee, and the small deposit a first USDC account costs when the address
// never held USDC. That deposit is real money (about 0.002 SOL), so free sends are counted:
// a few per wallet per day and a ceiling for the whole app per day. Past either, the wallet pays itself.

const WITHDRAWAL = /^(out\/usdc\/withdrawals\/[^/]+|sharedraws\/[a-z0-9_]{1,15})$/
/** A send that would cost the app more than this is not paid for: a fee and one new account cost far less. */
const MAX_COST_MICRO_USD = 2_000_000

export default async function sponsor(args: any, ctx: any) {
  const writes: { path?: string; op?: string }[] = Array.isArray(args?.writes) ? args.writes : []
  if (writes.length !== 1 || writes[0].op !== "set" || !WITHDRAWAL.test(String(writes[0].path ?? ""))) return { sponsor: false }

  const perWallet = Number(ctx?.constants?.FREE_SENDS_WALLET_DAY ?? 3)
  const perApp = Number(ctx?.constants?.FREE_SENDS_APP_DAY ?? 40)
  const walletToday = Number(args?.recent?.signer?.day ?? 0)
  const appToday = Number(args?.recent?.prefix?.day ?? 0)
  const cost = Number(args?.quote?.microUsdMax ?? 0)
  if (walletToday >= perWallet || appToday >= perApp || cost > MAX_COST_MICRO_USD) return { sponsor: false }

  return { sponsor: true, attribution: "withdrawal" }
}

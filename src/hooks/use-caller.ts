import { useMemo } from "react"

import { useLive } from "@/hooks/use-live"
import { useUser } from "@/hooks/use-user"
import { OFFICIAL, type Caller, type Handle, type Stats, type Trade } from "@/lib/data"
import { shareRows, type ShareRow } from "@/lib/shares"
import { wonTrades } from "@/lib/wins"

type Profile = { xHandle?: string | null; wallet?: string | null }

/**
 * The signed-in person as a caller: the X handle they connected, their picture, their winning calls and their share of the pot.
 * The handle counts only while its saved link still names this account, so nobody is shown another caller's share.
 */
export function useCaller() {
  const { user, loading: userLoading } = useUser()
  const profile = useLive<Profile>(user ? `profiles/${user.id}` : null)
  const claimed = profile.data?.xHandle ? String(profile.data.xHandle).toLowerCase() : null
  const link = useLive<Handle>(claimed ? `handles/${claimed}` : null)
  const handle = user && claimed && link.data?.userId === user.id ? claimed : null
  const trades = useLive<Trade[]>(handle ? "trades" : null, { filter: { handle, status: "closed" }, sort: { closedAt: -1 }, limit: 50 })
  const callers = useLive<Caller[]>(handle ? "callers" : null, { limit: 500 })
  const stats = useLive<Stats>(`stats/${OFFICIAL}`)

  const wins = useMemo(() => (handle ? wonTrades(trades.data).filter((t) => t.handle === handle) : []), [handle, trades.data])
  const share = useMemo<ShareRow | null>(() => {
    if (!handle || callers.data === undefined || callers.data === null) return null
    const mine = shareRows(callers.data, stats.data).find((row) => row.handle === handle)
    return mine ?? { handle, score: 0, sharePct: 0, worthUsd: 0, wins: 0, taken: 0, calls: 0, place: null }
  }, [handle, callers.data, stats.data])

  return {
    user,
    loading: userLoading,
    handle,
    imageUrl: handle ? (link.data?.imageUrl ?? null) : null,
    wins,
    /** Null while it loads or when no X handle is connected. */
    share,
    /** True once the goal is reached and written: shares unlock and the wallet shows. */
    unlocked: !!stats.data?.goalReachedAt,
  }
}

import { useCallback, useMemo } from "react"

import { useLive } from "@/hooks/use-live"
import { useUser } from "@/hooks/use-user"
import { boot } from "@/lib/bounded"
import type { Handle, Trade } from "@/lib/data"
import { paidWins } from "@/lib/wins"

type Profile = { xHandle?: string | null; wallet?: string | null }
type Seen = { winsSeenAt?: number | null }

/**
 * The signed-in person as a caller: the X handle they connected, their picture, and the wins that paid them.
 * The handle counts only while its saved link still names this account, so nobody is shown another caller's wins.
 */
export function useCaller() {
  const { user, loading: userLoading } = useUser()
  const profile = useLive<Profile>(user ? `profiles/${user.id}` : null)
  const claimed = profile.data?.xHandle ? String(profile.data.xHandle).toLowerCase() : null
  const link = useLive<Handle>(claimed ? `handles/${claimed}` : null)
  const handle = user && claimed && link.data?.userId === user.id ? claimed : null
  const trades = useLive<Trade[]>(handle ? "trades" : null, { filter: { handle, status: "closed" }, sort: { closedAt: -1 }, limit: 50 })
  const seen = useLive<Seen>(user ? `seen/${user.id}` : null)

  const wins = useMemo(() => (handle ? paidWins(trades.data).filter((t) => t.handle === handle) : []), [handle, trades.data])
  const seenAt = seen.data?.winsSeenAt ?? 0
  // Until both lists have arrived nothing counts as new, so an old win never flashes up as a banner.
  const ready = !!handle && trades.data !== undefined && !seen.loading && !seen.error
  const newWins = useMemo(() => (ready ? wins.filter((t) => (t.closedAt ?? 0) > seenAt) : []), [ready, wins, seenAt])

  /** Remember that these wins were shown, so their banner does not come back on any device. */
  const markSeen = useCallback(async () => {
    if (!user || !newWins.length) return
    const newest = Math.max(...newWins.map((t) => t.closedAt ?? 0))
    const sdk = await boot()
    await sdk.set(`seen/${user.id}`, { winsSeenAt: newest, updatedAt: sdk.serverTimestamp() })
  }, [user, newWins])

  return {
    user,
    loading: userLoading,
    handle,
    imageUrl: handle ? (link.data?.imageUrl ?? null) : null,
    wins,
    newWins,
    markSeen,
  }
}

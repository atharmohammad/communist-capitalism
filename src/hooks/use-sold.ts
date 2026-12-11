import { useEffect, useMemo, useState } from "react"

import { boot } from "@/lib/bounded"
import type { Trade } from "@/lib/data"

type SaleRow = { _transaction_hash?: string | null; _error_message?: string | null; _createdAt?: number | null } | null

/**
 * Marks a trade as closing the moment its sale is on chain, before the result is written.
 *
 * A spot trade is sold by a `fundsells/<tradeId>` record. That record exists as soon as the sale lands, while the
 * trade's own record is closed a little later, with the result. So each open spot trade watches for its sale record
 * and, once it is there, is handed on with `status` "closing" and `soldAt`. A trade the agent already marked
 * `closing` or `closed` passes through as it is.
 */
export function useSold<T extends Trade[] | undefined>(trades: T): T {
  const ids = useMemo(
    () =>
      (trades ?? [])
        .filter((t) => t.status === "open" && t.venue === "spot")
        .map((t) => t.id)
        .sort()
        .join(","),
    [trades]
  )
  const [sold, setSold] = useState<Record<string, number>>({})

  useEffect(() => {
    if (!ids) return
    let active = true
    const stops: (() => Promise<void>)[] = []
    for (const id of ids.split(",")) {
      boot()
        .then((sdk) =>
          sdk.subscribe(`fundsells/${id}`, {
            onData: (row: SaleRow) => {
              if (!active || !row || row._error_message || !row._transaction_hash) return
              const at = Math.floor((row._createdAt ?? Date.now()) / 1000)
              setSold((prev) => (prev[id] ? prev : { ...prev, [id]: at }))
            },
            // Not being able to read the sale record changes nothing: the trade shows as open until its own record says otherwise.
            onError: () => {},
          })
        )
        .then((stop) => {
          if (active) stops.push(stop)
          else void stop()
        })
        .catch(() => {})
    }
    return () => {
      active = false
      for (const stop of stops) void stop().catch(() => {})
    }
  }, [ids])

  return useMemo(() => {
    if (!trades || !Object.keys(sold).length) return trades
    return trades.map((t) => (t.status === "open" && sold[t.id] ? { ...t, status: "closing", soldAt: sold[t.id] } : t)) as T
  }, [trades, sold])
}

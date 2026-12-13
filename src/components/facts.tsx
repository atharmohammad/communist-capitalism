import { useMemo } from "react"

import { useLive } from "@/hooks/use-live"
import { OFFICIAL, potUsd, type Call, type Stats, type Trade } from "@/lib/data"
import { potNow } from "@/lib/pot"

/** How many calls the count reads itself. Past it the fund manager's own total carries the number. */
const READ = 500

/**
 * Every call the bot received: taken, passed and still waiting. It is counted from the calls themselves, so a call
 * shows the moment it is stored, before it is judged. The fund manager's total is the floor once the list is cut.
 */
export function useCallCount(stats: Stats | null | undefined): number | null {
  const calls = useLive<Call[]>("calls", { sort: { createdAt: -1 }, limit: READ })
  if (calls.data === undefined && !stats) return null
  return Math.max(calls.data?.length ?? 0, stats?.calls ?? 0)
}

/**
 * The header strip on every page: the live pot, the goal, the cost of a call and how many calls came in.
 * The home page hands in the pot it already reads; the other pages let it read the record itself.
 */
export function Facts({ pot, className = "" }: { pot?: number | null; className?: string }) {
  const own = pot === undefined
  const stats = useLive<Stats>(`stats/${OFFICIAL}`)
  const open = useLive<Trade[]>(own ? "trades" : null, { filter: { status: "open" }, limit: 50 })
  const mine = useMemo(() => (stats.error ? null : potNow(stats.data, open.data ?? [])), [stats.data, stats.error, open.data])
  const shown = own ? mine : pot
  const calls = useCallCount(stats.data)
  return (
    <div className={"facts tw " + className}>
      <span>POT<b>{shown == null ? "$-" : potUsd(shown)}</b></span>
      <i />
      <span>GOAL<b>$100,000</b></span>
      <i />
      <span>COST TO CALL<b>$0</b></span>
      <i />
      <span>CALLS<b>{calls == null ? "-" : calls.toLocaleString("en-US")}</b></span>
    </div>
  )
}

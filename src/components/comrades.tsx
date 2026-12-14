import { useMemo } from "react"
import { Link } from "react-router"

import { openJoin } from "@/components/join-card"
import { useCaller } from "@/hooks/use-caller"
import { useLive } from "@/hooks/use-live"
import { BOT_HANDLE, OFFICIAL, usd, type Bot, type Caller, type Stats } from "@/lib/data"
import { shareLine, sharePct, shareRows, type ShareRow } from "@/lib/shares"

/** Every caller's share, live: the callers list and the fund's totals. */
export function useShares() {
  const callers = useLive<Caller[]>("callers", { limit: 500 })
  const stats = useLive<Stats>(`stats/${OFFICIAL}`)
  const rows = useMemo(() => shareRows(callers.data, stats.data), [callers.data, stats.data])
  return { rows, stats: stats.data, loading: callers.loading || stats.loading || callers.data === undefined, error: callers.error || stats.error }
}

function record(r: ShareRow): string {
  const calls = `${r.calls} ${r.calls === 1 ? "call" : "calls"}`
  if (r.score > 0) return `Score ${r.score.toFixed(1)}, ${r.wins} won of ${r.taken} taken`
  if (r.taken) return `No win yet, ${r.taken} taken of ${calls}`
  return `${calls}, none taken yet`
}

/**
 * Every comrade's share so far, largest first, with the signed-in person's row marked.
 * `limit` shows only the top rows with a link to the rest; `worth` adds what the share is of the fund today.
 */
export function ShareTable({ limit, worth }: { limit?: number; worth?: boolean }) {
  const { rows, loading, error } = useShares()
  const { handle } = useCaller()
  const bot = useLive<Bot>(`bots/${OFFICIAL}`)
  const botHandle = bot.data?.xHandle || BOT_HANDLE

  if (error) return <p className="empty">This did not load. Check your connection and reload the page.</p>
  if (loading) return <p className="empty">Reading the roll…</p>
  if (!rows.length) {
    return (
      <p className="empty">
        <b>No comrade has a share yet</b>
        The first winning call starts the roll. A share moves as other callers win. Tag @{botHandle} on X with a token and long or short.
      </p>
    )
  }
  const anyScore = rows.some((r) => r.score > 0)
  const shown = limit ? rows.slice(0, limit) : rows
  return (
    <>
      <table className="share">
        <thead>
          <tr>
            <th scope="col">Comrade</th>
            <th scope="col">Share so far</th>
            <th scope="col">Record</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => (
            <tr key={r.handle} className={r.handle === handle ? "me" : undefined}>
              <td><Link to={`/callers/${r.handle}`}>@{r.handle}</Link></td>
              <td className="pc">
                {sharePct(r.sharePct)}
                {worth ? <small>{usd(r.worthUsd)} today, locked</small> : null}
              </td>
              <td>{record(r)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="rule">
        A winning call grows a share. A share moves as other callers win, and nothing is owned or paid before the fund reaches $100,000.
        {limit && rows.length > limit ? <> <Link to="/callers" className="underline underline-offset-4">See all {rows.length} comrades.</Link></> : null}
      </p>
      {worth ? (
        <p className="rule">
          {anyScore
            ? "A winning call adds its profit as a percent of the whole pot to its caller's score: $0.17 made when the pot held $9.86 adds 1.7, and so does $850 made at $50,000. A loss adds nothing and takes nothing away. A share is that score over everyone's, so it moves when anyone wins. The dollar figure is that share of the fund today, and it is locked until $100,000."
            : "Nobody has a score yet. A winning call adds its profit as a percent of the whole pot to its caller's score: $0.17 made when the pot held $9.86 adds 1.7, and so does $850 made at $50,000. A loss adds nothing and takes nothing away."}
        </p>
      ) : null}
    </>
  )
}

/** The signed-in caller's own share in plain words, or the way in for everyone else. */
export function MyShare() {
  const { rows } = useShares()
  const { user, loading, handle } = useCaller()
  if (loading) return null
  if (!user || !handle) {
    return (
      <div className="row mine">
        <div>
          <div className="lab">Your share</div>
          <p className="note">Your calls count under your X handle with no sign-in. To claim that share and withdraw it at the goal: sign in with Google, then connect X. Optional and free.</p>
        </div>
        <button type="button" className="cta ru" onClick={openJoin}>{user ? "Connect X" : "Claim your share"}</button>
      </div>
    )
  }
  const mine = rows.find((r) => r.handle === handle) ?? { handle, score: 0, sharePct: 0, worthUsd: 0, wins: 0, taken: 0, calls: 0, place: null }
  return (
    <div className="row">
      <div className="lab">@{handle}</div>
      <p className="note" style={{ color: "var(--w)", fontSize: 16 }}>{shareLine(mine)}</p>
    </div>
  )
}

import { useMemo } from "react"
import { Link } from "react-router"

import { openJoin } from "@/components/join-card"
import { useCaller } from "@/hooks/use-caller"
import { useLive } from "@/hooks/use-live"
import { BOT_HANDLE, OFFICIAL, type Bot, type Caller, type Stats } from "@/lib/data"
import { scoreText, shareRows, splitLine, type ShareRow } from "@/lib/shares"

/** Every caller's score, live: the callers list and the fund's totals. */
export function useShares() {
  const callers = useLive<Caller[]>("callers", { limit: 500 })
  const stats = useLive<Stats>(`stats/${OFFICIAL}`)
  const rows = useMemo(() => shareRows(callers.data), [callers.data])
  return { rows, stats: stats.data, loading: callers.loading || stats.loading || callers.data === undefined, error: callers.error || stats.error }
}

function record(r: ShareRow): string {
  const calls = `${r.calls} ${r.calls === 1 ? "call" : "calls"}`
  if (r.score > 0) return `${r.wins} won of ${r.taken} taken`
  if (r.taken) return `No win yet, ${r.taken} taken of ${calls}`
  return `${calls}, none taken yet`
}

/**
 * Every comrade's score so far, highest first, with the signed-in person's row marked.
 * `limit` shows only the top rows with a link to the rest. No percent of the pot and no dollar amount for a person:
 * those appear only after the goal is recorded.
 */
export function ShareTable({ limit }: { limit?: number }) {
  const { rows, stats, loading, error } = useShares()
  const { handle } = useCaller()
  const bot = useLive<Bot>(`bots/${OFFICIAL}`)
  const botHandle = bot.data?.xHandle || BOT_HANDLE

  if (error) return <p className="empty">This did not load. Check your connection and reload the page.</p>
  if (loading) return <p className="empty">Reading the roll…</p>
  if (!rows.length) {
    return (
      <p className="empty">
        <b>No comrade has a score yet</b>
        The first winning call starts the roll. Tag @{botHandle} on X with a token and long or short.
      </p>
    )
  }
  const shown = limit ? rows.slice(0, limit) : rows
  return (
    <>
      <table className="share">
        <thead>
          <tr>
            <th scope="col">Comrade</th>
            <th scope="col">Score</th>
            <th scope="col">Record</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => (
            <tr key={r.handle} className={r.handle === handle ? "me" : undefined}>
              <td><Link to={`/callers/${r.handle}`}>@{r.handle}</Link></td>
              <td className="pc">{scoreText(r.score)}</td>
              <td>{record(r)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="rule">
        {splitLine(!!stats?.goalReachedAt)}
        {limit && rows.length > limit ? <> <Link to="/callers" className="underline underline-offset-4">See all {rows.length} comrades.</Link></> : null}
      </p>
    </>
  )
}

/** The signed-in caller's own score in plain words, or the way in for everyone else. */
export function MyShare() {
  const { rows, stats } = useShares()
  const { user, loading, handle } = useCaller()
  if (loading) return null
  if (!user || !handle) {
    return (
      <div className="row mine">
        <div>
          <div className="lab">Your score</div>
          <p className="note">Your calls count under your X handle with no sign-in. To claim what your handle earns and withdraw it at the goal: sign in with Google, then connect X. Optional and free.</p>
        </div>
        <button type="button" className="cta ru" onClick={openJoin}>{user ? "Connect X" : "Claim your share"}</button>
      </div>
    )
  }
  const mine = rows.find((r) => r.handle === handle) ?? { handle, score: 0, wins: 0, taken: 0, calls: 0, place: null }
  return (
    <div className="row">
      <div className="lab">@{handle}</div>
      <p className="note" style={{ color: "var(--w)", fontSize: 16 }}>{mine.score > 0 ? `Your score: ${scoreText(mine.score)}.` : (stats?.goalReachedAt ? "No score." : "No score yet. A call of yours that closes in profit starts it.")} {splitLine(!!stats?.goalReachedAt)}</p>
    </div>
  )
}

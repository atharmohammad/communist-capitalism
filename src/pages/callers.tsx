import { useParams } from "react-router"

import { MyShare, ShareTable, useShares } from "@/components/comrades"
import { Blank, CallReceipt, LoadError, ReceiptSkeletons } from "@/components/receipts"
import { PageTitle, Section, SiteShell } from "@/components/site-shell"
import { useLive } from "@/hooks/use-live"
import { count, potUsd, type Call, type Caller } from "@/lib/data"
import { GOAL_LINE, scoreText } from "@/lib/shares"
import { useTradesByCall } from "@/pages/home"

/** The full score table: the fund against the goal, the viewer's own score, then every caller's score, highest first. */
export function CallersPage() {
  const { stats, loading, error } = useShares()
  const reached = !!stats?.goalReachedAt
  return (
    <SiteShell>
      <PageTitle kick="The roll." title="Comrades" lead="Every caller's score so far, live. A winning call adds its profit, as a percent of the whole pot, to its caller's score. A loss adds nothing and takes nothing away. Nothing is owned or paid before the fund reaches $100,000." />
      {error ? (
        <LoadError />
      ) : (
        <div className="frame">
          <div className="in">
            <div className="cells" style={{ gridTemplateColumns: "1fr 1fr" }}>
              <div>
                <div className="lab">The fund now</div>
                <div className="big">{loading ? "$-" : potUsd(stats?.fundUsd ?? 0)}</div>
              </div>
              <div>
                <div className="lab">The goal</div>
                <div className="big" style={{ color: "var(--m)" }}>$100,000</div>
              </div>
            </div>
            <div className="row">
              {reached ? <p className="note" style={{ marginTop: 0, fontWeight: 700 }}>{GOAL_LINE}</p> : null}
              <p className="note" style={{ marginTop: reached ? undefined : 0 }}>
                {reached
                  ? "The goal is reached. The whole pot is paid out by share: each caller withdraws their own, from their panel at the top of the page. The bot has stopped."
                  : "At $100,000, the whole pot is paid out by share. Then the bot stops. No caller is paid before that."}
              </p>
            </div>
            <MyShare />
          </div>
        </div>
      )}
      <Section kick="Highest first." title="Every comrade's score">
        <ShareTable />
      </Section>
    </SiteShell>
  )
}

export function CallerPage() {
  const { handle = "" } = useParams()
  const id = handle.replace(/^@/, "").toLowerCase()
  const caller = useLive<Caller>(id ? `callers/${id}` : null)
  const calls = useLive<Call[]>(id ? "calls" : null, { filter: { handle: id }, sort: { createdAt: -1 }, limit: 50 })
  const { byCall } = useTradesByCall()
  const shares = useShares()
  const mine = shares.rows.find((r) => r.handle === id)
  const c = caller.data
  const cells: [string, string][] = [
    ["Score", scoreText(mine?.score ?? c?.score)],
    ["Won", String(c?.wins ?? 0)],
    ["Lost", String(c?.losses ?? 0)],
    ["Calls", count(c?.calls ?? 0)],
  ]
  return (
    <SiteShell>
      <PageTitle kick="Comrade." title={`@${id}`} lead="This caller's calls and their score. At $100,000 the pot is split by score. Scores keep moving until then." />
      <div className="frame">
        <div className="in">
          <div className="cells">
            {cells.map(([label, value]) => (
              <div key={label}>
                <div className="lab">{label}</div>
                <b>{caller.loading || shares.loading ? "-" : value}</b>
              </div>
            ))}
          </div>
        </div>
      </div>
      <Section title="Calls">
        <div style={{ marginTop: 24 }}>
          {calls.loading ? (
            <ReceiptSkeletons />
          ) : calls.error ? (
            <LoadError />
          ) : calls.data?.length ? (
            calls.data.map((call) => <CallReceipt key={call.id} call={call} trade={byCall.get(call.id)} />)
          ) : (
            <Blank title="No calls from this handle">Calls show here once the fund manager has read them.</Blank>
          )}
        </div>
      </Section>
    </SiteShell>
  )
}

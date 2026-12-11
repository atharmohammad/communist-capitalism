import { useParams } from "react-router"

import { PotBoard, ShareTable, useShares } from "@/components/callers-board"
import { Blank, CallReceipt, LoadError, ReceiptSkeletons } from "@/components/receipts"
import { PageTitle, Section, SiteShell } from "@/components/site-shell"
import { Skeleton } from "@/components/ui/skeleton"
import { useLive } from "@/hooks/use-live"
import { count, usd, type Call, type Caller } from "@/lib/data"
import { sharePct } from "@/lib/shares"
import { useTradesByCall } from "@/pages/home"

/** The full share table: the fund against the goal, the viewer's own share, then every caller's share, largest first. */
export function CallersPage() {
  return (
    <SiteShell>
      <PageTitle title="Comrades" lead="Who owns the pot: every caller's share of the pot, live. A winning call grows a share. Nothing is paid before the fund reaches $100,000." />
      <PotBoard />
      <Section title="Every comrade's share" aside="Largest first">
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
    ["Share of the pot", sharePct(mine?.sharePct ?? 0)],
    ["Worth today, locked", usd(mine?.worthUsd ?? 0)],
    ["Score", (c?.score ?? 0).toFixed(1)],
    ["Won / lost / calls", `${c?.wins ?? 0} / ${c?.losses ?? 0} / ${count(c?.calls ?? 0)}`],
  ]
  return (
    <SiteShell>
      <PageTitle title={`@${id}`} lead="This caller's calls and their share of the pot. A share unlocks when the fund reaches $100,000." />
      <div className="grid grid-cols-2 gap-x-4 gap-y-5 border-y border-dashed border-input py-5 sm:grid-cols-4">
        {cells.map(([label, value]) => (
          <div key={label}>
            <div className="font-mono text-[0.6875rem] tracking-wider text-muted-foreground uppercase">{label}</div>
            {caller.loading || shares.loading ? <Skeleton className="mt-1 h-8 w-16" /> : <div className="mt-0.5 font-mono text-2xl font-medium tabular-nums">{value}</div>}
          </div>
        ))}
      </div>
      <Section title="Calls">
        {calls.loading ? (
          <ReceiptSkeletons />
        ) : calls.error ? (
          <LoadError />
        ) : calls.data?.length ? (
          <div className="grid gap-3">{calls.data.map((call) => <CallReceipt key={call.id} call={call} trade={byCall.get(call.id)} />)}</div>
        ) : (
          <Blank title="No calls from this handle">Calls show here once the fund manager has read them.</Blank>
        )}
      </Section>
    </SiteShell>
  )
}

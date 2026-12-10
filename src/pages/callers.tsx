import { Link, useParams } from "react-router"

import { Blank, CallReceipt, LoadError, ReceiptSkeletons } from "@/components/receipts"
import { PageTitle, Section, SiteShell } from "@/components/site-shell"
import { Skeleton } from "@/components/ui/skeleton"
import { useLive } from "@/hooks/use-live"
import { count, usd, type Call, type Caller } from "@/lib/data"
import { PLATFORM, PLATFORM_URL } from "@/lib/mode"
import { useTradesByCall } from "@/pages/home"

export function CallersPage() {
  const callers = useLive<Caller[]>("callers", { sort: { paidUsd: -1 }, limit: 100 })
  const rows = (callers.data ?? []).filter((c) => (c.calls ?? 0) > 0)
  return (
    <SiteShell>
      <PageTitle title="Callers" lead={`Everyone who has called ${PLATFORM ? "the fund manager" : "this bot"}, ranked by what they have been paid. The record is the reputation.`} />
      {callers.loading ? (
        <Skeleton className="h-48 w-full rounded-md" />
      ) : callers.error ? (
        <LoadError />
      ) : rows.length ? (
        <div className="overflow-x-auto rounded-md border bg-card">
          <table className="w-full min-w-[32rem] text-sm">
            <thead>
              <tr className="text-left font-mono text-[0.6875rem] tracking-wider text-muted-foreground uppercase">
                <th className="px-4 py-2.5 font-medium">Caller</th>
                <th className="px-3 py-2.5 text-right font-medium">Calls</th>
                <th className="px-3 py-2.5 text-right font-medium">Taken</th>
                <th className="px-3 py-2.5 text-right font-medium">Won</th>
                <th className="px-3 py-2.5 text-right font-medium">Lost</th>
                <th className="px-4 py-2.5 text-right font-medium">Paid</th>
              </tr>
            </thead>
            <tbody className="font-mono tabular-nums">
              {rows.map((c) => (
                <tr key={c.id} className="perforated">
                  <td className="px-4 py-2.5 font-sans">
                    <Link to={`/callers/${c.id}`} className="font-medium hover:underline">
                      @{c.id}
                    </Link>
                  </td>
                  <td className="px-3 py-2.5 text-right">{count(c.calls)}</td>
                  <td className="px-3 py-2.5 text-right">{count(c.taken ?? 0)}</td>
                  <td className="px-3 py-2.5 text-right">{count(c.wins ?? 0)}</td>
                  <td className="px-3 py-2.5 text-right">{count(c.losses ?? 0)}</td>
                  <td className="px-4 py-2.5 text-right">{usd(c.paidUsd ?? 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Blank title="No callers yet">
          The first person to tag the bot with a real call goes on this list. {PLATFORM ? (
            <Link to="/call" className="underline underline-offset-4">See how to make a call.</Link>
          ) : (
            <a href={PLATFORM_URL + "/call"} className="underline underline-offset-4">See how to make a call.</a>
          )}
        </Blank>
      )}
    </SiteShell>
  )
}

export function CallerPage() {
  const { handle = "" } = useParams()
  const id = handle.replace(/^@/, "").toLowerCase()
  const caller = useLive<Caller>(id ? `callers/${id}` : null)
  const calls = useLive<Call[]>(id ? "calls" : null, { filter: { handle: id }, sort: { createdAt: -1 }, limit: 50 })
  const { byCall } = useTradesByCall()
  const c = caller.data
  const cells: [string, string][] = [
    ["Calls", count(c?.calls ?? 0)],
    ["Taken", count(c?.taken ?? 0)],
    ["Won / lost", `${c?.wins ?? 0} / ${c?.losses ?? 0}`],
    ["Paid", usd(c?.paidUsd ?? 0)],
  ]
  return (
    <SiteShell>
      <PageTitle title={`@${id}`} lead={`This caller's record with ${PLATFORM ? "the fund manager" : "this bot"}.`} />
      <div className="grid grid-cols-2 gap-x-4 gap-y-5 border-y border-dashed border-input py-5 sm:grid-cols-4">
        {cells.map(([label, value]) => (
          <div key={label}>
            <div className="font-mono text-[0.6875rem] tracking-wider text-muted-foreground uppercase">{label}</div>
            {caller.loading ? <Skeleton className="mt-1 h-8 w-16" /> : <div className="mt-0.5 font-mono text-2xl font-medium tabular-nums">{value}</div>}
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
          <Blank title="No calls from this handle">Calls show here once the bot has read them.</Blank>
        )}
      </Section>
    </SiteShell>
  )
}

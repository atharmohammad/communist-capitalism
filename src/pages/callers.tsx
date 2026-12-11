import { useMemo, useState } from "react"
import { Link, useParams } from "react-router"

import { CallersBoard, Face, useClosedTrades, usePictures } from "@/components/callers-board"

import { Blank, CallReceipt, LoadError, ReceiptSkeletons } from "@/components/receipts"
import { PageTitle, Section, SiteShell } from "@/components/site-shell"
import { Skeleton } from "@/components/ui/skeleton"
import { useLive } from "@/hooks/use-live"
import { count, usd, type Call, type Caller } from "@/lib/data"
import { rank, weekStart, type Ranked } from "@/lib/board"
import { PLATFORM, PLATFORM_URL } from "@/lib/mode"
import { cn } from "@/lib/utils"
import { useTradesByCall } from "@/pages/home"

type Row = Ranked & { calls?: number | null }

/** Every caller in the period, ranked by what they were really paid. Each row opens that caller's page. */
function Ranking({ rows, pictures, anyPaid }: { rows: Row[]; pictures: Map<string, string>; anyPaid: boolean }) {
  return (
    <ol className="rounded-md border bg-card">
      {rows.map((r) => (
        <li key={r.handle} className="perforated first:border-t-0">
          <Link to={`/callers/${r.handle}`} className="flex min-h-14 items-center gap-3 px-3 py-2 hover:bg-accent/50 sm:px-4">
            {anyPaid ? <span className="w-8 shrink-0 font-mono text-sm text-muted-foreground tabular-nums">{r.place ? `#${r.place}` : "-"}</span> : null}
            <Face handle={r.handle} src={pictures.get(r.handle)} />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">@{r.handle}</span>
              <span className="block text-xs text-muted-foreground">
                {r.taken ? `${r.won} won of ${r.taken}` : `${count(r.calls ?? 0)} ${r.calls === 1 ? "call" : "calls"}, none taken yet`}
              </span>
            </span>
            {anyPaid ? <span className={cn("shrink-0 font-mono tabular-nums", r.paidUsd > 0 ? "text-success" : "text-muted-foreground")}>{usd(r.paidUsd)}</span> : null}
          </Link>
        </li>
      ))}
    </ol>
  )
}

export function CallersPage() {
  const callers = useLive<Caller[]>("callers", { sort: { lastCallAt: -1 }, limit: 500 })
  const trades = useClosedTrades()
  const pictures = usePictures()
  const since = weekStart()
  const week = useMemo(() => rank(trades.data, since), [trades.data, since])
  const ever = useMemo<Row[]>(() => {
    const ranked: Row[] = rank(trades.data)
    const seen = new Set(ranked.map((r) => r.handle))
    // Callers whose calls were never taken come last, with how many calls they made.
    const rest = (callers.data ?? [])
      .filter((c) => (c.calls ?? 0) > 0 && !seen.has(c.id))
      .map((c) => ({ handle: c.id, paidUsd: 0, won: 0, taken: 0, firstPaidAt: null, place: null, calls: c.calls }))
    return [...ranked, ...rest]
  }, [trades.data, callers.data])
  const paidThisWeek = week.some((r) => r.place)
  const paidEver = ever.some((r) => r.place)
  const [picked, setPicked] = useState<"week" | "all" | null>(null)
  const period = picked ?? (paidThisWeek ? "week" : "all")
  const rows = period === "week" ? week : ever
  const loading = callers.loading || trades.loading || trades.data === undefined

  return (
    <SiteShell>
      <PageTitle title="Callers" lead={`Everyone who has called ${PLATFORM ? "the fund manager" : "this bot"}, ranked by what they were really paid.`} />
      <CallersBoard />
      <Section
        title={paidEver ? "Full ranking" : "Callers so far"}
        aside={
          paidEver ? (
            <div className="flex rounded-md border p-0.5" role="group" aria-label="Period">
              {(
                [
                  ["week", "This week"],
                  ["all", "All time"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={period === key}
                  onClick={() => setPicked(key)}
                  className={cn("min-h-9 rounded-sm px-3 text-sm", period === key ? "bg-accent font-medium text-foreground" : "text-muted-foreground hover:text-foreground")}
                >
                  {label}
                </button>
              ))}
            </div>
          ) : undefined
        }
      >
        {loading ? (
          <Skeleton className="h-48 w-full rounded-md" />
        ) : callers.error || trades.error ? (
          <LoadError />
        ) : rows.length ? (
          <>
            <Ranking rows={rows} pictures={pictures} anyPaid={paidEver} />
            {paidEver ? (
              <p className="mt-2 text-xs text-muted-foreground">
                Ranked by USDC paid to the caller's wallet on closed trades. Open trades never count. {period === "week" ? "A week runs Monday 00:00 UTC to Monday." : ""}
              </p>
            ) : null}
          </>
        ) : period === "week" ? (
          <Blank title="No trade has closed this week">The ranking fills as trades close. A week runs Monday 00:00 UTC to Monday.</Blank>
        ) : (
          <Blank title="No callers yet">
            The first person to tag the bot with a real call goes on this list.{" "}
            {PLATFORM ? (
              <Link to="/" className="underline underline-offset-4">See how to make a call.</Link>
            ) : (
              <a href={PLATFORM_URL} className="underline underline-offset-4">See how to make a call.</a>
            )}
          </Blank>
        )}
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

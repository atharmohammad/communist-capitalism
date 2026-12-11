import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { LoadError } from "@/components/receipts"
import { useCaller } from "@/hooks/use-caller"
import { useLive } from "@/hooks/use-live"
import { startConnectX } from "@/hooks/use-x-link"
import { BOT_HANDLE, OFFICIAL, ago, usd, type Bot, type Handle, type Trade } from "@/lib/data"
import { payouts, rank, totalPaid, weekStart, type Ranked } from "@/lib/board"
import { PLATFORM, PLATFORM_URL } from "@/lib/mode"
import { cn } from "@/lib/utils"

/** Every closed trade: the payment records the ranking is worked out from. Live. */
export function useClosedTrades() {
  return useLive<Trade[]>("trades", { filter: { status: "closed" }, sort: { closedAt: -1 }, limit: 500 })
}

/** Callers' X pictures by handle. A bot's own site holds none. */
export function usePictures(): Map<string, string> {
  const handles = useLive<(Handle & { id: string })[]>(PLATFORM ? "handles" : null, { limit: 500 })
  return useMemo(() => new Map((handles.data ?? []).filter((h) => h.imageUrl).map((h) => [h.id, h.imageUrl as string])), [handles.data])
}

/** Re-renders every half minute so "2m ago" stays true. */
function useClock() {
  const [, tick] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 30000)
    return () => clearInterval(timer)
  }, [])
}

export function Face({ handle, src, className }: { handle: string; src?: string | null; className?: string }) {
  return (
    <Avatar className={cn("size-9 shrink-0", className)}>
      {src ? <AvatarImage src={src} alt="" /> : null}
      <AvatarFallback>{handle.slice(0, 1).toUpperCase()}</AvatarFallback>
    </Avatar>
  )
}

const kicker = "font-mono text-[0.6875rem] tracking-wider text-muted-foreground uppercase"
const callers = (n: number) => `${n} ${n === 1 ? "caller" : "callers"}`

/** How to make a call, in one line, with the way to start. */
function HowToCall({ bot }: { bot: string }) {
  return (
    <>
      Tag <span className="font-medium text-foreground">@{bot}</span> on X with a token and long or short.{" "}
      {PLATFORM ? (
        <Link to="/" className="underline underline-offset-4">
          How a call works
        </Link>
      ) : (
        <a href={PLATFORM_URL} className="underline underline-offset-4">
          How a call works
        </a>
      )}
    </>
  )
}

/** The signed-in caller's own place, or the way in for everyone else. */
function Mine({ rows, period, bot }: { rows: Ranked[]; period: string; bot: string }) {
  const { user, loading, handle, imageUrl } = useCaller()
  if (loading) return <Skeleton className="h-16 w-full md:w-56" />
  const box = "rounded-md border border-dashed border-input bg-background px-4 py-3 md:w-64"
  if (!PLATFORM || !user || !handle) {
    const start = () => void startConnectX(!!user).catch(() => {})
    return (
      <div className={box}>
        <div className={kicker}>Your place</div>
        <div className="mt-0.5 font-heading text-2xl leading-tight">Your name here</div>
        {PLATFORM ? (
          <Button className="mt-2 h-10" onClick={start}>
            Connect X
          </Button>
        ) : (
          <Button asChild className="mt-2 h-10">
            <a href={PLATFORM_URL}>Connect X</a>
          </Button>
        )}
      </div>
    )
  }
  const mine = rows.find((r) => r.handle === handle)
  if (!mine?.place) {
    return (
      <div className={box}>
        <div className={kicker}>Your place</div>
        <div className="mt-0.5 font-medium">
          @{handle}, not paid yet{period ? " " + period : ""}.
        </div>
        <p className="mt-1 text-sm leading-snug text-muted-foreground">
          <HowToCall bot={bot} />
        </p>
      </div>
    )
  }
  return (
    <div className={cn(box, "border-success/50")}>
      <div className={kicker}>Your place{period ? " " + period : ", all time"}</div>
      <div className="mt-1 flex items-center gap-3">
        <Face handle={handle} src={imageUrl} />
        <div className="min-w-0">
          <div className="font-heading text-3xl leading-none">
            #{mine.place} <span className="text-success tabular-nums">{usd(mine.paidUsd)}</span>
          </div>
          <div className="truncate text-sm text-muted-foreground">
            @{handle} · {mine.won} won of {mine.taken}
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * The callers' block: what callers were paid, the top three and the latest payouts.
 * One component, so it can sit on any page. It shows this week; when nobody was paid this week it shows all time;
 * when nobody was ever paid it says so in one line.
 */
export function CallersBoard({ className }: { className?: string }) {
  useClock()
  const trades = useClosedTrades()
  const pictures = usePictures()
  const bot = useLive<Bot>(`bots/${OFFICIAL}`)
  const botHandle = bot.data?.xHandle || BOT_HANDLE
  const since = weekStart()
  const week = useMemo(() => rank(trades.data, since).filter((r) => r.place), [trades.data, since])
  const ever = useMemo(() => rank(trades.data).filter((r) => r.place), [trades.data])

  if (trades.error) return <LoadError />
  if (trades.loading || trades.data === undefined) return <Skeleton className={cn("h-64 w-full rounded-md", className)} />

  if (!ever.length) {
    return (
      <section aria-label="Paid to callers" className={cn("rounded-md border bg-card px-4 py-6 sm:px-6", className)}>
        <p className="font-heading text-2xl leading-snug sm:text-3xl">No caller has been paid yet. The first winning call takes first place.</p>
        <p className="mt-2 text-muted-foreground">
          <HowToCall bot={botHandle} />
        </p>
      </section>
    )
  }

  const thisWeek = week.length > 0
  const rows = thisWeek ? week : ever
  const period = thisWeek ? "this week" : ""
  const latest = payouts(trades.data, thisWeek ? since : 0).slice(0, 3)
  const top = rows.length >= 3 ? rows.slice(0, 3) : []

  return (
    <section aria-label="Paid to callers" className={cn("rounded-md border bg-card", className)}>
      <div className="flex flex-col gap-4 px-4 py-5 sm:px-6 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <div className={kicker}>{thisWeek ? "Paid to callers this week" : "Paid to callers, all time"}</div>
          <div className="mt-1 font-heading text-6xl leading-none text-success tabular-nums sm:text-7xl">{usd(totalPaid(rows))}</div>
          <p className="mt-2 text-muted-foreground">
            to {callers(rows.length)}, sent straight to their wallets{thisWeek ? "" : ". Nobody has been paid yet this week"}
          </p>
        </div>
        <Mine rows={rows} period={period} bot={botHandle} />
      </div>

      <div className={cn("grid border-t border-dashed border-input", top.length ? "md:grid-cols-2 md:divide-x md:divide-dashed md:divide-input" : "")}>
        {top.length ? (
          <div className="px-4 py-4 sm:px-6">
            <h3 className="text-xl">Top callers</h3>
            <ol className="mt-1">
              {top.map((r) => (
                <li key={r.handle} className="perforated first:border-t-0">
                  <Link to={`/callers/${r.handle}`} className="flex min-h-14 items-center gap-3 py-2 hover:bg-accent/50">
                    <span className="w-6 shrink-0 font-mono text-sm text-muted-foreground tabular-nums">#{r.place}</span>
                    <Face handle={r.handle} src={pictures.get(r.handle)} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">@{r.handle}</span>
                      <span className="block text-xs text-muted-foreground">
                        {r.won} won of {r.taken}
                      </span>
                    </span>
                    <span className="shrink-0 font-mono text-success tabular-nums">{usd(r.paidUsd)}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        ) : null}
        <div className={cn("px-4 py-4 sm:px-6", top.length ? "border-t border-dashed border-input md:border-t-0" : "")}>
          <h3 className="flex items-center gap-2 text-xl">
            Latest payouts
            <span className="relative flex size-2" aria-hidden>
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-success" />
            </span>
          </h3>
          <ol className="mt-1" aria-live="polite">
            {latest.map((t) => (
              <li key={t.id} className="perforated first:border-t-0">
                <Link to={`/calls/${t.callId}`} className="flex min-h-14 items-center gap-3 py-2 hover:bg-accent/50">
                  <Face handle={t.handle} src={pictures.get(t.handle)} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">@{t.handle}</span>
                    <span className="block text-xs text-muted-foreground">
                      on {t.token} · {ago(t.closedAt)}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-success tabular-nums">+{usd(t.payoutUsd)}</span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}

import { useMemo } from "react"
import { Link } from "react-router"
import { LockIcon } from "lucide-react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Blank, LoadError } from "@/components/receipts"
import { useCaller } from "@/hooks/use-caller"
import { useLive } from "@/hooks/use-live"
import { openJoin } from "@/components/join-card"
import { BOT_HANDLE, OFFICIAL, usd, type Bot, type Caller, type Handle, type Stats } from "@/lib/data"
import { GOAL_USD, potToday, progress, shareLine, sharePct, shareRows, type ShareRow } from "@/lib/shares"
import { cn } from "@/lib/utils"

/** Callers' X pictures by handle. */
export function usePictures(): Map<string, string> {
  const handles = useLive<(Handle & { id: string })[]>("handles", { limit: 500 })
  return useMemo(() => new Map((handles.data ?? []).filter((h) => h.imageUrl).map((h) => [h.id, h.imageUrl as string])), [handles.data])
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

/** Every caller's share, live: the callers list and the fund's totals. */
export function useShares() {
  const callers = useLive<Caller[]>("callers", { limit: 500 })
  const stats = useLive<Stats>(`stats/${OFFICIAL}`)
  const rows = useMemo(() => shareRows(callers.data, stats.data), [callers.data, stats.data])
  return { rows, stats: stats.data, loading: callers.loading || stats.loading || callers.data === undefined, error: callers.error || stats.error }
}

/** The fund against the goal: the amount, the bar, and what is paid out at the goal. */
export function PotProgress({ stats, className }: { stats: Stats | null | undefined; className?: string }) {
  const done = progress(stats)
  const reached = !!stats?.goalReachedAt
  return (
    <div className={className}>
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <div className={kicker}>The fund now</div>
          <div className="mt-1 font-heading text-5xl leading-none tabular-nums sm:text-6xl">{usd(stats?.fundUsd ?? 0)}</div>
        </div>
        <div className="text-right">
          <div className={kicker}>The goal</div>
          <div className="mt-1 font-mono text-lg tabular-nums">{usd(GOAL_USD).replace(/\.00$/, "")}</div>
        </div>
      </div>
      <div
        className="mt-3 h-3 overflow-hidden rounded-full border bg-background"
        role="progressbar"
        aria-label="The fund against the goal"
        aria-valuemin={0}
        aria-valuemax={GOAL_USD}
        aria-valuenow={Math.round(stats?.fundUsd ?? 0)}
      >
        <div className="h-full bg-success" style={{ width: `${Math.max(done * 100, done > 0 ? 0.6 : 0)}%` }} />
      </div>
      <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
        {reached ? null : <LockIcon className="size-3.5 shrink-0" aria-hidden />}
        <span>
          {reached
            ? "The goal is reached. The whole pot is paid out by share. The bot has stopped."
            : `At $100,000, the whole pot is paid out by share. Then the bot stops. No caller is paid before that.`}
        </span>
      </p>
    </div>
  )
}

/** The signed-in caller's own share in the creator's words, or the way in for everyone else. */
function Mine({ rows }: { rows: ShareRow[] }) {
  const { user, loading, handle, imageUrl } = useCaller()
  if (loading) return <Skeleton className="h-20 w-full" />
  const box = "rounded-md border border-dashed border-input bg-background px-4 py-3"
  if (!user || !handle) {
    const start = openJoin
    return (
      <div className={cn(box, "flex flex-wrap items-center justify-between gap-3")}>
        <div>
          <div className={kicker}>Your share</div>
          <p className="mt-0.5 text-sm leading-snug text-muted-foreground">Your calls count under your X handle with no sign-in. To claim that share for the payout: sign in with Google, then connect X. Optional and free.</p>
        </div>
        <Button className="h-10" onClick={start}>
          {user ? "Connect X" : "Claim your share"}
        </Button>
      </div>
    )
  }
  const mine = rows.find((r) => r.handle === handle) ?? { handle, score: 0, sharePct: 0, worthUsd: 0, wins: 0, taken: 0, calls: 0, place: null }
  return (
    <div className={cn(box, mine.score > 0 && "border-success/50")}>
      <div className="flex items-center gap-3">
        <Face handle={handle} src={imageUrl} />
        <div className="min-w-0">
          <div className={kicker}>@{handle}</div>
          <p className="mt-0.5 leading-snug font-medium">{shareLine(mine)}</p>
        </div>
      </div>
    </div>
  )
}

/**
 * Who owns the pot: every caller's share of the pot, largest first, with the signed-in caller's row marked.
 * One component, so it can sit on any page. `limit` shows only the top rows with a link to the rest.
 */
export function ShareTable({ limit, className }: { limit?: number; className?: string }) {
  const { rows, loading, error } = useShares()
  const { handle } = useCaller()
  const pictures = usePictures()
  const bot = useLive<Bot>(`bots/${OFFICIAL}`)
  const botHandle = bot.data?.xHandle || BOT_HANDLE

  if (error) return <LoadError />
  if (loading) return <Skeleton className={cn("h-48 w-full rounded-md", className)} />
  if (!rows.length) {
    return (
      <Blank title="No comrade owns any of the pot yet">
        The first winning call owns the whole pot until someone else wins. Tag @{botHandle} on X with a token and long or short.
      </Blank>
    )
  }
  const anyScore = rows.some((r) => r.score > 0)
  const shown = limit ? rows.slice(0, limit) : rows
  return (
    <div className={className}>
      <ol className="rounded-md border bg-card" aria-label="Every caller's share of the pot, largest first">
        {shown.map((r) => {
          const me = r.handle === handle
          return (
            <li key={r.handle} className={cn("perforated first:border-t-0", me && "bg-accent/60")}>
              <Link to={`/callers/${r.handle}`} className="flex min-h-16 items-center gap-3 px-3 py-2 hover:bg-accent/50 sm:px-4">
                <span className="w-7 shrink-0 font-mono text-sm text-muted-foreground tabular-nums">{r.place ? `#${r.place}` : "-"}</span>
                <Face handle={r.handle} src={pictures.get(r.handle)} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate font-medium">@{r.handle}</span>
                    {me ? <span className="shrink-0 rounded-sm border border-success/50 px-1.5 font-mono text-[0.625rem] tracking-wider text-success uppercase">You</span> : null}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {r.score > 0
                      ? `Score ${r.score.toFixed(1)} · ${r.wins} won of ${r.taken} taken`
                      : r.taken
                        ? `No win yet · ${r.taken} taken of ${r.calls} ${r.calls === 1 ? "call" : "calls"}`
                        : `${r.calls} ${r.calls === 1 ? "call" : "calls"}, none taken yet`}
                  </span>
                  {r.score > 0 ? (
                    <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-background" aria-hidden>
                      <span className="block h-full bg-success" style={{ width: `${Math.max(r.sharePct, 1)}%` }} />
                    </span>
                  ) : null}
                </span>
                <span className="shrink-0 text-right">
                  <span className={cn("block font-mono text-lg tabular-nums", r.score > 0 ? "text-success" : "text-muted-foreground")}>{sharePct(r.sharePct)}</span>
                  <span className="block text-xs text-muted-foreground tabular-nums">{usd(r.worthUsd)} today</span>
                </span>
              </Link>
            </li>
          )
        })}
      </ol>
      {limit && rows.length > limit ? (
        <p className="mt-2 text-sm">
          <Link to="/callers" className="underline underline-offset-4">
            See all {rows.length} comrades
          </Link>
        </p>
      ) : null}
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
        {anyScore
          ? "A winning call adds its percent gain to its caller's score. A loss adds nothing and takes nothing away. A share is that score over everyone's, so it moves when anyone wins. The dollar figure is that share of the fund today, and it is locked until $100,000."
          : "Nobody has a score yet. A winning call adds its percent gain to its caller's score; a loss adds nothing and takes nothing away."}
      </p>
    </div>
  )
}

/** The callers' block for the top of the Callers page: the fund against the goal, then the viewer's own share. */
export function PotBoard({ className }: { className?: string }) {
  const { rows, stats, loading, error } = useShares()
  if (error) return <LoadError />
  if (loading) return <Skeleton className={cn("h-56 w-full rounded-md", className)} />
  return (
    <section aria-label="The pot" className={cn("grid gap-4 rounded-md border bg-card px-4 py-5 sm:px-6", className)}>
      <PotProgress stats={stats} />
      <Mine rows={rows} />
    </section>
  )
}

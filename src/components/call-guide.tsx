import { CheckIcon, CopyIcon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { openJoin } from "@/components/join-card"
import { useLive } from "@/hooks/use-live"
import { useXLink } from "@/hooks/use-x-link"
import { BOT_HANDLE, OFFICIAL, notOpenYet, type Bot, type Stats } from "@/lib/data"
import { cn } from "@/lib/utils"
import { PLATFORM, PLATFORM_URL } from "@/lib/mode"

const short = (address: string) => `${address.slice(0, 4)}...${address.slice(-4)}`

function Num({ n, done }: { n: number; done?: boolean }) {
  return (
    <div className="flex size-7 shrink-0 items-center justify-center bg-foreground pt-0.5 font-heading text-sm text-background">
      {done ? <CheckIcon className="size-3.5" aria-label="Done" /> : n}
    </div>
  )
}

/**
 * How to make a call, as one compact card. Step 1 is the whole of it: tag the bot on X. No sign-in is needed.
 * Step 2 is optional and only for claiming: sign in with Google and connect X, so the share a handle earned has a
 * wallet to be paid to at the goal. After connecting, it shows the handle and that wallet.
 */
export function CallGuide({ className }: { className?: string }) {
  const bot = useLive<Bot>(`bots/${OFFICIAL}`)
  const { user, x, loading, error, disconnect } = useXLink()
  const handle = bot.data?.xHandle || (PLATFORM ? BOT_HANDLE : null)
  // Once the goal is recorded the bot stops: no call is taken, so the way to post one is off.
  const stats = useLive<Stats>(`stats/${OFFICIAL}`)
  const stopped = !!stats.data?.goalReachedAt
  // The gate is a switch the fund manager can turn back on: then only listed handles are read.
  const gated = notOpenYet(bot.data)
  const who = handle ? `@${handle}` : "the bot"
  const wallet = user?.address
  const copy = () =>
    wallet &&
    navigator.clipboard.writeText(wallet).then(
      () => toast.success("Wallet address copied"),
      () => toast.error("Could not copy"),
    )
  const row = "flex items-start gap-3 px-3 py-3"

  return (
    <div className={cn("border-2 border-foreground bg-card", className)}>
      <ol className="divide-y-2 divide-foreground" aria-label="How to make a call">
        <li className={row}>
          <Num n={1} />
          <div className="min-w-0 flex-1">
            <p className="font-heading text-lg leading-none tracking-wide uppercase">Tag the bot on X</p>
            <p className="mt-1 text-sm leading-snug text-muted-foreground">That is the whole call. No sign-in. Name the token, say long or short. Or tag it in a reply under someone's thesis.</p>
            <div className="mt-2 flex min-w-0 flex-wrap items-center gap-2">
              <p className="min-w-0 flex-1 basis-[14rem] truncate rounded-sm border border-dashed border-input bg-background px-2.5 py-2 font-mono text-[0.8125rem] whitespace-nowrap">
                {who} long $SOL, stop at $55 <span className="text-muted-foreground">because…</span>
              </p>
              {stopped ? (
                <Button size="sm" className="h-9 shrink-0" disabled>
                  Post on X
                </Button>
              ) : (
                <Button asChild size="sm" className="h-9 shrink-0">
                  <a href={`https://x.com/intent/post?text=${encodeURIComponent(who + " ")}`} target="_blank" rel="noreferrer">
                    Post on X
                  </a>
                </Button>
              )}
            </div>
          </div>
        </li>
        <li className={row}>
          <Num n={2} done={PLATFORM && !!x} />
          <div className="min-w-0 flex-1">
            <p className="font-heading text-lg leading-none tracking-wide uppercase">
              Claim your share <span className="text-muted-foreground">· optional</span>
            </p>
            {!PLATFORM ? (
              <div className="mt-2 flex min-w-0 flex-wrap items-center gap-3">
                <Button asChild variant="outline" className="h-10 shrink-0 px-4">
                  <a href={PLATFORM_URL}>Claim your share</a>
                </Button>
              </div>
            ) : loading ? (
              <Skeleton className="mt-2 h-10 w-full" />
            ) : x ? (
              <div className="mt-1 min-w-0 text-sm leading-snug">
                <p className="truncate">
                  Claimed as <span className="font-medium">@{x.handle}</span>. Everything this handle earned is yours.
                </p>
                <p className="flex flex-wrap items-center gap-x-2 text-muted-foreground">
                  {wallet ? (
                    <button type="button" onClick={() => void copy()} className="inline-flex min-h-7 items-center gap-1 font-mono text-foreground underline-offset-4 hover:underline" aria-label="Copy wallet address">
                      Your share is paid to {short(wallet)} <CopyIcon className="size-3" />
                    </button>
                  ) : null}
                  <button type="button" onClick={() => void disconnect()} className="min-h-7 underline underline-offset-4">
                    Disconnect
                  </button>
                </p>
              </div>
            ) : (
              <>
                <p className="mt-1 text-sm leading-snug text-muted-foreground">
                  Your calls already count under your X handle. Signing in is only for the payout: sign in with Google, then connect X, and your handle gets a wallet. Do it any time. You keep everything your handle earned before.
                </p>
                <Button variant="outline" className="mt-2 h-10 px-4" onClick={openJoin}>
                  {user ? "Connect X" : "Claim your share"}
                </Button>
              </>
            )}
          </div>
        </li>
      </ol>
      {error ? (
        <p className="border-t border-dashed border-input px-3 py-2 text-sm text-destructive">{error}</p>
      ) : stopped ? (
        <p className="border-t border-dashed border-input px-3 py-2 text-xs text-muted-foreground">The goal is reached. The whole pot is paid out by share, and the bot has stopped.</p>
      ) : gated ? (
        <p className="border-t border-dashed border-input px-3 py-2 text-xs text-muted-foreground">Calls are paused for now: the bot is reading a short list of accounts only.</p>
      ) : null}
    </div>
  )
}

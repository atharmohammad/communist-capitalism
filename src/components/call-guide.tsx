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
 * The whole way to make a call as one compact card: step 1 sign in with Google and connect X, step 2 the call to post.
 * After connecting, step 1 shows the handle and the wallet their share is paid to at the goal.
 */
export function CallGuide({ className }: { className?: string }) {
  const bot = useLive<Bot>(`bots/${OFFICIAL}`)
  const { user, x, loading, error, disconnect } = useXLink()
  const handle = bot.data?.xHandle || (PLATFORM ? BOT_HANDLE : null)
  // Once the goal is recorded the bot stops: no call is taken, so the way to post one is off.
  const stats = useLive<Stats>(`stats/${OFFICIAL}`)
  const stopped = !!stats.data?.goalReachedAt
  const soon = stopped || (PLATFORM ? bot.data == null || notOpenYet(bot.data) : notOpenYet(bot.data))
  const who = handle ? `@${handle}` : "the bot"
  const wallet = user?.address
  const copy = () =>
    wallet &&
    navigator.clipboard.writeText(wallet).then(
      () => toast.success("Wallet address copied"),
      () => toast.error("Could not copy"),
    )
  const row = "flex items-center gap-3 px-3 py-3"

  return (
    <div className={cn("border-2 border-foreground bg-card", className)}>
      <ol className="divide-y-2 divide-foreground" aria-label="How to make a call">
        <li className={row}>
          <Num n={1} done={PLATFORM && !!x} />
          {!PLATFORM ? (
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Button asChild className="h-10 shrink-0 px-4">
                <a href={PLATFORM_URL}>Join the party</a>
              </Button>
              <p className="text-sm leading-snug text-muted-foreground">Sign in with Google, then connect X. Free.</p>
            </div>
          ) : loading ? (
            <Skeleton className="h-10 flex-1" />
          ) : x ? (
            <div className="min-w-0 flex-1 text-sm leading-snug">
              <p className="truncate">
                Connected as <span className="font-medium">@{x.handle}</span>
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
            <div className="flex min-w-0 flex-1 flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-3">
              <Button className="h-10 shrink-0 px-4" onClick={openJoin}>
                {user ? "Connect X" : "Join the party"}
              </Button>
              <p className="text-sm leading-snug text-muted-foreground">Sign in with Google, then connect X. Free: the payout needs a wallet, and signing in makes yours.</p>
            </div>
          )}
        </li>
        <li className={row}>
          <Num n={2} />
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <p className="min-w-0 flex-1 basis-[16.5rem] truncate rounded-sm border border-dashed border-input bg-background px-2.5 py-2 font-mono text-[0.8125rem] whitespace-nowrap">
              {who} long $SOL <span className="text-muted-foreground">because…</span>
            </p>
            {soon ? (
              <Button variant="outline" size="sm" className="h-9 shrink-0" disabled>
                Post on X
              </Button>
            ) : (
              <Button asChild variant="outline" size="sm" className="h-9 shrink-0">
                <a href={`https://x.com/intent/post?text=${encodeURIComponent(who + " ")}`} target="_blank" rel="noreferrer">
                  Post on X
                </a>
              </Button>
            )}
          </div>
        </li>
      </ol>
      {error ? (
        <p className="border-t border-dashed border-input px-3 py-2 text-sm text-destructive">{error}</p>
      ) : soon ? (
        <p className="border-t border-dashed border-input px-3 py-2 text-xs text-muted-foreground">{stopped ? "The goal is reached. The whole pot is paid out by share, and the bot has stopped." : "Not taking calls yet. Name the token, say long or short."}</p>
      ) : null}
    </div>
  )
}

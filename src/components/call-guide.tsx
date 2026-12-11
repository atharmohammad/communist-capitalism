import { CheckIcon, CopyIcon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useLive } from "@/hooks/use-live"
import { useXLink } from "@/hooks/use-x-link"
import { BOT_HANDLE, OFFICIAL, notOpenYet, type Bot } from "@/lib/data"
import { cn } from "@/lib/utils"
import { PLATFORM, PLATFORM_URL } from "@/lib/mode"

const short = (address: string) => `${address.slice(0, 4)}...${address.slice(-4)}`

function Num({ n, done }: { n: number; done?: boolean }) {
  return (
    <div className="flex size-7 shrink-0 items-center justify-center rounded-full border font-mono text-xs">
      {done ? <CheckIcon className="size-4 text-success" aria-label="Done" /> : n}
    </div>
  )
}

/** What to post, as the post itself, and a button that opens X with it typed in. While the bot is not open the button waits. */
function WhatToPost({ who, soon }: { who: string; soon: boolean }) {
  return (
    <div>
      <p className="rounded-sm border border-dashed border-input bg-background px-3 py-2 font-mono text-sm break-words">
        {who} long $SOL <span className="text-muted-foreground">because…</span>
      </p>
      {soon ? (
        <>
          <Button variant="outline" className="mt-3 h-11 w-full" disabled>
            Post on X
          </Button>
          <p className="mt-2 text-sm text-muted-foreground">Not taking calls yet. Once it opens: name the token, say long or short.</p>
        </>
      ) : (
        <Button asChild variant="outline" className="mt-3 h-11 w-full">
          <a href={`https://x.com/intent/post?text=${encodeURIComponent(who + " ")}`} target="_blank" rel="noreferrer">
            Post on X
          </a>
        </Button>
      )}
    </div>
  )
}

/**
 * The whole way to make a call, in two steps, as one card: Connect X, then post the call.
 * After connecting it shows the handle and the wallet that gets paid.
 * A bot's own site sends step one to Shill Me, which holds every caller's wallet.
 */
export function CallGuide({ className }: { className?: string }) {
  const bot = useLive<Bot>(`bots/${OFFICIAL}`)
  const { user, x, loading, error, connect, disconnect } = useXLink()
  const handle = bot.data?.xHandle || (PLATFORM ? BOT_HANDLE : null)
  const soon = PLATFORM ? bot.data == null || notOpenYet(bot.data) : notOpenYet(bot.data)
  const who = handle ? `@${handle}` : "the bot"
  const wallet = user?.address
  const copy = () =>
    wallet &&
    navigator.clipboard.writeText(wallet).then(
      () => toast.success("Wallet address copied"),
      () => toast.error("Could not copy"),
    )

  return (
    <ol className={cn("divide-y divide-dashed divide-input rounded-md border bg-card", className)} aria-label="How to make a call">
      <li className="flex items-start gap-3 px-4 py-4">
        <Num n={1} done={PLATFORM && !!x} />
        <div className="min-w-0 flex-1">
          {!PLATFORM ? (
            <>
              <Button asChild className="h-12 w-full text-base">
                <a href={PLATFORM_URL}>Connect X on Shill Me</a>
              </Button>
              <p className="mt-2 text-sm text-muted-foreground">So your half has a wallet. Free.</p>
            </>
          ) : loading ? (
            <Skeleton className="h-12 w-full" />
          ) : x ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <p className="text-lg leading-7">
                  Connected as <span className="font-medium">@{x.handle}</span>
                </p>
                <Button variant="outline" size="sm" className="h-9" onClick={() => void disconnect()}>
                  Disconnect X
                </Button>
              </div>
              {wallet ? (
                <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
                  Your half is paid to
                  <button type="button" onClick={() => void copy()} className="inline-flex min-h-8 items-center gap-1 font-mono text-foreground underline-offset-4 hover:underline" aria-label="Copy wallet address">
                    {short(wallet)} <CopyIcon className="size-3.5" />
                  </button>
                </p>
              ) : null}
            </>
          ) : (
            <>
              <Button className="h-12 w-full text-base" onClick={() => void connect()}>
                Connect X
              </Button>
              <p className="mt-2 text-sm text-muted-foreground">So your half has a wallet. Free.</p>
            </>
          )}
          {error ? <p className="mt-2 text-sm text-destructive">{error}</p> : null}
        </div>
      </li>
      <li className="flex items-start gap-3 px-4 py-4">
        <Num n={2} />
        <div className="min-w-0 flex-1">
          <WhatToPost who={who} soon={soon} />
        </div>
      </li>
    </ol>
  )
}

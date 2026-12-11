import { CheckIcon, CopyIcon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useLive } from "@/hooks/use-live"
import { useXLink } from "@/hooks/use-x-link"
import { OFFICIAL, notOpenYet, type Bot } from "@/lib/data"
import { PLATFORM, PLATFORM_URL } from "@/lib/mode"

const short = (address: string) => `${address.slice(0, 4)}...${address.slice(-4)}`

function Num({ n, done }: { n: number; done?: boolean }) {
  return (
    <div className="flex size-7 shrink-0 items-center justify-center rounded-full border font-mono text-xs">
      {done ? <CheckIcon className="size-4 text-success" aria-label="Done" /> : n}
    </div>
  )
}

/** What to post, as the post itself, with a button that opens X with it typed in once the bot is open. */
function WhatToPost({ who, soon }: { who: string; soon: boolean }) {
  const example = `${who} long $SOL`
  return (
    <div className="mt-2">
      <p className="rounded-sm border border-dashed border-input bg-background px-3 py-2 font-mono text-sm">
        {example}
        <span className="text-muted-foreground">, and why</span>
      </p>
      <p className="mt-2 text-sm text-muted-foreground">
        {soon ? "Not taking calls yet. Once it opens: name the token, say long or short." : "Name the token, say long or short. It replies with its verdict."}
      </p>
      {soon ? null : (
        <Button asChild variant="outline" className="mt-3 h-11 w-full sm:w-auto">
          <a href={`https://x.com/intent/post?text=${encodeURIComponent(who + " ")}`} target="_blank" rel="noreferrer">
            Post your call on X
          </a>
        </Button>
      )}
    </div>
  )
}

/**
 * The whole way to make a call, in two steps, with Connect X as the one main button.
 * After connecting it shows the handle, the wallet that gets paid and what to post.
 * A bot's own site sends step one to Shill Me, which holds every caller's wallet.
 */
export function CallGuide() {
  const bot = useLive<Bot>(`bots/${OFFICIAL}`)
  const { user, x, loading, error, connect, disconnect } = useXLink()
  const handle = bot.data?.xHandle
  const soon = notOpenYet(bot.data)
  const who = handle ? `@${handle}` : PLATFORM ? "the fund manager" : "the bot"
  const wallet = user?.address
  const copy = () =>
    wallet &&
    navigator.clipboard.writeText(wallet).then(
      () => toast.success("Wallet address copied"),
      () => toast.error("Could not copy"),
    )

  return (
    <ol className="divide-y divide-dashed divide-input rounded-md border bg-card" aria-label="How to make a call">
      <li className="flex items-start gap-3 px-4 py-4 sm:px-5">
        <Num n={1} done={PLATFORM && !!x} />
        <div className="min-w-0 flex-1">
          {!PLATFORM ? (
            <>
              <h2 className="text-xl leading-7">Connect X on Shill Me</h2>
              <Button asChild className="mt-2 h-12 w-full text-base sm:w-auto sm:px-8">
                <a href={PLATFORM_URL}>Connect X</a>
              </Button>
            </>
          ) : loading ? (
            <Skeleton className="h-12 w-full sm:w-48" />
          ) : x ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <h2 className="text-xl leading-7">
                  Connected as <span className="font-medium">@{x.handle}</span>
                </h2>
                <Button variant="outline" size="sm" className="h-9" onClick={() => void disconnect()}>
                  Disconnect X
                </Button>
              </div>
              {wallet ? (
                <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
                  Your share is paid to wallet
                  <button type="button" onClick={() => void copy()} className="inline-flex min-h-8 items-center gap-1 font-mono text-foreground underline-offset-4 hover:underline" aria-label="Copy wallet address">
                    {short(wallet)} <CopyIcon className="size-3.5" />
                  </button>
                </p>
              ) : null}
              <p className="mt-1 text-sm text-muted-foreground">Wrong account? Disconnect X, switch account on x.com, then connect again.</p>
            </>
          ) : (
            <>
              <Button className="h-12 w-full text-base sm:w-auto sm:px-8" onClick={() => void connect()}>
                Connect X
              </Button>
              <p className="mt-2 text-sm text-muted-foreground">So your half of the profit has a wallet to land in. Free, about a minute.</p>
            </>
          )}
          {error ? <p className="mt-2 text-sm text-destructive">{error}</p> : null}
        </div>
      </li>
      <li className="flex items-start gap-3 px-4 py-4 sm:px-5">
        <Num n={2} />
        <div className="min-w-0 flex-1">
          <h2 className="text-xl leading-7">{soon ? `Tag ${who} on X once it opens` : `Tag ${who} on X`}</h2>
          <WhatToPost who={who} soon={soon} />
        </div>
      </li>
    </ol>
  )
}

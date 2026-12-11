import { CheckIcon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { useLive } from "@/hooks/use-live"
import { useXLink } from "@/hooks/use-x-link"
import { signIn } from "@/lib/bounded"
import { OFFICIAL, notOpenYet, type Bot } from "@/lib/data"
import { PLATFORM, PLATFORM_URL } from "@/lib/mode"

function Step({ n, done, title, children }: { n: number; done?: boolean; title: string; children?: React.ReactNode }) {
  return (
    <li className="grid grid-cols-[2rem_1fr] items-start gap-3 px-4 py-4 sm:px-5">
      <div className="flex size-7 items-center justify-center rounded-full border font-mono text-xs">
        {done ? <CheckIcon className="size-4 text-success" aria-label="Done" /> : n}
      </div>
      <div className="min-w-0">
        <h3 className="text-xl leading-7">{title}</h3>
        {children}
      </div>
    </li>
  )
}

/** Connect X here on Shill Me: the button signs a visitor in first when they are not. */
function ConnectX() {
  const { user, x, loading, error, connect } = useXLink()
  const press = async () => {
    try {
      if (!user) await signIn()
      await connect()
    } catch (e) {
      if (!(e instanceof Error && e.message === "cancelled")) toast.error("Sign-in did not finish. Try again.")
    }
  }
  return (
    <Step n={1} done={!!x} title="Connect X">
      {x ? (
        <p className="mt-1 text-sm text-muted-foreground">
          Connected as <span className="font-medium text-foreground">@{x.handle}</span>. Your share is paid to your wallet here.
        </p>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted-foreground">So your share of the profit has a wallet to land in.</p>
          <Button className="mt-3 h-11 w-full sm:h-9 sm:w-auto" disabled={loading} onClick={() => void press()}>
            Connect X
          </Button>
        </>
      )}
      {error ? <p className="mt-2 text-sm text-destructive">{error}</p> : null}
    </Step>
  )
}

/** The whole way to make a call, in two steps. A bot's own site sends step one to Shill Me, which holds every caller's wallet. */
export function CallGuide() {
  const bot = useLive<Bot>(`bots/${OFFICIAL}`)
  const handle = bot.data?.xHandle
  const soon = notOpenYet(bot.data)
  const who = handle ? `@${handle}` : PLATFORM ? "the fund manager" : "the bot"
  return (
    <ol className="divide-y divide-dashed divide-input rounded-md border bg-card" aria-label="How to make a call">
      {PLATFORM ? (
        <ConnectX />
      ) : (
        <Step n={1} title="Connect X">
          <p className="mt-1 text-sm text-muted-foreground">On Shill Me, so your share of the profit has a wallet to land in.</p>
          <Button asChild className="mt-3 h-11 w-full sm:h-9 sm:w-auto">
            <a href={PLATFORM_URL}>Connect X on Shill Me</a>
          </Button>
        </Step>
      )}
      <Step n={2} title={soon ? `Tag ${who} on X once it opens` : `Tag ${who} on X with your call`}>
        <p className="mt-1 text-sm text-muted-foreground">
          {soon ? "It is not taking calls yet. When it opens, name the token and say long or short." : "Name the token and say long or short."}
        </p>
      </Step>
    </ol>
  )
}

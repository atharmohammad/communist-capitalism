import { useState } from "react"
import { XIcon } from "lucide-react"

import { openWithdraw } from "@/components/wallet-panel"
import { Button } from "@/components/ui/button"
import { useCaller } from "@/hooks/use-caller"
import { useLive } from "@/hooks/use-live"
import { OFFICIAL, usd, type Bot } from "@/lib/data"
import { shareLink, winLine } from "@/lib/wins"

/**
 * "Your BIRB call paid you $12.40": shown at the top of the home page to the caller it paid, and to nobody else.
 * It goes once they share it or close it, on every device. Several new wins show as one total.
 */
export function WinBanner() {
  const { newWins, markSeen } = useCaller()
  const bot = useLive<Bot>(`bots/${OFFICIAL}`)
  const [gone, setGone] = useState(false)
  if (!newWins.length || gone) return null

  const latest = newWins[0]
  const total = newWins.reduce((sum, t) => sum + (t.payoutUsd ?? 0), 0)
  const many = newWins.length > 1
  const done = () => {
    setGone(true)
    void markSeen().catch(() => setGone(false))
  }

  return (
    <section aria-label="You were paid" className="relative mb-8 rounded-md border border-success/40 bg-card px-4 py-5 sm:px-6">
      <button type="button" onClick={done} aria-label="Close" className="absolute top-2 right-2 flex size-9 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground">
        <XIcon className="size-4" aria-hidden />
      </button>
      <div className="font-mono text-[0.6875rem] tracking-wider text-success uppercase">Paid to your wallet</div>
      <h2 className="mt-1 pr-8 text-3xl leading-tight sm:text-4xl">
        {many ? (
          <>
            Your {newWins.length} calls paid you <span className="text-success tabular-nums">{usd(total)}</span>
          </>
        ) : (
          <>
            Your {latest.token} call paid you <span className="text-success tabular-nums">{usd(latest.payoutUsd)}</span>
          </>
        )}
      </h2>
      <p className="mt-1 text-muted-foreground">
        {many ? newWins.map((t) => `${t.token} ${usd(t.payoutUsd)}`).join(" · ") : winLine(latest)}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button asChild className="h-11 px-5">
          <a href={shareLink(latest, bot.data?.xHandle)} target="_blank" rel="noreferrer" onClick={done}>
            Share on X
          </a>
        </Button>
        <Button variant="outline" className="h-11 px-5" onClick={openWithdraw}>
          Withdraw
        </Button>
      </div>
    </section>
  )
}

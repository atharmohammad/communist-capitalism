import { useEffect, useState } from "react"
import { Link } from "react-router"
import { CopyIcon, LockIcon, LogOutIcon } from "lucide-react"
import { toast } from "sonner"

import { ShareDraw } from "@/components/share-draw"
import { WithdrawSheet } from "@/components/withdraw-sheet"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { useBalance } from "@/hooks/use-balance"
import { useCaller } from "@/hooks/use-caller"
import { useLive } from "@/hooks/use-live"
import { signOut } from "@/lib/bounded"
import { OFFICIAL, ago, type Bot } from "@/lib/data"
import { points, scoreOf, shareLine, sharePct } from "@/lib/shares"
import { microUsd, shareLink, winLine } from "@/lib/wins"

const short = (address: string) => `${address.slice(0, 4)}...${address.slice(-4)}`

/** Lets any part of the page open the withdraw sheet that lives in the header. It opens only once the goal is reached. */
const WITHDRAW_EVENT = "pot:withdraw"
export const openWithdraw = () => window.dispatchEvent(new Event(WITHDRAW_EVENT))

/** After the goal: the USDC in the person's wallet, with Withdraw to send it on. Before it this is never shown. */
function Unlocked({ onWithdraw }: { onWithdraw: () => void }) {
  const { micro, failed } = useBalance()
  const amount = micro !== undefined ? microUsd(micro) : failed ? "$-" : null
  return (
    <div className="perforated mt-5 pt-4">
      <div className="font-mono text-[0.6875rem] tracking-wider text-muted-foreground uppercase">USDC in your wallet</div>
      <div className="mt-1 font-heading text-4xl leading-none tabular-nums">{amount ?? <Skeleton className="h-10 w-28" />}</div>
      {failed ? <p className="mt-2 text-sm text-destructive">Your balance could not be read. It will try again.</p> : null}
      <Button className="mt-3 h-11 w-full" onClick={onWithdraw}>
        Withdraw
      </Button>
    </div>
  )
}

/**
 * The signed-in person's corner of the header: their share of the pot next to their picture.
 * Pressing it opens their panel: the share, what it is worth today, when it unlocks, and their winning calls.
 * Withdraw and the wallet balance stay hidden until the goal is reached. After it, a caller withdraws their own part of the pot here.
 */
export function WalletPanel() {
  const { user, handle, imageUrl, wins, share, unlocked } = useCaller()
  const bot = useLive<Bot>(`bots/${OFFICIAL}`)
  const [open, setOpen] = useState(false)
  const [withdrawing, setWithdrawing] = useState(false)

  useEffect(() => {
    const show = () => unlocked && setWithdrawing(true)
    window.addEventListener(WITHDRAW_EVENT, show)
    return () => window.removeEventListener(WITHDRAW_EVENT, show)
  }, [unlocked])

  if (!user) return null
  const name = handle ? `@${handle}` : user.email || "Your account"
  const initial = (handle || user.email || "?").slice(0, 1).toUpperCase()
  const latest = wins[0] ?? null
  const botHandle = bot.data?.xHandle
  const figure = !handle ? "Connect X" : share ? sharePct(share.sharePct) : null
  const copy = () =>
    user.address &&
    navigator.clipboard.writeText(user.address).then(
      () => toast.success("Wallet address copied"),
      () => toast.error("Could not copy")
    )
  const startWithdraw = () => {
    setOpen(false)
    setWithdrawing(true)
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={handle ? `Your share of the pot: ${figure ?? "loading"}. Open your panel.` : "Your account. Open your panel."}
        className="flex h-10 items-center gap-2 border-2 border-foreground bg-card py-1 pr-1 pl-3 text-sm hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        {handle ? <span className="hidden max-w-32 truncate font-medium sm:inline">@{handle}</span> : null}
        {figure ? (
          <span className="whitespace-nowrap">
            <span className="font-mono tabular-nums">{figure}</span>
          </span>
        ) : (
          <Skeleton className="h-4 w-12" />
        )}
        <Avatar className="size-8">
          {imageUrl ? <AvatarImage src={imageUrl} alt="" /> : null}
          <AvatarFallback>{initial}</AvatarFallback>
        </Avatar>
      </button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-sm">
          <SheetHeader className="pr-12">
            <SheetTitle className="truncate text-2xl">{name}</SheetTitle>
            <SheetDescription>
              {handle
                ? "Every winning call of yours grows your share of the pot."
                : "You are signed in with Google. Connect X to claim the share your X handle earned. Calling itself needs no sign-in."}
            </SheetDescription>
          </SheetHeader>

          <div className="px-4">
            <div className="font-mono text-[0.6875rem] tracking-wider text-muted-foreground uppercase">Your share of the pot</div>
            <div className="mt-1 font-heading text-5xl leading-none tabular-nums">{!handle ? "0%" : share ? sharePct(share.sharePct) : <Skeleton className="h-12 w-32" />}</div>
            {handle && share ? (
              <p className="mt-3 flex items-start gap-2 text-sm leading-snug">
                {unlocked ? null : <LockIcon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />}
                <span>{unlocked ? "The goal is reached. Your part of the pot waits in a locked payout account. Only you can withdraw it, below." : shareLine(share)}</span>
              </p>
            ) : null}
            {handle && share && share.score > 0 ? (
              <p className="mt-1 text-xs text-muted-foreground">
                Score {share.score.toFixed(1)} from {share.wins} winning {share.wins === 1 ? "call" : "calls"}. A share moves as other callers win.
              </p>
            ) : handle && share ? (
              <p className="mt-1 text-xs text-muted-foreground">No score yet. A call of yours that closes in profit adds its profit as a percent of the whole pot. A loss takes nothing away.</p>
            ) : null}
            {user.address ? (
              <button type="button" onClick={() => void copy()} className="mt-3 inline-flex min-h-8 items-center gap-1.5 font-mono text-xs text-muted-foreground underline-offset-4 hover:underline">
                {unlocked ? "Your wallet:" : "Your wallet for the goal:"} {short(user.address)} <CopyIcon className="size-3" aria-hidden />
                <span className="sr-only">Copy wallet address</span>
              </button>
            ) : null}
            <div className="mt-3 grid gap-2">
              {latest ? (
                <Button asChild variant="outline" className="h-11">
                  <a href={shareLink(latest, botHandle, share?.sharePct)} target="_blank" rel="noreferrer">
                    Share your last win on X
                  </a>
                </Button>
              ) : null}
              <Button asChild variant="ghost" className="h-10">
                <Link to="/callers" onClick={() => setOpen(false)}>
                  See who owns the pot
                </Link>
              </Button>
            </div>
            {unlocked && handle ? <ShareDraw handle={handle} /> : null}
            {unlocked ? <Unlocked onWithdraw={startWithdraw} /> : null}
          </div>

          <div className="mt-6 px-4 pb-4">
            <h3 className="text-xl">Your winning calls</h3>
            {wins.length ? (
              <ul className="mt-2">
                {wins.slice(0, 5).map((t) => (
                  <li key={t.id} className="perforated flex items-start justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <Link to={`/calls/${t.callId}`} onClick={() => setOpen(false)} className="font-medium hover:underline">
                        {t.token} {t.direction}
                      </Link>
                      <div className="text-xs text-muted-foreground">
                        {winLine(t)} · {ago(t.closedAt)}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-mono text-success tabular-nums">{points(scoreOf(t))} score</div>
                      <a href={shareLink(t, botHandle, share?.sharePct)} target="_blank" rel="noreferrer" className="text-xs underline underline-offset-4">
                        Share
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="perforated mt-2 pt-3 text-sm text-muted-foreground">None yet. When a call of yours closes in profit, it shows here with what it added to your score.</p>
            )}
          </div>

          <div className="mt-auto border-t border-dashed border-input p-4">
            <Button variant="ghost" className="h-10 w-full justify-start" onClick={() => void signOut().catch(() => toast.error("Sign-out did not finish. Try again."))}>
              <LogOutIcon /> Sign out
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {unlocked ? <WithdrawSheet open={withdrawing} onOpenChange={setWithdrawing} win={latest} bot={botHandle} /> : null}
    </>
  )
}

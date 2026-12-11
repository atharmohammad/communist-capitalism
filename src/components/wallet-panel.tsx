import { useEffect, useState } from "react"
import { Link } from "react-router"
import { CopyIcon, LogOutIcon } from "lucide-react"
import { toast } from "sonner"

import { WithdrawSheet } from "@/components/withdraw-sheet"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { useBalance } from "@/hooks/use-balance"
import { useCaller } from "@/hooks/use-caller"
import { useLive } from "@/hooks/use-live"
import { signOut } from "@/lib/bounded"
import { OFFICIAL, ago, usd, type Bot } from "@/lib/data"
import { microUsd, shareLink, winLine } from "@/lib/wins"

const short = (address: string) => `${address.slice(0, 4)}...${address.slice(-4)}`

/** Lets any part of the page open the withdraw sheet that lives in the header. */
const WITHDRAW_EVENT = "shillme:withdraw"
export const openWithdraw = () => window.dispatchEvent(new Event(WITHDRAW_EVENT))

/**
 * The signed-in person's corner of the header: the USDC in their wallet next to their picture.
 * Pressing it opens their panel: balance, Withdraw, Share on X and their last paid wins.
 */
export function WalletPanel() {
  const { user, handle, imageUrl, wins } = useCaller()
  const { micro, failed } = useBalance()
  const bot = useLive<Bot>(`bots/${OFFICIAL}`)
  const [open, setOpen] = useState(false)
  const [withdrawing, setWithdrawing] = useState(false)

  useEffect(() => {
    const show = () => setWithdrawing(true)
    window.addEventListener(WITHDRAW_EVENT, show)
    return () => window.removeEventListener(WITHDRAW_EVENT, show)
  }, [])

  if (!user) return null
  const name = handle ? `@${handle}` : user.email || "Your account"
  const initial = (handle || user.email || "?").slice(0, 1).toUpperCase()
  const latest = wins[0] ?? null
  const botHandle = bot.data?.xHandle
  const amount = micro !== undefined ? microUsd(micro) : failed ? "$-" : null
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
        aria-label={`Your wallet: ${amount ?? "loading"} USDC. Open your panel.`}
        className="flex h-10 items-center gap-2 rounded-full border bg-card py-1 pr-1 pl-3 text-sm hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        {amount ? <span className="font-mono tabular-nums">{amount}</span> : <Skeleton className="h-4 w-12" />}
        <Avatar className="size-8">
          {imageUrl ? <AvatarImage src={imageUrl} alt="" /> : null}
          <AvatarFallback>{initial}</AvatarFallback>
        </Avatar>
      </button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-sm">
          <SheetHeader className="pr-12">
            <SheetTitle className="truncate text-2xl">{name}</SheetTitle>
            <SheetDescription>{handle ? "Your share of every call that profits lands here." : "You are signed in with Google. Connect X on the home page to be paid for calls."}</SheetDescription>
          </SheetHeader>

          <div className="px-4">
            <div className="font-mono text-[0.6875rem] tracking-wider text-muted-foreground uppercase">USDC in your wallet</div>
            <div className="mt-1 font-heading text-5xl leading-none tabular-nums">{amount ?? <Skeleton className="h-12 w-32" />}</div>
            {failed ? <p className="mt-2 text-sm text-destructive">Your balance could not be read. It will try again.</p> : null}
            {user.address ? (
              <button type="button" onClick={() => void copy()} className="mt-2 inline-flex min-h-8 items-center gap-1.5 font-mono text-xs text-muted-foreground underline-offset-4 hover:underline">
                {short(user.address)} <CopyIcon className="size-3" aria-hidden />
                <span className="sr-only">Copy wallet address</span>
              </button>
            ) : null}
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button className="h-11" onClick={startWithdraw}>
                Withdraw
              </Button>
              {latest ? (
                <Button asChild variant="outline" className="h-11">
                  <a href={shareLink(latest, botHandle)} target="_blank" rel="noreferrer">
                    Share on X
                  </a>
                </Button>
              ) : (
                <Button variant="outline" className="h-11" disabled>
                  Share on X
                </Button>
              )}
            </div>
          </div>

          <div className="mt-6 px-4 pb-4">
            <h3 className="text-xl">Last paid wins</h3>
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
                      <div className="font-mono text-success tabular-nums">+{usd(t.payoutUsd)}</div>
                      <a href={shareLink(t, botHandle)} target="_blank" rel="noreferrer" className="text-xs underline underline-offset-4">
                        Share
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="perforated mt-2 pt-3 text-sm text-muted-foreground">No paid wins yet. When a call of yours closes in profit, your half shows here.</p>
            )}
          </div>

          <div className="mt-auto border-t border-dashed border-input p-4">
            <Button variant="ghost" className="h-10 w-full justify-start" onClick={() => void signOut().catch(() => toast.error("Sign-out did not finish. Try again."))}>
              <LogOutIcon /> Sign out
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      <WithdrawSheet open={withdrawing} onOpenChange={setWithdrawing} win={latest} bot={botHandle} />
    </>
  )
}

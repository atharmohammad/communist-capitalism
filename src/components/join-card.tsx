import { useEffect, useState } from "react"
import { CheckIcon } from "lucide-react"

import { ShareDraw } from "@/components/share-draw"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { useCaller } from "@/hooks/use-caller"
import { useXLink } from "@/hooks/use-x-link"
import { signIn } from "@/lib/bounded"
import { scoreText, splitLine } from "@/lib/shares"
import { cn } from "@/lib/utils"

/**
 * The claim card ("Join the party"): optional, and only for claiming the share a person's X handle earned.
 * Calling needs no sign-in. Three steps in one place, shown from the start and ticked as they complete:
 * 1 Sign in with Google, 2 Connect X, 3 Done. Google sign-in does not end it: the card moves straight to step 2.
 * After X it shows the result (the handle, the score, and after the goal the withdrawal), so nobody hunts in the header.
 * Closed half way, the header button says "Connect X" and opens it again at step 2. After a return from Google's or X's
 * page it opens by itself at the right step. Any button on the page opens it with openJoin(); the one copy lives in the site frame.
 */
const OPEN = "pot:join"
/** Only a UI hint that a join was started in this tab, so a return from Google or X lands back on the card. */
const PENDING = "pot:join-pending"

export const openJoin = () => window.dispatchEvent(new Event(OPEN))

type StepState = "done" | "now" | "next"

function Step({ n, label, state }: { n: number; label: string; state: StepState }) {
  return (
    <li
      aria-current={state === "now" ? "step" : undefined}
      className={cn("flex items-center gap-2.5 border-2 border-foreground px-2.5 py-2", state === "now" ? "bg-foreground text-background" : state === "done" ? "bg-card" : "bg-card text-muted-foreground")}
    >
      <span className={cn("flex size-6 shrink-0 items-center justify-center pt-0.5 font-heading text-sm", state === "now" ? "bg-background text-foreground" : "bg-foreground text-background")}>
        {state === "done" ? <CheckIcon className="size-3.5" aria-label="Done" /> : n}
      </span>
      <span className="font-heading text-base leading-tight tracking-wide uppercase">{label}</span>
    </li>
  )
}

export function JoinCard() {
  const { user, x, loading, error, connect } = useXLink()
  const caller = useCaller()
  const [open, setOpen] = useState(false)
  // While Google's own sign-in card is up, this card steps aside so the two do not fight; it comes back when that one ends.
  const [away, setAway] = useState(false)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)

  // Any button on the page asks for the card.
  useEffect(() => {
    const show = () => {
      setNote(null)
      sessionStorage.setItem(PENDING, "1")
      setOpen(true)
    }
    window.addEventListener(OPEN, show)
    return () => window.removeEventListener(OPEN, show)
  }, [])

  // Back from Google's or X's page with a join under way: the card opens by itself, at step 2 or on the result.
  useEffect(() => {
    if (loading || !user) return
    if (sessionStorage.getItem(PENDING)) setOpen(true)
  }, [loading, user, x])

  const close = () => {
    sessionStorage.removeItem(PENDING)
    setOpen(false)
  }

  const google = async () => {
    setBusy(true)
    setAway(true)
    setNote(null)
    try {
      await signIn({ title: "Join the party", subtitle: "Step 1 of 3. Sign in with Google. Next you connect X." })
    } catch (e) {
      if (!(e instanceof Error && e.message === "cancelled")) setNote("Sign-in did not finish. Try again.")
    } finally {
      setBusy(false)
      setAway(false)
    }
  }
  const toX = async () => {
    setBusy(true)
    try {
      await connect()
    } finally {
      setBusy(false)
    }
  }

  const step = !user ? 1 : !x ? 2 : 3
  const state = (n: number): StepState => (n < step || step === 3 ? "done" : n === step ? "now" : "next")
  // The score counts only once the handle is saved to this account, so nobody is shown another caller's score.
  const mine = x && caller.handle === x.handle ? caller : null
  const title = step === 1 ? "Join the party" : step === 2 ? "Now connect X" : `You are in, @${x?.handle}`
  const lead =
    step === 1
      ? "Optional. You do not need this to make a call: just tag the bot on X. This is for claiming your share. Free."
      : step === 2
        ? "So wins on your handle are yours."
        : caller.unlocked
          ? "Your X handle is connected. Everything it earned is yours."
          : "Your X handle is connected. Everything it earned, and everything it earns from here, is yours."

  return (
    <Dialog open={open && !away} onOpenChange={(next) => (next ? setOpen(true) : away ? undefined : close())}>
      <DialogContent className="max-h-[calc(100svh-2rem)] max-w-md gap-4 overflow-y-auto" onInteractOutside={(event) => event.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="pr-8 text-3xl break-words">{title}</DialogTitle>
          <DialogDescription>{lead}</DialogDescription>
        </DialogHeader>
        <ol className="grid gap-1.5" aria-label="Three steps">
          <Step n={1} label="Sign in with Google" state={state(1)} />
          <Step n={2} label="Connect X" state={state(2)} />
          <Step n={3} label="Done" state={state(3)} />
        </ol>
        {step === 1 ? (
          <Button className="h-11" onClick={() => void google()} disabled={busy}>
            Sign in with Google
          </Button>
        ) : step === 2 ? (
          <div className="grid gap-2">
            <Button className="h-11" onClick={() => void toX()} disabled={busy || loading}>
              {loading ? "Checking your account…" : "Connect X"}
            </Button>
            <Button variant="ghost" className="h-9" onClick={close}>
              Later
            </Button>
          </div>
        ) : (
          <div className="grid gap-3">
            <div className="flex items-center gap-3 border-2 border-foreground bg-card p-3">
              <Avatar className="size-11">
                {x?.imageUrl ? <AvatarImage src={x.imageUrl} alt="" /> : null}
                <AvatarFallback>{(x?.handle ?? "?").slice(0, 1).toUpperCase()}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">@{x?.handle}</div>
                <div className="font-mono text-[0.6875rem] tracking-wider text-muted-foreground uppercase">Your score</div>
              </div>
              <div className="font-heading text-4xl leading-none tabular-nums" data-join-score>
                {mine?.share ? scoreText(mine.share.score) : error ? "-" : <Skeleton className="h-9 w-14" />}
              </div>
            </div>
            {mine?.share ? (
              <p className="text-sm leading-snug">
                {mine.share.score > 0 ? null : "No score yet. A call of yours that closes in profit starts it. "}
                {splitLine(caller.unlocked)}
              </p>
            ) : null}
            {mine && caller.unlocked ? <ShareDraw handle={mine.handle!} /> : null}
            <Button variant={mine && caller.unlocked ? "outline" : "default"} className="h-11" onClick={close}>
              Done
            </Button>
          </div>
        )}
        {note || error ? <p className="text-sm text-destructive">{note || error}</p> : null}
      </DialogContent>
    </Dialog>
  )
}

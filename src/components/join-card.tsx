import { useEffect, useState } from "react"
import { CheckIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useXLink } from "@/hooks/use-x-link"
import { signIn } from "@/lib/bounded"
import { cn } from "@/lib/utils"

/**
 * The claim card ("Join the party"): optional, and only for claiming the share a person's X handle earned.
 * Calling needs no sign-in. Two steps in one place, 1 Google and 2 X. Google sign-in does not close it; it moves to
 * step 2. It closes only when X is connected, or when the person picks Later.
 * Any button on the page opens it with openJoin(); the one copy lives in the site frame.
 */
const OPEN = "pot:join"
/** Only a UI hint that a join was started, so a return from Google or X lands back on the card. */
const PENDING = "pot:join-pending"

export const openJoin = () => window.dispatchEvent(new Event(OPEN))

function Step({ n, label, state }: { n: number; label: string; state: "done" | "now" | "next" }) {
  return (
    <li className={cn("flex flex-1 items-center gap-2 border-2 border-foreground px-2.5 py-2", state === "now" ? "bg-foreground text-background" : state === "done" ? "bg-card" : "bg-card text-muted-foreground")}>
      <span className={cn("flex size-6 shrink-0 items-center justify-center pt-0.5 font-heading text-sm", state === "now" ? "bg-background text-foreground" : "bg-foreground text-background")}>
        {state === "done" ? <CheckIcon className="size-3.5" aria-label="Done" /> : n}
      </span>
      <span className="font-heading text-base tracking-wide uppercase">{label}</span>
    </li>
  )
}

export function JoinCard() {
  const { user, x, loading, error, connect } = useXLink()
  const [open, setOpen] = useState(false)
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

  // Back from Google (a return to this page), signed in but X not connected yet: the card comes back at step 2.
  useEffect(() => {
    if (loading) return
    if (x) {
      sessionStorage.removeItem(PENDING)
      setOpen(false)
    } else if (user && sessionStorage.getItem(PENDING)) {
      setOpen(true)
    }
  }, [loading, user, x])

  const later = () => {
    sessionStorage.removeItem(PENDING)
    setOpen(false)
  }

  const google = async () => {
    setBusy(true)
    setNote(null)
    try {
      await signIn({ title: "Join the party", subtitle: "Optional: this claims your share. Step 1 of 2. Sign in with Google, then connect X." })
    } catch (e) {
      if (!(e instanceof Error && e.message === "cancelled")) setNote("Sign-in did not finish. Try again.")
    } finally {
      setBusy(false)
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

  const step = user ? 2 : 1
  return (
    <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : later())}>
      <DialogContent className="max-w-md gap-4">
        <DialogHeader>
          <DialogTitle className="text-3xl">{step === 1 ? "Join the party" : "Connect your X"}</DialogTitle>
          <DialogDescription>{step === 1
              ? "Optional. You do not need this to make a call: just tag the bot on X. This is for claiming your share. Google makes your wallet, X proves the handle is yours. Free."
              : "Connect the X account you call from. Everything that handle already earned becomes yours. At the goal you withdraw your share here yourself, to your wallet."}</DialogDescription>
        </DialogHeader>
        <ol className="flex gap-2" aria-label="Two steps">
          <Step n={1} label="Google" state={user ? "done" : "now"} />
          <Step n={2} label="X" state={user ? "now" : "next"} />
        </ol>
        {step === 1 ? (
          <Button className="h-11" onClick={() => void google()} disabled={busy}>
            Sign in with Google
          </Button>
        ) : (
          <div className="grid gap-2">
            <Button className="h-11" onClick={() => void toX()} disabled={busy || loading}>
              Connect X
            </Button>
            <Button variant="ghost" className="h-9" onClick={later}>
              Later
            </Button>
          </div>
        )}
        {note || error ? <p className="text-sm text-destructive">{note || error}</p> : null}
      </DialogContent>
    </Dialog>
  )
}

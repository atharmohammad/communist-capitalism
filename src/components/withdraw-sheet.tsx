import { useEffect, useRef, useState } from "react"
import { CheckIcon, ExternalLinkIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import { refreshBalance, useBalance } from "@/hooks/use-balance"
import { useUser } from "@/hooks/use-user"
import { boot } from "@/lib/bounded"
import type { Trade } from "@/lib/data"
import { isSolanaAddress, microToInput, microUsd, shareLink, toMicro } from "@/lib/wins"

type Phase =
  | { at: "form"; note?: string }
  | { at: "sending" }
  | { at: "confirming"; signature: string }
  | { at: "sent"; micro: number; signature: string | null; simulated: boolean }
  | { at: "unknown"; signature: string }

const newId = () => `w${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`
const solscan = (signature: string) => `https://solscan.io/tx/${signature}`

/** Why the amount or the address cannot be sent as typed, in words; null when it can. */
function problem(micro: number | null, to: string, balance: number | undefined, own: string | null | undefined): string | null {
  if (micro == null) return "Type an amount in dollars, like 12.40."
  if (micro <= 0) return "The amount must be more than zero."
  if (balance !== undefined && micro > balance) return `That is more than you have. Your balance is ${microUsd(balance)}.`
  if (!isSolanaAddress(to)) return "That is not a Solana address. Paste the whole address."
  if (own && to === own) return "That is this wallet's own address. Send to a different one."
  return null
}

/** What went wrong, said plainly. A refusal from the rules or the wallet means nothing was sent. */
function failure(error: unknown): string {
  const e = error as { name?: string; message?: string; decline?: { message?: string } } | null
  const text = String(e?.message ?? "")
  if (e?.name === "InsufficientBalanceError" || /insufficient (lamports|sol|funds for fee)/i.test(text)) {
    return "Nothing was sent. Free withdrawals are used up for today, and this wallet has no SOL to pay the network fee itself. Try again tomorrow."
  }
  if (/cancel|reject|denied by user/i.test(text)) return "You cancelled. Nothing was sent."
  if (/sponsorship/i.test(text)) return "Nothing was sent. The network fee could not be paid just now. Try again in a minute."
  if (/getBalance|balance/i.test(text) || e?.decline) return "Nothing was sent. The amount is more than the wallet holds, or the address was refused. Check both."
  return "Nothing was sent. The withdrawal did not go through. Try again."
}

/**
 * Sends USDC from the signed-in person's own wallet to an address they type.
 * Their wallet signs it: neither the app nor the fund manager can move this money.
 * "Sent" shows only once the chain confirmed it, and one press sends once.
 */
export function WithdrawSheet({ open, onOpenChange, win, bot }: { open: boolean; onOpenChange: (open: boolean) => void; win?: Trade | null; bot?: string | null }) {
  const { user } = useUser()
  const { micro: balance } = useBalance()
  const [amount, setAmount] = useState("")
  const [to, setTo] = useState("")
  const [phase, setPhase] = useState<Phase>({ at: "form" })
  const [touched, setTouched] = useState(false)
  // One id for one intent to send, and one send in flight at a time: a second press finds the lock taken.
  const id = useRef(newId())
  const busy = useRef(false)

  useEffect(() => {
    if (open) void refreshBalance()
  }, [open])

  const micro = toMicro(amount)
  const address = to.trim()
  const why = problem(micro, address, balance, user?.address)
  const working = phase.at === "sending" || phase.at === "confirming"

  const reset = () => {
    id.current = newId()
    setAmount("")
    setTo("")
    setTouched(false)
    setPhase({ at: "form" })
  }

  const close = (next: boolean) => {
    if (!next && working) return
    onOpenChange(next)
    if (!next && (phase.at === "sent" || phase.at === "unknown")) reset()
  }

  const send = async () => {
    setTouched(true)
    if (why || micro == null || busy.current) return
    busy.current = true
    setPhase({ at: "sending" })
    try {
      const sdk = await boot()
      // The balance may have changed since the sheet opened: read it again before asking the wallet to sign.
      const fresh = await refreshBalance()
      if (fresh !== undefined && micro > fresh) {
        setPhase({ at: "form", note: `That is more than you have. Your balance is ${microUsd(fresh)}.` })
        return
      }
      const path = `out/usdc/withdrawals/${id.current}`
      let result = await sdk.set(path, { to: address, usdc: micro }, { onchain: true })
      if (result.status === "submitted") {
        setPhase({ at: "confirming", signature: result.transactionId })
        result = await sdk.waitForSetResult(result, { timeoutMs: 90000 })
      }
      if (result.status === "confirmed") {
        setPhase({ at: "sent", micro, signature: result.transactionId, simulated: false })
      } else if (result.status === "committed") {
        // A preview's simulated chain: the transfer is done when the record says its step completed.
        const done = await simulatedDone(sdk, path)
        if (!done.ok) throw new Error(done.error || "simulated transfer failed")
        setPhase({ at: "sent", micro, signature: null, simulated: true })
      } else if (result.status === "submitted") {
        setPhase({ at: "unknown", signature: result.transactionId })
      } else {
        // expired_not_landed: the network never took it, so nothing moved and trying again is safe.
        id.current = newId()
        setPhase({ at: "form", note: "Nothing was sent. The network did not take it in time. Try again." })
      }
    } catch (error) {
      id.current = newId()
      setPhase({ at: "form", note: failure(error) })
    } finally {
      busy.current = false
      void refreshBalance()
    }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="gap-5" showCloseButton={!working} onInteractOutside={(event) => working && event.preventDefault()}>
        {phase.at === "sent" ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-3xl">
                <CheckIcon className="size-6 text-success" aria-hidden />
                Sent {microUsd(phase.micro)}
              </DialogTitle>
              <DialogDescription>
                {phase.simulated ? "This preview uses simulated money: nothing moved on Solana." : "Confirmed on Solana. It is in the address you gave."}
              </DialogDescription>
            </DialogHeader>
            {phase.signature ? (
              <a href={solscan(phase.signature)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-mono text-sm underline underline-offset-4">
                See it on Solscan <ExternalLinkIcon className="size-3.5" aria-hidden />
              </a>
            ) : null}
            <div className="grid gap-2">
              {win ? (
                <Button asChild className="h-11">
                  <a href={shareLink(win, bot)} target="_blank" rel="noreferrer">
                    Share your win on X
                  </a>
                </Button>
              ) : null}
              <Button variant="outline" className="h-11" onClick={() => close(false)}>
                Done
              </Button>
            </div>
          </>
        ) : phase.at === "unknown" ? (
          <>
            <DialogHeader>
              <DialogTitle className="text-3xl">Not confirmed yet</DialogTitle>
              <DialogDescription>
                Your withdrawal went to the network, but it has not confirmed in the time we waited. Do not send it again yet: open the link, and check your balance here in a few
                minutes.
              </DialogDescription>
            </DialogHeader>
            <a href={solscan(phase.signature)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-mono text-sm underline underline-offset-4">
              See it on Solscan <ExternalLinkIcon className="size-3.5" aria-hidden />
            </a>
            <Button variant="outline" className="h-11" onClick={() => close(false)}>
              Close
            </Button>
          </>
        ) : (
          <form
            className="grid gap-5"
            onSubmit={(event) => {
              event.preventDefault()
              void send()
            }}
          >
            <DialogHeader>
              <DialogTitle className="text-3xl">Withdraw</DialogTitle>
              <DialogDescription>
                {balance === undefined ? "Reading your balance…" : `You have ${microUsd(balance)} USDC.`} No fee, and you need no SOL.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-2">
              <Label htmlFor="withdraw-amount">Amount in dollars</Label>
              <div className="flex gap-2">
                <Input
                  id="withdraw-amount"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0.00"
                  className="h-11 font-mono text-base"
                  value={amount}
                  disabled={working}
                  onChange={(event) => setAmount(event.target.value)}
                />
                <Button type="button" variant="outline" className="h-11 px-4" disabled={working || !balance} onClick={() => balance && setAmount(microToInput(balance))}>
                  Max
                </Button>
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="withdraw-to">Solana address</Label>
              <Input
                id="withdraw-to"
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                placeholder="The address to send to"
                className="h-11 font-mono text-base"
                value={to}
                disabled={working}
                onChange={(event) => setTo(event.target.value)}
              />
              <p className="text-sm text-muted-foreground">It goes to this address on Solana and can't be undone. Check it first.</p>
            </div>
            {phase.at === "form" && phase.note ? (
              <p role="alert" className="text-sm text-destructive">
                {phase.note}
              </p>
            ) : touched && why ? (
              <p role="alert" className="text-sm text-destructive">
                {why}
              </p>
            ) : null}
            {phase.at === "confirming" ? (
              <p className="text-sm text-muted-foreground" aria-live="polite">
                On its way. Waiting for Solana to confirm it.
              </p>
            ) : null}
            <Button type="submit" className="h-11" disabled={working || balance === undefined}>
              {working ? (
                <>
                  <Spinner /> {phase.at === "confirming" ? "Confirming" : "Sending"}
                </>
              ) : micro && micro > 0 ? (
                `Withdraw ${microUsd(micro)}`
              ) : (
                "Withdraw"
              )}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}

/** On a preview there is no chain: the saved record carries the result of its simulated transfer. */
async function simulatedDone(sdk: Awaited<ReturnType<typeof boot>>, path: string): Promise<{ ok: boolean; error?: string }> {
  for (let i = 0; i < 20; i++) {
    const row = (await sdk.get(path).catch(() => null)) as { _hook_completed?: string; _transaction_hash?: string; _error_message?: string } | null
    if (row?._error_message) return { ok: false, error: row._error_message }
    if (row?._hook_completed && row._hook_completed === row._transaction_hash) return { ok: true }
    await new Promise((resolve) => setTimeout(resolve, 750))
  }
  return { ok: false, error: "not confirmed" }
}

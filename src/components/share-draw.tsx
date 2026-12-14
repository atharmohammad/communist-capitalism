import { useRef, useState } from "react"

import { simulatedDone } from "@/components/withdraw-sheet"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { refreshBalance } from "@/hooks/use-balance"
import { useLive } from "@/hooks/use-live"
import { boot } from "@/lib/bounded"
import { drawMicro, type ChainPot, type ChainShare } from "@/lib/shares"
import { microUsd } from "@/lib/wins"

type Phase = { at: "idle"; note?: string } | { at: "working" } | { at: "unknown" }

/** Why a withdrawal of a share did not go through, said plainly. Whatever the reason, nothing moved. */
function failure(error: unknown): string {
  const e = error as { name?: string; message?: string; decline?: unknown } | null
  const text = String(e?.message ?? "")
  if (e?.name === "InsufficientBalanceError" || /insufficient (lamports|sol|funds for fee)/i.test(text)) return "Nothing moved. The network fee could not be covered just now. Try again tomorrow."
  if (/cancel|reject|denied by user/i.test(text)) return "You cancelled. Nothing moved."
  if (e?.decline) return "Nothing moved. The rules refused it: this wallet is not the one saved for your handle, or the payout account is not filled yet."
  return "Nothing moved. The withdrawal did not go through. Try again."
}

/**
 * After the goal: a handle's owner takes their part of the pot, themselves, once.
 * Nobody types an amount or an address. Their own wallet signs one record; the rules on chain work the amount out from
 * the handle's points and send it from the locked payout account to that same wallet. The fund manager cannot do this for anyone.
 */
export function ShareDraw({ handle }: { handle: string }) {
  const pot = useLive<ChainPot>("pot/official")
  const share = useLive<ChainShare>(`shares/${handle}`)
  const [phase, setPhase] = useState<Phase>({ at: "idle" })
  const busy = useRef(false)

  const owed = drawMicro(pot.data, share.data)
  const paid = Number(share.data?.paidUsdc ?? 0)
  const loading = pot.data === undefined || share.data === undefined

  const draw = async () => {
    if (busy.current || !owed) return
    busy.current = true
    setPhase({ at: "working" })
    try {
      const sdk = await boot()
      // First the app copies the wallet saved for this handle onto the chain, where the withdrawal rule reads it.
      const own = (await sdk.functions.invoke("ownHandle", { handle })) as { ok?: boolean; reason?: string } | null
      const told = (own as { result?: { ok?: boolean; reason?: string } } | null)?.result ?? own
      if (!told?.ok && told?.reason !== "already_withdrawn") {
        setPhase({ at: "idle", note: told?.reason === "handle_not_claimed" ? "Nothing moved. Connect X again so your wallet is saved for this handle." : "Nothing moved. Your handle could not be checked just now. Try again." })
        return
      }
      const path = `sharedraws/${handle}`
      let result = await sdk.set(path, { handle }, { onchain: true })
      if (result.status === "submitted") result = await sdk.waitForSetResult(result, { timeoutMs: 90000 })
      if (result.status === "confirmed") {
        setPhase({ at: "idle" })
      } else if (result.status === "committed") {
        // A preview's simulated chain: done when the record says its step completed.
        const done = await simulatedDone(sdk, path)
        if (!done.ok) throw new Error(done.error || "simulated transfer failed")
        setPhase({ at: "idle" })
      } else if (result.status === "submitted") {
        setPhase({ at: "unknown" })
      } else {
        setPhase({ at: "idle", note: "Nothing moved. The network did not take it in time. Try again." })
      }
    } catch (error) {
      console.warn("share not withdrawn:", error)
      setPhase({ at: "idle", note: failure(error) })
    } finally {
      busy.current = false
      void refreshBalance()
    }
  }

  return (
    <div className="perforated mt-5 pt-4">
      <div className="font-mono text-[0.6875rem] tracking-wider text-muted-foreground uppercase">Your part of the pot</div>
      {loading ? (
        <Skeleton className="mt-1 h-10 w-36" />
      ) : paid > 0 ? (
        <>
          <div className="mt-1 font-heading text-4xl leading-none tabular-nums">{microUsd(paid)}</div>
          <p className="mt-2 text-sm">Withdrawn to your wallet. It is yours: send it anywhere with Withdraw below.</p>
        </>
      ) : owed ? (
        <>
          <div className="mt-1 font-heading text-4xl leading-none tabular-nums">{microUsd(owed)}</div>
          <p className="mt-2 text-sm leading-snug">Only you can take it, once, with this wallet. It lands in your wallet here. There is no amount or address to type.</p>
          <Button className="mt-3 h-11 w-full" disabled={phase.at !== "idle"} onClick={() => void draw()}>
            {phase.at === "working" ? (
              <>
                <Spinner /> Withdrawing
              </>
            ) : (
              "Withdraw my share"
            )}
          </Button>
          {phase.at === "unknown" ? <p className="mt-2 text-sm">It was sent to the network and is not confirmed yet. Do not press again: this page updates by itself when it lands.</p> : null}
          {phase.at === "idle" && phase.note ? <p className="mt-2 text-sm text-destructive">{phase.note}</p> : null}
        </>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">Your handle has no score, so there is nothing to withdraw.</p>
      )}
    </div>
  )
}

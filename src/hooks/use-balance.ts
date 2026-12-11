import { useEffect, useSyncExternalStore } from "react"

import { useUser } from "@/hooks/use-user"
import { boot } from "@/lib/bounded"

/** The path the balance question is asked on. Any id works: the answer depends only on who asks. */
const BALANCE_PATH = "out/usdc/withdrawals/balance"
const EVERY_MS = 30000

type Balance = {
  /** USDC in the signed-in person's own wallet, in millionths of a dollar. Undefined until first read. */
  micro: number | undefined
  /** The last read failed and there is no earlier number to show. */
  failed: boolean
}

let state: Balance = { micro: undefined, failed: false }
let owner: string | null = null
let reading: Promise<number | undefined> | null = null
const listeners = new Set<() => void>()

function publish(next: Balance) {
  state = next
  for (const listener of listeners) listener()
}

/** Reads the balance from the chain now. Resolves with it, or undefined when the read failed. */
export function refreshBalance(): Promise<number | undefined> {
  const asked = owner
  if (!asked) return Promise.resolve(undefined)
  reading ??= boot()
    .then((sdk) => sdk.runQuery(BALANCE_PATH, "balance", {}))
    .then((value) => {
      const micro = Number(typeof value === "object" && value !== null ? ((value as { result?: unknown }).result ?? NaN) : value)
      if (!Number.isFinite(micro) || micro < 0) throw new Error("no balance")
      if (owner === asked) publish({ micro, failed: false })
      return micro
    })
    .catch(() => {
      if (owner === asked) publish({ micro: state.micro, failed: state.micro === undefined })
      return undefined
    })
    .finally(() => {
      reading = null
    })
  return reading
}

/**
 * The USDC in the signed-in person's wallet, read from the chain: on sign-in, every half minute while the tab is open,
 * when the tab comes back, and whenever something calls refreshBalance().
 */
export function useBalance(): Balance {
  const { user } = useUser()
  const address = user?.address ?? null

  useEffect(() => {
    if (owner !== address) {
      owner = address
      reading = null
      publish({ micro: undefined, failed: false })
    }
    if (!address) return
    void refreshBalance()
    const tick = () => {
      if (document.visibilityState === "visible") void refreshBalance()
    }
    const timer = setInterval(tick, EVERY_MS)
    document.addEventListener("visibilitychange", tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener("visibilitychange", tick)
    }
  }, [address])

  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => state
  )
}

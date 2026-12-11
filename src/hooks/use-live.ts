import { useEffect, useState } from "react"
import { boot } from "@/lib/bounded"

export type LiveOptions = {
  /** MongoDB-style filter, e.g. `{ status: "open" }`. */
  filter?: Record<string, unknown>
  /** Server-side sort, e.g. `{ createdAt: -1 }`. */
  sort?: Record<string, number>
  /** Cap how many documents the live feed tracks. */
  limit?: number
}

export type LiveResult<T> = {
  /** The full current value: an array for a collection path, the document (or null) for a document path. */
  data: T | undefined
  /** True until the first delivery. */
  loading: boolean
  /** The last subscription error. A reconnect after sign-in clears itself on the next delivery. */
  error: Error | null
}

/**
 * Live data from a Bounded path that re-renders whenever any writer changes it.
 *
 *   const { data: posts, loading } = useLive<Post[]>("posts", { sort: { createdAt: -1 }, limit: 50 })
 *
 * Pass null to wait (for example until the user is known).
 */
/** Failures in a row before a section says it did not load; it keeps retrying after that. */
const SHOW_ERROR_AFTER = 3

export function useLive<T = unknown>(path: string | null | undefined, options?: LiveOptions): LiveResult<T> {
  const [result, setResult] = useState<LiveResult<T>>({ data: undefined, loading: !!path, error: null })
  const optionsKey = options ? JSON.stringify(options) : ""

  useEffect(() => {
    if (!path) {
      setResult({ data: undefined, loading: false, error: null })
      return
    }
    let active = true
    let unsubscribe: (() => Promise<void>) | undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    let failures = 0
    let generation = 0
    setResult((previous) => ({ ...previous, loading: true, error: null }))

    // A failed load or a dropped feed is retried with growing gaps (1s, 2s, 4s ... 30s) for as long as the page is open.
    // What is already on screen stays there; the error shows only after a few failures in a row with nothing to show.
    const start = () => {
      const mine = ++generation
      const fail = (error: unknown) => {
        if (!active || mine !== generation) return
        failures += 1
        const err = error instanceof Error ? error : new Error(String(error))
        setResult((previous) => ({
          ...previous,
          loading: previous.data === undefined && failures < SHOW_ERROR_AFTER,
          error: previous.data === undefined && failures >= SHOW_ERROR_AFTER ? err : null,
        }))
        const stop = unsubscribe
        unsubscribe = undefined
        void stop?.().catch(() => {})
        clearTimeout(timer)
        timer = setTimeout(start, Math.min(30000, 1000 * 2 ** Math.min(failures - 1, 5)))
      }
      boot()
        .then((sdk) =>
          sdk.subscribe(path, {
            ...(optionsKey ? JSON.parse(optionsKey) : {}),
            onData: (data: T) => {
              if (!active || mine !== generation) return
              failures = 0
              setResult({ data, loading: false, error: null })
            },
            onError: fail,
          })
        )
        .then((stop) => {
          if (active && mine === generation) unsubscribe = stop
          else void stop()
        })
        .catch(fail)
    }

    // Coming back online or to the tab retries at once when the last try failed.
    const retryNow = () => {
      if (failures > 0 && active) {
        clearTimeout(timer)
        start()
      }
    }
    start()
    window.addEventListener("online", retryNow)
    document.addEventListener("visibilitychange", retryNow)
    return () => {
      active = false
      clearTimeout(timer)
      window.removeEventListener("online", retryNow)
      document.removeEventListener("visibilitychange", retryNow)
      void unsubscribe?.()
    }
  }, [path, optionsKey])

  return result
}

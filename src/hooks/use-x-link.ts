import { useCallback, useEffect, useState } from "react"

import { useUser } from "@/hooks/use-user"
import { boot, signIn } from "@/lib/bounded"

type XLink = { handle: string; imageUrl?: string | null } | null

let finishing: Promise<unknown> | null = null

/**
 * The signed-in person's linked X account. Finishes a return from X's consent screen,
 * then saves the verified handle and wallet where bots can look a caller up.
 */
export function useXLink() {
  const { user, loading: userLoading } = useUser()
  const [x, setX] = useState<XLink>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const refresh = useCallback(async () => {
    const sdk = await boot()
    const connections = await sdk.getConnections()
    const link = connections.x ? { handle: connections.x.handle.toLowerCase(), imageUrl: connections.x.imageUrl } : null
    setX(link)
    return link
  }, [])

  useEffect(() => {
    if (userLoading) return
    if (!user) {
      setX(null)
      setLoading(false)
      return
    }
    let active = true
    setLoading(true)
    ;(async () => {
      const sdk = await boot()
      try {
        finishing ??= sdk.completeConnection()
        await finishing
      } catch (e) {
        const code = (e as { code?: string } | null)?.code
        if (active && code !== "cancelled") {
          setError(code === "x_account_linked_elsewhere" && e instanceof Error ? e.message : "Connecting X did not finish. Try again.")
        }
      }
      try {
        const link = await refresh()
        if (link && user.address) {
          await sdk.setMany([
            { path: `profiles/${user.id}`, document: { xHandle: link.handle, wallet: user.address, updatedAt: sdk.serverTimestamp() } },
            { path: `handles/${link.handle}`, document: { userId: user.id, wallet: user.address, linkedAt: sdk.serverTimestamp() } },
          ])
          if (active) setSaved(true)
        }
      } catch {
        if (active) setError((previous) => previous ?? "Your X account could not be read. Reload and try again.")
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [user, userLoading, refresh])

  const connect = useCallback(async () => {
    setError(null)
    try {
      await startConnectX(!!user)
    } catch (e) {
      if (!(e instanceof Error && e.message === "cancelled")) setError("Connecting X did not start. Try again.")
    }
  }, [user])

  return { user, x, saved, loading: loading || userLoading, error, connect }
}

/**
 * The one button's whole job: sign the visitor in when they are not, then leave for X's consent screen.
 * Someone whose account already has X connected is only signed in. Rejects with Error("cancelled") when they back out.
 */
export async function startConnectX(signedIn: boolean): Promise<void> {
  if (!signedIn) await signIn({ title: "Connect X", subtitle: "Sign in first. X then asks you to confirm, and you are done." })
  const sdk = await boot()
  const connections = await sdk.getConnections().catch(() => null)
  if (connections?.x) return
  await sdk.connect("x")
}

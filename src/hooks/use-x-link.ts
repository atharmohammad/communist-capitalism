import { useCallback, useEffect, useState } from "react"

import { useUser } from "@/hooks/use-user"
import { boot, signIn } from "@/lib/bounded"

type XLink = { handle: string; id?: string | null; imageUrl?: string | null } | null

let finishing: Promise<unknown> | null = null

/**
 * The signed-in person's linked X account. Finishes a return from X's consent screen,
 * then saves the verified handle and wallet: that is the claim. The rules refuse a handle X did not confirm for
 * this person, so nobody can claim a handle they do not own. Whatever the handle earned before is theirs from then on.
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
    const link = connections.x ? { handle: connections.x.handle.toLowerCase(), id: connections.x.id ? String(connections.x.id) : null, imageUrl: connections.x.imageUrl } : null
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
        let link = await refresh()
        // The bot's own X account is never a caller. A link to it is undone on the spot, in the X connection and in the records.
        const own = await botHandle(sdk)
        if (link && own && link.handle === own) {
          await unlink(sdk, user.id, link.handle)
          link = null
          if (active) {
            setX(null)
            setError(`That was @${own}, the bot's own account, so it was not connected. Switch to your own account on X, then press Connect X again.`)
          }
        }
        if (link && user.address) {
          await sdk.setMany([
            { path: `profiles/${user.id}`, document: { xHandle: link.handle, wallet: user.address, updatedAt: sdk.serverTimestamp() } },
            { path: `handles/${link.handle}`, document: { userId: user.id, wallet: user.address, xId: link.id ?? null, imageUrl: link.imageUrl ?? null, linkedAt: sdk.serverTimestamp() } },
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

  /** Undo the link: the X connection itself, and the handle and wallet saved for bots to look up. */
  const disconnect = useCallback(async () => {
    if (!user || !x) return
    setError(null)
    try {
      await unlink(await boot(), user.id, x.handle)
      setX(null)
      setSaved(false)
    } catch {
      setError("Disconnecting did not finish. Try again.")
    }
  }, [user, x])

  return { user, x, saved, loading: loading || userLoading, error, connect, disconnect }
}

const OFFICIAL_BOT = "bots/official"

async function botHandle(sdk: Awaited<ReturnType<typeof boot>>): Promise<string | null> {
  const bot = (await sdk.get(OFFICIAL_BOT).catch(() => null)) as { xHandle?: string } | null
  return bot?.xHandle ? String(bot.xHandle).toLowerCase() : null
}

/** The saved records go first, while the person still owns them; then the X connection itself. */
async function unlink(sdk: Awaited<ReturnType<typeof boot>>, userId: string | undefined, handle: string): Promise<void> {
  const saved = (await sdk.get(`handles/${handle}`).catch(() => null)) as { userId?: string } | null
  if (userId && saved?.userId === userId) await sdk.set(`handles/${handle}`, null).catch(() => null)
  if (userId) await sdk.set(`profiles/${userId}`, null).catch(() => null)
  await sdk.disconnect("x")
}

/**
 * The one button's whole job: sign the visitor in with Google when they are not, then leave for X's consent screen.
 * Someone whose account already has X connected is only signed in. Rejects with Error("cancelled") when they back out.
 */
export async function startConnectX(signedIn: boolean): Promise<void> {
  if (!signedIn) await signIn({ title: "Join the party", subtitle: "Optional: this claims your share. Sign in with Google, then connect X. X asks you to confirm, and you are done." })
  const sdk = await boot()
  const connections = await sdk.getConnections().catch(() => null)
  if (connections?.x) return
  await sdk.connect("x")
}

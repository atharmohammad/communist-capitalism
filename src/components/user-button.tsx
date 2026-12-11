import { useEffect } from "react"
import { toast } from "sonner"

import { WalletPanel } from "@/components/wallet-panel"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useUser } from "@/hooks/use-user"
import { startConnectX } from "@/hooks/use-x-link"

/** "Connect X" when signed out; the wallet balance and picture, which open the person's panel, when signed in. */
export function UserButton() {
  const { user, loading, signInError } = useUser()

  // A sign-in that returned to this page and failed lands here, not in a rejected signIn().
  useEffect(() => {
    if (signInError) toast.error("Sign-in did not finish. Try again.")
  }, [signInError])

  if (loading) return <Skeleton className="size-9 rounded-full" />

  // Signed out, the header offers the same one action as the home page: Connect X signs a visitor in on the way.
  if (!user) {
    const start = () =>
      startConnectX(false).catch((error: unknown) => {
        if (error instanceof Error && error.message === "cancelled") return
        toast.error("Sign-in did not finish. Try again.")
      })
    return <Button onClick={start}>Connect X</Button>
  }

  return <WalletPanel />
}

import { useEffect } from "react"
import { toast } from "sonner"

import { WalletPanel } from "@/components/wallet-panel"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useUser } from "@/hooks/use-user"
import { startConnectX } from "@/hooks/use-x-link"

/** "Join the party" when signed out; the wallet balance and picture, which open the person's panel, when signed in. */
export function UserButton() {
  const { user, loading, signInError } = useUser()

  // A sign-in that returned to this page and failed lands here, not in a rejected signIn().
  useEffect(() => {
    if (signInError) toast.error("Sign-in did not finish. Try again.")
  }, [signInError])

  if (loading) return <Skeleton className="h-10 w-28" />

  // Signed out, the header offers one action: Join the party signs a visitor in with Google, then connects X.
  if (!user) {
    const start = () =>
      startConnectX(false).catch((error: unknown) => {
        if (error instanceof Error && error.message === "cancelled") return
        toast.error("Sign-in did not finish. Try again.")
      })
    return (
      <Button onClick={start} className="h-10 border-2 border-foreground px-3 pt-0.5 font-heading text-[0.9375rem] tracking-wide uppercase sm:px-4 sm:text-base">
        Join the party
      </Button>
    )
  }

  return <WalletPanel />
}

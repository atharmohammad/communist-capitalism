import { useEffect } from "react"
import { toast } from "sonner"

import { WalletPanel } from "@/components/wallet-panel"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useUser } from "@/hooks/use-user"
import { openJoin } from "@/components/join-card"
import { useXLink } from "@/hooks/use-x-link"

/**
 * Signed out: "Join the party". Signed in with no X connected: "Connect X". Both done: the person's @handle and share, which open their panel.
 * Both buttons open the same card (openJoin), which moves from Google to X on its own.
 */
export function UserButton() {
  const { user, loading, signInError } = useUser()
  const link = useXLink()

  // A sign-in that returned to this page and failed lands here, not in a rejected signIn().
  useEffect(() => {
    if (signInError) toast.error("Sign-in did not finish. Try again.")
  }, [signInError])

  if (loading || (user && link.loading)) return <Skeleton className="h-10 w-28" />

  const button = "h-10 rounded-none border-2 border-foreground px-3 pt-0.5 font-heading text-[0.8125rem] tracking-[0.08em] uppercase shadow-[3px_3px_0_var(--w)] sm:px-4 sm:text-[0.9375rem]"
  if (!user) {
    return (
      <Button onClick={openJoin} className={button}>
        Join the party
      </Button>
    )
  }
  if (!link.x) {
    return (
      <Button onClick={openJoin} className={button}>
        Connect X
      </Button>
    )
  }
  return <WalletPanel />
}

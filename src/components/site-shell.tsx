import type { ReactNode } from "react"
import { Link, NavLink } from "react-router"

import { UserButton } from "@/components/user-button"
import { useLive } from "@/hooks/use-live"
import { CREATE_OPEN } from "@/lib/create-open"
import { OFFICIAL, type Bot } from "@/lib/data"
import { PLATFORM, PLATFORM_URL } from "@/lib/mode"
import { cn } from "@/lib/utils"

const CREATE_LABEL = CREATE_OPEN ? "Create a bot" : "Create a bot (soon)"

// A bot's own site has two places of its own; calling and creating happen on Shill Me.
const links = PLATFORM
  ? [
      { to: "/bot", label: "Fund manager" },
      { to: "/callers", label: "Callers" },
      { to: "/create", label: CREATE_LABEL },
    ]
  : [
      { to: "/", label: "Record" },
      { to: "/callers", label: "Callers" },
      { to: PLATFORM_URL, label: "Connect X" },
      { to: PLATFORM_URL + "/create", label: CREATE_LABEL },
    ]

function NavItem({ link, className }: { link: { to: string; label: string }; className: (active: boolean) => string }) {
  if (link.to.startsWith("http")) {
    return (
      <a href={link.to} className={className(false)}>
        {link.label}
      </a>
    )
  }
  return (
    <NavLink to={link.to} end={link.to === "/"} className={({ isActive }) => className(isActive)}>
      {link.label}
    </NavLink>
  )
}

function Wordmark() {
  const bot = useLive<Bot>(PLATFORM ? null : `bots/${OFFICIAL}`)
  return <>{PLATFORM ? "Shill Me" : bot.data?.name || "Bot"}</>
}

/** The site frame: wordmark, the main places, the account button, and a plain footer. */
export function SiteShell({ children, width = "default" }: { children: ReactNode; width?: "default" | "narrow" }) {
  const column = cn("mx-auto w-full px-4 sm:px-6", width === "narrow" ? "max-w-2xl" : "max-w-4xl")
  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-40 border-b bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className={cn(column, "flex h-14 items-center justify-between gap-3")}>
          <Link to="/" className="flex items-center gap-2 font-heading text-2xl leading-none">
            {PLATFORM ? <img src="/favicon.svg" alt="" className="size-7" /> : null}
            <Wordmark />
          </Link>
          <div className="flex items-center gap-1">
            <nav className="hidden items-center gap-1 sm:flex" aria-label="Main">
              {links.map((link) => (
                <NavItem
                  key={link.to}
                  link={link}
                  className={(active) =>
                    cn("rounded-md px-2.5 py-1.5 text-sm text-muted-foreground hover:text-foreground", active && "bg-accent text-foreground")
                  }
                />
              ))}
            </nav>
            {PLATFORM ? (
              <div className="ml-2">
                <UserButton />
              </div>
            ) : null}
          </div>
        </div>
        <nav className={cn(column, "no-scrollbar flex gap-1 overflow-x-auto pb-2 sm:hidden")} aria-label="Main">
          {links.map((link) => (
            <NavItem
              key={link.to}
              link={link}
              className={(active) => cn("shrink-0 rounded-md px-2.5 py-2 text-sm text-muted-foreground", active && "bg-accent text-foreground")}
            />
          ))}
        </nav>
      </header>
      <main className={cn(column, "flex-1 py-8 sm:py-12")}>{children}</main>
      <footer className="perforated">
        <div className={cn(column, "space-y-1 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-sm text-muted-foreground")}>
          <p>A bot can lose its fund. A call is not advice, and nothing here promises a return.</p>
          <p>Each creator owns their bot and its fund. Shill Me holds no one's money.</p>
          {PLATFORM ? null : (
            <p>
              This bot runs on{" "}
              <a href={PLATFORM_URL} className="underline underline-offset-4">
                Shill Me
              </a>
              . Sign in with Google there, then connect X, to be paid for a call.
            </p>
          )}
        </div>
      </footer>
    </div>
  )
}

export function PageTitle({ title, lead }: { title: string; lead?: ReactNode }) {
  return (
    <div className="mb-8">
      <h1 className="text-4xl leading-[1.05] sm:text-5xl">{title}</h1>
      {lead ? <p className="mt-3 max-w-prose text-lg leading-relaxed text-muted-foreground">{lead}</p> : null}
    </div>
  )
}

export function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-10">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-2xl">{title}</h2>
        {aside ? <div className="text-sm text-muted-foreground">{aside}</div> : null}
      </div>
      {children}
    </section>
  )
}

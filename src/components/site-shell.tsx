import type { ReactNode } from "react"
import { Link, NavLink } from "react-router"

import { JoinCard } from "@/components/join-card"
import { UserButton } from "@/components/user-button"
import { APP_NAME, BOT_HANDLE } from "@/lib/data"
import { cn } from "@/lib/utils"

// One shared fund and one bot: the fund manager's record, who owns the pot, and the bot's account on X.
const links = [
  { to: "/bot", label: "Fund manager" },
  { to: "/callers", label: "Comrades" },
  { to: `https://x.com/${BOT_HANDLE}`, label: `@${BOT_HANDLE} on X`, short: `@${BOT_HANDLE}` },
]

function NavItem({ link, className, short }: { link: { to: string; label: string; short?: string }; className: (active: boolean) => string; short?: boolean }) {
  if (link.to.startsWith("http")) {
    return (
      <a href={link.to} target="_blank" rel="noreferrer" aria-label={link.label} className={className(false)}>
        {short && link.short ? link.short : link.label}
      </a>
    )
  }
  return (
    <NavLink to={link.to} end={link.to === "/"} className={({ isActive }) => className(isActive)}>
      {link.label}
    </NavLink>
  )
}

/** The site frame: the logo, the main places, the red Join the party button, and a plain footer. */
export function SiteShell({ children, width = "default" }: { children: ReactNode; width?: "default" | "narrow" }) {
  const wide = "mx-auto w-full max-w-[82rem] px-4 sm:px-8"
  const column = cn("mx-auto w-full px-4 sm:px-8", width === "narrow" ? "max-w-2xl" : "max-w-[82rem]")
  const item = (active: boolean) => cn("px-2.5 pt-1.5 pb-1 text-sm font-bold whitespace-nowrap uppercase hover:text-primary", active && "bg-foreground text-background hover:text-background")
  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-40 border-b-2 border-foreground bg-background pt-[env(safe-area-inset-top)]">
        <div className={cn(wide, "flex h-14 items-center justify-between gap-3")}>
          <Link to="/" className="flex min-w-0 items-center gap-2.5 font-heading text-[1.0625rem] leading-none tracking-wide uppercase sm:text-2xl">
            <img src="/logo.png" alt="" width={36} height={36} className="size-8 shrink-0 rounded-full object-cover sm:size-9" />
            <span className="truncate pt-0.5">{APP_NAME}</span>
          </Link>
          <div className="flex items-center gap-1">
            <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
              {links.map((link) => (
                <NavItem key={link.to} link={link} className={item} />
              ))}
            </nav>
            <div className="ml-2 shrink-0">
              <UserButton />
              <JoinCard />
            </div>
          </div>
        </div>
        <nav className={cn(wide, "flex justify-between gap-0.5 border-t-2 border-foreground py-1.5 md:hidden")} aria-label="Main">
          {links.map((link) => (
            <NavItem key={link.to} link={link} short className={(active) => cn(item(active), "min-w-0 truncate px-1.5 text-[0.8125rem] max-[379px]:px-1 max-[379px]:text-xs min-[430px]:px-2.5 min-[430px]:text-sm")} />
          ))}
        </nav>
      </header>
      <main className={cn(column, "flex-1 py-6 sm:py-8")}>{children}</main>
      <footer className="border-t-2 border-foreground">
        <div className={cn(column, "space-y-1 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-sm text-muted-foreground")}>
          <p>The fund is real money and it can be lost. A call is not advice, and nothing here promises a return.</p>
          <p>Calling is free: nobody but the creator puts money in. No caller is paid before the fund reaches $100,000, and a share is worth nothing if it never does.</p>
        </div>
      </footer>
    </div>
  )
}

export function PageTitle({ title, lead }: { title: string; lead?: ReactNode }) {
  return (
    <div className="mb-8">
      <h1 className="text-5xl leading-[0.95] sm:text-7xl">{title}</h1>
      {lead ? <p className="mt-3 max-w-prose text-lg leading-relaxed">{lead}</p> : null}
    </div>
  )
}

export function Section({ title, aside, children, id }: { title: string; aside?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="mt-12 scroll-mt-28 md:scroll-mt-20">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 className="text-4xl leading-none sm:text-5xl">{title}</h2>
        {aside ? <div className="text-sm font-bold uppercase">{aside}</div> : null}
      </div>
      {children}
    </section>
  )
}

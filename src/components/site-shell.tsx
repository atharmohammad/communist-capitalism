import type { ReactNode } from "react"
import { Link, NavLink } from "react-router"

import { Emblem } from "@/components/emblem"
import { Facts } from "@/components/facts"
import { JoinCard } from "@/components/join-card"
import { UserButton } from "@/components/user-button"
import { APP_NAME, BOT_HANDLE } from "@/lib/data"

/** The places: the fund manager's record, who owns the pot, and the bot's account on X. */
export function Places() {
  return (
    <nav className="navs" aria-label="Main">
      <NavLink to="/bot">Fund manager</NavLink>
      <NavLink to="/callers">Comrades</NavLink>
      <a href={`https://x.com/${BOT_HANDLE}`} target="_blank" rel="noreferrer" aria-label={`@${BOT_HANDLE} on X`}>@{BOT_HANDLE}</a>
    </nav>
  )
}

/** Both risk lines, then the reference's closing line. */
export function Foot() {
  return (
    <footer className="foot">
      <div className="risk">
        <p>The fund is real money and it can be lost. A call is not advice, and nothing here promises a return.</p>
        <p>Calling is free: nobody but the creator puts money in. No caller is paid before the fund reaches $100,000, and a share is worth nothing if it never does.</p>
      </div>
      <div className="line">
        <span>{APP_NAME}</span>
        <span>Capitalism, but the pot is everyone's.</span>
        <a href={`https://x.com/${BOT_HANDLE}`} target="_blank" rel="noreferrer">@{BOT_HANDLE} on X</a>
      </div>
    </footer>
  )
}

/**
 * The frame of every page but the home page: the film's strip as a top bar (emblem, name, the places, the join button, and the pot, goal, cost and calls under them),
 * one column, and the footer. The home page builds its own top from the film (pages/home.tsx).
 */
export function SiteShell({ children, width = "default" }: { children: ReactNode; width?: "default" | "narrow" }) {
  return (
    <div className="nr flex min-h-svh flex-col">
      <header className="bar">
        <Link className="brand ru" to="/" aria-label={APP_NAME}>
          <Emblem />
          <span>{APP_NAME}</span>
        </Link>
        <Places />
        <div className="me">
          <UserButton />
        </div>
        <Facts className="row" />
      </header>
      <main className={"page flex-1" + (width === "narrow" ? " thin" : "")}>
        <div className="wrap">{children}</div>
      </main>
      <Foot />
      <JoinCard />
    </div>
  )
}

export function PageTitle({ kick, title, lead }: { kick?: string; title: string; lead?: ReactNode }) {
  return (
    <div>
      {kick ? <div className="kick">{kick}</div> : null}
      <h1>{title}</h1>
      {lead ? <p className="lede">{lead}</p> : null}
    </div>
  )
}

export function Section({ kick, title, aside, children, id }: { kick?: string; title: string; aside?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="scroll-mt-28">
      <div className="sech">
        <div>
          {kick ? <div className="kick">{kick}</div> : null}
          <h2 className="h">{title}</h2>
        </div>
        {aside ? <div className="aside">{aside}</div> : null}
      </div>
      {children}
    </section>
  )
}

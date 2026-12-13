import { Link } from "react-router"

import { SiteShell } from "@/components/site-shell"

export function NotFound() {
  return (
    <SiteShell width="narrow">
      <div className="kick">Reel missing.</div>
      <h1>This page does not exist</h1>
      <p className="lede">The projectionist looked everywhere.</p>
      <div className="chips">
        <Link to="/" className="chip">Go home</Link>
      </div>
    </SiteShell>
  )
}

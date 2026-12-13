import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { BrowserRouter } from "react-router"

import "@fontsource/russo-one/latin-400.css"
import "@fontsource/special-elite/400.css"
import "@fontsource/pt-serif/latin-400.css"
import "@fontsource/pt-serif/latin-400-italic.css"
import "@fontsource/pt-serif/latin-700.css"
import "./index.css"
import { App } from "./App"
import { boot } from "./lib/bounded"

// A release replaces the page's files. A tab that loaded the old page can then fail to load a piece of it:
// reload once to pick up the new page instead of showing empty sections.
window.addEventListener("vite:preloadError", () => {
  const last = Number(sessionStorage.getItem("pot.reloadedAt") || 0)
  if (Date.now() - last > 30000) {
    sessionStorage.setItem("pot.reloadedAt", String(Date.now()))
    location.reload()
  }
})

function render() {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </StrictMode>
  )
}

// The blank starter has no auth hook. Boot returns explicitly so completion
// never depends on which page/component the app happens to render.
const query = new URLSearchParams(location.search)
if ((query.get("code") || query.get("error")) && query.get("state")) {
  boot().then(render).catch((error: unknown) => {
    document.getElementById("root")!.textContent = error instanceof Error ? error.message : "Sign-in failed. Reload to retry."
  })
} else {
  // Start loading the data client now, while React renders, instead of when the first section asks for it.
  void boot().catch(() => {})
  render()
}

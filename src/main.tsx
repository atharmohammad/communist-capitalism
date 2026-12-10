import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { BrowserRouter } from "react-router"

import "@fontsource/instrument-serif/400.css"
import "@fontsource/instrument-serif/400-italic.css"
import "./index.css"
import { App } from "./App"
import { boot } from "./lib/bounded"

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
  render()
}

import path from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

export default defineConfig({
  // Builds print warnings and errors only, not every emitted asset.
  logLevel: "warn",
  plugins: [react(), tailwindcss()],
  // The Bounded client pulls in libraries that expect Node's `global` and `buffer`.
  define: { global: "globalThis" },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
      buffer: "buffer/",
    },
  },
  // Preloading the SDK chunks from index.html was tried (2026-12-11): data came a little sooner but the first paint
  // came about a second later on a slow connection, so the SDK stays a plain lazy import, started before render.
  build: {
    // The Bounded SDK is one lazily loaded chunk of about 900 kB; that size is expected.
    chunkSizeWarningLimit: 1500,
  },
})

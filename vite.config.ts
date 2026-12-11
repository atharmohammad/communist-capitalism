import path from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, type Plugin } from "vite"

/**
 * The SDK is loaded with a dynamic import, so by default the browser only starts downloading it after the main
 * script has run. Preloading its chunks from the page itself downloads them alongside the main script, which brings
 * the first data on screen sooner (most visible on a phone connection).
 */
function preloadSdk(): Plugin {
  return {
    name: "preload-sdk",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(_html, ctx) {
        const bundle = ctx.bundle
        if (!bundle) return
        const chunks = Object.values(bundle).filter((c) => c.type === "chunk")
        const byFile = new Map(chunks.map((c) => [c.fileName, c]))
        const files = new Set<string>()
        const add = (file: string) => {
          const chunk = byFile.get(file)
          if (!chunk || chunk.isEntry || files.has(file)) return
          files.add(file)
          chunk.imports.forEach(add)
        }
        // Only the chunk the app imports the SDK from, and what that chunk imports statically; its own lazy parts stay lazy.
        for (const entry of chunks.filter((c) => c.isEntry)) {
          for (const file of entry.dynamicImports) {
            if (byFile.get(file)?.moduleIds.some((id) => id.includes("/@bounded-sh/client/"))) add(file)
          }
        }
        return [...files].map((file) => ({ tag: "link", attrs: { rel: "modulepreload", crossorigin: true, href: "/" + file }, injectTo: "head" as const }))
      },
    },
  }
}

export default defineConfig({
  // Builds print warnings and errors only, not every emitted asset.
  logLevel: "warn",
  plugins: [react(), tailwindcss(), preloadSdk()],
  // The Bounded client pulls in libraries that expect Node's `global` and `buffer`.
  define: { global: "globalThis" },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
      buffer: "buffer/",
    },
  },
  build: {
    // The Bounded SDK is one lazily loaded chunk of about 900 kB; that size is expected.
    chunkSizeWarningLimit: 1500,
  },
})

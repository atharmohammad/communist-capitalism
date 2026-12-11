# Communist Capitalism

One shared fund and its fund manager, steered by calls on X: $100 to $100,000, together. A React app on OpenApps, started from the OpenApps starter. It was called Shill Me until 2026-12-11.
`OPENAPPS.md` says how it works; `docs/` holds the brief; `functions/` holds the backend code; `policy-tests/` holds rule tests.
Install with `npm ci --legacy-peer-deps` if plain `npm ci` stops on a peer conflict.
The app's agent and its creator shape it together; releases reach the live app through governance.

## What is here

- `src/pages/home.tsx` is the starter page.
  Replace it with the app, and add pages as routes in `src/App.tsx`.
- `src/components/ui/` holds ready shadcn/ui components (Button, Card, Field, Input, Dialog, Sheet, DropdownMenu, Tabs, Empty, Skeleton, Toaster and more).
  More: `npx shadcn@latest add <name>`.
- `src/components/app-shell.tsx`, `user-button.tsx` and `error-boundary.tsx` are the app frame, the sign-in button with its account menu, and the crash screen.
- `src/lib/bounded.ts` is the OpenApps client, already set up.
  It loads the SDK only when something first uses it.
- `src/hooks/use-user.ts` and `src/hooks/use-live.ts` give components the signed-in user and live data.
- `src/index.css` holds the design tokens, and `DESIGN.md` describes the design system they come from.
- `policy.json` declares the app's data, rules and boundaries.
  `openapps.json` configures deploys.
- `OPENAPPS.md` is the app's manual for its agent and its creator: what the app is for, how work is split between the app and its agent, and the working agreement.
  The agent reads it from the latest published release at the start of every run, so keep it current.

## Using OpenApps from components

```tsx
import { toast } from "sonner"
import { useUser } from "@/hooks/use-user"
import { useLive } from "@/hooks/use-live"
import { boot, refusalMessage } from "@/lib/bounded"

const { user, loading } = useUser()
const { data: notes } = useLive<Note[]>(user ? `notes/${user.id}/items` : null, { sort: { createdAt: -1 } })

async function save(text: string) {
  const { set, serverTimestamp } = await boot()
  try {
    await set(`notes/${user!.id}/items/${crypto.randomUUID()}`, { text, createdAt: serverTimestamp() })
  } catch (error) {
    toast.error(refusalMessage(error))
  }
}
```

`REPLACE_WITH_MAIN_APP_ID` in the `bounded-app-id` meta tag in `index.html` is bound to the app's main app id when the app is created; a release build sets `VITE_APP_ID` to the main id as well and refuses a bundle that still carries the placeholder.
A preview build uses its own id: `VITE_APP_ID=<previewAppId> npm run build`.

## Starter map

Read this instead of opening the starter's source to learn it; open a file only to change it.
Stack: React 19, react-router (import from `react-router`), Vite, Tailwind 4, shadcn/ui on `radix-ui`, lucide-react icons, sonner toasts, TypeScript; `@/` is `src/`.
Scripts: `npm run typecheck` (tsc -b), `npm run build` (typecheck, then `dist/`), `npm run dev`.
`openapps.json` points at `policy.json`; leave it.

Files you change:

- `policy.json`: keep the top-level `oapp`, `boundaries`, `auth`, `constants` and `build` blocks.
  Set `AGENT_ADDRESS` to the agent's address and `AGENT_ADDRESS_BOUND` to true.
  Replace the example collection `userData/$ownerId/items/$itemId`.
  Field names `id`, `pathId`, `absolutePath`, `relativePath` and every `_*` name are reserved: the path key is the document's id, and every document a read returns already carries `id`.
- `src/pages/home.tsx`: the placeholder page; replace it with the app.
- `src/App.tsx`: `<ErrorBoundary><TooltipProvider><Routes>` with `/` (Home) and `*` (NotFound), plus `<Toaster />`; add pages as `<Route>`s; Toaster and TooltipProvider are already mounted.
- `src/index.css`: the tokens, in `:root` and `@media (prefers-color-scheme: dark) { :root { ... } }` (no `.dark` class): `--radius`, `--background`/`--foreground`, `--card`, `--popover`, `--primary`, `--secondary`, `--muted`, `--accent` (each with `-foreground`), `--destructive`, `--success`, `--warning`, `--border`, `--input`, `--ring`, `--chart-1..5`, all oklch.
  `@theme inline` sets `--font-sans`, `--font-heading` (the sans face), `--font-mono`, maps every token to `--color-*`, and derives the radius scale from `--radius`.
  Change values; keep the names.
- `src/main.tsx`: StrictMode, BrowserRouter, App, and an OAuth-return block that runs before render; add font imports above `import "./index.css"` and keep the rest.
- `index.html`: the robots `noindex` meta, the `bounded-app-id` meta (`REPLACE_WITH_MAIN_APP_ID`, never edit), two `theme-color` metas (light and dark), the `/favicon.svg` icon and the `<title>`.
- `DESIGN.md`: YAML tokens that mirror `index.css`, then prose; its closing "Making it yours" section is the six steps to give the app its own look; record the decisions there.

Use as they are (no need to open):

- `src/lib/bounded.ts`: `boot()` resolves the SDK (`set`, `setMany`, `increment`, `serverTimestamp`, `subscribe`, `logout`, ...); `signIn()` (Google or a Solana wallet, no email code; rejects `Error("cancelled")`), `signInAsGuest()` (needs `auth.anonymous`), `signOut()`, `onUser(cb)`, `lastSignInFailure()`, `refusalMessage(error)`; types `Sdk` and `User`.
  Never edit it and never install `@bounded-sh/client`.
- `src/hooks/use-user.ts`: `useUser()` returns `{ user: { id, address, email, isAnonymous } | null, loading, signInError }`.
- `src/hooks/use-live.ts`: `useLive<T>(path | null, { filter?, sort?, limit? })` returns `{ data, loading, error }`; a collection path gives `T[]` (each with `id`), a document path `T | null`, and a null path waits.
- `src/components/app-shell.tsx`: `<AppShell title actions? width?>` with width `narrow`, `default` (the default) or `wide`; a sticky header whose title links home.
  `user-button.tsx`: `<UserButton />`, no props.
  `error-boundary.tsx`; `src/lib/utils.ts` exports `cn(...)`.
- `src/components/ui/<file>`: button (`variant` default, outline, secondary, ghost, destructive, link; `size` default, xs, sm, lg, icon, icon-xs, icon-sm, icon-lg; `asChild`), badge (`variant` default, secondary, destructive, outline, ghost, link), card (`size` default or sm; CardHeader, CardTitle, CardDescription, CardAction, CardContent, CardFooter), dialog (DialogTrigger, DialogContent with `showCloseButton`, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose), alert-dialog, sheet (SheetContent `side`), field (Field `orientation` vertical, horizontal or responsive; FieldLabel, FieldDescription, FieldError with `errors`, FieldGroup, FieldSet, FieldLegend), input, textarea, label, select, checkbox, radio-group, switch, slider, toggle, toggle-group, tabs (TabsList `variant` default or line), item, empty (EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription, EmptyContent), skeleton, spinner, progress, separator, scroll-area, avatar, tooltip, popover, dropdown-menu, alert (`variant` default or destructive) and sonner (`Toaster`; call `toast()` from `sonner`).

## Run locally

Use Node.js 22.14 or newer.

```sh
npm ci
npm run dev        # http://localhost:5173
npm run typecheck
npm run build      # typecheck, then the deployable site in dist/
```

Fonts, images and icons are bundled with the app; do not load them from a CDN.
Remove the `robots` `noindex` tag in `index.html` when the app should appear in search results.

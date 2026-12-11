// The Bounded client, set up for this app.
// Ordinary starter loads do not initialize auth; OAuth returns boot explicitly.
// Components use it through the hooks in src/hooks (useUser, useLive);
// anything else comes from `const sdk = await boot()`.
import { Buffer } from "buffer"
import type { User } from "@bounded-sh/client"

// Must be assigned before any @bounded-sh/client module evaluates.
Object.assign(globalThis, { Buffer })

// index.html binds the MAIN app id at creation. A release build can also set
// VITE_APP_ID; a preview build passes its own id to override the committed main id:
//   VITE_APP_ID=<previewAppId> npm run build
const APP_ID = import.meta.env.VITE_APP_ID || document.querySelector<HTMLMetaElement>('meta[name="bounded-app-id"]')?.content || ""

// Staging apps, previews and local dev talk to the staging network; everything else is production.
const STAGING_HOST = /(^|[-.])staging\.|^localhost$|^127\.0\.0\.1$/

// A preview runs on simulated money with no chain. Everywhere else a person's own writes on chain
// (a withdrawal from their wallet) go to Solana mainnet, and the client must be told which network to send on.
const PREVIEW_HOST = /-preview(-staging)?\.openapps\.xyz$|^localhost$|^127\.0\.0\.1$/

export type Sdk = typeof import("@bounded-sh/client")
export type { User }

let client: Promise<Sdk> | undefined

/** Load and initialise the SDK once; every caller gets the same ready client. */
export function boot(): Promise<Sdk> {
  client ??= import("@bounded-sh/client").then(async (sdk) => {
    const config = {
      appId: APP_ID,
      // Visitors can sign in with their own Solana wallet, phones included; policy.json's "auth": { "wallets": true } lets the server accept it.
      walletLogin: true,
      ...(PREVIEW_HOST.test(location.hostname) ? {} : { chain: "solana_mainnet" }),
      ...(STAGING_HOST.test(location.hostname) ? { network: "bounded-staging" as const } : {}),
    }
    await sdk.init(config)
    signInFailure = sdk.getLoginReturnError()
    return sdk
  })
  // A failed load (a network blip, or a release swapping files mid-load) must not stick:
  // forget it so the next caller tries again instead of every section staying empty.
  const attempt = client
  attempt.catch(() => {
    if (client === attempt) client = undefined
  })
  return client
}

let signInFailure: Error | null = null

/** Why a hosted sign-in that returned to this page could not be finished; null until one fails, cleared by the next signIn(). */
export function lastSignInFailure(): Error | null {
  return signInFailure
}

/**
 * Hosted sign-in card (Google and Solana wallets). Resolves with the user; rejects with Error("cancelled"). Google returns through boot().
 * Email-code sign-in is left out on purpose: a code can be typed into a look-alike site. Do not add "email" here.
 */
export async function signIn(card?: { title?: string; subtitle?: string }): Promise<User> {
  signInFailure = null
  return (await boot()).openBoundedWidget({ methods: ["google"], ...card })
}

/** One-tap guest account. The policy must carry "auth": { "anonymous": true }. */
export async function signInAsGuest(): Promise<User | null> {
  return (await boot()).signInAnonymously()
}

export async function signOut(): Promise<void> {
  return (await boot()).logout()
}

/** Calls back with the user, or null, now and on every change. Resolves to an unsubscribe function. */
export async function onUser(callback: (user: User | null) => void): Promise<() => void> {
  return (await boot()).onAuthStateChanged(callback)
}

/** The message to show when a write is refused: the policy's own words when it gave some. */
export function refusalMessage(error: unknown): string {
  const decline = (error as { decline?: { message?: string } } | null)?.decline
  if (decline?.message) return decline.message
  return error instanceof Error && error.message ? error.message : "That did not save. Try again."
}

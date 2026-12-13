// This source builds one site: Communist Capitalism, the shared fund and its fund manager.
// (The create-a-bot template that built a second kind of site from it is parked: see docs/build-spec.md.)
export const PLATFORM = true

/** The site's own address: what a shared call links to. The address still carries the app's first name. */
export const PLATFORM_URL = "https://communistcapitalism.openapps.xyz"

/**
 * The address this visitor is on, for links that leave the site (a shared call). The site answers on more than one
 * address (its openapps.xyz one and communistcapitalism.fun): a link carries the one the person is using.
 * A preview or a local build is not an address to share, so those fall back to the main one.
 */
export function siteUrl(): string {
  const host = typeof location === "undefined" ? "" : location.hostname
  if (!host || /-preview(-staging)?\.openapps\.xyz$|^localhost$|^127\.0\.0\.1$/.test(host)) return PLATFORM_URL
  return location.origin
}

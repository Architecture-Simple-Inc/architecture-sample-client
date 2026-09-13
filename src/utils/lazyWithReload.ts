import { lazy, type ComponentType } from "react";

/**
 * When this tab last reloaded itself because a chunk had gone missing, and how
 * long it waits before being willing to do it again.
 *
 * Session-scoped rather than local: the staleness being recovered from belongs
 * to this tab's page load, and a new tab starts from the current build anyway.
 */
const RELOADED_AT_KEY = "chunk-reload-at";
const RELOAD_COOLDOWN_MS = 10_000;

/** sessionStorage throws in a private window with site data blocked. */
function lastReloadAt(): number {
  try {
    return Number(sessionStorage.getItem(RELOADED_AT_KEY) ?? 0);
  } catch {
    return 0;
  }
}

function markReloaded(): void {
  try {
    sessionStorage.setItem(RELOADED_AT_KEY, String(Date.now()));
  } catch {
    // Nothing to do — the cooldown below just falls back to reloading once
    // per page load, which is still bounded.
  }
}

/**
 * `React.lazy`, but a chunk that fails to download reloads the page instead of
 * crashing the route.
 *
 * Asset filenames carry a content hash, so a deploy replaces every chunk it
 * changed. A tab left open across one is still running the old entry point and
 * still asking for the old filenames — which are gone. The first lazy route
 * that tab visits then dies with "Failed to fetch dynamically imported
 * module", and nothing the app does can recover it, because the code it needs
 * genuinely is not on the server any more.
 *
 * Reloading is the fix: it fetches the current index.html and, with it, the
 * current hashes. The cooldown is what keeps that from becoming a loop — if
 * the chunk is still missing after a reload the cause is not staleness (a
 * half-finished deploy, an offline device), so the error is allowed through to
 * the error boundary rather than reloading forever.
 */
export function lazyWithReload<
  // `any` deliberately, and only here: it is the constraint React's own `lazy`
  // uses. Narrowing it would stop a component's real prop types surviving the
  // wrapper, so `<Tab project={…} />` would no longer be checked at all — a
  // worse trade than one suppressed rule on one line.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  T extends ComponentType<any>,
>(factory: () => Promise<{ default: T }>) {
  return lazy(async () => {
    try {
      return await factory();
    } catch (error) {
      if (Date.now() - lastReloadAt() > RELOAD_COOLDOWN_MS) {
        markReloaded();
        window.location.reload();
        // Deliberately never settles: the reload is already on its way, and
        // resolving would flash a broken route on the way out.
        return new Promise<{ default: T }>(() => {});
      }
      throw error;
    }
  });
}

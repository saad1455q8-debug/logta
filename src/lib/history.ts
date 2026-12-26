import { localePath, stripLocale } from "./i18n/core";

/**
 * Where the visitor has been in this tab. Older browsers do not say what the previous page was, so each entry of its
 * history carries a number (in history.state, next to what Next.js keeps there) that points into a list of addresses
 * in sessionStorage. Addresses are kept without their language.
 */
type Trail = { urls: string[]; at: number; /** Entries that did not come from the one before, such as an emailed link, and where the browser's own count stood. */ landings: Landing[] };
type Landing = { index: number; offset: number };
type Router = { replace: (path: string) => void; refresh: () => void };

const TRAIL = "logta_trail", REPLACED = "logta_replaced", STALE = "logta_stale", RELOADED = "logta_reloaded", SCROLL = "logta_scroll";
const AUTH_PAGE = /^\/(login|signup|forgot-password|reset-password|auth)(\/|\?|$)/;

// Private browsing may refuse storage. The back button then leads to the page's own fallback.
function store<T>(key: string, value: T) { try { sessionStorage.setItem(key, JSON.stringify(value)); } catch {} }
function load<T>(key: string): T | null { try { return JSON.parse(sessionStorage.getItem(key) ?? "null"); } catch { return null; } }
function take(key: string) {
  const value = load<boolean>(key);
  try { sessionStorage.removeItem(key); } catch {}
  return !!value;
}

const here = () => stripLocale(location.pathname + location.search);
const entry = (): number | undefined => history.state?.logta;
const landingOf = ({ at, landings }: Trail): Landing => landings.findLast(({ index }) => index <= at) ?? { index: 0, offset: 0 };

let started = false;
let popped = false;
let pushed = false;
let listening = false;

/**
 * Whether the visitor pressed "back" before the page was ready: the address is then of one page, and the content of
 * another. Next.js notices it only in browsers that have the Navigation API.
 */
export function leftWhileLoading() {
  if ("navigation" in window && window.navigation) return false;
  // At the very moment the page became ready, Next.js wrote this page's address over that of the one gone back to.
  const noted = load<Trail>(TRAIL)?.urls[entry() ?? -1];
  if (noted && noted !== here()) {
    history.replaceState(history.state, "", localePath(document.documentElement.lang === "en" ? "en" : "ar", noted));
    return true;
  }
  const plain = (path: string) => { const { pathname, searchParams } = new URL(path, location.origin); return `${pathname}?${searchParams}`; };
  const asked = document.body.dataset.path;
  if (!asked || plain(asked) === plain(here())) return take(RELOADED) && false;
  // Once is enough: if the two still differ after loading again, they are only written differently.
  if (take(RELOADED)) return false;
  store(RELOADED, true);
  return true;
}

/** Takes note of the current page. Safe to call more than once. Returns whether the visitor came back to it. */
export function track(): boolean {
  const saved = load<Trail>(TRAIL);
  const url = here();
  let returned = popped, landed = false, added = pushed;
  popped = pushed = false;
  if (!started) {
    started = true;
    const kind = (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type;
    returned = kind === "back_forward" || kind === "reload";
    added = !take(REPLACED) && !returned && saved?.urls[saved.at] !== url;
    // Right after the last entry means that nothing came between, as when an address is typed in.
    landed = added && !document.referrer.startsWith(`${location.origin}/`) && (!saved || history.length !== landingOf(saved).offset + saved.at + 2);
  }

  let trail: Trail;
  const known = entry();
  // A new tab can start with a copy of the list, but not of the history it describes.
  if (!saved || (known === undefined && history.length === 1)) trail = { urls: [url], at: 0, landings: [{ index: 0, offset: history.length - 1 }] };
  else if (known !== undefined && known < saved.urls.length) trail = { ...saved, at: known };
  else if (returned) {
    // An entry that lost its number: the nearest one with this address.
    const near = saved.urls.map((_, index) => index).filter((index) => saved.urls[index] === url).sort((a, b) => Math.abs(a - saved.at) - Math.abs(b - saved.at));
    trail = { ...saved, at: near[0] ?? saved.at };
  } else if (!added) trail = saved;
  else {
    const at = saved.at + 1;
    trail = { ...saved, urls: [...saved.urls.slice(0, at), url], at, landings: [...saved.landings.filter(({ index }) => index < at), ...(landed ? [{ index: at, offset: history.length - 1 - at }] : [])] };
  }
  trail.urls[trail.at] = url;
  store(TRAIL, trail);
  if (known !== trail.at) history.replaceState({ ...history.state, logta: trail.at }, "");
  return returned;
}

/** Newer browsers do tell: the unbroken run of this site's entries around the current one. */
function browserEntries() {
  type Entry = { url: string | null; index: number };
  const { navigation } = window as { navigation?: { entries?: () => Entry[]; currentEntry?: Entry | null } };
  const current = navigation?.currentEntry;
  if (!navigation?.entries || current?.url !== location.href) return null;
  const urls = navigation.entries().map(({ url }) => { const at = new URL(url ?? "/", location.href); return stripLocale(at.pathname + at.search); });
  return { urls, at: current.index };
}

function closest(urls: string[], at: number, first: number) {
  for (let index = at - 1; index >= first; index--) {
    const url = urls[index];
    if (url !== here() && !AUTH_PAGE.test(url)) return { url, steps: index - at };
  }
  return null;
}

/** The closest earlier entry inside the site that is neither this same page again nor a sign-in page. */
function previous(): { url: string; steps: number } | null {
  const own = browserEntries();
  if (own) return closest(own.urls, own.at, 0);
  const saved = load<Trail>(TRAIL);
  if (!saved) return null;
  // The browser may already be ahead of the last note.
  const at = entry() ?? saved.at;
  return closest(saved.urls, at, landingOf({ ...saved, at }).index);
}

/** Back to the page before, as it was left; or to `fallback`, in place of this page, when there is none in the site. */
export function goBack(router: Router, fallback: string) {
  const page = previous();
  if (page) history.go(page.steps);
  else router.replace(fallback);
}

/** Leaves a finished form for `path`, without leaving the form or a second copy of `path` in the history. */
export function returnTo(router: Router, path: string) {
  const page = previous();
  if (page?.url !== path) return router.replace(path);
  window.addEventListener("popstate", () => router.refresh(), { once: true });
  history.go(page.steps);
}

/**
 * Loads a page from scratch in place of the current one, so what was shown to the previous account is dropped on
 * sign-in and sign-out, and "back" never leads to the sign-in page, which would only send the person forward again.
 */
export function fullNavigate(path: string) {
  const page = previous();
  if (page?.url === path) {
    store(STALE, true);
    window.addEventListener("popstate", () => { take(STALE); location.reload(); }, { once: true });
    history.go(page.steps);
  } else replacePage(localePath(document.documentElement.lang === "en" ? "en" : "ar", path));
}

export function replacePage(address: string) {
  store(REPLACED, true);
  location.replace(address);
}

/** Listens to the browser's own back and forward, and returns to the place on the page if the browser could not. */
export function watch() {
  const places = load<Record<number, number>>(SCROLL) ?? {};
  let restoring = false, timer = 0;
  const save = () => store(SCROLL, places);
  const stop = () => { restoring = false; };
  if (!listening) {
    listening = true;
    // The only sign of whether a page was added to the history or took the place of another, as after a redirect.
    const push = history.pushState;
    history.pushState = function (...args) { pushed = true; return push.apply(this, args); };
  }
  const restore = () => {
    const target = places[entry() ?? -1];
    if (!target) return stop();
    restoring = true;
    const until = performance.now() + 5000;
    let settled = 0;
    const step = () => {
      if (!restoring) return;
      // The list may still be on its way, and the page too short to go down.
      const reachable = document.documentElement.scrollHeight - innerHeight >= target - 1;
      if (Math.abs(scrollY - target) < 2) settled++;
      else if (reachable) { settled = 0; scrollTo({ top: target, behavior: "instant" }); }
      if (settled > 20 || performance.now() > until) return stop();
      requestAnimationFrame(step);
    };
    step();
  };
  const onScroll = () => {
    const at = entry();
    // Without a number the page is just changing, and the position belongs to neither.
    if (restoring || at === undefined || load<Trail>(TRAIL)?.urls[at] !== here()) return;
    places[at] = Math.round(scrollY);
    clearTimeout(timer);
    timer = window.setTimeout(save, 150);
  };
  // The browser moves the old page before the new one is drawn. Nothing it does until then is worth keeping.
  const onPop = () => {
    const trail = load<Trail>(TRAIL);
    popped = restoring = true;
    // The same address again: no page is on its way.
    if (trail?.urls[trail.at] === here()) { track(); stop(); }
  };
  const onShow = (event: PageTransitionEvent) => {
    if (!event.persisted) return;
    if (take(STALE)) return location.reload();
    popped = true;
    track();
  };
  const onHash = () => track();
  const byHand = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("popstate", onPop);
  window.addEventListener("pageshow", onShow);
  window.addEventListener("pagehide", save);
  window.addEventListener("hashchange", onHash);
  byHand.forEach((name) => window.addEventListener(name, stop, { passive: true }));
  return {
    /** After each change of page. */
    arrived: () => {
      if (track()) restore();
      else { const at = entry(); if (at !== undefined) for (const key of Object.keys(places)) if (Number(key) >= at) delete places[Number(key)]; }
    },
    end: () => {
      stop();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("pageshow", onShow);
      window.removeEventListener("pagehide", save);
      window.removeEventListener("hashchange", onHash);
      byHand.forEach((name) => window.removeEventListener(name, stop));
    },
  };
}

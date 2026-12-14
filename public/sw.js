/*
 * Rozmarra service worker (hand-written, no build step).
 *
 * Goals: the Add screen opens without network, static assets load fast.
 *   - /_next/static/*, /icons/*, manifest: cache-first (_next/static is content-hashed; /icons is NOT, so bump VERSION when icons change).
 *   - App pages (/add, /history, /insights): network-first; on success the HTML is
 *     kept so the page still opens offline. Never cached when the server redirected
 *     (e.g. to /login), so a signed-out response never replaces a real page.
 *   - /demo: left alone entirely. Never cached, and never answered with a cached
 *     page (offline, that would show the family's real /add to whoever is trying it).
 *   - Everything else (server actions, RSC fetches, auth, Supabase): network only.
 *
 * Privacy: cached pages contain the family's data. The app deletes the page cache
 * on logout (see components/pwa/clear-offline-data.ts).
 *
 * Bump VERSION to drop all old caches on the next visit.
 */
const VERSION = "v8"; // v8: bahi-khata icons (icons are not content-hashed, bump on every icon change)
const STATIC_CACHE = `rz-static-${VERSION}`;
const PAGE_CACHE = `rz-pages-${VERSION}`;
const APP_PAGES = ["/add", "/history", "/insights"];
const STATIC_LIMIT = 300;

const PRECACHE = [
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .catch(() => undefined) // never block installing on an icon fetch
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("rz-") && k !== STATIC_CACHE && k !== PAGE_CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "clear-pages") {
    event.waitUntil(caches.delete(PAGE_CACHE));
  }
});

function isStatic(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.webmanifest"
  );
}

/** Which cached page answers this navigation when offline. "/" redirects to /add. */
function pageKey(url) {
  if (url.pathname === "/") return "/add";
  return APP_PAGES.find((p) => url.pathname === p) ?? null;
}

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  // Oldest first (insertion order); drop the overflow.
  await Promise.all(keys.slice(0, Math.max(0, keys.length - max)).map((k) => cache.delete(k)));
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok && response.type === "basic") {
    const cache = await caches.open(STATIC_CACHE);
    await cache.put(request, response.clone());
    trim(STATIC_CACHE, STATIC_LIMIT);
  }
  return response;
}

const OFFLINE_HTML = `<!doctype html><html lang="en-IN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Offline · Rozmarra</title>
<script>try{var t=localStorage.getItem('rz-theme')}catch(e){}
if(t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.dataset.theme='dark'</script>
<style>body{font-family:system-ui,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;padding:24px;text-align:center}
:root{--bg:#f7f4ee;--ink:#1c1917;--ink2:#6b6560;color-scheme:light}
:root[data-theme=dark]{--bg:#1a1714;--ink:#f3ede3;--ink2:#a8a097;color-scheme:dark}
body{color:var(--ink);background:var(--bg)}
a{display:inline-block;margin-top:16px;padding:14px 20px;border-radius:12px;background:var(--ink);color:var(--bg);border-radius:999px;text-decoration:none;font-weight:600}</style>
</head><body><div><p style="font-size:18px">Internet nahi hai.<br>Yeh page abhi offline nahi khulta.</p>
<p style="font-size:15px;color:var(--ink2)">You're offline. This page isn't available offline yet.</p>
<a href="/add">Kharcha add karo · Add expense</a></div></body></html>`;

// Offline copies of pages hold the family's spending: keep them at most 7 days.
const PAGE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

async function freshPage(cache, key) {
  if (!key) return undefined;
  const res = await cache.match(key);
  if (!res) return undefined;
  const saved = Date.parse(res.headers.get("date") || "");
  if (!Number.isFinite(saved) || Date.now() - saved > PAGE_MAX_AGE_MS) {
    await cache.delete(key);
    return undefined;
  }
  return res;
}

async function networkFirstPage(request, key) {
  try {
    const response = await fetch(request);
    if (key && response.ok && !response.redirected && response.type === "basic") {
      const cache = await caches.open(PAGE_CACHE);
      await cache.put(key, response.clone());
    }
    return response;
  } catch {
    const cache = await caches.open(PAGE_CACHE);
    const cached = (await freshPage(cache, key)) || (await freshPage(cache, "/add"));
    if (cached) return cached;
    return new Response(OFFLINE_HTML, {
      status: 503,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (isStatic(url)) {
    event.respondWith(cacheFirst(request));
    return;
  }

  // Full page loads only. Client-side navigations (RSC fetches) go to the network;
  // when they fail offline, Next falls back to a full load, which lands here.
  if (request.mode === "navigate") {
    if (url.pathname.startsWith("/auth/") || url.pathname === "/login") return;
    if (url.pathname === "/demo" || url.pathname.startsWith("/demo/")) return;
    if (url.pathname === "/export") return; // CSV download: always fresh, never cached
    event.respondWith(networkFirstPage(request, pageKey(url)));
  }
});

// -------------------------------------------------------------- reminders ----
// The 8 pm pushes (sent by /api/cron/reminders): "Aaj ka kharcha likha?" and budget alerts.
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    // Not JSON: fall back to the defaults below.
  }
  const title = data.title || "Rozmarra";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      // A newer push of the same kind replaces an unread one; the budget alert has its own tag.
      tag: data.tag || "rz-daily-reminder",
      data: { url: data.url || "/add" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/add", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const w of wins) {
        if (new URL(w.url).origin === self.location.origin) {
          await w.focus();
          if ("navigate" in w) await w.navigate(target);
          return;
        }
      }
      await self.clients.openWindow(target);
    })(),
  );
});

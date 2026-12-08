// Learnix Service Worker - Conservative caching strategy for educational platform
// Version: 1.0.0

const CACHE_NAME = "learnix-v1";
const STATIC_CACHE_NAME = "learnix-static-v1";
const OFFLINE_URL = "/offline.html";

// Assets to cache on install (app shell only - no user data)
// Note: Only include assets that are guaranteed to exist.
// Optional assets (icons) are cached opportunistically in fetch handler.
const STATIC_ASSETS = [
  "/",
  "/offline.html",
  "/manifest.webmanifest",
  "/logo-light.png",
  "/logo-dark.png",
];

// Optional assets that may not exist - cached opportunistically
const OPTIONAL_STATIC_ASSETS = [
  "/icons/icon-192x192.png",
  "/icons/icon-512x512.png",
  "/icons/icon-512x512-maskable.png",
  "/icons/apple-touch-icon.png",
];

// Patterns that should NEVER be cached (security-sensitive)
const NEVER_CACHE_PATTERNS = [
  /\/api\/auth/,
  /\/api\/meetings/,
  /\/api\/ai/,
  /\/api\/certificates/,
  /\/api\/webhooks/,
  /\/api\/search/,
  /\/api\/contact/,
  /\/api\/health/,
  /supabase/,
  /\.json$/,
  /auth/,
  /signin/,
  /signup/,
  /reset-password/,
  /forgot-password/,
  /callback/,
];

// Patterns that can be cached (static assets only)
const CACHEABLE_PATTERNS = [
  /\.js$/,
  /\.css$/,
  /\.png$/,
  /\.jpg$/,
  /\.jpeg$/,
  /\.webp$/,
  /\.avif$/,
  /\.svg$/,
  /\.woff$/,
  /\.woff2$/,
  /\.ttf$/,
  /\.eot$/,
  /\/icons\//,
  /\/images\//,
];

function isAuthenticatedPage(url) {
  const urlObj = new URL(url);
  const authenticatedPaths = [
    "/student",
    "/teacher",
    "/admin",
    "/profile",
    "/messages",
    "/calendar",
    "/notifications",
  ];

  return authenticatedPaths.some((path) => urlObj.pathname.startsWith(path));
}

// Install event - cache static assets
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(STATIC_CACHE_NAME);

      // Cache required assets - fail installation if these don't exist
      try {
        await cache.addAll(STATIC_ASSETS);
        console.log("[SW] Required static assets cached successfully");
      } catch (error) {
        console.error("[SW] Failed to cache required static assets:", error);
        throw error;
      }

      // Cache optional assets - don't fail installation if missing
      for (const asset of OPTIONAL_STATIC_ASSETS) {
        try {
          const response = await fetch(asset);
          if (response.ok) {
            await cache.put(asset, response);
            console.log("[SW] Optional asset cached:", asset);
          } else {
            console.warn("[SW] Optional asset not found (will cache on first request):", asset);
          }
        } catch (error) {
          console.warn(
            "[SW] Optional asset fetch failed (will cache on first request):",
            asset,
            error,
          );
        }
      }

      await self.skipWaiting();
    })(),
  );
});

// Activate event - clean up old Learnix caches only
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames
          .filter(
            (name) =>
              name.startsWith("learnix-") && name !== CACHE_NAME && name !== STATIC_CACHE_NAME,
          )
          .map((name) => caches.delete(name)),
      );
      console.log("[SW] Activated and old Learnix caches cleaned");
      await self.clients.claim();
    })(),
  );
});

// Fetch event - network-first for HTML, cache-first for static assets
self.addEventListener("fetch", (event) => {
  const url = event.request.url;

  // Skip non-GET requests
  if (event.request.method !== "GET") {
    return;
  }

  // Skip cross-origin requests
  const urlObj = new URL(url);
  if (urlObj.origin !== self.location.origin) {
    return;
  }

  // Never cache authenticated pages or API routes
  if (isAuthenticatedPage(url) || NEVER_CACHE_PATTERNS.some((p) => p.test(urlObj.pathname))) {
    // Network only for authenticated content
    event.respondWith(
      fetch(event.request).catch(() => {
        // If offline and requesting an authenticated page, show offline page
        if (event.request.mode === "navigate") {
          return caches.match(OFFLINE_URL);
        }
        return new Response("Offline", { status: 503 });
      }),
    );
    return;
  }

  // For static assets: cache-first strategy (no background refresh)
  if (CACHEABLE_PATTERNS.some((p) => p.test(urlObj.pathname))) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(STATIC_CACHE_NAME);
        const cachedResponse = await cache.match(event.request);

        if (cachedResponse) {
          // Return cached response directly - no background update
          return cachedResponse;
        }

        // Not in cache, fetch from network and cache
        try {
          const networkResponse = await fetch(event.request);
          if (networkResponse.ok) {
            await cache.put(event.request, networkResponse.clone());
          }
          return networkResponse;
        } catch {
          return new Response("Offline", { status: 503 });
        }
      })(),
    );
    return;
  }

  // For HTML pages (public only): network-first with offline fallback
  if (
    event.request.mode === "navigate" ||
    event.request.headers.get("accept")?.includes("text/html")
  ) {
    event.respondWith(
      (async () => {
        try {
          const networkResponse = await fetch(event.request);
          if (networkResponse.ok) {
            const cache = await caches.open(STATIC_CACHE_NAME);
            await cache.put(event.request, networkResponse.clone());
          }
          return networkResponse;
        } catch {
          const cache = await caches.open(STATIC_CACHE_NAME);
          const cachedResponse = await cache.match(event.request);
          if (cachedResponse) {
            return cachedResponse;
          }
          return caches.match(OFFLINE_URL);
        }
      })(),
    );
    return;
  }

  // Default: network only
  event.respondWith(fetch(event.request));
});

// Handle messages from clients
self.addEventListener("message", (event) => {
  if (event.data === "skipWaiting") {
    self.skipWaiting();
  }

  if (event.data === "getVersion") {
    event.ports[0]?.postMessage({ version: CACHE_NAME });
  }
});

console.log("[SW] Learnix Service Worker loaded");

/* sw.js — StrongLog Service Worker */
const VERSION = "1.0.1";
const CACHE = "stronglog-" + VERSION;
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
];

// install: שומר את השלד ב-cache. לא קוראים skipWaiting — ממתין לאישור המשתמש.
self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => null))))
  );
});

// message: האפליקציה שולחת SKIP_WAITING כשהמשתמש לוחץ "עדכן עכשיו".
self.addEventListener("message", e => {
  if (e.data === "SKIP_WAITING") self.skipWaiting();
});

// activate: מוחק caches ישנים, תובע שליטה, ומשדר VERSION לכל הטאבים.
self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
      .then(() => self.clients.matchAll({ includeUncontrolled: true })
        .then(clients => clients.forEach(c => c.postMessage({ type: "VERSION", version: VERSION })))
      )
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // גופני Google — cache-first כדי שהאפליקציה תיראה זהה גם אופליין
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        return res;
      }))
    );
    return;
  }

  if (url.origin !== location.origin) return;

  // רשת תחילה, cache כגיבוי — עדכונים נתפסים מיד כשיש אינטרנט
  e.respondWith(
    fetch(req)
      .then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(req).then(hit => hit || caches.match("./index.html")))
  );
});

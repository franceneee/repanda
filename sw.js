const CACHE = "repanda-v3";
const ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./db/db.js",
  "./models/workout.js",
  "./models/exercise-catalog.js",
  "./models/categories.js",
  "./models/exercise-names.js",
  "./models/weight-corrections.js",
  "./features/journal.js",
  "./features/reorder-sets.js",
  "./ui/reorder.js",
  "./ui/helpers.js",
  "./ui/templates.js",
  "./ui/workout.js",
  "./ui/history.js",
  "./ui/progress.js",
  "./ui/backup.js",
  "./manifest.webmanifest",
  "./icon.png",
  "./icon-192.png",
  "./icon-512.png",
  "./icons/view.svg",
  "./icons/repeat.svg",
  "./icons/edit.svg",
  "./icons/delete.svg",
];
self.addEventListener("install", (event) =>
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS))),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("repanda-") && k !== CACHE)
            .map((k) => caches.delete(k)),
        ),
      ),
  ),
);
self.addEventListener("fetch", (event) => {
  if (
    event.request.method !== "GET" ||
    new URL(event.request.url).origin !== location.origin
  )
    return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() => caches.match(event.request)),
  );
});

/* 부동산 피드 서비스 워커
 * - 화면(HTML): 네트워크 먼저, 끊기면 캐시
 * - /_next/static/ (파일 이름에 해시가 붙은 자원): 캐시 먼저
 * - feed.json (새로고침 단추가 새 자료가 있는지 볼 때 받음): 가로채지 않고 늘 네트워크로
 * - 그 밖의 같은 출처 자원: 캐시로 바로 응답하고 뒤에서 새로 받아 둠
 * __BUILD_ID__ 는 배포 스크립트가 커밋 해시로 바꿔, 배포마다 옛 캐시를 지운다.
 */
const VERSION = "__BUILD_ID__";
const CACHE = `ref-${VERSION}`;
const SCOPE = self.registration.scope;
const PRECACHE = ["./", "./manifest.json", "./icons/icon-192.png", "./icons/icon-512.png"].map(
  (p) => new URL(p, SCOPE).toString(),
);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith("ref-") && k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(SCOPE)) return;
  if (url.pathname.endsWith("/feed.json")) return;

  if (req.mode === "navigate") {
    event.respondWith(networkFirst(req));
  } else if (url.pathname.includes("/_next/static/")) {
    event.respondWith(cacheFirst(req));
  } else {
    event.respondWith(staleWhileRevalidate(req, event));
  }
});

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    return (await cache.match(req)) || (await cache.match(new URL("./", SCOPE).toString())) || Response.error();
  }
}

async function cacheFirst(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone());
  return res;
}

async function staleWhileRevalidate(req, event) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  const update = fetch(req)
    .then((res) => {
      if (res.ok) cache.put(req, res.clone());
      return res;
    })
    .catch(() => undefined);
  if (hit) {
    event.waitUntil(update);
    return hit;
  }
  return (await update) || Response.error();
}

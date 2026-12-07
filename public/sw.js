/* eslint-env serviceworker */
/* global clients */

// --- Deniz Teknik - Push SW (minimal güvenli yönlendirme) ---
const SW_VERSION = "push-v16";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data?.json() ?? {};
  } catch {
    /* empty */
  }

  const title = data.title || "Yeni bildirim";
  const body = data.body || "";
  const url =
    typeof data.url === "string" && data.url.startsWith("/")
      ? data.url
      : "/dashboard/visitors";

  event.waitUntil(
    (async () => {
      // 1) Bildirimi göster
      await self.registration.showNotification(title, {
        body,

        data: { url },
      });

      // 2) Tüm açık sayfalara "yenile" mesajı gönder
      const pages = await clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      for (const p of pages) {
        try {
          p.postMessage({ type: "notifications/refresh" });
          // eslint-disable-next-line no-unused-vars
        } catch (_) {
          /* empty */
        }
      }
    })()
  );
});

// 🔔 UI listesini tazelemesi için açık tüm client’lara mesaj gönder

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || "/dashboard/visitors";
  const absolute = new URL(targetUrl, self.location.origin).href;

  event.waitUntil(
    (async () => {
      const cs = await clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      for (const c of cs) {
        if ("focus" in c) {
          await c.focus();
          if (c.url !== absolute) await c.navigate(absolute);
          return;
        }
      }
      await clients.openWindow(absolute);
    })()
  );
});

console.log("[SW] loaded", SW_VERSION);

// src/utils/subscribeAdminPush.jsx
const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY;

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

function toB64Url(buf) {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.byteLength; i++)
    bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function subscribeAdminPush() {
  const meRes = await fetch("/api/me", { credentials: "include" });
  if (!meRes.ok) throw new Error("Önce giriş yapmalısınız.");
  const me = await meRes.json();
  if (
    !(me?.role === "admin" && me?.id === "136f45ac-f877-4f39-a93b-4112da5967e0")
  ) {
    throw new Error("Yalnız ana admin bu özelliği açabilir.");
  }

  const reg = await navigator.serviceWorker.register("/sw.js");
  if (Notification.permission === "default")
    await Notification.requestPermission();
  if (Notification.permission !== "granted")
    throw new Error("Bildirim izni verilmedi.");

  const sub = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
  });

  const p256dh = toB64Url(sub.getKey("p256dh"));
  const auth = toB64Url(sub.getKey("auth"));

  // karışıklık olmasın diye endpoint son 14 logla
  console.log("Client endpoint tail:", sub.endpoint.slice(-14));

  const resp = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ endpoint: sub.endpoint, p256dh, auth }),
  });
  if (!resp.ok)
    throw new Error(
      (await resp.text().catch(() => "")) || "Abonelik kaydı başarısız."
    );
  return true;
}

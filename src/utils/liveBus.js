// src/utils/liveBus.js
import React from "react";

// Topic-bazlı event bus + sekmeler arası senkron + React kancası
let chan;
try {
  chan = new BroadcastChannel("nt-updates");
} catch {
  // BroadcastChannel desteklenmiyor (Safari özel mod, eski tarayıcı vs.)
}

const listeners = new Map(); // topic -> Set(fn)

export function notifyUpdate(topic, payload) {
  const t = String(topic || "").trim();
  if (!t) return;

  // Aynı sayfa içindeki dinleyicileri çağır
  const set = listeners.get(t);
  if (set) {
    set.forEach((fn) => {
      try {
        fn(payload);
      } catch {
        /* noop */
      }
    });
  }

  // Diğer sekmelere yayınla
  try {
    if (chan) chan.postMessage({ t, payload });
  } catch {
    /* noop */
  }
}

export function onUpdate(topicOrList, cb) {
  const topics = Array.isArray(topicOrList) ? topicOrList : [topicOrList];
  topics.forEach((t) => {
    const key = String(t || "").trim();
    if (!key) return;
    if (!listeners.has(key)) listeners.set(key, new Set());
    listeners.get(key).add(cb);
  });
  return () => {
    topics.forEach((t) => {
      const key = String(t || "").trim();
      const set = listeners.get(key);
      if (set) {
        set.delete(cb);
        if (set.size === 0) listeners.delete(key);
      }
    });
  };
}

try {
  if (chan) {
    chan.addEventListener("message", (e) => {
      const { t, payload } = e?.data || {};
      if (!t) return;
      const set = listeners.get(t);
      if (set) {
        set.forEach((fn) => {
          try {
            fn(payload);
          } catch {
            /* noop */
          }
        });
      }
    });
  }
} catch {
  /* noop */
}

/**
 * Belirli topic(ler) için güncelleme geldikçe verilen refetch() fonksiyonunu çağırır.
 * - debounceMs: birikmeleri azaltır (default 120ms)
 * - visibleOnly: sekme görünürken tetikle (default true)
 */
export function useRefetchOnUpdate(topics, refetch, opts = {}) {
  const debounceMs = Number.isFinite(opts.debounceMs) ? opts.debounceMs : 120;
  const visibleOnly = opts.visibleOnly !== false;

  // topics için stabil bir dependency anahtarı oluştur
  const depsKey = React.useMemo(() => {
    if (Array.isArray(topics)) return topics.join("|");
    return String(topics ?? "");
  }, [topics]);

  // refetch referansını koru
  const refetchRef = React.useRef(refetch);
  refetchRef.current = refetch;

  React.useEffect(() => {
    let timer = null;
    let mounted = true;

    const fire = () => {
      if (!mounted) return;
      if (visibleOnly && document.visibilityState !== "visible") return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!mounted) return;
        Promise.resolve()
          .then(() => refetchRef.current())
          .catch(() => {
            /* noop */
          });
      }, debounceMs);
    };

    const off = onUpdate(Array.isArray(topics) ? topics : [topics], fire);

    const onVis = () => {
      if (document.visibilityState === "visible") fire();
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      mounted = false;
      off && off();
      document.removeEventListener("visibilitychange", onVis);
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [depsKey, debounceMs, visibleOnly]);
}

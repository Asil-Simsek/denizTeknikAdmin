import React, { useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import styles from "./Sidebar.module.scss";
import { useTranslation } from "react-i18next";

export default function Sidebar() {
  const { t } = useTranslation(["sidebar"]);
  const [currentUser, setCurrentUser] = useState(null);
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const bcRef = React.useRef(null);

  useEffect(() => {
    // BroadcastChannel (destek yoksa null)
    try {
      bcRef.current = new BroadcastChannel("auth");
    } catch {
      /* empty */
    }
    return () => {
      try {
        bcRef.current?.close();
      } catch {
        /* empty */
      }
    };
  }, []);

  // Kullanıcıyı getir (401/403 ise login'e at)
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch("/api/me", { credentials: "include" });
        if (!alive) return;
        if (!res.ok) {
          window.location.replace("/login");
          return;
        }
        const data = await res.json();
        setCurrentUser(data);
      } catch {
        window.location.replace("/login");
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  // Rota değişince mobil menüyü kapat
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  // Production-safe logout
  const handleLogout = async () => {
    // 1) BE'de session'ı gerçekten kopar
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
        cache: "no-store",
        keepalive: true,
        headers: { "Cache-Control": "no-store" },
      });
    } catch {
      /* empty */
    }

    // 2) FE'de oturumu düşür
    setCurrentUser(null);
    try {
      localStorage.clear();
    } catch {
      /* empty */
    }
    try {
      sessionStorage.clear();
    } catch {
      /* empty */
    }

    // 3) Global logout sinyali
    try {
      bcRef.current?.postMessage({ type: "logout" });
    } catch {
      /* empty */
    }
    try {
      localStorage.setItem("auth:event", `logout:${Date.now()}`);
      setTimeout(() => {
        try {
          localStorage.removeItem("auth:event");
        } catch {
          /* empty */
        }
      }, 1000);
    } catch {
      /* empty */
    }
    try {
      window.dispatchEvent(new Event("auth:force-check"));
    } catch {
      /* empty */
    }

    // 4) Arka plan temizlikleri
    setTimeout(async () => {
      try {
        if ("serviceWorker" in navigator) {
          const reg = await navigator.serviceWorker.ready;
          try {
            const sub = await reg.pushManager.getSubscription();
            if (sub) await sub.unsubscribe();
          } catch {
            /* empty */
          }
          const regs = await navigator.serviceWorker.getRegistrations();
          for (const r of regs) {
            try {
              await r.unregister();
            } catch {/* empty */}
          }
        }
      } catch {
        /* empty */
      }
      fetch("/api/push/unsubscribe", {
        method: "POST",
        credentials: "include",
      }).catch(() => {});
      try {
        if (window.caches?.keys) {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        }
      } catch {/* empty */}
    }, 0);

    // 5) SPA içinde login'e geç
    navigate("/login", { replace: true });
  };

  // Yetki hesaplama
  const rawPerms =
    currentUser?.role?.toLowerCase() === "admin"
      ? { full: true, general: true, regions: true, content: true, users: true }
      : currentUser?.permissionsMap || {};

  const allowedSettingKeys = ["full", "general", "regions", "content", "users"];
  const hasAnyPermission = allowedSettingKeys.some((key) => !!rawPerms[key]);

  return (
    <>
      {/* Hamburger (mobil) */}
      <button
        className={`${styles.hamburger} ${open ? styles.isOpen : ""}`}
        aria-label={
          open ? t("sidebar:ariaCloseMenu") : t("sidebar:ariaOpenMenu")
        }
        aria-expanded={open}
        aria-controls="app-sidebar"
        data-tooltip={t("sidebar:menuTooltip")}
        onClick={() => setOpen((v) => !v)}
      >
        <span className={styles.bar} />
        <span className={styles.bar} />
        <span className={styles.bar} />
      </button>

      {/* Backdrop (mobil) */}
      <div
        className={`${styles.backdrop} ${open ? styles.backdropOpen : ""}`}
        onClick={() => setOpen(false)}
        aria-hidden={!open}
      />

      <aside
        id="app-sidebar"
        className={`${styles.sidebar} ${open ? styles.open : ""}`}
      >
        {/* Üst çubuk */}
        <div className={styles.topbar}>
          <div className={styles.brand}>{t("sidebar:brand")}</div>
          <svg
            viewBox="0 0 24 24"
            className={styles.topClose}
            aria-label={t("sidebar:ariaCloseMenu")}
            role="button"
            tabIndex={0}
            fill="none"
            onClick={() => setOpen(false)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setOpen(false);
              }
            }}
          >
            <path
              d="M6 6l12 12M18 6L6 18"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* Menü */}
        <nav className={styles.nav}>
          <ul>
            <li>
              <NavLink
                to="/dashboard/visitors"
                className={({ isActive }) =>
                  isActive ? styles.active : undefined
                }
              >
                {t("sidebar:itemVisitors")}
              </NavLink>
            </li>

            {hasAnyPermission && (
              <li>
                <NavLink
                  to="/dashboard/settings"
                  className={({ isActive }) =>
                    isActive ? styles.active : undefined
                  }
                >
                  {t("sidebar:itemSettings")}
                </NavLink>
              </li>
            )}
          </ul>
        </nav>

        {/* Çıkış */}
        <div className={styles.logoutWrapper}>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              handleLogout();
            }}
            className={styles.logoutBtn}
          >
            {t("sidebar:logout")}
          </button>
        </div>
      </aside>
    </>
  );
}

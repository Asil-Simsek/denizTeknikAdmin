// Settings.jsx
import React, { useEffect, useState } from "react";
import styles from "./Settings.module.scss";
import UserManagement from "./UserManagement";
import GeneralSettings from "./GeneralSettings";
import DisabledRegions from "./DisabledRegions";
import Content from "./Content";
import UserVisitInfo from "./UserVisitInfo";
import ExportData from "./ExportData";
import { useTranslation } from "react-i18next";

/* 🔽 Yumuşak aç/kapa için basit Slide sarmalayıcı */
const SLIDE_MS = 300;
const SCROLL_GAP = 10; // tepeyle başlık arasında her zaman 10px nefes
function Slide({ open, children, onAfterOpen }) {
  const innerRef = React.useRef(null);
  const [maxH, setMaxH] = React.useState(open ? "1440px" : "0px");
  const [opacity, setOpacity] = React.useState(open ? 1 : 0);

  // onAfterOpen'ı ref'te tut (dependency'ye sokmadan en güncelini kullan)
  const cbRef = React.useRef(onAfterOpen);
  React.useEffect(() => {
    cbRef.current = onAfterOpen;
  }, [onAfterOpen]);

  const prevOpenRef = React.useRef(open);

  React.useEffect(() => {
    const el = innerRef.current;
    if (!el) return;

    if (open) {
      const update = () => setMaxH(el.scrollHeight + "px");
      update();

      let ro;
      if ("ResizeObserver" in window) {
        ro = new ResizeObserver(update);
        ro.observe(el);
      }

      requestAnimationFrame(() => setOpacity(1));

      // ❗ Sadece false→true geçişinde autoscroll çalışsın
      let t;
      if (!prevOpenRef.current) {
        t = setTimeout(() => cbRef.current?.(), SLIDE_MS + 30);
      }

      prevOpenRef.current = true;

      return () => {
        if (ro) ro.disconnect();
        if (t) clearTimeout(t);
      };
    } else {
      setOpacity(0);
      setMaxH("0px");
      prevOpenRef.current = false;
    }
  }, [open]);

  return (
    <div
      style={{
        overflow: "hidden",
        maxHeight: maxH,
        transition: "max-height 300ms ease, opacity 300ms ease",
        opacity,
      }}
      aria-hidden={!open}
    >
      <div ref={innerRef}>{children}</div>
    </div>
  );
}

export default function Settings() {
  const { t } = useTranslation("settingsPage");

  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [openSections, setOpenSections] = useState({});

  // Başlık elementlerini tutalım
  const headersRef = React.useRef({});
  const ORDER = ["general", "regions", "content", "users", "visits", "export"];
  const [lastClicked, setLastClicked] = useState(null);
  // Üste kaydır (üstte sabit bir topbar varsa pay bırak)
  // 🔐 Root admin sabit UUID
  const ROOT_ADMIN_UUID = "136f45ac-f877-4f39-a93b-4112da5967e0";

  // 👑 Root admin mi?
  const isRootAdmin =
    String(currentUser?.role || "").toLowerCase() === "admin" &&
    String(currentUser?.id || currentUser?.uuid || "") === ROOT_ADMIN_UUID;

  // 🧭 Lider mi? (BE: is_team_leader boolean → FE: teamLeader alanı)
  const isLeader = !!currentUser?.teamLeader;

  // Üste kaydır (hangi container olursa olsun)
  // ⬇️ helper: başlığa en yakın scroll edilebilir container'ı bul
  const getScrollParent = (node) => {
    const overflowRe = /(auto|scroll|overlay)/;
    let p = node?.parentElement;
    while (p && p !== document.body) {
      const cs = getComputedStyle(p);
      if (overflowRe.test(cs.overflowY) || overflowRe.test(cs.overflow)) {
        return p; // bu container scroll ediyor
      }
      p = p.parentElement;
    }
    return window; // yoksa pencere scroll ediyor
  };

  // ⬇️ mevcut fonksiyonu bununla değiştir
  const scrollHeaderToTop = (key) => {
    const el = headersRef.current[key];
    if (!el) return;

    // sabit topbar varsa yüksekliğini daima düş
    const sticky =
      document.querySelector("[data-sticky-header]") ||
      document.querySelector("header.sticky") ||
      null;

    const stickyH = sticky?.getBoundingClientRect().height || 0;
    const gap = stickyH + SCROLL_GAP; // her zaman +10px nefes

    const scroller = getScrollParent(el);

    if (scroller === window) {
      const top = window.scrollY + el.getBoundingClientRect().top - gap;
      window.scrollTo({ top, behavior: "smooth" });
    } else {
      // iç scroll konteyneri için relatif hedef
      const top =
        el.getBoundingClientRect().top -
        scroller.getBoundingClientRect().top +
        scroller.scrollTop -
        gap;

      scroller.scrollTo({ top, behavior: "smooth" });
    }
  };

  useEffect(() => {
    fetch("/api/me", { credentials: "include" })
      .then((res) => res.json())
      .then((data) => setCurrentUser(data))
      .finally(() => setLoading(false));
  }, []);

  // ⏳ Eğer yükleniyorsa spinner göster
  if (loading) {
    return (
      <div className={styles.loadingWrapper}>
        <div className={styles.spinner}></div>
        <p>{t("status.loading")}</p>
      </div>
    );
  }

  const rawPerms =
    currentUser?.role === "admin"
      ? { full: true, general: true, regions: true, content: true, users: true }
      : currentUser?.permissionsMap || {};

  // Full yetkide tüm ayarlar açık
  const perms = rawPerms.full
    ? { general: true, regions: true, content: true, users: true }
    : rawPerms;

  const toggle = (key) => {
    setLastClicked(key);
    setOpenSections((prev) => {
      const wasOpen = !!prev[key];
      const next = { ...prev, [key]: !prev[key] };
      if (wasOpen) {
        const i = ORDER.indexOf(key);
        const below = ORDER.slice(i + 1).find((k) => next[k]);
        const above = ORDER.slice(0, i)
          .reverse()
          .find((k) => next[k]);
        const target = below || above;
        if (target) {
          setTimeout(() => scrollHeaderToTop(target), SLIDE_MS + 40);
        }
      }
      return next;
    });
  };

  return (
    <div className={styles.container}>
      {perms.general && (
        <section className={styles.section}>
          <div
            ref={(el) => (headersRef.current.general = el)}
            className={`${styles.sectionHeader} ${
              openSections.general ? styles.active : ""
            }`}
            onClick={() => toggle("general")}
          >
            <span className={styles.arrow}>
              {openSections.general ? "▼" : "▶"}
            </span>
            <h3>{t("headings.general")}</h3>
          </div>
          <Slide
            open={openSections.general}
            onAfterOpen={() =>
              lastClicked === "general" && scrollHeaderToTop("general")
            }
          >
            <GeneralSettings />
          </Slide>
        </section>
      )}

      {perms.regions && (
        <section className={styles.section}>
          <div
            ref={(el) => (headersRef.current.regions = el)}
            className={`${styles.sectionHeader} ${
              openSections.regions ? styles.active : ""
            }`}
            onClick={() => toggle("regions")}
          >
            <span className={styles.arrow}>
              {openSections.regions ? "▼" : "▶"}
            </span>
            <h3>{t("headings.regions")}</h3>
          </div>
          <Slide
            open={openSections.regions}
            onAfterOpen={() =>
              lastClicked === "regions" && scrollHeaderToTop("regions")
            }
          >
            <DisabledRegions />
          </Slide>
        </section>
      )}

      {perms.content && (
        <section className={styles.section}>
          <div
            ref={(el) => (headersRef.current.content = el)}
            className={`${styles.sectionHeader} ${
              openSections.content ? styles.active : ""
            }`}
            onClick={() => toggle("content")}
          >
            <span className={styles.arrow}>
              {openSections.content ? "▼" : "▶"}
            </span>
            <h3>{t("headings.content")}</h3>
          </div>
          <Slide
            open={openSections.content}
            onAfterOpen={() =>
              lastClicked === "content" && scrollHeaderToTop("content")
            }
          >
            <Content />
          </Slide>
        </section>
      )}

      {perms.users && (isRootAdmin || isLeader) && (
        <section className={styles.section}>
          <div
            ref={(el) => (headersRef.current.users = el)}
            className={`${styles.sectionHeader} ${
              openSections.users ? styles.active : ""
            }`}
            onClick={() => toggle("users")}
          >
            <span className={styles.arrow}>
              {openSections.users ? "▼" : "▶"}
            </span>
            <h3>{t("headings.users")}</h3>
          </div>
          <Slide
            open={openSections.users}
            onAfterOpen={() =>
              lastClicked === "users" && scrollHeaderToTop("users")
            }
          >
            <UserManagement currentUser={currentUser} />
          </Slide>
        </section>
      )}

      {currentUser?.role === "admin" && (
        <section className={styles.section}>
          <div
            ref={(el) => (headersRef.current.visits = el)}
            className={`${styles.sectionHeader} ${
              openSections.visits ? styles.active : ""
            }`}
            onClick={() => toggle("visits")}
          >
            <span className={styles.arrow}>
              {openSections.visits ? "▼" : "▶"}
            </span>
            <h3>{t("headings.visits")}</h3>
          </div>
          <Slide
            open={openSections.visits}
            onAfterOpen={() =>
              lastClicked === "visits" && scrollHeaderToTop("visits")
            }
          >
            <UserVisitInfo />
          </Slide>
        </section>
      )}

      {currentUser?.role === "admin" && (
        <section className={styles.section}>
          <div
            ref={(el) => (headersRef.current.export = el)}
            className={`${styles.sectionHeader} ${
              openSections.export ? styles.active : ""
            }`}
            onClick={() => toggle("export")}
          >
            <span className={styles.arrow}>
              {openSections.export ? "▼" : "▶"}
            </span>
            <h3>{t("headings.export")}</h3>
          </div>
          <Slide
            open={openSections.export}
            onAfterOpen={() =>
              lastClicked === "export" && scrollHeaderToTop("export")
            }
          >
            <ExportData currentUser={currentUser} />
          </Slide>
        </section>
      )}
    </div>
  );
}

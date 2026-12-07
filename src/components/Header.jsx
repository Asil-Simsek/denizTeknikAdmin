/* eslint-disable no-empty */
/* eslint-disable no-unused-vars */
import React, { useEffect, useState, useMemo, useCallback } from "react";
import styles from "./Header.module.scss";
import { FaBell, FaTimes, FaCalendarAlt } from "react-icons/fa";
import CenteredModal from "../components/ui/CenteredModal";
import { subscribeAdminPush } from "../utils/subscribeAdminPush";
import { FiPhoneCall } from "react-icons/fi";
import Reminder from "../components/Reminder";
import { FiMail } from "react-icons/fi";
import { notifyUpdate, useRefetchOnUpdate } from "../utils/liveBus";
import LanguageSwitcher from "./LanguageSwitcher";
import { useTranslation } from "react-i18next";

// -------------------- LocalStorage helpers --------------------
const storageKeyFor = (uuid) => `nt.read.v1:${uuid || "anon"}`;
const toIdStr = (x) => (x == null ? "" : String(x));
function loadReadSet(uuid) {
  try {
    const raw = localStorage.getItem(storageKeyFor(uuid));
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return new Set();
    const ids = Array.isArray(parsed.ids) ? parsed.ids : [];
    return new Set(ids.map(toIdStr));
  } catch {
    try {
      localStorage.removeItem(storageKeyFor(uuid));
    } catch (_e) {
      /* empty */
    }
    return new Set();
  }
}
function saveReadSet(uuid, setObj) {
  try {
    const payload = JSON.stringify({ ids: Array.from(setObj).map(toIdStr) });
    localStorage.setItem(storageKeyFor(uuid), payload);
  } catch {
    try {
      localStorage.removeItem(storageKeyFor(uuid));
    } catch (_e) {}
  }
}

// --- INSERT (Eklendi) tekilleştirme ---
const isInsertMsg = (m) => /eklendi/i.test(String(m || "")); // "… Eklendi"

function collapseInsertByContact(arr) {
  if (!Array.isArray(arr) || arr.length <= 1) return arr || [];
  // yeni → eski sırala
  const sorted = [...arr].sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
  const picked = new Map(); // contact_id -> notif (sadece INSERT'ler için)
  const out = [];
  for (const n of sorted) {
    const cid = n?.contact_id ?? null;
    if (cid != null && isInsertMsg(n?.message)) {
      // INSERT ise aynı contact için sadece en yenisini tut
      const key = String(cid);
      if (!picked.has(key)) {
        picked.set(key, n);
        out.push(n);
      }
      // aynı contact'tan gelen diğer INSERT’ler atlanır
    } else {
      // INSERT değilse olduğu gibi göster
      out.push(n);
    }
  }
  return out;
}

// -------------------- Maskeleme yardımcıları --------------------
// -------------------- Maskeleme yardımcıları (GÜNCEL) --------------------
/* Bildirim metnini kısa ve güvenli başlığa çevirir.
   - Contact CRUD & assignment mesajları korunur
   - Hizmet bölgesi (service_regions) mesajları önce yakalanır
*/

// Bölüm adını UI diline göre çevirir (TR/EN gelen ham değeri normalize eder)
function localizeSectionName(raw, t) {
  if (!raw) return "";
  const s = String(raw).trim().toLowerCase();

  // 0) Zaten i18n key'i ise — doğrudan çevir
  //   Örn: "content.sections.announcements"
  const keyLike = raw.trim();
  if (/^content\.sections\.[\w-]+$/i.test(keyLike)) {
    return t(keyLike, { ns: "content" });
  }
  // 0.b) "sections.announcements" gelirse başına "content." ekle
  if (/^sections\.[\w-]+$/i.test(keyLike)) {
    return t(`content.${keyLike}`, { ns: "content" });
  }

  // normalize: türkçe özel harfleri ve boşluk varyantlarını yakala
  const norm = s
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/\s+/g, " ");

  const map = {
    anonslar: "announcements",
    hakkımızda: "about",
    hakkimizda: "about",
    montaj: "assembly",
    "diger markalar": "otherBrands",
    "diğer markalar": "otherBrands",
    urun: "product",
    ürün: "product",
    taahhut: "commitment",
    taahhüt: "commitment",
    viessmann: "viessmann",
    baymak: "baymak",
    airfel: "airfel",
  };

  const key = map[norm] || null;
  if (!key) return raw; // bilinmiyorsa ham metni göster
  return t(`content.sections:${key}`, { ns: "content" });
}
function maskNotificationMessage(raw, t) {
  if (!raw || typeof raw !== "string") return raw;

  const trimmed = raw.trim();

  // JSON (ör. reminder payload) ise kısa başlık
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    try {
      const obj = JSON.parse(trimmed);
      if (obj?.type?.toLowerCase?.() === "reminder") {
        return t("reminderCreated");
      }
    } catch {
      /* noop */
    }
  }

  // Yardımcı
  const matchStart = (re) => {
    const m = trimmed.match(re);
    return m ? m : null;
  };

  // ==== 1) Hizmet bölgeleri – ÖNCE (TR & EN) ====
  // TR
  let m = trimmed.match(
    /^Yeni hizmet bölgesi eklendi\s*→\s*(.+?)\s*\/\s*(.+)/i
  );
  if (m) return t("masked.regionAdded", { province: m[1], district: m[2] });

  m = trimmed.match(
    /^Bölge güncellendi\s*→\s*(.+?)\s*\/\s*(.+?)\s*\((Aktif edildi|Hizmet dışı bırakıldı)\)/i
  );
  if (m) {
    const enabled = /Aktif edildi/i.test(m[3]);
    return t(
      enabled ? "masked.regionUpdatedEnabled" : "masked.regionUpdatedDisabled",
      {
        province: m[1],
        district: m[2],
      }
    );
  }

  m = trimmed.match(/^Hizmet bölgesi silindi\s*→\s*(.+?)\s*\/\s*(.+)/i);
  if (m) return t("masked.regionDeleted", { province: m[1], district: m[2] });

  // EN (opsiyonel; BE İngilizceye dönerse)
  m = trimmed.match(/^New service region added\s*→\s*(.+?)\s*\/\s*(.+)/i);
  if (m) return t("masked.regionAdded", { province: m[1], district: m[2] });

  m = trimmed.match(
    /^Region updated\s*→\s*(.+?)\s*\/\s*(.+?)\s*\((Enabled|Disabled)\)/i
  );
  if (m) {
    const enabled = /Enabled/i.test(m[3]);
    return t(
      enabled ? "masked.regionUpdatedEnabled" : "masked.regionUpdatedDisabled",
      {
        province: m[1],
        district: m[2],
      }
    );
  }

  m = trimmed.match(/^Service region deleted\s*→\s*(.+?)\s*\/\s*(.+)/i);
  if (m) return t("masked.regionDeleted", { province: m[1], district: m[2] });
  if (
    /^Ayarlar güncellendi\b/i.test(trimmed) ||
    /^Communication Settings Updated\b/i.test(trimmed)
  ) {
    return t("masked.settingsUpdated"); // <-- sadece masked key
  }
  // ==== 1.b) İçerik yönetimi (TR & EN) ====
  m = trimmed.match(/^Yeni içerik eklendi\s*→\s*(.+)/i);
  if (m)
    return t("masked.contentAdded", { section: localizeSectionName(m[1], t) });

  m = trimmed.match(/^İçerik güncellendi\s*→\s*(.+)/i);
  if (m)
    return t("masked.contentUpdated", {
      section: localizeSectionName(m[1], t),
    });

  m = trimmed.match(/^İçerik geri alındı\s*→\s*(.+)/i);
  if (m)
    return t("masked.contentReverted", {
      section: localizeSectionName(m[1], t),
    });

  // EN varyantları (ileride BE İngilizce dönerse)
  m = trimmed.match(/^Content added\s*→\s*(.+)/i);
  if (m)
    return t("masked.contentAdded", { section: localizeSectionName(m[1], t) });

  m = trimmed.match(/^Content updated\s*→\s*(.+)/i);
  if (m)
    return t("masked.contentUpdated", {
      section: localizeSectionName(m[1], t),
    });

  m = trimmed.match(/^Content reverted\s*→\s*(.+)/i);
  if (m)
    return t("masked.contentReverted", {
      section: localizeSectionName(m[1], t),
    });

  m = matchStart(/^(.+?)\s+müşterisi\s+size\s+atandı\b/i);
  if (m) return t("masked.reassignedToYou", { name: m[1] });

  m = matchStart(
    /^(.+?)\s+müşterisi\s+sizden\s+başka\s+kullanıcıya\s+atandı\b/i
  );
  if (m) return t("masked.reassignedFromYou", { name: m[1] });

  m = matchStart(/^(.+?)\s+müşterisi\s+(.+?)\s*→\s*(.+?)\s+atandı\b/i);
  if (m)
    return t("masked.reassignedAdmin", { name: m[1], from: m[2], to: m[3] });

  // ==== 3) Generic CRUD (TR & EN) ====
  // TR
  m = matchStart(/^(.+?)\s+eklendi\b/i);
  if (m) return t("masked.added", { name: m[1] });

  m = matchStart(/^(.+?)\s+güncellendi\b/i);
  if (m) return t("masked.updated", { name: m[1] });

  m = matchStart(/^(.+?)\s+silindi\b/i);
  if (m) return t("masked.deleted", { name: m[1] });

  // EN
  m = matchStart(/^(.+?)\s+was\s+added\b/i);
  if (m) return t("masked.added", { name: m[1] });

  m = matchStart(/^(.+?)\s+was\s+updated\b/i);
  if (m) return t("masked.updated", { name: m[1] });

  m = matchStart(/^(.+?)\s+was\s+deleted\b/i);
  if (m) return t("masked.deleted", { name: m[1] });

  // ==== 4) Fallback: tek satıra indir ====
  return trimmed.replace(/\s+/g, " ").trim();
}

// -------------------- Header --------------------
const Header = ({ currentUser }) => {
  const ROOT_ADMIN_UUID = "136f45ac-f877-4f39-a93b-4112da5967e0";
  const { t } = useTranslation("header");
  const [approvals, setApprovals] = useState([]);
  const [showApprovals, setShowApprovals] = useState(false);
  const toggleApprovals = useCallback(() => {
    setShowApprovals((p) => !p);
    setShowDropdown(false);
    setShowRemDropdown(false);
  }, []);
  const fetchApprovals = useCallback(async () => {
    try {
      const res = await fetch("/api/permission-approvals", {
        credentials: "include",
      });
      if (!res.ok) {
        setApprovals([]);
        return;
      }
      const data = await res.json();
      setApprovals(Array.isArray(data) ? data : []);
    } catch {
      setApprovals([]);
    }
  }, []);
  // --- NOTIFICATIONS: tek yerde refetch fonksiyonu ---
  const refetchNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", { credentials: "include" });
      const data = await res.json();
      setNotifications(Array.isArray(data) ? data : []);
    } catch {
      setDialog({
        open: true,
        title: t("errorTitle"),
        size: "sm",
        content: <p>{t("notificationsFetchError")}</p>,
        actions: [
          {
            label: t("close"),
            variant: "danger",
            onClick: () => setDialog((d) => ({ ...d, open: false })),
          },
        ],
      });
    }
  }, [t]);

  const handleApprove = useCallback(async (id) => {
    try {
      const res = await fetch(`/api/permission-approvals/${id}/approve`, {
        method: "PATCH",
        credentials: "include",
      });
      if (res.ok) {
        setApprovals((a) => a.filter((x) => String(x.id) !== String(id)));
        notifyUpdate("approvals");
      }
    } catch {}
  }, []);

  const handleReject = useCallback(async (id) => {
    try {
      const res = await fetch(`/api/permission-approvals/${id}/reject`, {
        method: "PATCH",
        credentials: "include",
      });
      if (res.ok) {
        setApprovals((a) => a.filter((x) => String(x.id) !== String(id)));
        notifyUpdate("approvals");
      }
    } catch {}
  }, []);

  // Bildirimler (generic)
  const [notifications, setNotifications] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  // Telefon menüsü + tercih
  const [showPhoneMenu, setShowPhoneMenu] = useState(false);
  const [pushPref, setPushPref] = useState("1h");

  const [savingPref, setSavingPref] = useState(false);

  // Takvim / Reminders (server-side)
  const [reminders, setReminders] = useState([]);
  const [remindersLoading, setRemindersLoading] = useState(false);
  const [showRemDropdown, setShowRemDropdown] = useState(false);

  // Kullanıcı
  const [user, setUser] = useState({ role: null, uuid: null, ready: false });

  const isRootAdmin = useMemo(() => {
    return (
      String(user.role || "").toLowerCase() === "admin" &&
      String(user.uuid || "") === ROOT_ADMIN_UUID
    );
  }, [user.role, user.uuid]);
  const windowBoundsTR = () => {
    const now = new Date();
    const start = new Date(now);
    start.setHours(4, 0, 0, 0);
    if (now < start) start.setDate(start.getDate() - 1);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    return { start, end };
  };
  useEffect(() => {
    if (!isRootAdmin) return;
    fetchApprovals();
    const tmr = setInterval(fetchApprovals, 300000); // 5 dk = 300.000 ms
    return () => clearInterval(tmr);
  }, [isRootAdmin, fetchApprovals]);

  // Local "okundu" (non-admin)
  const [readIds, setReadIds] = useState(() => new Set());

  // Dialog (info/confirm/error)
  const [dialog, setDialog] = useState({
    open: false,
    title: "",
    content: null,
    actions: [],
    size: "sm",
  });
  const closeDialog = () => setDialog((d) => ({ ...d, open: false }));
  const confirmDialog = useCallback(
    ({
      title,
      description,
      confirmText = t("confirm"),
      cancelText = t("cancel"),
      tone = "primary",
    }) =>
      new Promise((resolve) => {
        setDialog({
          open: true,
          title,
          size: "sm",
          content: <p>{description}</p>,
          actions: [
            {
              label: cancelText,
              variant: "secondary",
              onClick: () => {
                closeDialog();
                resolve(false);
              },
            },
            {
              label: confirmText,
              variant: tone === "danger" ? "danger" : "primary",
              onClick: () => {
                closeDialog();
                resolve(true);
              },
              autoFocus: true,
            },
          ],
        });
      }),
    [t]
  );
  const showInfo = useCallback(
    (message, { title = t("infoTitle") } = {}) =>
      setDialog({
        open: true,
        title,
        size: "sm",
        content: <p>{message}</p>,
        actions: [{ label: t("ok"), variant: "primary", onClick: closeDialog }],
      }),
    [t]
  );
  const showError = useCallback(
    (message, { title = t("errorTitle") } = {}) =>
      setDialog({
        open: true,
        title,
        size: "sm",
        content: <p>{message}</p>,
        actions: [
          { label: t("close"), variant: "danger", onClick: closeDialog },
        ],
      }),
    [t]
  );
  const updatePushPref = useCallback(
    async (pref) => {
      setSavingPref(true);
      try {
        const res = await fetch("/api/push/pref", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ pref }),
        });
        if (!res.ok) throw new Error("pref-save-failed");
        setPushPref(pref);
        showInfo(t("pushPrefUpdated"), { title: t("ok") });
      } catch {
        showError(t("prefSaveFailed"));
      } finally {
        setSavingPref(false);
      }
    },
    [showInfo, showError, t]
  );

  // Push aboneliği
  const [subscribing, setSubscribing] = useState(false);
  // ---- Push sıklığı menüsü (TEST mod: 1m/3m/5m) ----
  const [showPushMenu, setShowPushMenu] = useState(false);
  const [savingPushPref, setSavingPushPref] = useState(false);
  const pushOptions = [{ key: "off", label: t("pushOff") }];
  const togglePushMenu = useCallback(() => {
    setShowPushMenu((p) => !p);
    setShowDropdown(false);
    setShowRemDropdown(false);
  }, []);
  const savePushPref = useCallback(
    async (pref) => {
      try {
        setSavingPushPref(true);
        const res = await fetch("/api/push/pref", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ pref }),
        });
        if (!res.ok) {
          const txt = await res.text().catch(() => "");
          throw new Error(txt || t("prefSaveFailed"));
        }
        setPushPref(pref);
        setShowPushMenu(false);
        showInfo(t("pushFreqUpdated"));
      } catch (e) {
        showError(e?.message || t("prefSaveFailed"));
      } finally {
        setSavingPushPref(false);
      }
    },
    [showInfo, showError, t]
  );

  const handleSubscribePush = useCallback(async () => {
    try {
      setSubscribing(true);
      await subscribeAdminPush();
      showInfo(t("subscribeAdminSuccess"));
    } catch (e) {
      showError(e?.message || t("subscribeFailed"));
    } finally {
      setSubscribing(false);
    }
  }, [showInfo, showError, t]);

  const formatMessage = (txt) => String(txt ?? "").replace(/\.\s*/g, ".\n");
  const isAdmin = useMemo(
    () => String(user.role || "").toLowerCase() === "admin",
    [user.role]
  );
  useEffect(() => {
    if (!user.ready || !isAdmin) return;
    (async () => {
      try {
        const res = await fetch("/api/push/pref", { credentials: "include" });
        if (!res.ok) return;
        const json = await res.json();
        if (json?.pref) {
          const p = String(json.pref).toLowerCase();
          setPushPref(p === "off" ? "off" : "1h"); // always ve diğerleri 1h'e düşer
        }
      } catch {}
    })();
  }, [user.ready, isAdmin]);

  // -------- Kullanıcı çöz --------
  useEffect(() => {
    let done = false;
    const resolveUser = async () => {
      if ((currentUser?.uuid || currentUser?.role) && !done) {
        setUser({
          role: currentUser.role ?? null,
          uuid: currentUser.uuid ?? null,
          ready: true,
        });
        return;
      }
      if (typeof window !== "undefined" && window.__CURRENT_USER__ && !done) {
        const u = window.__CURRENT_USER__;
        setUser({ role: u.role ?? null, uuid: u.uuid ?? null, ready: true });
        return;
      }
      try {
        const res = await fetch("/api/me", { credentials: "include" });
        if (!res.ok) throw new Error();
        const u = await res.json();
        if (!done)
          setUser({ role: u?.role ?? null, uuid: u?.id ?? null, ready: true });
      } catch {
        if (!done) setUser((prev) => ({ ...prev, ready: true }));
      }
    };
    resolveUser();
    return () => {
      done = true;
    };
  }, [currentUser]);

  // -------- Local okundu setini yükle --------
  useEffect(() => {
    if (!user.ready) return;
    const setFromStorage = () => setReadIds(loadReadSet(user.uuid));
    setFromStorage();
    const onStorage = (e) => {
      if (!user.ready) return;
      if (
        !e ||
        !("key" in e) ||
        e.key === null ||
        e.key === storageKeyFor(user.uuid)
      ) {
        setFromStorage();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [user.ready, user.uuid]);

  // -------- Bildirimleri çek --------
  useRefetchOnUpdate(
    ["notifications", "approvals", "reminders"],
    () => {
      refetchNotifications();
      fetchApprovals();
      refreshReminders();
    },
    { debounceMs: 150 }
  );

  useEffect(() => {
    let mounted = true;
    const fetchNotifications = () => {
      fetch("/api/notifications", { credentials: "include" })
        .then((res) => res.json())
        .then((data) => {
          if (!mounted) return;
          const arr = Array.isArray(data) ? data : [];
          setNotifications(arr);
        })
        .catch(() => {
          setDialog({
            open: true,
            title: t("errorTitle"),
            size: "sm",
            content: <p>{t("notificationsFetchError")}</p>,
            actions: [
              {
                label: t("close"),
                variant: "danger",
                onClick: () => setDialog((d) => ({ ...d, open: false })),
              },
            ],
          });
        });
    };
    fetchNotifications();
    const handler = () => fetchNotifications();
    window.addEventListener("notifications-updated", handler);
    return () => {
      mounted = false;
      window.removeEventListener("notifications-updated", handler);
    };
  }, [t]);

  // --- SW mesajlarını dinle → 'notifications-updated' tetikle ---
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const onMsg = (e) => {
      if (e?.data?.type === "notifications/refresh") {
        window.dispatchEvent(new Event("notifications-updated"));
        notifyUpdate("notifications");
      }
    };
    navigator.serviceWorker.addEventListener("message", onMsg);
    return () => navigator.serviceWorker.removeEventListener("message", onMsg);
  }, []);
  // Reminders için saatlik "şimdi" tik'i (re-render tetikleyici)
  const [nowTick, setNowTick] = useState(() => Date.now());

  // -------- Reminders: fetch + poll --------
  const refreshReminders = useCallback(async () => {
    try {
      setRemindersLoading(true);
      const res = await fetch("/api/reminders/me", { credentials: "include" });
      const json = await res.json();
      if (Array.isArray(json)) setReminders(json);
      else if (json && Array.isArray(json.data)) setReminders(json.data);
      else setReminders([]);
    } catch (_e) {
      setReminders([]);
    } finally {
      setRemindersLoading(false);
    }
  }, []);
  useEffect(() => {
    refreshReminders(); // ilk açılışta çek
    const HOUR = 60 * 60 * 1000;
    const tmr = setInterval(() => setNowTick(Date.now()), HOUR);
    return () => clearInterval(tmr);
  }, [refreshReminders]);

  // TR due parser
  const parseDue = (r) => {
    const iso = r?.due_at || r?.dueAt;
    if (iso) {
      const dt = new Date(iso);
      return isNaN(dt) ? null : dt;
    }
    const dateStr = r?.due_date || r?.dueDate;
    if (!dateStr) return null;
    let timeStr = r?.due_time || r?.dueTime || "00:00";
    timeStr = String(timeStr).slice(0, 5);
    const dt = new Date(`${dateStr}T${timeStr}:00+03:00`);
    return isNaN(dt) ? null : dt;
  };
  const remindersDue = useMemo(() => {
    const { start, end } = windowBoundsTR();
    return (reminders || [])
      .map((r) => ({ ...r, _dueAt: parseDue(r) }))
      .filter((r) => {
        if (!r._dueAt) return false;
        const tms = r._dueAt.getTime();
        return (
          tms >= start.getTime() &&
          tms < end.getTime() &&
          (r.status || "open") === "open"
        );
      })
      .sort((a, b) => a._dueAt - b._dueAt);
  }, [reminders]);
  const reminderCount = useMemo(() => remindersDue.length, [remindersDue]);
  useEffect(() => {
    const onFocus = () => setNowTick(Date.now());
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  // Tek reminder kapat (delete)
  const handleCloseReminder = useCallback(
    async (reminderId) => {
      if (!reminderId) return;
      setReminders((prev) =>
        (prev || []).filter(
          (r) => String(r.id || r.ID || r.reminder_id) !== String(reminderId)
        )
      );
      try {
        const res = await fetch(`/api/reminders/${reminderId}`, {
          method: "DELETE",
          credentials: "include",
        });
        if (!res.ok) {
          await refreshReminders();
          const txt = await res.text().catch(() => "");
          showError(txt || t("reminderCloseFailed"));
          return;
        }
        window.dispatchEvent(new Event("notifications-updated"));
        showInfo(t("reminderClosed"), { title: t("ok") });
        notifyUpdate("reminders");
        notifyUpdate("notifications");
      } catch (_e) {
        await refreshReminders();
        showError(t("networkReminderCloseFailed"));
      }
    },
    [refreshReminders, showError, showInfo, t]
  );

  // -------- Reminder Modal global --------
  const [reminderOpen, setReminderOpen] = useState(false);
  const [reminderTargetIds, setReminderTargetIds] = useState([]);
  const openReminder = useCallback((ids = []) => {
    setReminderTargetIds(Array.isArray(ids) ? ids : []);
    setReminderOpen(true);
  }, []);
  const closeReminder = useCallback(() => {
    setReminderOpen(false);
    setReminderTargetIds([]);
  }, []);

  // Visitors'tan event ile aç
  useEffect(() => {
    const handler = (e) => {
      const ids = e?.detail?.targetIds ?? [];
      openReminder(ids);
      setShowDropdown(false);
      setShowRemDropdown(false);
    };
    window.addEventListener("open-reminder", handler);
    return () => window.removeEventListener("open-reminder", handler);
  }, [openReminder]);

  // -------- Türetilmiş değerler --------
  const sortedNotifications = useMemo(() => {
    const arr = [...notifications].sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
    // sadece INSERT (Eklendi) olanları contact_id bazında tekilleştir
    return collapseInsertByContact(arr);
  }, [notifications]);

  const unreadCount = useMemo(() => {
    const base = sortedNotifications; // ekranda görünen (tekilleştirilmiş) liste
    if (isAdmin) return base.filter((n) => !n.read).length;
    return base.filter((n) => !readIds.has(toIdStr(n.id))).length;
  }, [isAdmin, sortedNotifications, readIds]);

  // -------- Handlers --------
  const toggleDropdown = useCallback(() => {
    setShowDropdown((prev) => !prev);
    setShowRemDropdown(false);
  }, []);
  const toggleRemDropdown = useCallback(() => {
    setShowRemDropdown((prev) => !prev);
    setShowDropdown(false);
  }, []);

  const markAsReadLocal = useCallback(
    (id) => {
      setReadIds((prev) => {
        const next = new Set(prev);
        const sid = toIdStr(id);
        if (!next.has(sid)) next.add(sid);
        saveReadSet(user.uuid, next);
        return next;
      });
    },
    [user.uuid]
  );

  const markAsReadDB = useCallback((id) => {
    setNotifications((prev) =>
      prev.map((n) =>
        n.id === id
          ? { ...n, read: true, read_at: new Date().toISOString() }
          : n
      )
    );
    fetch(`/api/notifications/${id}/read`, {
      method: "PATCH",
      credentials: "include",
    })
      .then((res) => {
        if (!res.ok) throw new Error("patch-failed");
        window.dispatchEvent(new Event("notifications-updated"));
      })
      .catch(() => {
        setNotifications((prev) =>
          prev.map((n) =>
            n.id === id ? { ...n, read: false, read_at: null } : n
          )
        );
      });
  }, []);

  const handleNotificationClick = useCallback(
    (n) => {
      if (n?.contact_id != null) {
        window.dispatchEvent(
          new CustomEvent("highlight-contact", {
            detail: { contactId: n.contact_id },
          })
        );
      }
      setShowDropdown(false);
      if (isAdmin) markAsReadDB(n.id);
      else markAsReadLocal(n.id);
    },
    [isAdmin, markAsReadDB, markAsReadLocal]
  );

  const deleteNotification = useCallback(
    (id) => {
      if (!isAdmin) return;
      fetch(`/api/notifications/admin/${id}`, {
        method: "DELETE",
        credentials: "include",
      })
        .then((res) => {
          if (res.ok) {
            setNotifications((prev) => prev.filter((x) => x.id !== id));
            window.dispatchEvent(new Event("notifications-updated"));
          } else {
            showError(t("notifDeleteFailed"));
          }
        })
        .catch(() => showError(t("notifDeleteFailed")));
    },
    [isAdmin, showError, t]
  );

  const clearAllNotifications = useCallback(async () => {
    if (!isAdmin) {
      showError(t("adminOnly"));
      return;
    }
    const ok = await confirmDialog({
      title: t("clearAllConfirmTitle"),
      description: t("clearAllConfirmDesc"),
      confirmText: t("confirmYesDelete"),
      cancelText: t("cancel"),
      tone: "danger",
    });
    if (!ok) return;

    try {
      const results = await Promise.all(
        notifications.map((n) =>
          fetch(`/api/notifications/admin/${n.id}`, {
            method: "DELETE",
            credentials: "include",
          })
        )
      );
      const allOk = results.every((res) => res.ok);
      if (allOk) {
        setNotifications([]);
        window.dispatchEvent(new Event("notifications-updated"));
        showInfo(t("clearedAll"));
      } else {
        showError(t("someDeleteFailed"));
      }
    } catch {
      showError(t("clearAllFailed"));
    }
  }, [isAdmin, notifications, confirmDialog, showError, showInfo, t]);

  const formatDateTime = (timestamp) =>
    new Date(timestamp).toLocaleString("tr-TR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  const formatDueCell = (r) => {
    if (r.due_at || r.dueAt) {
      try {
        return new Date(r.due_at || r.dueAt).toLocaleString("tr-TR", {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        });
      } catch {}
    }
    const d = (r.due_date || r.dueDate || "").replace(/-/g, "/");
    const tstr = (r.due_time || r.dueTime || "00:00").slice(0, 5);
    return `${d} ${tstr}`;
  };

  // ------------------- Render -------------------
  return (
    <div className={styles.headerBar}>
      <div className={styles.notifWrapper}>
        {/* Onay kutusu: sadece root admin */}
        {isRootAdmin && (
          <button
            className={styles.notifBtn}
            onClick={toggleApprovals}
            aria-label={t("approvals")}
            title={t("approvals")}
          >
            <FiMail />
            {approvals.length > 0 && (
              <span className={styles.notifCount}>{approvals.length}</span>
            )}
          </button>
        )}

        {showApprovals && isRootAdmin && (
          <div className={styles.notifDropdown}>
            <div className={styles.notifHeader}>
              <div>
                <span className={styles.notifTitle}>
                  {t("mailApprovalTitle")}
                </span>
              </div>
            </div>

            {approvals.length === 0 ? (
              <div className={styles.emptyNotif}>{t("noPending")}</div>
            ) : (
              <ul className={styles.notifList}>
                {approvals.map((a) => (
                  <li
                    key={a.id}
                    className={`${styles.notifItem} ${styles.unreadNotif}`}
                  >
                    <div className={styles.notifContent}>
                      <strong>{t("requestLabel")}</strong>{" "}
                      {a.type === "GRANT_MAIL" ? t("grantMailLabel") : a.type}
                      <br />
                      <small>
                        {t("approvalSentence", {
                          requester: a.requesterUsername || a.requesterId,
                          target: a.targetUsername || a.targetUserId,
                        })}
                      </small>
                      {a.note && (
                        <>
                          <br />
                          <small>
                            {t("noteLabel")} {a.note}
                          </small>
                        </>
                      )}
                    </div>
                    <div className={styles.reminderActions}>
                      <button
                        className={styles.clearAll}
                        onClick={() => handleApprove(a.id)}
                      >
                        {t("approveBtn")}
                      </button>
                      <button
                        className={styles.dangerBtn}
                        onClick={() => handleReject(a.id)}
                      >
                        {t("rejectBtn")}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Push abonelik */}
        {isAdmin && (
          <div
            className={styles.notifWrapper}
            style={{ position: "relative", display: "inline-block" }}
          >
            <button
              className={`${styles.iconBtn} ${styles.pushBtn}`}
              onClick={togglePushMenu}
              aria-label={t("pushMenuAria")}
              title={t("pushMenuAria")}
            >
              <FiPhoneCall className={styles.iconSvg} />
            </button>

            {showPushMenu && (
              <div className={styles.notifDropdown} style={{ minWidth: 260 }}>
                <div className={styles.notifHeader}>
                  <div>
                    <span className={styles.notifTitle}>
                      {t("pushMenuTitle")}
                    </span>
                  </div>
                </div>
                <ul className={styles.notifList}>
                  <li className={styles.notifItem}>
                    <button
                      className={styles.clearAll}
                      onClick={handleSubscribePush}
                      disabled={subscribing}
                      title={t("enableDeviceTitle")}
                    >
                      {subscribing
                        ? t("enablingDevice")
                        : t("enableNotificationsForDevice")}
                    </button>
                  </li>

                  {pushOptions.map((opt) => (
                    <li key={opt.key} className={styles.notifItem}>
                      <button
                        className={styles.clearAll}
                        onClick={() => savePushPref(opt.key)}
                        disabled={savingPushPref}
                        title={opt.label}
                        style={{ width: "100%", textAlign: "left" }}
                      >
                        {opt.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
        {showPhoneMenu && isAdmin && (
          <div className={styles.notifDropdown} style={{ minWidth: 260 }}>
            <div className={styles.notifHeader}>
              <div>
                <span className={styles.notifTitle}>{t("pushMenuTitle")}</span>
              </div>
            </div>

            <div className={styles.notifList} style={{ padding: 12 }}>
              <button
                className={styles.clearAll}
                disabled={subscribing}
                onClick={async () => {
                  try {
                    setSubscribing(true);
                    await subscribeAdminPush();
                    showInfo(t("subscribeSuccess"));
                  } catch (e) {
                    showError(e?.message || t("subscribeFailed"));
                  } finally {
                    setSubscribing(false);
                  }
                }}
                style={{ width: "100%", marginBottom: 10 }}
              >
                {subscribing ? t("subscribing") : t("subscribeThisDevice")}
              </button>

              <div style={{ display: "grid", gap: 6 }}>
                {[
                  { v: "always", label: t("pushAlways") },
                  { v: "1h", label: t("push1h") },
                ].map((opt) => (
                  <label
                    key={opt.v}
                    style={{ display: "flex", alignItems: "center", gap: 8 }}
                  >
                    <input
                      type="radio"
                      name="pushPref"
                      value={opt.v}
                      checked={pushPref === opt.v}
                      disabled={savingPref}
                      onChange={() => updatePushPref(opt.v)}
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Takvim (Reminders) butonu */}
        <button
          className={styles.calendarBtn}
          onClick={toggleRemDropdown}
          aria-label={t("remToggleAria")}
          title={t("calendar")}
        >
          <FaCalendarAlt />
          {reminderCount > 0 && (
            <span className={`${styles.remCount}`}>{reminderCount}</span>
          )}
        </button>

        {/* Bildirim zili */}
        <button
          className={styles.notifBtn}
          onClick={toggleDropdown}
          aria-label={t("notifToggleAria")}
          title={t("notifications")}
        >
          <FaBell />
          {unreadCount > 0 && (
            <span className={styles.notifCount}>{unreadCount}</span>
          )}
        </button>

        {/* Bildirim dropdown */}
        {showDropdown && (
          <div className={styles.notifDropdown}>
            <div className={styles.notifHeader}>
              <div>
                <span className={styles.notifTitle}>{t("notifications")}</span>
                <div />
                {isAdmin && (
                  <button
                    className={styles.clearAll}
                    onClick={clearAllNotifications}
                  >
                    {t("clearAll")}
                  </button>
                )}
              </div>
            </div>

            {sortedNotifications.length === 0 ? (
              <div className={styles.emptyNotif} aria-live="polite">
                {t("inboxEmpty")}
              </div>
            ) : (
              <ul className={styles.notifList}>
                {sortedNotifications.map((n) => {
                  const isReadForMe = isAdmin
                    ? !!n.read
                    : readIds.has(toIdStr(n.id));
                  return (
                    <li
                      key={`${n.id}-${n.created_at}`}
                      className={`${styles.notifItem} ${
                        isReadForMe ? styles.readNotif : styles.unreadNotif
                      }`}
                      onClick={() => handleNotificationClick(n)}
                    >
                      <div className={styles.notifContent}>
                        <br />
                        <span className={styles.message}>
                          {maskNotificationMessage(n.message, t)}
                        </span>
                        <span
                          className={styles.notifDivider}
                          aria-hidden="true"
                        />
                        <small className={styles.meta}>
                          <span className={styles.metaLabel}>
                            {t("createdAt")}
                          </span>{" "}
                          {formatDateTime(n.created_at)}
                          {isAdmin && n.read && n.read_at && (
                            <>
                              <br />
                              <span className={styles.metaLabel}>
                                {t("readAt")}
                              </span>{" "}
                              {formatDateTime(n.read_at)}
                            </>
                          )}
                        </small>
                      </div>

                      {isAdmin && (
                        <button
                          className={styles.notifDelete}
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteNotification(n.id);
                          }}
                          aria-label={t("notifDeleteAria")}
                          title={t("notifDeleteAria")}
                        >
                          <FaTimes />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {/* Takvim dropdown */}
        {showRemDropdown && (
          <div className={styles.notifDropdown}>
            <div className={styles.notifHeader}>
              <div>
                <span className={styles.notifTitle}>
                  {t("customerCalendar")}{" "}
                </span>
                <div />
              </div>
            </div>

            {remindersLoading ? (
              <div className={styles.emptyNotif} aria-live="polite">
                {t("loading")}
              </div>
            ) : remindersDue.length === 0 ? (
              <div className={styles.emptyNotif} aria-live="polite">
                {t("noReminders")}
              </div>
            ) : (
              <ul className={styles.notifList}>
                {remindersDue.map((r) => {
                  const rid = r.id || r.ID || r.reminder_id;
                  const contactId = r.contact_id || r.contactId;
                  return (
                    <li
                      key={rid}
                      className={`${styles.notifItem} ${styles.unreadNotif}`}
                    >
                      <div className={styles.notifContent}>
                        <strong>{r.note || t("defaultNote")}</strong>
                        <span
                          className={styles.notifDivider}
                          aria-hidden="true"
                        />
                        <small className={styles.meta}>
                          <span className={styles.metaLabel}>
                            {t("timeLabel")}
                          </span>{" "}
                          {formatDueCell(r)}
                        </small>
                      </div>
                      <div className={styles.reminderActions}>
                        <button
                          className={styles.clearAll}
                          onClick={() => {
                            window.dispatchEvent(
                              new CustomEvent("highlight-contact", {
                                detail: { contactId },
                              })
                            );
                            setShowRemDropdown(false);
                          }}
                          title={t("goToCustomerRowTitle")}
                        >
                          {t("go")}
                        </button>
                        <button
                          className={styles.dangerBtn}
                          onClick={() => handleCloseReminder(rid)}
                          title={t("closeThisReminderTitle")}
                        >
                          {t("close")}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>
      {/* DİL SEÇİCİ */}
      <div className={styles.langWrapper}>
        <LanguageSwitcher />
      </div>
      {/* Global Reminder Modal */}
      <Reminder
        open={reminderOpen}
        onCancel={closeReminder}
        targetIds={reminderTargetIds}
        title={t("reminderModalTitle")}
        onSuccess={async ({ error }) => {
          closeReminder();
          await refreshReminders();
          window.dispatchEvent(new Event("notifications-updated"));
          notifyUpdate("reminders");
          notifyUpdate("notifications");
          if (error) showError(t("reminderCreateFailed"));
          else showInfo(t("reminderCreated"), { title: t("ok") });
        }}
      />

      {/* Genel Modal */}
      <CenteredModal
        open={dialog.open}
        title={dialog.title}
        onClose={closeDialog}
        actions={dialog.actions}
        size={dialog.size}
      >
        {dialog.content}
      </CenteredModal>
    </div>
  );
};

export default Header;

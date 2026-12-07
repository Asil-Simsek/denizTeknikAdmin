/* eslint-disable no-unused-vars */
import ReminderQueue from "../components/ReminderQueue";
import React, {
  useEffect,
  useState,
  useRef,
  useCallback,
  useMemo,
} from "react";
import styles from "./Visitors.module.scss";
import {
  FaEnvelopeOpen,
  FaEnvelope,
  FaEdit,
  FaTrash,
  FaUsers,
} from "react-icons/fa";
import turkeyData from "../data/turkeyData.json";
import FormattedPriceInput from "../components/FormattedPriceInput";
import Spinner from "../components/src/components/Spinner";
import CenteredModal from "../components/ui/CenteredModal";
import {
  FaFileAlt,
  FaFilePdf,
  FaFileWord,
  FaFileExcel,
  FaFilePowerpoint,
  FaFileArchive,
  FaFileImage,
} from "react-icons/fa";
import Reminder from "../components/Reminder";
import { useTranslation } from "react-i18next";

/** Dosya ikonunu uzantıya göre seç */
const getFileIconByExt = (ext) => {
  const e = (ext || "").toLowerCase();
  if (["pdf"].includes(e))
    return <FaFilePdf className="fileIcon pdf" title="PDF" />;
  if (["doc", "docx"].includes(e))
    return <FaFileWord className="fileIcon word" title="Word" />;
  if (["xls", "xlsx", "csv"].includes(e))
    return <FaFileExcel className="fileIcon excel" title="Excel" />;
  if (["ppt", "pptx"].includes(e))
    return <FaFilePowerpoint className="fileIcon ppt" title="PowerPoint" />;
  if (["zip", "rar", "7z"].includes(e))
    return <FaFileArchive className="fileIcon archive" title="Arşiv" />;
  if (["png", "jpg", "jpeg", "svg", "gif", "webp"].includes(e))
    return <FaFileImage className="fileIcon image" title="Görsel" />;
  return <FaFileAlt className="fileIcon generic" title="Dosya" />;
};

const extOf = (name = "") => {
  const parts = name.split(".");
  return parts.length > 1 ? parts.pop().toLowerCase() : "";
};

const windowBoundsTR = () => {
  const now = new Date();
  const start = new Date(now);
  start.setHours(4, 0, 0, 0); // bugün 04:00
  if (now < start) start.setDate(start.getDate() - 1); // dünü alın
  const end = new Date(start);
  end.setDate(end.getDate() + 1); // ertesi gün 04:00
  return { start, end };
};

const modelOptions = [
  "Isı Pompası",
  "Klima",
  "Yerden Isıtma",
  "Hava Perdesi",
  "Diğer",
];
const typeOptions = ["Bireysel", "İşletme"];

/** Telefon & Email yardımcıları */
const onlyDigits = (s = "") => (s || "").replace(/\D/g, "");
const formatPhoneTRLive = (val) => {
  const d = onlyDigits(val);
  const localRaw = d.replace(/^90/, "");
  const local = localRaw.slice(0, 10);
  const p1 = local.slice(0, 3);
  const p2 = local.slice(3, 6);
  const p3 = local.slice(6, 8);
  const p4 = local.slice(8, 10);
  let out = "+90";
  if (p1) out += " " + p1;
  if (p2) out += " " + p2;
  if (p3) out += " " + p3;
  if (p4) out += " " + p4;
  return out;
};
const formatPhoneTR = (val) => {
  const local = onlyDigits(val).replace(/^90/, "").slice(-10);
  if (!local) return "";
  const p1 = local.slice(0, 3);
  const p2 = local.slice(3, 6);
  const p3 = local.slice(6, 8);
  const p4 = local.slice(8, 10);
  return `+90 ${p1} ${p2} ${p3} ${p4}`.trim();
};
const toTelHref = (val) => {
  const local = onlyDigits(val).replace(/^90/, "").slice(-10);
  return local ? `tel:+90${local}` : "#";
};

const isBlank = (v) => v == null || String(v).trim() === "";
const dashify = (v) => (isBlank(v) ? "-" : String(v).trim());
const formatProvinceDistrict = (province, district) =>
  `${dashify(province)} / ${dashify(district)}`;
const hasAt = (e) => (e || "").includes("@");

export default function Visitors() {
  const { t } = useTranslation(["visitors", "header"]);

  const LAST_UPDATED_LS_KEY = "db_usage_last_updated_v1";
  const USAGE_SNAPSHOT_LS_KEY = "db_usage_snapshot_v1";

  // toplu mail gönderim
  const [bulkSending, setBulkSending] = useState(false);
  // tekli mail gönderim
  const [singleSending, setSingleSending] = useState({}); // { [id]: boolean }

  const unitFactor = (unit) =>
    unit === "GB" ? 1024 * 1024 * 1024 : 1024 * 1024;
  const formatBytes = (bytes, unit) => {
    if (bytes == null) return "0";
    return (bytes / unitFactor(unit)).toFixed(1);
  };
  const [capacityValueInput, setCapacityValueInput] = useState(""); // sayı
  const [capacityUnitInput, setCapacityUnitInput] = useState("MB"); // "MB" | "GB"

  // Tekli mail formu açık/kapalı (satır bazında)
  const [singleOpen, setSingleOpen] = useState({});
  // Tekli mail formu verileri
  const [singleMail, setSingleMail] = useState({});
  const getSingle = (id) =>
    singleMail[id] || {
      subject: "",
      body: "",
      attachments: [],
      uploadProgress: {},
    };

  const toggleSingleOpen = (id) =>
    setSingleOpen((prev) => {
      const willOpen = !prev[id];
      if (!willOpen) {
        setSingleMail((pm) => ({
          ...pm,
          [id]: { subject: "", body: "", attachments: [], uploadProgress: {} },
        }));
      }
      return { ...prev, [id]: willOpen };
    });

  // Dosya kaldırma: BULK
  const removeBulkAttachment = (storedName) => {
    setAttachments((prev) => prev.filter((f) => f.storedName !== storedName));
  };
  // Dosya kaldırma: TEKLİ
  const removeSingleAttachment = (id, storedName) => {
    const current = getSingle(id);
    setSingleMail((prev) => ({
      ...prev,
      [id]: {
        ...current,
        attachments: current.attachments.filter(
          (f) => f.storedName !== storedName
        ),
      },
    }));
  };

  const [currentUser, setCurrentUser] = useState(null);
  const canSeeDb = !!currentUser?.permissions?.database;

  const [showBulkEmailForm, setShowBulkEmailForm] = useState(false);
  const [bulkSubject, setBulkSubject] = useState("");
  const [bulkBody, setBulkBody] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [uploadProgress, setUploadProgress] = useState({});
  const [missingFilter, setMissingFilter] = useState("");
  const [contacts, setContacts] = useState([]);
  const previewRef = useRef(null);
  const [expandedIds, setExpandedIds] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [editData, setEditData] = useState({});
  const [savingId, setSavingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [dbOpen, setDbOpen] = useState(false);
  const [userMap, setUserMap] = useState({});
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignUserId, setAssignUserId] = useState("");
  const [assigning, setAssigning] = useState(false);

  // === FRONTEND Reminder Modal
  const [reminderOpen, setReminderOpen] = useState(false);
  const [reminderTargetIds, setReminderTargetIds] = useState([]);

  // DB kullanım barı
  const [dbUsage, setDbUsage] = useState({
    totalBytes: 0,
    capacityBytes: 500 * 1024 * 1024, // 500MB
    percent: 0,
  });
  const [dbUsageError, setDbUsageError] = useState(null);
  const [dbUsageLoading, setDbUsageLoading] = useState(false);
  const [dbLastUpdated, setDbLastUpdated] = useState(null);
  const serverCapacityRef = useRef(500 * 1024 * 1024); // sunucu kapasitesi

  const usageColor = useMemo(() => {
    const p = dbUsage.percent || 0;
    if (p < 50) return "green";
    if (p < 75) return "yellow";
    if (p < 90) return "orange";
    return "red";
  }, [dbUsage.percent]);

  const usageHint = {
    green: t("visitors:usageSufficient"),
    yellow: t("visitors:usageSomeLeft"),
    orange: t("visitors:usageConsiderCleanup"),
    red: t("visitors:usageBackupDelete"),
  };

  const [usersArr, setUsersArr] = useState([]);
  const [manualModel, setManualModel] = useState("");
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState([]);
  const [custPolicy, setCustPolicy] = useState({ mode: "SELF", note: "" });

  useEffect(() => {
    (async () => {
      try {
        const r = await fetch("/api/customer-policy/me", {
          credentials: "include",
        });
        if (r.ok) {
          const j = await r.json();
          if (j && j.mode) setCustPolicy(j);
        }
      } catch (_) { /* empty */ }
    })();
  }, []);

  const [showForm, setShowForm] = useState(false);
  const [sortOption, setSortOption] = useState("date_desc");
  const [readFilter, setReadFilter] = useState("");

  // === REMINDERS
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

  const formatDueCell = (r) => {
    try {
      const dt =
        r?.due_at || r?.dueAt
          ? new Date(r.due_at || r.dueAt)
          : (() => {
              const d = r?.due_date || r?.dueDate;
              const t = (r?.due_time || r?.dueTime || "00:00").slice(0, 5);
              return d ? new Date(`${d}T${t}:00+03:00`) : null;
            })();
      if (!dt || isNaN(dt)) return "-";
      return dt
        .toLocaleString("tr-TR", {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          hour12: false,
        })
        .replace(/\./g, "/");
    } catch {
      return "-";
    }
  };

  const formatQueueDate = (q) => {
    const iso = q?.due_at || q?.scheduled_at || q?.scheduledAt;
    if (!iso) return "-";
    const dt = new Date(iso);
    if (isNaN(dt)) return "-";
    return dt
      .toLocaleString("tr-TR", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })
      .replace(/\./g, "/");
  };

  const [reminders, setReminders] = useState([]);
  const [remindersLoading, setRemindersLoading] = useState(false);
  const [queueById, setQueueById] = useState({});
  const [queueLoadingId, setQueueLoadingId] = useState({});

  const refreshReminderQueue = React.useCallback(async (contactId) => {
    if (!contactId) return;
    setQueueLoadingId((prev) => ({ ...prev, [contactId]: true }));
    try {
      const res = await fetch(`/api/reminder-queue?contactId=${contactId}`, {
        credentials: "include",
      });
      const data = await res.json();
      const list = Array.isArray(data)
        ? data
        : Array.isArray(data?.data)
        ? data.data
        : [];
      setQueueById((prev) => ({ ...prev, [contactId]: list }));
    } catch {
      setQueueById((prev) => ({ ...prev, [contactId]: [] }));
    } finally {
      setQueueLoadingId((prev) => ({ ...prev, [contactId]: false }));
    }
  }, []);

  const refreshReminders = React.useCallback(async () => {
    try {
      setRemindersLoading(true);
      const res = await fetch("/api/reminders/me", { credentials: "include" });
      const json = await res.json();
      if (Array.isArray(json)) setReminders(json);
      else if (json && Array.isArray(json.data)) setReminders(json.data);
      else setReminders([]);
    } catch (e) {
      setReminders([]);
    } finally {
      setRemindersLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshReminders();
    const scheduleNext04 = () => {
      const now = new Date();
      const next = new Date();
      next.setHours(4, 0, 0, 0);
      if (now >= next) next.setDate(next.getDate() + 1);
      const ms = next.getTime() - now.getTime();
      const tid = setTimeout(() => {
        refreshReminders();
        scheduleNext04();
      }, ms);
      return tid;
    };
    const tid = scheduleNext04();
    const onFocus = () => refreshReminders();
    window.addEventListener("focus", onFocus);
    return () => {
      clearTimeout(tid);
      window.removeEventListener("focus", onFocus);
    };
  }, [refreshReminders]);

  const _remindersDue = useMemo(() => {
    const { start, end } = windowBoundsTR();
    return (reminders || [])
      .map((r) => ({ ...r, _dueAt: parseDue(r) }))
      .filter((r) => {
        if (!r._dueAt) return false;
        const t = r._dueAt.getTime();
        return (
          t >= start.getTime() &&
          t < end.getTime() &&
          (r.status || "open") === "open"
        );
      })
      .sort((a, b) => a._dueAt - b._dueAt);
  }, [reminders]);

  const [sourceFilter, setSourceFilter] = useState("");
  const missingCounts = useMemo(() => {
    const counts = {
      [t("visitors:colPhone")]: 0,
      [t("visitors:colEmail")]: 0,
      [t("visitors:colProvinceDistrict")]: 0,
      [t("visitors:colModel")]: 0,
      [t("visitors:thPrice")]: 0,
      [t("visitors:thSold")]: 0,
    };
    contacts.forEach((c) => {
      if (!c.phone?.trim()) counts[t("visitors:colPhone")]++;
      if (!c.email?.trim()) counts[t("visitors:colEmail")]++;
      if (!c.province?.trim() || !c.district?.trim())
        counts[t("visitors:colProvinceDistrict")]++;
      if (!c.model?.trim()) counts[t("visitors:colModel")]++;
      if (!c.price) counts[t("visitors:thPrice")]++;
      if (c.sold !== true) counts[t("visitors:thSold")]++;
    });
    return counts;
  }, [contacts, t]);

  const formatNumber = (n) => {
    if (n > 9999) return "9999+";
    return new Intl.NumberFormat("tr-TR").format(n);
  };

  const formatPrice = (val) => {
    if (val == null || isNaN(val)) return "-";
    const num = Number(val) / 100;
    const formatted = new Intl.NumberFormat("tr-TR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(num);
    return `${formatted} ₺`;
  };

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch("/api/users?fields=id,name,username", {
          credentials: "include",
        });
        if (!res.ok) return;
        const arr = await res.json();
        if (!alive || !Array.isArray(arr)) return;

        const map = {};
        for (const u of arr) {
          const id = u?.id ?? u?.uuid;
          if (!id) continue;
          map[id] =
            u?.name || u?.username || u?.email || `${t("visitors:chooseUser")}`;
        }
        setUserMap(map);
        setUsersArr(arr);
      } catch {/* empty */}
    })();
    return () => {
      alive = false;
    };
  }, [t]);

  // Kaynak adını çözen yardımcı (id -> görünen ad)
  const getSource = useCallback(
    (c) => {
      const s = c?.source;
      if (s == null || String(s).trim() === "") return t("visitors:sourceForm");
      const key = String(s);
      return userMap[key] || key.trim();
    },
    [userMap, t]
  );

  const sourceOptions = useMemo(() => {
    const set = new Set(contacts.map(getSource));
    return Array.from(set).sort((a, b) => a.localeCompare(b, "tr"));
  }, [contacts, getSource]);

  const [newContact, setNewContact] = useState({
    name: "",
    email: "",
    phone: "",
    province: "",
    district: "",
    type: "",
    model: "",
    msg: "",
    price: "",
    sold: false,
    read: false,
  });
  const [manualModelNew, setManualModelNew] = useState("");
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    fetch("/api/me", { credentials: "include" })
      .then((res) => res.json())
      .then((data) => setCurrentUser(data))
      .catch((err) => console.error("Me verisi alınamadı ❌", err));
  }, []);

  // Dialog helpers
  const [dialog, setDialog] = useState({
    open: false,
    title: "",
    message: "",
    actions: [],
  });

  const closeDialog = useCallback(() => {
    setDialog((d) => ({ ...d, open: false }));
  }, []);

  const confirmDialog = useCallback(
    ({
      title = t("visitors:confirm"),
      message = "",
      confirmText = t("visitors:confirm"),
      cancelText = t("visitors:cancel"),
      variant = "primary",
    } = {}) =>
      new Promise((resolve) => {
        setDialog({
          open: true,
          title,
          message,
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
              variant,
              onClick: () => {
                closeDialog();
                resolve(true);
              },
              autoFocus: true,
            },
          ],
        });
      }),
    [closeDialog, t]
  );

  const openDialog = useCallback(
    ({
      title = t("visitors:infoTitle"),
      message = "",
      variant = "primary",
    }) => {
      setDialog({
        open: true,
        title,
        message,
        actions: [
          {
            label: t("visitors:ok"),
            variant,
            onClick: closeDialog,
            autoFocus: true,
          },
        ],
      });
    },
    [closeDialog, t]
  );

  const showInfo = useCallback(
    (msg, title = t("visitors:infoTitle")) =>
      openDialog({ title, message: msg, variant: "primary" }),
    [openDialog, t]
  );
  const showSuccess = useCallback(
    (msg) =>
      openDialog({
        title: t("visitors:successTitle"),
        message: msg,
        variant: "primary",
      }),
    [openDialog, t]
  );
  const showError = useCallback(
    (msg) =>
      openDialog({
        title: t("visitors:errorTitle"),
        message: msg,
        variant: "danger",
      }),
    [openDialog, t]
  );

  // Hata mesajını 1 kez göstermek için ref
  const capacityErrorShown = useRef(false);
  const readCustomCapacity = useCallback(() => {
    try {
      const raw = localStorage.getItem("db_capacity_custom");
      if (raw) {
        const obj = JSON.parse(raw);
        const val = Number(obj?.value);
        const unit = obj?.unit === "GB" ? "GB" : "MB";
        if (!isNaN(val) && val > 0) {
          return {
            value: val,
            unit,
            bytes: Math.round(
              val * (unit === "GB" ? 1024 * 1024 * 1024 : 1024 * 1024)
            ),
          };
        }
      }
    } catch (err) {
      console.error("db_capacity_custom okunurken hata:", err);
      if (!capacityErrorShown.current) {
        showError(
          t("visitors:dbCapacityReadErrorPrefix", {
            detail: err?.message || String(err),
          })
        );
        capacityErrorShown.current = true;
      }
    }
    const legacyMB = Number(localStorage.getItem("db_capacity_mb") || "");
    if (!isNaN(legacyMB) && legacyMB > 0) {
      return {
        value: legacyMB,
        unit: "MB",
        bytes: Math.round(legacyMB * 1024 * 1024),
      };
    }
    return null;
  }, [showError, t]);

  // Tek kayıt için modalı aç
  const openReminderFor = (id) => {
    setReminderTargetIds([id]);
    setReminderOpen(true);
  };
  // Toplu seçim için modalı aç
  const openBulkReminder = () => {
    if (!selectedIds.length) {
      showInfo(t("visitors:pleaseSelectCustomer"));
      return;
    }
    setReminderTargetIds([...selectedIds]);
    setReminderOpen(true);
  };

  const fetchUsageOnce = useCallback(async () => {
    if (!canSeeDb) return;
    setDbUsageLoading(true);
    setDbUsageError(null);
    try {
      const res = await fetch("/api/export/db-usage", {
        credentials: "include",
      });
      const data = await res.json();
      if (data && typeof data.totalBytes !== "undefined") {
        if (typeof data.capacityBytes === "number" && data.capacityBytes > 0) {
          serverCapacityRef.current = data.capacityBytes;
        }
        const custom = readCustomCapacity();
        const capacityBytes = custom
          ? custom.bytes
          : serverCapacityRef.current || 500 * 1024 * 1024;
        const totalBytes = data.totalBytes || 0;
        const percent = capacityBytes
          ? Number(((totalBytes / capacityBytes) * 100).toFixed(1))
          : 0;

        setDbUsage({ totalBytes, capacityBytes, percent });

        if (custom) {
          setCapacityValueInput(String(custom.value));
          setCapacityUnitInput(custom.unit);
        } else {
          setCapacityValueInput(
            String(Math.round(capacityBytes / 1024 / 1024))
          );
          setCapacityUnitInput("MB");
        }

        const now = new Date();
        setDbLastUpdated(now);
        try {
          localStorage.setItem(LAST_UPDATED_LS_KEY, now.toISOString());
          localStorage.setItem(
            USAGE_SNAPSHOT_LS_KEY,
            JSON.stringify({
              totalBytes,
              capacityBytes,
              percent,
              displayUnit: capacityUnitInput,
            })
          );
          const snapRaw = localStorage.getItem(USAGE_SNAPSHOT_LS_KEY);
          if (snapRaw) {
            const snap = JSON.parse(snapRaw);
            if (typeof snap?.totalBytes === "number") {
              const chosenCapacity =
                readCustomCapacity()?.bytes ??
                (typeof snap.capacityBytes === "number"
                  ? snap.capacityBytes
                  : null) ??
                (serverCapacityRef.current || 500 * 1024 * 1024);

              const percent = chosenCapacity
                ? Number(((snap.totalBytes / chosenCapacity) * 100).toFixed(1))
                : 0;
              setDbUsage({
                totalBytes: snap.totalBytes,
                capacityBytes: chosenCapacity,
                percent,
              });

              if (!readCustomCapacity()) {
                setCapacityUnitInput(snap.displayUnit === "GB" ? "GB" : "MB");
                if (snap.displayUnit === "GB") {
                  setCapacityValueInput(
                    String((chosenCapacity / 1024 / 1024 / 1024).toFixed(0))
                  );
                } else {
                  setCapacityValueInput(
                    String(Math.round(chosenCapacity / 1024 / 1024))
                  );
                }
              }
            }
          }
        } catch {/* empty */}
        setDbUsageError(null);
      } else if (data?.error) {
        setDbUsageError(data.error);
      }
    } catch (e) {
      setDbUsageError(e?.message || "Bilinmeyen hata");
    } finally {
      setDbUsageLoading(false);
    }
  }, [canSeeDb, capacityUnitInput, readCustomCapacity]);

  const handleSaveCapacity = useCallback(() => {
    const val = Number(capacityValueInput);
    const unit = capacityUnitInput === "GB" ? "GB" : "MB";
    if (isNaN(val) || val <= 0) {
      showError(
        t("visitors:dbCapacityReadErrorPrefix", {
          detail: t("visitors:confirm"),
        })
      );
      return;
    }
    const capacityBytes = Math.round(val * unitFactor(unit));
    localStorage.setItem(
      "db_capacity_custom",
      JSON.stringify({ value: val, unit })
    );
    localStorage.removeItem("db_capacity_mb");
    setDbUsage((prev) => {
      const percent = capacityBytes
        ? Number(((prev.totalBytes / capacityBytes) * 100).toFixed(1))
        : 0;
      return { ...prev, capacityBytes, percent };
    });
    showSuccess(t("visitors:dbCapacityUpdated"));
  }, [capacityValueInput, capacityUnitInput, showError, showSuccess, t]);

  const handleResetCapacity = useCallback(() => {
    localStorage.removeItem("db_capacity_custom");
    localStorage.removeItem("db_capacity_mb");
    const restored = serverCapacityRef.current || 500 * 1024 * 1024;
    setDbUsage((prev) => {
      const percent = restored
        ? Number(((prev.totalBytes / restored) * 100).toFixed(1))
        : 0;
      return { ...prev, capacityBytes: restored, percent };
    });
    setCapacityUnitInput("MB");
    setCapacityValueInput(String(Math.round(restored / 1024 / 1024)));
    showInfo(t("visitors:dbCapacityReset"));
  }, [showInfo, t]);

  useEffect(() => {
    const fetchContacts = () => {
      fetch("/api/contact")
        .then((res) => res.json())
        .then((data) => setContacts(data));
    };
    fetchContacts();

    const handler = () => {
      fetchContacts();
    };
    window.addEventListener("notifications-updated", handler);
    return () => {
      window.removeEventListener("notifications-updated", handler);
    };
  }, []);

  useEffect(() => {
    if (!canSeeDb) return;
    const custom = readCustomCapacity();
    if (custom) {
      setCapacityValueInput(String(custom.value));
      setCapacityUnitInput(custom.unit);
    }
    try {
      const iso = localStorage.getItem(LAST_UPDATED_LS_KEY);
      if (iso) setDbLastUpdated(new Date(iso));
    } catch {/* empty */}

    try {
      const raw = localStorage.getItem(USAGE_SNAPSHOT_LS_KEY);
      if (!raw) return;
      const snap = JSON.parse(raw);
      if (typeof snap?.totalBytes !== "number") return;
      const chosenCapacity =
        custom?.bytes ??
        (typeof snap.capacityBytes === "number" ? snap.capacityBytes : null) ??
        (serverCapacityRef.current || 500 * 1024 * 1024);

      const percent = chosenCapacity
        ? Number(((snap.totalBytes / chosenCapacity) * 100).toFixed(1))
        : 0;
      setDbUsage({
        totalBytes: snap.totalBytes,
        capacityBytes: chosenCapacity,
        percent,
      });

      if (!custom) {
        const unit = snap.displayUnit === "GB" ? "GB" : "MB";
        setCapacityUnitInput(unit);
        setCapacityValueInput(
          unit === "GB"
            ? String(Math.round(chosenCapacity / 1024 / 1024 / 1024))
            : String(Math.round(chosenCapacity / 1024 / 1024))
        );
      }
    } catch {/* empty */}
  }, [canSeeDb, readCustomCapacity]);

  // Reminder kapat
  const handleCloseReminder = useCallback(
    async (reminderId) => {
      if (!reminderId) return;
      setReminders((prev) =>
        (prev || []).filter((r) => {
          const rid = r.id || r.ID || r.reminder_id;
          return String(rid) !== String(reminderId);
        })
      );
      try {
        const res = await fetch(`/api/reminders/${reminderId}`, {
          method: "DELETE",
          credentials: "include",
        });
        if (!res.ok) {
          await refreshReminders();
          const txt = await res.text().catch(() => "");
          showError(txt || t("header:reminderCloseFailed"));
          return;
        }
        window.dispatchEvent(new Event("notifications-updated"));
        showSuccess(t("header:reminderClosed"));
      } catch (err) {
        await refreshReminders();
        showError(t("header:networkReminderCloseFailed"));
      }
    },
    [refreshReminders, setReminders, showError, showSuccess, t]
  );

  const handleToggleRead = useCallback((id, current, force = false) => {
    fetch(`/api/contact/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ read: !current }),
    }).then(() => {
      setContacts((prev) =>
        prev.map((c) => (c.id === id ? { ...c, read: !current } : c))
      );
      const hasActiveHighlight = highlightTimeouts.current.has(id);
      if (current && !hasActiveHighlight && !force) {
        setExpandedIds((prev) => prev.filter((eid) => eid !== id));
      }
    });
  }, []);

  const highlightTimeouts = useRef(new Map());
  const toggleExpand = useCallback(
    (id, highlight = false) => {
      const contact = contacts.find((c) => c.id === id);
      if (!contact) return;
      if (highlight) {
        const tryHighlight = (attempt = 0) => {
          const row = document.querySelector(`[data-id='${id}']`);
          if (!row) {
            if (attempt < 10) setTimeout(() => tryHighlight(attempt + 1), 100);
            return;
          }
          row.scrollIntoView({ behavior: "smooth", block: "end" });
          if (!highlightTimeouts.current.has(id)) {
            row.classList.remove(styles.highlightRow);
            void row.offsetWidth;
            row.classList.add(styles.highlightRow);
            const timeout = setTimeout(() => {
              row.classList.remove(styles.highlightRow);
              highlightTimeouts.current.delete(id);
            }, 5000);
            highlightTimeouts.current.set(id, timeout);
          }
        };
        tryHighlight();
        return;
      }
      const isExpanded = expandedIds.includes(id);
      setExpandedIds((prev) =>
        isExpanded ? prev.filter((e) => e !== id) : [...prev, id]
      );
      if (!contact.read) handleToggleRead(id, false);
    },
    [contacts, handleToggleRead, expandedIds]
  );

  useEffect(() => {
    const handler = (e) => {
      toggleExpand(e.detail.contactId, true);
    };
    window.addEventListener("highlight-contact", handler);
    return () => {
      window.removeEventListener("highlight-contact", handler);
    };
  }, [toggleExpand]);

  const handleDelete = async (id) => {
    if (deletingId) return;
    const contact = contacts.find((c) => c.id === id);
    const ok = await confirmDialog({
      title: t("visitors:confirmDeleteTitle"),
      message: t("visitors:confirmDeleteMsg", { name: contact?.name || "-" }),
      confirmText: t("visitors:confirmYesDelete") || t("visitors:delete"),
      variant: "danger",
    });
    if (!ok) return;

    setDeletingId(id);
    fetch(`/api/contact/${id}`, { method: "DELETE" })
      .then(async (res) => {
        if (res.ok) {
          setContacts((prev) => prev.filter((c) => c.id !== id));
          window.dispatchEvent(new Event("notifications-updated"));
          showSuccess(
            t("visitors:deletedSuccess", { name: contact?.name || "-" })
          );
        } else {
          const txt = await res.text().catch(() => "");
          showError(txt || t("visitors:deleteFailed"));
        }
      })
      .catch((err) => {
        console.error("❌ Silme hatası:", err);
        showError(t("visitors:deleteFailed"));
      })
      .finally(() => setDeletingId(null));
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const ok = await confirmDialog({
      title: t("visitors:bulkDeleteConfirmTitle"),
      message: t("visitors:bulkDeleteConfirmMsg", {
        count: selectedIds.length,
      }),
      confirmText: t("visitors:confirmYesDelete") || t("visitors:delete"),
      variant: "danger",
    });
    if (!ok) return;
    setBulkDeleting(true);
    setDialog({
      open: true,
      title: t("visitors:bulkDeletingTitle"), // örn: "İşlem sürüyor"
      message: t("visitors:bulkDeletingMessage"), // örn: "Müşteriler siliniyor. Lütfen bu sayfayı kapatmayın."
      actions: [], // buton yok, kapatılmasın
    });
    /* ⬆⬆⬆ */
    Promise.all(
      selectedIds.map((id) => fetch(`/api/contact/${id}`, { method: "DELETE" }))
    )
      .then((responses) => {
        setContacts((prev) => prev.filter((c) => !selectedIds.includes(c.id)));
        setSelectedIds([]);
        window.dispatchEvent(new Event("notifications-updated"));
        const allOk = responses.every((r) => r.ok);
        if (allOk)
          showSuccess(
            t("visitors:deletedSuccess", { name: "" }).replace("  kişisi", "")
          );
        else showError(t("visitors:bulkDeleteSomeFailed"));
      })
      .catch((err) => {
        console.error("❌ Toplu silme hatası:", err);
        showError(t("visitors:deleteFailed"));
      })
      .finally(() => {
        /* ⬇⬇⬇ EKLE: modalı kapat */
        setBulkDeleting(false);
        closeDialog();
        /* ⬆⬆⬆ */
      });
  };
  const handleBulkAssign = async () => {
    if (selectedIds.length === 0) {
      showInfo(t("visitors:pleaseSelectCustomer"));
      return;
    }
    if (!assignUserId) {
      showError(t("visitors:assignSelectUserError"));
      return;
    }

    const chosen =
      usersArr.find((u) => String(u.id || u.uuid) === String(assignUserId)) ||
      {};
    const isSelf =
      String(assignUserId) === String(currentUser?.id || currentUser?.uuid);
    const displayName =
      (isSelf
        ? currentUser?.name || currentUser?.username || currentUser?.email
        : chosen.name || chosen.username || chosen.email) ||
      t("visitors:chooseUser");

    const ok = await confirmDialog({
      title: t("visitors:assignConfirmTitle"),
      message: t("visitors:assignConfirmMsg", {
        count: selectedIds.length,
        displayName,
      }),
      confirmText: t("visitors:continue"),
    });
    if (!ok) return;

    try {
      setAssigning(true);
      const responses = await Promise.all(
        selectedIds.map((id) =>
          fetch(`/api/contact/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ source: assignUserId }),
          })
        )
      );
      const allOk = responses.every((r) => r.ok);

      setContacts((prev) =>
        prev.map((c) =>
          selectedIds.includes(c.id) ? { ...c, source: assignUserId } : c
        )
      );
      window.dispatchEvent(new Event("notifications-updated"));

      setAssignOpen(false);
      setAssignUserId("");
      setSelectedIds([]);

      if (allOk) showSuccess(t("visitors:assignedSuccess", { displayName }));
      else showError(t("visitors:assignedFailed"));
    } catch (err) {
      console.error("❌ Atama hatası:", err);
      showError(t("visitors:assignFailed"));
    } finally {
      setAssigning(false);
    }
  };

  const handleCheckboxChange = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleEdit = (id) => {
    const contact = contacts.find((c) => c.id === id);
    setEditingId(id);
    refreshReminderQueue(id);
    setEditData({
      name: contact.name,
      phone: contact.phone,
      email: contact.email,
      province: contact.province,
      district: contact.district,
      model: contact.model,
      price: contact.price,
      sold: contact.sold,
      type: contact.type,
      contact_notes: contact.contact_notes,
    });
    if (!modelOptions.includes(contact.model)) {
      setManualModel(contact.model);
    }
    setExpandedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const handleUpdate = async (id) => {
    if (savingId) return;
    if (editData.email && !hasAt(editData.email)) {
      showError(t("visitors:invalidEmail"));
      return;
    }
    const contact = contacts.find((c) => c.id === id);
    const ok = await confirmDialog({
      title: t("visitors:updateConfirmTitle"),
      message: t("visitors:updateConfirmMsg", { name: contact?.name || "-" }),
      confirmText: t("visitors:saveBtn"),
    });
    if (!ok) return;

    setSavingId(id);
    const finalData = {
      ...editData,
      phone: formatPhoneTR(editData.phone),
      model: editData.model === "Diğer" ? manualModel : editData.model,
    };
    const displayName = finalData?.name || contact?.name || "-";

    try {
      const res = await fetch(`/api/contact/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(finalData),
      });

      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        showError(txt || t("visitors:updatedFail", { name: displayName }));
        return;
      }

      await res.json();
      setContacts((prev) =>
        prev.map((c) => (c.id === id ? { ...c, ...finalData } : c))
      );
      window.dispatchEvent(new Event("notifications-updated"));
      setEditingId(null);
      showSuccess(t("visitors:updatedSuccess", { name: displayName }));
    } catch (err) {
      console.error("❌ Güncelleme hatası:", err);
      showError(t("visitors:updatedFail", { name: displayName }));
    } finally {
      setSavingId(null);
    }
  };

  const renderDistricts = (province) => {
    const city = turkeyData.find((item) => item.il === province);
    return city ? city.ilceler : [];
  };

  let filteredContacts = contacts.filter(
    (c) =>
      (c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.phone.includes(search)) &&
      (sourceFilter === "" || getSource(c) === sourceFilter) &&
      (readFilter === "" ? true : readFilter === "read" ? c.read : !c.read) &&
      (missingFilter === ""
        ? true
        : missingFilter === t("visitors:colPhone")
        ? !c.phone?.trim()
        : missingFilter === t("visitors:colEmail")
        ? !c.email?.trim()
        : missingFilter === t("visitors:colProvinceDistrict")
        ? !c.province?.trim() || !c.district?.trim()
        : missingFilter === t("visitors:colModel")
        ? !c.model?.trim()
        : missingFilter === t("visitors:thPrice")
        ? !c.price
        : missingFilter === t("visitors:thSold")
        ? c.sold !== true
        : true)
  );

  filteredContacts.sort((a, b) => {
    if (sortOption === "date_desc")
      return new Date(b.created_at) - new Date(a.created_at);
    if (sortOption === "date_asc")
      return new Date(a.created_at) - new Date(b.created_at);
    if (sortOption === "price_asc")
      return (
        (a.price == null ? Infinity : Number(a.price)) -
        (b.price == null ? Infinity : Number(b.price))
      );
    if (sortOption === "price_desc")
      return (
        (b.price == null ? -Infinity : Number(b.price)) -
        (a.price == null ? -Infinity : Number(a.price))
      );
    if (sortOption === "name_asc") return a.name.localeCompare(b.name);
    if (sortOption === "name_desc") return b.name.localeCompare(a.name);
    return 0;
  });

  const handleSaveToLocalStorage = () => {
    if (!newContact.name.trim()) {
      showError(t("visitors:nameRequired"));
      return;
    }
    if (newContact.email && !hasAt(newContact.email)) {
      showError(t("visitors:invalidEmail"));
      return;
    }
    const prepared = {
      ...newContact,
      phone: formatPhoneTR(newContact.phone),
      model: newContact.model === "Diğer" ? manualModelNew : newContact.model,
      contact_notes: newContact.contact_notes,
    };

    localStorage.setItem("pending_contact", JSON.stringify(prepared));
    setShowPreview(true);
    setTimeout(() => {
      previewRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }, 100);
  };

  const handleSubmitToServer = async () => {
    if (submitting) return;
    setSubmitting(true);
    const data = JSON.parse(localStorage.getItem("pending_contact"));
    const displayName = data?.name || "-";
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        showError(txt || t("visitors:submitFail", { name: displayName }));
        return;
      }
      const created = await res.json();

      setContacts((prev) => [...prev, created]);
      window.dispatchEvent(new Event("notifications-updated"));
      localStorage.removeItem("pending_contact");
      setShowPreview(false);
      setNewContact({
        name: "",
        email: "",
        phone: "",
        province: "",
        district: "",
        type: "",
        model: "",
        msg: "",
        price: "",
        sold: false,
        read: false,
      });
      setManualModelNew("");
      showSuccess(
        t("visitors:submitSuccess", { name: created?.name || displayName })
      );
    } catch (err) {
      console.error("❌ Kayıt hatası:", err);
      showError(t("visitors:submitFail", { name: displayName }));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {canSeeDb && (
        <div
          className={`${styles.dbUsageWrapper} ${dbOpen ? styles.open : ""}`}
        >
          {/* Başlık = Toggle */}
          <button
            type="button"
            className={styles.dbUsageToggle}
            onClick={() => setDbOpen((v) => !v)}
            aria-expanded={dbOpen}
            aria-controls="dbUsageContent"
          >
            <span className={styles.dbUsageTitle}>
              {t("visitors:dbPanelTitle")}
            </span>
            <svg
              className={styles.dbCaret}
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              width="18"
              height="18"
              aria-hidden="true"
              focusable="false"
            >
              <path
                d="M6 9l6 6 6-6"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          {/* Slide içerik */}
          <div
            id="dbUsageContent"
            className={`${styles.dbUsageContent} ${dbOpen ? styles.open : ""}`}
            aria-hidden={!dbOpen}
          >
            <div className={styles.dbUsageContentInner}>
              <div className={styles.dbUsageTrack}>
                <div
                  className={`${styles.dbUsageFill} ${styles[usageColor]}`}
                  style={{ width: `${Math.max(3, dbUsage.percent)}%` }}
                  aria-label={`Kullanım ${dbUsage.percent}%`}
                />
              </div>

              {(currentUser?.permissions?.admin ||
                currentUser?.permissions?.delete) && (
                <div
                  className={styles.dbCapacityControl}
                  style={{
                    marginTop: 10,
                    display: "flex",
                    gap: 8,
                    alignItems: "center",
                    flexWrap: "wrap",
                  }}
                >
                  <label
                    style={{ display: "flex", alignItems: "center", gap: 6 }}
                  >
                    {t("visitors:capacity")}
                    <input
                      type="number"
                      min={0.01}
                      step="any"
                      value={capacityValueInput}
                      onChange={(e) => setCapacityValueInput(e.target.value)}
                      style={{ width: 120, padding: "6px 8px" }}
                    />
                  </label>

                  <label
                    style={{ display: "flex", alignItems: "center", gap: 6 }}
                  >
                    {t("visitors:unit")}
                    <select
                      value={capacityUnitInput}
                      onChange={(e) => setCapacityUnitInput(e.target.value)}
                      style={{ padding: "6px 8px", textAlign: "center" }}
                    >
                      <option value="MB">MB</option>
                      <option value="GB">GB</option>
                    </select>
                  </label>

                  <button
                    type="button"
                    onClick={handleSaveCapacity}
                    className={styles.bulkSelect}
                  >
                    {t("visitors:save")}
                  </button>
                  <button
                    type="button"
                    onClick={handleResetCapacity}
                    className={styles.bulkCancel}
                  >
                    {t("visitors:reset")}
                  </button>
                  <button
                    type="button"
                    onClick={fetchUsageOnce}
                    disabled={dbUsageLoading}
                    className={styles.bulkSelect}
                    title={t("visitors:dbCalcTooltip")}
                  >
                    {dbUsageLoading ? (
                      <Spinner size={16} />
                    ) : (
                      t("visitors:compute")
                    )}
                  </button>
                </div>
              )}

              <div className={styles.dbUsageInfo}>
                {formatBytes(dbUsage.totalBytes, capacityUnitInput)}{" "}
                {capacityUnitInput} /
                {formatBytes(dbUsage.capacityBytes, capacityUnitInput)}{" "}
                {capacityUnitInput}
                <br />
                {t("visitors:totalUsage")} %{dbUsage.percent}
                <br />
                {dbLastUpdated && (
                  <>
                    {t("visitors:lastUpdated")}{" "}
                    {dbLastUpdated.toLocaleTimeString("tr-TR", {
                      year: "numeric",
                      month: "short",
                      day: "2-digit",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </>
                )}
              </div>

              <div className={`${styles.dbUsageHint} ${styles[usageColor]}`}>
                {dbUsageError
                  ? `${t("visitors:errorTitle")}: ${dbUsageError}`
                  : usageHint[usageColor]}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className={styles.container}>
        <h2 className={styles.header}>
          <FaUsers className={styles.headerIcon} />
          {t("visitors:tableTitle")}
          <FaUsers className={styles.headerIcon} />
        </h2>

        {/* === TOOLBAR === */}
        <div className={styles.toolbar}>
          <div className={styles.toolbarLeft}>
            {(currentUser?.permissions?.mail ||
              currentUser?.permissions?.delete) &&
              contacts.length > 0 &&
              selectedIds.length > 0 && (
                <div className={styles.bulkActions}>
                  <button
                    className={`${styles.bulkCancel} active`}
                    onClick={() => setSelectedIds([])}
                  >
                    {t("visitors:clearSelection")}
                  </button>

                  {selectedIds.length < contacts.length && (
                    <button
                      className={`${styles.bulkSelect} active`}
                      onClick={() => setSelectedIds(contacts.map((c) => c.id))}
                    >
                      {t("visitors:selectAll")}
                    </button>
                  )}

                  {["GLOBAL", "LEADER"].includes(
                    String(custPolicy.mode || "")
                  ) && (
                    <button
                      className={`${styles.bulkSelect} active`}
                      onClick={() => setAssignOpen(true)}
                      title={t("visitors:assignSelected")}
                    >
                      {t("visitors:assignSelected")}
                    </button>
                  )}

                  <button
                    className={`${styles.bulkSelect} active`}
                    onClick={openBulkReminder}
                    title={t("visitors:bulkReminder")}
                  >
                    {t("visitors:bulkReminder")}
                  </button>

                  {currentUser?.permissions?.delete && (
                    <button
                      className={`${styles.bulkDelete} active`}
                      onClick={handleBulkDelete}
                      style={{ background: "#e74c3c" }}
                    >
                      {t("visitors:deleteSelected")}
                    </button>
                  )}

                  {currentUser?.permissions?.mail && (
                    <button
                      className={`${styles.bulkEmail} active`}
                      onClick={() => setShowBulkEmailForm(!showBulkEmailForm)}
                    >
                      {t("visitors:sendBulkMail")}
                    </button>
                  )}
                </div>
              )}
          </div>

          <div className={styles.toolbarRight}>
            <button onClick={() => setShowForm(!showForm)}>
              {showForm
                ? t("visitors:newCustomerToggleClose")
                : t("visitors:newCustomerToggleOpen")}
            </button>
          </div>
        </div>

        {/* Yeni Müşteri Formu */}
        {showForm && (
          <div className={styles.newForm}>
            <h3
              style={{
                color: "#076a6b",
                textAlign: "center",
                fontSize: "30px",
              }}
            >
              {t("visitors:newCustomerTitle")}
            </h3>
            <input
              placeholder={t("visitors:namePlaceholder")}
              value={newContact.name}
              onChange={(e) =>
                setNewContact({ ...newContact, name: e.target.value })
              }
            />
            <input
              placeholder={t("visitors:phonePlaceholder")}
              inputMode="tel"
              value={newContact.phone}
              onFocus={() => {
                if (!newContact.phone)
                  setNewContact({ ...newContact, phone: "+90 " });
              }}
              onKeyDown={(e) => {
                const pos = e.target.selectionStart ?? 0;
                if ((e.key === "Backspace" || e.key === "Delete") && pos <= 4)
                  e.preventDefault();
              }}
              onChange={(e) =>
                setNewContact({
                  ...newContact,
                  phone: formatPhoneTRLive(e.target.value),
                })
              }
            />
            <input
              placeholder={t("visitors:emailPlaceholder")}
              value={newContact.email}
              onChange={(e) =>
                setNewContact({ ...newContact, email: e.target.value })
              }
            />
            <select
              value={newContact.province}
              onChange={(e) =>
                setNewContact({
                  ...newContact,
                  province: e.target.value,
                  district: "",
                })
              }
            >
              <option value="">{t("visitors:provinceSelect")}</option>
              {turkeyData.map((city) => (
                <option key={city.il} value={city.il}>
                  {city.il}
                </option>
              ))}
            </select>
            <select
              value={newContact.district}
              onChange={(e) =>
                setNewContact({ ...newContact, district: e.target.value })
              }
            >
              <option value="">{t("visitors:districtSelect")}</option>
              {renderDistricts(newContact.province).map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <select
              value={newContact.type}
              onChange={(e) =>
                setNewContact({ ...newContact, type: e.target.value })
              }
            >
              <option value="">{t("visitors:typeSelect")}</option>
              {typeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
            <select
              value={newContact.model}
              onChange={(e) =>
                setNewContact({ ...newContact, model: e.target.value })
              }
            >
              <option value="">{t("visitors:modelSelect")}</option>
              {modelOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
            {newContact.model === "Diğer" && (
              <input
                placeholder={t("visitors:otherModelPlaceholder")}
                value={manualModelNew}
                onChange={(e) => setManualModelNew(e.target.value)}
              />
            )}
            <textarea
              placeholder={t("visitors:messagePlaceholder")}
              value={newContact.msg}
              onChange={(e) =>
                setNewContact({ ...newContact, msg: e.target.value })
              }
            />
            <textarea
              placeholder={t("visitors:notesPlaceholder")}
              value={newContact.contact_notes}
              onChange={(e) =>
                setNewContact({ ...newContact, contact_notes: e.target.value })
              }
            />
            <div className={styles.previewBtn}>
              <button onClick={handleSaveToLocalStorage}>
                {t("visitors:saveToPreview")}
              </button>
            </div>
          </div>
        )}

        {/* Önizleme */}
        {showPreview && (
          <div className={styles.previewBox} ref={previewRef}>
            <h4>{t("visitors:previewBoxTitle")}</h4>
            {(() => {
              const data = JSON.parse(localStorage.getItem("pending_contact"));
              return (
                <>
                  <table className={`${styles.table} ${styles.previewTable}`}>
                    <thead>
                      <tr>
                        <th>{t("visitors:colName")}</th>
                        <th>{t("visitors:colPhone")}</th>
                        <th>{t("visitors:colEmail")}</th>
                        <th>{t("visitors:colProvinceDistrict")}</th>
                        <th>{t("visitors:colType")}</th>
                        <th>{t("visitors:colModel")}</th>
                        <th>{t("visitors:colMessage")}</th>
                        <th>{t("visitors:colNotes")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td data-label={`${t("visitors:colName")} :`}>
                          {data.name}
                        </td>
                        <td data-label={`${t("visitors:colPhone")} :`}>
                          {data.phone || "-"}
                        </td>
                        <td data-label={`${t("visitors:colEmail")} :`}>
                          {data.email || "-"}
                        </td>
                        <td
                          data-label={`${t("visitors:colProvinceDistrict")} :`}
                        >
                          {data.province || "-"} / {data.district || "-"}
                        </td>
                        <td data-label={`${t("visitors:colType")} :`}>
                          {data.type || "-"}
                        </td>
                        <td data-label={`${t("visitors:colModel")} :`}>
                          {data.model || "-"}
                        </td>
                        <td data-label={`${t("visitors:colMessage")} :`}>
                          {data.msg || "-"}
                        </td>
                        <td data-label={`${t("visitors:colNotes")} :`}>
                          {data.contact_notes || "-"}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                  <div className={styles.previewButtons}>
                    <button
                      onClick={handleSubmitToServer}
                      disabled={submitting}
                      style={{
                        background:
                          "linear-gradient(135deg, rgb(2.2, 106.44, 122.7) 0%, #0a9396 25%, rgb(66.16, 174.3, 153.12) 50%, rgb(117.64, 196.14, 180.42) 75%, rgb(2.2, 106.44, 122.7) 100%)",
                        backgroundSize: "800% 800%",
                      }}
                    >
                      {submitting ? (
                        <Spinner size={16} />
                      ) : (
                        t("visitors:submitAndPublish")
                      )}
                    </button>

                    <button
                      onClick={() => setShowPreview(false)}
                      style={{ visibility: submitting ? "hidden" : "visible" }}
                      className={styles.cancelBtn}
                    >
                      {t("visitors:cancelBtn")}
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        )}

        {/* TOPLU E-POSTA FORMU */}
        {showBulkEmailForm && (
          <div className={styles.bulkEmailForm}>
            <input
              type="text"
              placeholder={t("visitors:bulkSubjectPlaceholder")}
              value={bulkSubject}
              onChange={(e) => setBulkSubject(e.target.value)}
            />
            <div className={styles.attachmentsPreview}>
              {attachments.map((file, idx) => {
                const shownName = file.originalName || file.name || "";
                const ext = extOf(shownName);
                return (
                  <div key={idx} className={styles.fileItem}>
                    <span className={styles.fileIconWrap}>
                      {getFileIconByExt(ext)}
                    </span>
                    <span className={styles.fileName}>{shownName}</span>

                    <button
                      aria-label={t("visitors:delete")}
                      className={styles.removeBtn}
                      onClick={() => removeBulkAttachment(file.storedName)}
                      style={{
                        marginLeft: 8,
                        border: "none",
                        background: "transparent",
                        cursor: "pointer",
                        fontSize: 16,
                        lineHeight: 1,
                        color: "black",
                      }}
                    >
                      ×
                    </button>

                    <div className={styles.progressBar}>
                      <div
                        className={styles.progressFill}
                        style={{ width: `${uploadProgress[shownName] || 0}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {attachments.length > 0 && (
              <div style={{ marginTop: 8, color: "#2e7d32" }}>
                {t("visitors:filesReady")}
              </div>
            )}

            <div className={styles.textareaWrapper}>
              <textarea
                placeholder={t("visitors:bulkBodyPlaceholder")}
                value={bulkBody}
                onChange={(e) => setBulkBody(e.target.value)}
              />
              <label className={styles.attachIcon}>
                <input
                  type="file"
                  multiple
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.png,.jpg,.jpeg,.svg,.zip,.rar"
                  onChange={async (e) => {
                    const files = Array.from(e.target.files || []);
                    for (const file of files) {
                      if (file.size > 25 * 1024 * 1024) {
                        showError(
                          t("visitors:bulkUploadTooLarge", { name: file.name })
                        );
                        continue;
                      }
                      setUploadProgress((prev) => ({
                        ...prev,
                        [file.name]: 0,
                      }));
                      const formData = new FormData();
                      formData.append("file", file);
                      const xhr = new XMLHttpRequest();
                      xhr.open("POST", "/api/contact/upload-attachment", true);

                      xhr.upload.onprogress = (ev) => {
                        if (ev.lengthComputable) {
                          const percent = Math.round(
                            (ev.loaded * 100) / ev.total
                          );
                          setUploadProgress((prev) => ({
                            ...prev,
                            [file.name]: percent,
                          }));
                        }
                      };

                      xhr.onload = () => {
                        if (xhr.status === 200) {
                          const data = JSON.parse(xhr.responseText);
                          setUploadProgress((prev) => ({
                            ...prev,
                            [file.name]: 100,
                          }));
                          setAttachments((prev) => [...prev, data]);
                        } else {
                          showError(t("visitors:sendFailed"));
                        }
                      };

                      xhr.onerror = () =>
                        showError(t("visitors:sendFailedNetwork"));
                      xhr.send(formData);
                    }
                  }}
                  style={{ display: "none" }}
                />
                {/* Ataç ikonu */}
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.8}
                  stroke="currentColor"
                  className={styles.paperclip}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M21 12.5V17a5 5 0 01-10 0V7a3.5 3.5 0 017 0v9.5a2 2 0 01-4 0V9"
                  />
                </svg>
              </label>
            </div>

            <button
              disabled={bulkSending}
              onClick={async () => {
                const emails = contacts
                  .filter((c) => selectedIds.includes(c.id))
                  .map((c) => c.email);

                if (emails.length === 0) {
                  showInfo(t("visitors:bulkNoSelection"));
                  return;
                }

                const ok = await confirmDialog({
                  title: t("visitors:bulkSendConfirmTitle"),
                  message: t("visitors:bulkSendConfirmMsg", {
                    count: emails.length,
                  }),
                  confirmText: t("visitors:send"),
                });
                if (!ok) return;

                setBulkSending(true);

                const xhr = new XMLHttpRequest();
                xhr.open("POST", "/api/contact/send-bulk-email", true);

                xhr.upload.onprogress = (e) => {
                  if (e.lengthComputable) {
                    const percent = Math.round((e.loaded * 100) / e.total);
                    setUploadProgress(
                      attachments.reduce((acc, f) => {
                        const key = f.originalName || f.name || "";
                        acc[key] = percent;
                        return acc;
                      }, {})
                    );
                  }
                };

                const fd = new FormData();
                fd.append("recipients", JSON.stringify(emails));
                fd.append(
                  "subject",
                  bulkSubject || "Deniz Teknik Bilgilendirme"
                );
                fd.append("body", bulkBody || "");
                attachments.forEach((f) => {
                  if (f.storedName) fd.append("storedFiles", f.storedName);
                });

                xhr.onload = () => {
                  setBulkSending(false);
                  if (xhr.status === 200) {
                    showSuccess(t("visitors:sent"));
                    setAttachments([]);
                    setUploadProgress({});
                    setBulkSubject("");
                    setBulkBody("");
                    setSelectedIds([]);
                    setShowBulkEmailForm(false);
                  } else {
                    console.error("❌ Sunucu hatası:", xhr.responseText);
                    showError(t("visitors:sendFailed"));
                  }
                };

                xhr.onerror = () => {
                  setBulkSending(false);
                  showError(t("visitors:sendFailedNetwork"));
                };

                xhr.send(fd);
              }}
            >
              {bulkSending ? <Spinner size={16} /> : t("visitors:send")}
            </button>

            <button
              className={styles.cancelBtn}
              onClick={() => {
                setShowBulkEmailForm(false);
                setBulkSubject("");
                setBulkBody("");
                setAttachments([]);
                setUploadProgress({});
                setSelectedIds([]);
              }}
              style={{ visibility: bulkSending ? "hidden" : "visible" }}
            >
              {t("visitors:cancel")}
            </button>
          </div>
        )}

        {/* Arama & Filtreler */}
        <div className={styles.searchBar}>
          <input
            type="text"
            placeholder={t("visitors:searchPlaceholder")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className={styles.filterControls}>
          <select
            value={sortOption}
            onChange={(e) => setSortOption(e.target.value)}
          >
            <option value="date_desc">{t("visitors:sortNewest")}</option>
            <option value="date_asc">{t("visitors:sortOldest")}</option>
            <option value="price_asc">{t("visitors:sortPriceAsc")}</option>
            <option value="price_desc">{t("visitors:sortPriceDesc")}</option>
            <option value="name_asc">{t("visitors:sortNameAsc")}</option>
            <option value="name_desc">{t("visitors:sortNameDesc")}</option>
          </select>

          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
          >
            <option value="">{t("visitors:sourceAll")}</option>
            {sourceOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>

          <select
            value={readFilter}
            onChange={(e) => setReadFilter(e.target.value)}
          >
            <option value="">{t("visitors:readFilterAll")}</option>
            <option value="read">{t("visitors:readOnly")}</option>
            <option value="unread">{t("visitors:unreadOnly")}</option>
          </select>

          <select
            value={missingFilter}
            onChange={(e) => setMissingFilter(e.target.value)}
            title={
              missingFilter
                ? `${missingCounts[missingFilter]} ${t("visitors:missingAll")
                    .split(" ")[0]
                    .toLowerCase()}`
                : t("visitors:missingAll")
            }
          >
            <option value="">{t("visitors:missingAll")}</option>
            <option value={t("visitors:colPhone")}>
              {t("visitors:missingPhone", {
                count: formatNumber(missingCounts[t("visitors:colPhone")]),
              })}
            </option>
            <option value={t("visitors:colEmail")}>
              {t("visitors:missingEmail", {
                count: formatNumber(missingCounts[t("visitors:colEmail")]),
              })}
            </option>
            <option value={t("visitors:colProvinceDistrict")}>
              {t("visitors:missingProvinceDistrict", {
                count: formatNumber(
                  missingCounts[t("visitors:colProvinceDistrict")]
                ),
              })}
            </option>
            <option value={t("visitors:colModel")}>
              {t("visitors:missingModel", {
                count: formatNumber(missingCounts[t("visitors:colModel")]),
              })}
            </option>
            <option value={t("visitors:thPrice")}>
              {t("visitors:missingPrice", {
                count: formatNumber(missingCounts[t("visitors:thPrice")]),
              })}
            </option>
            <option value={t("visitors:thSold")}>
              {t("visitors:missingSold", {
                count: formatNumber(missingCounts[t("visitors:thSold")]),
              })}
            </option>
          </select>
        </div>

        {/* Tablo */}
        <table className={styles.table}>
          <colgroup>
            {Array.from({ length: 12 }).map((_, i) => (
              <col key={i} style={{ width: `${100 / 12}%` }} />
            ))}
          </colgroup>

          <thead>
            <tr>
              <th>{t("visitors:thSelect")}</th>
              <th>{t("visitors:thName")}</th>
              <th>{t("visitors:thPhone")}</th>
              <th>{t("visitors:thEmail")}</th>
              <th>{t("visitors:thProvinceDistrict")}</th>
              <th>{t("visitors:thModel")}</th>
              <th>{t("visitors:thPrice")}</th>
              <th>{t("visitors:thSold")}</th>
              <th>{t("visitors:thSource")}</th>
              <th>{t("visitors:thActions")}</th>
              <th>{t("visitors:thCreatedAt")}</th>
            </tr>
          </thead>

          <tbody>
            {filteredContacts.map((c) => (
              <React.Fragment key={c.id}>
                <tr
                  data-id={c.id}
                  className={`${!c.read ? styles.unreadRow : ""}`}
                  onClick={() => toggleExpand(c.id)}
                >
                  <td data-label={`${t("visitors:thSelect")} :`}>
                    {(currentUser?.permissions?.mail ||
                      currentUser?.permissions?.delete) && (
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(c.id)}
                        onChange={(e) => {
                          e.stopPropagation();
                          handleCheckboxChange(c.id);
                        }}
                      />
                    )}
                  </td>

                  <td data-label={`${t("visitors:thName")} :`}>
                    {dashify(c.name)}
                  </td>

                  <td
                    onClick={(e) => e.stopPropagation()}
                    data-label={`${t("visitors:thPhone")} :`}
                  >
                    {c.phone ? (
                      <a
                        href={toTelHref(c.phone)}
                        className={styles.telLink}
                        onClick={(e) => e.stopPropagation()}
                        title="Ara"
                      >
                        <span className={styles.flag}></span>
                        {formatPhoneTR(c.phone)}
                      </a>
                    ) : (
                      "-"
                    )}
                  </td>

                  <td data-label={`${t("visitors:thEmail")} :`}>
                    {dashify(c.email)}
                  </td>
                  <td data-label={`${t("visitors:thProvinceDistrict")} :`}>
                    {formatProvinceDistrict(c.province, c.district)}
                  </td>
                  <td data-label={`${t("visitors:thModel")} :`}>
                    {dashify(c.model)}
                  </td>
                  <td data-label={`${t("visitors:thPrice")} :`}>
                    {formatPrice(c.price)}
                  </td>
                  <td data-label={`${t("visitors:thSold")} :`}>
                    {c.sold ? (
                      <span className={styles.sold}>{t("visitors:sold")}</span>
                    ) : (
                      <span className={styles.unsold}>
                        {t("visitors:unsold")}
                      </span>
                    )}
                  </td>

                  <td data-label={`${t("visitors:thSource")} :`}>
                    {getSource(c)}
                  </td>

                  <td
                    data-label={`${t("visitors:thActions")} :`}
                    className={styles.actions}
                  >
                    <div className={styles.actionGroup}>
                      <button
                        className={`${styles.iconButton} ${styles.edit}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEdit(c.id);
                        }}
                        disabled={deletingId === c.id}
                        title={
                          deletingId === c.id
                            ? t("visitors:deleting")
                            : t("visitors:edit")
                        }
                      >
                        {deletingId === c.id ? (
                          <Spinner size={14} />
                        ) : (
                          <FaEdit />
                        )}
                      </button>

                      {currentUser?.permissions?.delete && (
                        <button
                          className={`${styles.iconButton} ${styles.delete}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(c.id);
                          }}
                          disabled={deletingId === c.id}
                          title={t("visitors:delete")}
                        >
                          {deletingId === c.id ? (
                            <Spinner size={14} />
                          ) : (
                            <FaTrash />
                          )}
                        </button>
                      )}
                    </div>
                  </td>

                  <td
                    data-label={`${t("visitors:thCreatedAt")} :`}
                    className={styles.createdAtCell}
                  >
                    {new Date(c.created_at).toLocaleDateString("tr-TR", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </td>
                </tr>

                {expandedIds.includes(c.id) && (
                  <tr
                    className={`detailsRow ${
                      expandedIds.indexOf(c.id) === 0
                        ? "firstDetailsRow"
                        : "middleDetailsRow"
                    }`}
                  >
                    <td
                      colSpan="11"
                      className={styles.messageCon}
                      style={{ borderLeft: "4px solid #0a9396" }}
                    >
                      {/* Mesaj & Notlar */}
                      <div className={styles.messageBlock}>
                        <p>
                          <strong>{t("visitors:message")}</strong>{" "}
                          {c.msg || "-"}
                        </p>

                        <div className={styles.notesBlock}>
                          <strong>{t("visitors:customerProductNote")}</strong>
                          <textarea
                            value={
                              editingId === c.id
                                ? editData.contact_notes || ""
                                : c.contact_notes || ""
                            }
                            onChange={(e) => {
                              if (editingId === c.id) {
                                setEditData({
                                  ...editData,
                                  contact_notes: e.target.value,
                                });
                              }
                            }}
                            disabled={editingId !== c.id}
                            placeholder={t("visitors:notesInputPlaceholder")}
                            className={styles.contactNotesTextarea}
                          />

                          {/* Takvim Kuyruğu (reminder_queue) */}
                          <div
                            style={{ marginTop: 8, display: "grid", gap: 6 }}
                          >
                            {queueLoadingId[c.id] ? (
                              <div style={{ opacity: 0.7 }}>
                                {t("visitors:queueLoading")}
                              </div>
                            ) : (
                              (() => {
                                const list = (queueById[c.id] || [])
                                  .slice()
                                  .sort(
                                    (a, b) =>
                                      new Date(
                                        a.due_at ||
                                          a.scheduled_at ||
                                          a.scheduledAt
                                      ) -
                                      new Date(
                                        b.due_at ||
                                          b.scheduled_at ||
                                          b.scheduledAt
                                      )
                                  );
                                if (!list.length) {
                                  return (
                                    <div style={{ opacity: 0.7 }}>
                                      {t("visitors:queueEmpty")}
                                    </div>
                                  );
                                }
                                return list.map((q) => (
                                  <div
                                    key={q.id}
                                    style={{
                                      display: "flex",
                                      alignItems: "center",
                                      gap: 8,
                                      padding: "6px 8px",
                                      border: "1px dashed #9ad1cc",
                                      borderRadius: 6,
                                      background: "#f6fffe",
                                    }}
                                    onClick={(e) => e.stopPropagation()}
                                    title={t("visitors:queueTitle")}
                                  >
                                    <span style={{ flex: 1 }}>
                                      {q.note || t("header:defaultNote")} —{" "}
                                      {formatQueueDate(q)}
                                    </span>
                                    <button
                                      className={styles.cancelBtn}
                                      style={{
                                        background: "#e74c3c",
                                        padding: "4px 8px",
                                        lineHeight: 1.2,
                                      }}
                                      onClick={async (e) => {
                                        e.stopPropagation();
                                        try {
                                          await fetch(
                                            `/api/reminder-queue/${q.id}`,
                                            {
                                              method: "DELETE",
                                              credentials: "include",
                                            }
                                          );
                                        } finally {
                                          await refreshReminderQueue(c.id);
                                        }
                                      }}
                                      aria-label={t(
                                        "visitors:queueDeleteTooltip"
                                      )}
                                      title={t("visitors:queueDeleteTooltip")}
                                    >
                                      X
                                    </button>
                                  </div>
                                ));
                              })()
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Düzenleme Formu */}
                      {editingId === c.id && (
                        <div className={styles.editForm}>
                          <input
                            value={editData.name}
                            onChange={(e) =>
                              setEditData({ ...editData, name: e.target.value })
                            }
                            placeholder={t("visitors:inputName")}
                          />
                          <input
                            value={editData.phone}
                            inputMode="tel"
                            onFocus={() => {
                              if (!editData.phone)
                                setEditData({ ...editData, phone: "+90 " });
                            }}
                            onKeyDown={(e) => {
                              const pos = e.target.selectionStart ?? 0;
                              if (
                                (e.key === "Backspace" || e.key === "Delete") &&
                                pos <= 4
                              )
                                e.preventDefault();
                            }}
                            onChange={(e) =>
                              setEditData({
                                ...editData,
                                phone: formatPhoneTRLive(e.target.value),
                              })
                            }
                            placeholder={t("visitors:inputPhone")}
                          />
                          <input
                            value={editData.email}
                            onChange={(e) =>
                              setEditData({
                                ...editData,
                                email: e.target.value,
                              })
                            }
                            placeholder={t("visitors:inputEmail")}
                          />

                          <select
                            value={editData.province}
                            onChange={(e) =>
                              setEditData({
                                ...editData,
                                province: e.target.value,
                                district: "",
                              })
                            }
                          >
                            <option value="">
                              {t("visitors:selectProvince")}
                            </option>
                            {turkeyData.map((city) => (
                              <option key={city.il} value={city.il}>
                                {city.il}
                              </option>
                            ))}
                          </select>

                          <select
                            value={editData.district}
                            onChange={(e) =>
                              setEditData({
                                ...editData,
                                district: e.target.value,
                              })
                            }
                          >
                            <option value="">
                              {t("visitors:selectDistrict")}
                            </option>
                            {renderDistricts(editData.province).map((dist) => (
                              <option key={dist} value={dist}>
                                {dist}
                              </option>
                            ))}
                          </select>

                          <select
                            value={editData.model}
                            onChange={(e) =>
                              setEditData({
                                ...editData,
                                model: e.target.value,
                              })
                            }
                          >
                            <option value="">
                              {t("visitors:selectModel")}
                            </option>
                            {modelOptions.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>

                          {editData.model === "Diğer" && (
                            <input
                              value={manualModel}
                              onChange={(e) => setManualModel(e.target.value)}
                              placeholder={t("visitors:otherModelWrite")}
                            />
                          )}

                          <FormattedPriceInput
                            value={editData.price}
                            onChange={(val) =>
                              setEditData((prev) => ({ ...prev, price: val }))
                            }
                          />

                          <div className={styles.soldCheckGroup}>
                            <label>
                              <input
                                type="radio"
                                name={`sold-${c.id}`}
                                checked={editData.sold === true}
                                onChange={() =>
                                  setEditData({ ...editData, sold: true })
                                }
                              />
                              {t("visitors:soldYes")}&nbsp;&nbsp;&nbsp;&nbsp;
                            </label>
                            <label>
                              <input
                                type="radio"
                                name={`sold-${c.id}`}
                                checked={editData.sold === false}
                                onChange={() =>
                                  setEditData({ ...editData, sold: false })
                                }
                              />
                              {t("visitors:soldNo")}
                            </label>
                          </div>

                          <div className={styles.editButtons}>
                            <button
                              className={styles.saveBtn}
                              onClick={() => handleUpdate(c.id)}
                              disabled={savingId === c.id}
                            >
                              {savingId === c.id ? (
                                <Spinner size={16} />
                              ) : (
                                t("visitors:saveBtn")
                              )}
                            </button>

                            {/* Tekli Takvim */}
                            <button
                              className={styles.bulkEmail}
                              onClick={(e) => {
                                e.stopPropagation();
                                openReminderFor(c.id);
                              }}
                              title={t("visitors:calendarBtn")}
                              style={{ marginLeft: 8 }}
                            >
                              {t("visitors:calendarBtn")}
                            </button>

                            <button
                              className={styles.cancelBtn}
                              onClick={() => {
                                const original = contacts.find(
                                  (item) => item.id === c.id
                                );
                                setEditData({
                                  name: original.name,
                                  phone: original.phone,
                                  email: original.email,
                                  province: original.province,
                                  district: original.district,
                                  model: original.model,
                                  price: original.price,
                                  sold: original.sold,
                                  type: original.type,
                                  contact_notes: original.contact_notes,
                                });
                                setEditingId(null);
                              }}
                              style={{
                                visibility:
                                  savingId === c.id ? "hidden" : "visible",
                                background: "#e74c3c",
                              }}
                            >
                              {t("visitors:revertBtn")}
                            </button>
                          </div>
                        </div>
                      )}

                      {/* E-posta Aksiyonları */}
                      {currentUser?.permissions?.mail && (
                        <div onClick={(e) => e.stopPropagation()}>
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "center",
                              marginTop: "6px",
                            }}
                            className={styles.emailBtn}
                          >
                            {!singleOpen[c.id] && (
                              <button
                                className={styles.bulkEmail}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleSingleOpen(c.id);
                                }}
                                style={{ marginBottom: 4, marginTop: 4 }}
                              >
                                {t("visitors:newEmail")}
                              </button>
                            )}

                            <button
                              className={styles.bulkEmail}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!c.email) {
                                  showInfo(t("visitors:emailNoAddress"));
                                  return;
                                }
                                window.open(
                                  `/mail?email=${encodeURIComponent(c.email)}`,
                                  "_blank",
                                  "noopener"
                                );
                              }}
                              style={{
                                marginLeft: 8,
                                marginBottom: 4,
                                marginTop: 4,
                                marginRight: 8,
                              }}
                              title={t("visitors:emailHistoryTooltip")}
                            >
                              {t("visitors:emailHistory")}
                            </button>
                          </div>

                          {/* Tekli Mail Formu */}
                          {singleOpen[c.id] && (
                            <div className={styles.bulkEmailForm}>
                              <input
                                type="text"
                                placeholder={t(
                                  "visitors:singleSubjectPlaceholder"
                                )}
                                value={getSingle(c.id).subject}
                                onChange={(e) =>
                                  setSingleMail((prev) => ({
                                    ...prev,
                                    [c.id]: {
                                      ...getSingle(c.id),
                                      subject: e.target.value,
                                    },
                                  }))
                                }
                              />

                              <div className={styles.attachmentsPreview}>
                                {getSingle(c.id).attachments.map(
                                  (file, idx) => {
                                    const shownName =
                                      file.originalName || file.name || "";
                                    const ext = extOf(shownName);
                                    const progress =
                                      getSingle(c.id).uploadProgress[
                                        shownName
                                      ] || 0;

                                    return (
                                      <div
                                        key={idx}
                                        className={styles.fileItem}
                                      >
                                        <span className={styles.fileIconWrap}>
                                          {getFileIconByExt(ext)}
                                        </span>
                                        <span className={styles.fileName}>
                                          {shownName}
                                        </span>

                                        <button
                                          aria-label={t("visitors:delete")}
                                          className={styles.removeBtn}
                                          onClick={() =>
                                            removeSingleAttachment(
                                              c.id,
                                              file.storedName
                                            )
                                          }
                                          style={{
                                            marginLeft: 8,
                                            border: "none",
                                            background: "transparent",
                                            cursor: "pointer",
                                            fontSize: 16,
                                            lineHeight: 1,
                                            color: "black",
                                          }}
                                        >
                                          ×
                                        </button>

                                        <div className={styles.progressBar}>
                                          <div
                                            className={styles.progressFill}
                                            style={{ width: `${progress}%` }}
                                          />
                                        </div>
                                      </div>
                                    );
                                  }
                                )}
                              </div>

                              {getSingle(c.id).attachments.length > 0 && (
                                <div style={{ marginTop: 8, color: "#2e7d32" }}>
                                  {t("visitors:filesReady")}
                                </div>
                              )}

                              <div className={styles.textareaWrapper}>
                                <textarea
                                  placeholder={t(
                                    "visitors:singleBodyPlaceholder"
                                  )}
                                  value={getSingle(c.id).body}
                                  onChange={(e) =>
                                    setSingleMail((prev) => ({
                                      ...prev,
                                      [c.id]: {
                                        ...getSingle(c.id),
                                        body: e.target.value,
                                      },
                                    }))
                                  }
                                />

                                <label className={styles.attachIcon}>
                                  <input
                                    type="file"
                                    multiple
                                    accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.png,.jpg,.jpeg,.svg,.zip,.rar"
                                    onChange={async (e) => {
                                      const files = Array.from(
                                        e.target.files || []
                                      );
                                      for (const file of files) {
                                        if (file.size > 25 * 1024 * 1024) {
                                          showError(
                                            t("visitors:bulkUploadTooLarge", {
                                              name: file.name,
                                            })
                                          );
                                          continue;
                                        }
                                        setSingleMail((prev) => {
                                          const cur = prev[c.id] || {
                                            subject: "",
                                            body: "",
                                            attachments: [],
                                            uploadProgress: {},
                                          };
                                          return {
                                            ...prev,
                                            [c.id]: {
                                              ...cur,
                                              uploadProgress: {
                                                ...cur.uploadProgress,
                                                [file.name]: 0,
                                              },
                                            },
                                          };
                                        });

                                        const formData = new FormData();
                                        formData.append("file", file);

                                        const xhr = new XMLHttpRequest();
                                        xhr.open(
                                          "POST",
                                          "/api/contact/upload-attachment",
                                          true
                                        );

                                        xhr.upload.onprogress = (ev) => {
                                          if (ev.lengthComputable) {
                                            const percent = Math.round(
                                              (ev.loaded * 100) / ev.total
                                            );
                                            setSingleMail((prev) => {
                                              const cur = prev[c.id] || {
                                                subject: "",
                                                body: "",
                                                attachments: [],
                                                uploadProgress: {},
                                              };
                                              return {
                                                ...prev,
                                                [c.id]: {
                                                  ...cur,
                                                  uploadProgress: {
                                                    ...cur.uploadProgress,
                                                    [file.name]: percent,
                                                  },
                                                },
                                              };
                                            });
                                          }
                                        };

                                        xhr.onload = () => {
                                          if (xhr.status === 200) {
                                            const data = JSON.parse(
                                              xhr.responseText
                                            ); // { originalName, storedName }
                                            setSingleMail((prev) => {
                                              const cur = prev[c.id] || {
                                                subject: "",
                                                body: "",
                                                attachments: [],
                                                uploadProgress: {},
                                              };
                                              return {
                                                ...prev,
                                                [c.id]: {
                                                  ...cur,
                                                  attachments: [
                                                    ...(cur.attachments || []),
                                                    data,
                                                  ],
                                                  uploadProgress: {
                                                    ...cur.uploadProgress,
                                                    [file.name]: 100,
                                                  },
                                                },
                                              };
                                            });
                                          } else {
                                            showError(t("visitors:sendFailed"));
                                          }
                                        };

                                        xhr.onerror = () =>
                                          showError(
                                            t("visitors:sendFailedNetwork")
                                          );
                                        xhr.send(formData);
                                      }

                                      e.target.value = "";
                                    }}
                                    style={{ display: "none" }}
                                  />

                                  {/* 📎 Ataç ikonu */}
                                  <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    strokeWidth={1.8}
                                    stroke="currentColor"
                                    className={styles.paperclip}
                                  >
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      d="M21 12.5V17a5 5 0 01-10 0V7a3.5 3.5 0 017 0v9.5a2 2 0 01-4 0V9"
                                    />
                                  </svg>
                                </label>
                              </div>

                              <div
                                style={{
                                  display: "flex",
                                  gap: 8,
                                  marginTop: 8,
                                }}
                              >
                                <button
                                  disabled={!!singleSending[c.id]}
                                  onClick={async (e) => {
                                    e.stopPropagation();

                                    const {
                                      subject,
                                      body,
                                      attachments: atts,
                                    } = getSingle(c.id);
                                    const contact = contacts.find(
                                      (x) => x.id === c.id
                                    );

                                    const ok = await confirmDialog({
                                      title: t(
                                        "visitors:singleSendConfirmTitle"
                                      ),
                                      message: t(
                                        "visitors:singleSendConfirmMsg",
                                        {
                                          name: contact?.name || "-",
                                          email: contact?.email || "-",
                                        }
                                      ),
                                      confirmText: t("visitors:send"),
                                    });
                                    if (!ok) return;

                                    setSingleSending((prev) => ({
                                      ...prev,
                                      [c.id]: true,
                                    }));

                                    const files = Array.from(
                                      new Set(
                                        (atts || [])
                                          .map((f) => f?.storedName)
                                          .filter(Boolean)
                                      )
                                    );

                                    const fd = new FormData();
                                    fd.append(
                                      "subject",
                                      subject || "Deniz Teknik Bilgilendirme"
                                    );
                                    fd.append("body", body || "");
                                    files.forEach((name) =>
                                      fd.append("storedFiles", name)
                                    );

                                    const xhr = new XMLHttpRequest();
                                    xhr.open(
                                      "POST",
                                      `/api/contact/${c.id}/send-email`,
                                      true
                                    );

                                    xhr.upload.onprogress = (ev) => {
                                      if (ev.lengthComputable) {
                                        const percent = Math.round(
                                          (ev.loaded * 100) / ev.total
                                        );
                                        setSingleMail((prev) => {
                                          const cur = prev[c.id] || {
                                            subject: "",
                                            body: "",
                                            attachments: [],
                                            uploadProgress: {},
                                          };
                                          const nextProg = {
                                            ...cur.uploadProgress,
                                          };
                                          (atts || []).forEach((f) => {
                                            const key =
                                              f.originalName || f.name || "";
                                            nextProg[key] = percent;
                                          });
                                          return {
                                            ...prev,
                                            [c.id]: {
                                              ...cur,
                                              uploadProgress: nextProg,
                                            },
                                          };
                                        });
                                      }
                                    };

                                    xhr.onload = () => {
                                      setSingleSending((prev) => ({
                                        ...prev,
                                        [c.id]: false,
                                      }));
                                      if (xhr.status === 200) {
                                        showSuccess(t("visitors:mailSent"));
                                        setSingleMail((prev) => ({
                                          ...prev,
                                          [c.id]: {
                                            subject: "",
                                            body: "",
                                            attachments: [],
                                            uploadProgress: {},
                                          },
                                        }));
                                        toggleSingleOpen(c.id);
                                      } else {
                                        console.error(
                                          "❌ Sunucu hatası:",
                                          xhr.responseText
                                        );
                                        showError(t("visitors:sendFailed"));
                                      }
                                    };

                                    xhr.onerror = () => {
                                      setSingleSending((prev) => ({
                                        ...prev,
                                        [c.id]: false,
                                      }));
                                      showError(
                                        t("visitors:sendFailedNetwork")
                                      );
                                    };

                                    xhr.send(fd);
                                  }}
                                >
                                  {singleSending[c.id] ? (
                                    <Spinner size={16} />
                                  ) : (
                                    t("visitors:send")
                                  )}
                                </button>

                                <button
                                  className={styles.cancelBtn}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleSingleOpen(c.id);
                                  }}
                                  style={{
                                    visibility: singleSending[c.id]
                                      ? "hidden"
                                      : "visible",
                                  }}
                                >
                                  {t("visitors:cancel")}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>

        {/* FRONTEND Reminder Modal */}
        <ReminderQueue
          open={reminderOpen}
          onCancel={() => {
            setReminderOpen(false);
            setReminderTargetIds([]);
          }}
          targetIds={reminderTargetIds}
          onSuccess={async ({ ids = [], error }) => {
            const firstId =
              Array.isArray(ids) && ids.length === 1 ? ids[0] : editingId;
            setReminderTargetIds([]);
            if (firstId) await refreshReminderQueue(firstId);
            if (error) showError(t("header:reminderCreateFailed"));
            else showSuccess(t("header:reminderCreated"));
          }}
          title={t("header:reminderModalTitle")}
          createdBy={
            currentUser?.username ||
            currentUser?.email ||
            currentUser?.name ||
            "unknown"
          }
        />
      </div>

      {/* Atama Modal */}
      <CenteredModal
        open={assignOpen}
        title={t("visitors:assignTitle")}
        onClose={() => {
          if (!assigning) {
            setAssignOpen(false);
            setAssignUserId("");
          }
        }}
        actions={[
          {
            label: t("visitors:cancel"),
            variant: "secondary",
            onClick: () => {
              if (!assigning) {
                setAssignOpen(false);
                setAssignUserId("");
              }
            },
          },
          {
            label: assigning ? <Spinner size={16} /> : t("visitors:continue"),
            variant: "primary",
            onClick: handleBulkAssign,
            autoFocus: true,
          },
        ]}
      >
        <div style={{ display: "grid", gap: 8 }}>
          <label htmlFor="assignUserSelect" style={{ fontWeight: 600 }}>
            {t("visitors:chooseUser")}
          </label>
          <select
            id="assignUserSelect"
            value={assignUserId}
            onChange={(e) => setAssignUserId(e.target.value)}
            disabled={assigning}
            style={{ padding: 8 }}
          >
            <option value="">{t("visitors:assignUserPlaceholder")}</option>
            {/* KULLANICI ATAMA YETKİSİ VARSA KENDİNİ DE GÖSTER */}
            {["GLOBAL", "LEADER"].includes(String(custPolicy.mode || "")) &&
              (currentUser?.id || currentUser?.uuid) && (
                <option value={String(currentUser.id || currentUser.uuid)}>
                  {currentUser.name ||
                    currentUser.username ||
                    currentUser.email ||
                    "Ben"}
                </option>
              )}

            {usersArr.map((u) => {
              const val = String(u.id || u.uuid);
              const label =
                u.name || u.username || u.email || t("visitors:chooseUser");
              return (
                <option key={val} value={val}>
                  {label}
                </option>
              );
            })}
          </select>
        </div>
      </CenteredModal>

      {/* Genel Dialog */}
      <CenteredModal
        open={dialog.open}
        title={dialog.title}
        onClose={bulkDeleting ? () => {} : closeDialog}
        actions={dialog.actions}
      >
        <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.5 }}>
          {dialog.message}
        </div>
      </CenteredModal>
    </>
  );
}

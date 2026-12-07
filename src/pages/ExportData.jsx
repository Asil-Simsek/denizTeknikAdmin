import React, { useState, useEffect } from "react";
import styles from "./ExportData.module.scss";
import { FaChevronRight } from "react-icons/fa";
import CenteredModal from "../components/ui/CenteredModal";
import { useTranslation } from "react-i18next";

const FILE_PREFIX_BY_MODULE = {
  "Müşteri Tablo Değişklikleri": "Musteri-Verileri",
  "Hizmet Bölgeleri": "Hizmet-Bolgeleri-Ayarlari",
  "İçerik Yönetimi": "Icerik-Yonetimi",
};

// ✔️ Veri anahtarı TR kalıyor (logic); sadece UI’da i18n ile gösteriyoruz.
const MODULES = [
  "İçerik Yönetimi",
  "Kullanıcı Hesap Yönetimi",
  "Müşteri Tablo Değişklikleri",
  "İletişim Ayarları",
  "Hizmet Bölgeleri",
  "Müşteri Tablosu",
];

// 🔧 TR görünen ad -> i18n anahtarı (exportData.moduleLabels altında)
const MODULE_KEYS = {
  "İçerik Yönetimi": "content",
  "Kullanıcı Hesap Yönetimi": "users",
  "Müşteri Tablo Değişklikleri": "customerChanges",
  "İletişim Ayarları": "contact",
  "Hizmet Bölgeleri": "regions",
  "Müşteri Tablosu": "customerTable",
};

// ✔️ Dosya üretimi TR ay adlarıyla devam edecek
const MONTHS_TR = [
  "Ocak",
  "Subat",
  "Mart",
  "Nisan",
  "Mayis",
  "Haziran",
  "Temmuz",
  "Agustos",
  "Eylul",
  "Ekim",
  "Kasim",
  "Aralik",
];

// TR → EN ay etiketleri (UI)
const MONTH_LABELS = {
  Ocak: "January",
  Subat: "February",
  Mart: "March",
  Nisan: "April",
  Mayis: "May",
  Haziran: "June",
  Temmuz: "July",
  Agustos: "August",
  Eylul: "September",
  Ekim: "October",
  Kasim: "November",
  Aralik: "December",
};

// Türkçe karakter normalize
function normalizeModuleName(name) {
  return name
    .replace(/İ/g, "I")
    .replace(/ı/g, "i")
    .replace(/Ş/g, "S")
    .replace(/ş/g, "s")
    .replace(/Ğ/g, "G")
    .replace(/ğ/g, "g")
    .replace(/Ü/g, "U")
    .replace(/ü/g, "u")
    .replace(/Ö/g, "O")
    .replace(/ö/g, "o")
    .replace(/Ç/g, "C")
    .replace(/ç/g, "c")
    .replace(/\s+/g, "-");
}

export default function ExportData() {
  const { t, i18n } = useTranslation("exportData");
  const isTR = i18n.language?.startsWith("tr");

  const [selectedFiles, setSelectedFiles] = useState([]);
  const [clearAfter, setClearAfter] = useState(false);
  const [adminPassword, setAdminPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [zipPassword, setZipPassword] = useState(null);
  const [expiryTime, setExpiryTime] = useState(null);
  const [openSection, setOpenSection] = useState(null);

  // ----- Genel dialog -----
  const [dialog, setDialog] = useState({
    open: false,
    title: "",
    message: "",
    actions: [],
    kind: "message", // "message" | "prompt"
  });
  const closeDialog = () => setDialog((d) => ({ ...d, open: false }));
  const openDialog = ({
    title = t("titles.info"),
    message = "",
    variant = "primary",
  }) =>
    setDialog({
      open: true,
      title,
      message,
      actions: [
        {
          label: t("buttons.ok"),
          variant,
          onClick: closeDialog,
          autoFocus: true,
        },
      ],
    });
  const showSuccess = (msg) =>
    openDialog({
      title: t("titles.success"),
      message: msg,
      variant: "primary",
    });
  const showError = (msg) =>
    openDialog({ title: t("titles.error"), message: msg, variant: "danger" });
  const showInfo = (msg) =>
    openDialog({ title: t("titles.info"), message: msg, variant: "primary" });

  // ✅ Onay penceresi (promise)
  const confirmDialog = ({
    title = t("titles.confirm"),
    message = "",
    confirmText = t("buttons.confirm"),
    cancelText = t("buttons.cancel"),
    variant = "danger",
  }) =>
    new Promise((resolve) => {
      setDialog({
        open: true,
        title,
        message:
          typeof message === "string" ? (
            <div className={styles.dialogText}>{message}</div>
          ) : (
            message
          ),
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
    });

  // ✅ Parola isteme
  const [promptPassword, setPromptPassword] = useState("");
  const promptAdminPassword = ({
    title = t("titles.adminAuth"),
    confirmText = t("buttons.submit"),
    cancelText = t("buttons.cancel"),
    variant = "primary",
  }) =>
    new Promise((resolve) => {
      setPromptPassword("");
      setDialog({
        open: true,
        title,
        message: "",
        kind: "prompt",
        actions: [
          {
            label: cancelText,
            variant: "secondary",
            onClick: () => {
              closeDialog();
              resolve(null);
            },
          },
          {
            label: confirmText,
            variant,
            onClick: () => {
              if (!promptPassword.trim()) {
                showInfo(t("messages.enterAdminPassword"));
                return;
              }
              const pwd = promptPassword;
              closeDialog();
              resolve(pwd);
            },
            autoFocus: true,
          },
        ],
      });
    });

  const [hasCopiedPassword, setHasCopiedPassword] = useState(false);

  useEffect(() => {
    const stored = sessionStorage.getItem("zipPasswordData");
    if (stored) {
      const { password, expiresAt } = JSON.parse(stored);
      if (Date.now() < expiresAt) {
        setZipPassword(password);
        setExpiryTime(expiresAt);
        setHasCopiedPassword(false);
      } else {
        sessionStorage.removeItem("zipPasswordData");
      }
    }
  }, []);

  useEffect(() => {
    if (!expiryTime) return;
    const timeout = setTimeout(() => {
      setZipPassword(null);
      setExpiryTime(null);
      sessionStorage.removeItem("zipPasswordData");
      setHasCopiedPassword(false);
    }, expiryTime - Date.now());
    return () => clearTimeout(timeout);
  }, [expiryTime]);

  const generatePassword = async () => {
    try {
      const res = await fetch(
        `${import.meta.env.VITE_API_BASE}/export/password/new`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
        }
      );
      const data = await res.json();
      if (res.ok && data.zipPassword) {
        const expiresAt = Date.now() + 5 * 60 * 1000; // 5 dakika
        setZipPassword(data.zipPassword);
        setExpiryTime(expiresAt);
        setHasCopiedPassword(false);
        sessionStorage.setItem(
          "zipPasswordData",
          JSON.stringify({ password: data.zipPassword, expiresAt })
        );
        showSuccess(t("messages.passwordGenerated"));
      } else {
        showError(t("messages.passwordNotGenerated"));
      }
    } catch {
      showError(t("messages.passwordNotGenerated"));
    }
  };

  const toggleFileSelection = (fileName) => {
    setSelectedFiles((prev) =>
      prev.includes(fileName)
        ? prev.filter((f) => f !== fileName)
        : [...prev, fileName]
    );
  };

  // ---- Seçimi okunur mesaja çevir (onay metni için) ----
  const moduleByPrefix = React.useMemo(() => {
    const map = {};
    Object.entries(FILE_PREFIX_BY_MODULE).forEach(([mod, pref]) => {
      map[pref] = mod;
    });
    MODULES.forEach((m) => (map[normalizeModuleName(m)] = m));
    return map;
  }, []);

  const MONTH_INDEX = React.useMemo(() => {
    const idx = {};
    MONTHS_TR.forEach((m, i) => (idx[m] = i));
    return idx;
  }, []);

  const buildClearConfirmMessage = () => {
    const customer = selectedFiles.find((f) =>
      /^customer_(full|half|quarter)$/.test(f)
    );
    if (customer) {
      const humanOpt =
        customer === "customer_full"
          ? t("customerOptions.all")
          : customer === "customer_half"
          ? t("customerOptions.half")
          : t("customerOptions.quarter");

      return (
        `${t("confirmSummaries.customer.title")} – ${humanOpt}.\n\n` +
        t("confirmSummaries.customer.body1") +
        "\n\n" +
        t("confirmSummaries.shared.reminders") +
        "\n" +
        t("confirmSummaries.shared.continue")
      );
    }

    const groups = {};
    selectedFiles.forEach((file) => {
      const m = file.match(/^Deniz-Teknik-(.+)-([A-Za-zÇĞİÖŞÜçğıöşü]+)\.json$/);
      if (!m) return;
      const prefix = m[1];
      const monthTR = m[2];
      const moduleKey =
        moduleByPrefix[prefix] ||
        moduleByPrefix[normalizeModuleName(prefix)] ||
        prefix.replace(/-/g, " ");

      // i18n başlığı: TR görünen ad -> i18n key -> çeviri
      const keyForI18n = MODULE_KEYS[moduleKey];
      const moduleUI = keyForI18n
        ? t(`moduleLabels.${keyForI18n}`, { ns: "exportData" })
        : moduleKey;

      if (!groups[moduleUI]) groups[moduleUI] = new Set();

      // UI'da aktif dile göre ay etiketi (TR/EN), dosya adı TR kalır
      groups[moduleUI].add(isTR ? monthTR : MONTH_LABELS[monthTR] || monthTR);
    });

    const lines = Object.entries(groups).map(([modUI, monthsSet]) => {
      // Sıralama TR index’e göre; görüntü aktif dile göre.
      const labels = Array.from(monthsSet);
      labels.sort((a, b) => {
        // eğer EN görünüyorsa geri TR karşılığına mapleyip sırala
        const trA = isTR
          ? a
          : Object.entries(MONTH_LABELS).find(([, en]) => en === a)?.[0] || a;
        const trB = isTR
          ? b
          : Object.entries(MONTH_LABELS).find(([, en]) => en === b)?.[0] || b;
        return (MONTH_INDEX[trA] ?? 0) - (MONTH_INDEX[trB] ?? 0);
      });
      return `- ${modUI}: ${labels.join(", ")}`;
    });

    const body =
      lines.length > 0 ? lines.join("\n") : t("confirmSummaries.monthly.none");

    return (
      t("confirmSummaries.monthly.header") +
      "\n\n" +
      `${body}\n\n` +
      t("confirmSummaries.shared.reminders") +
      "\n" +
      t("confirmSummaries.shared.continue")
    );
  };

  const confirmExport = async (pwdFromPrompt) => {
    if (!zipPassword) {
      showError(t("messages.generatePasswordFirst"));
      return;
    }
    if (!hasCopiedPassword) {
      showInfo(t("messages.copyPasswordFirst"));
      return;
    }
    if (selectedFiles.length === 0) {
      showError(t("messages.selectAtLeastOne"));
      return;
    }

    const adminPwd = (pwdFromPrompt ?? adminPassword ?? "").trim();
    if (!adminPwd) {
      showInfo(t("messages.enterAdminPassword"));
      return;
    }

    setLoading(true);
    try {
      const isCustomerExport =
        selectedFiles.length === 1 &&
        ["customer_full", "customer_half", "customer_quarter"].includes(
          selectedFiles[0]
        );

      const url = isCustomerExport
        ? `${import.meta.env.VITE_API_BASE}/export/customers/cleanup`
        : `${import.meta.env.VITE_API_BASE}/export/pdf/send`;

      const body = isCustomerExport
        ? {
            password: adminPwd,
            zipPassword,
            option: selectedFiles[0],
            clearAfter,
          }
        : {
            password: adminPwd,
            zipPassword,
            files: selectedFiles,
            clearAfter,
          };

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || t("messages.sendFailed"));

      showSuccess(t("messages.zipSent"));
      setAdminPassword("");
      setSelectedFiles([]);
    } catch (err) {
      showError(err.message || t("messages.sendFailed"));
    } finally {
      setLoading(false);
    }
  };

  const toggleCustomerSelection = (key) => {
    setSelectedFiles((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  return (
    <div className={styles.exportWrapper}>
      <h3>{t("headings.downloadData")}</h3>

      {MODULES.map((mod) => {
        const isOpen = openSection === mod; // state TR anahtar
        const label =
          t(`moduleLabels.${MODULE_KEYS[mod]}`, { ns: "exportData" }) || mod;
        return (
          <div key={mod} className={styles.moduleBox}>
            <button
              className={`${styles.sectionHeader} ${isOpen ? styles.open : ""}`}
              onClick={() => setOpenSection(isOpen ? null : mod)}
              title={t("tooltips.toggleSection")}
            >
              {label}
              <FaChevronRight
                className={`${styles.icon} ${isOpen ? styles.down : ""}`}
              />
            </button>

            {isOpen && (
              <div className={styles.months}>
                {mod === "Müşteri Tablosu" ? (
                  <>
                    <label>
                      <input
                        type="checkbox"
                        checked={selectedFiles.includes("customer_full")}
                        onChange={() =>
                          toggleCustomerSelection("customer_full")
                        }
                      />
                      {t("customerOptions.all")}
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={selectedFiles.includes("customer_half")}
                        onChange={() =>
                          toggleCustomerSelection("customer_half")
                        }
                      />
                      {t("customerOptions.half")}
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={selectedFiles.includes("customer_quarter")}
                        onChange={() =>
                          toggleCustomerSelection("customer_quarter")
                        }
                      />
                      {t("customerOptions.quarter")}
                    </label>
                  </>
                ) : (
                  MONTHS_TR.map((monthTR) => {
                    const prefix =
                      FILE_PREFIX_BY_MODULE[mod] || normalizeModuleName(mod);
                    // ✔️ Dosya adı TR ay ile
                    const fileName = `Deniz-Teknik-${prefix}-${monthTR}.json`;
                    // ✔️ UI etiketi aktif dile göre
                    const monthUI = isTR
                      ? monthTR
                      : MONTH_LABELS[monthTR] || monthTR;

                    return (
                      <label key={monthTR}>
                        <input
                          type="checkbox"
                          checked={selectedFiles.includes(fileName)}
                          onChange={() => toggleFileSelection(fileName)}
                        />
                        {monthUI}
                      </label>
                    );
                  })
                )}
              </div>
            )}
          </div>
        );
      })}

      <div className={styles.actions}>
        <button onClick={generatePassword} className={styles.exportBtn}>
          {t("buttons.generatePassword")}
        </button>

        <button
          onClick={async () => {
            if (selectedFiles.length === 0) {
              showInfo(t("messages.selectAtLeastOneNice"));
              return;
            }
            if (!zipPassword) {
              showError(t("messages.generatePasswordFirst"));
              return;
            }
            if (!hasCopiedPassword) {
              showInfo(t("messages.copyPasswordFirst"));
              return;
            }

            const pwd = await promptAdminPassword({
              title: t("titles.adminAuth"),
              confirmText: t("buttons.send"),
              cancelText: t("buttons.cancel"),
              variant: "primary",
            });
            if (!pwd) return;

            setClearAfter(false);
            setAdminPassword(pwd);
            await confirmExport(pwd);
          }}
          disabled={!zipPassword || !hasCopiedPassword || loading}
          className={styles.exportBtn}
        >
          {loading ? t("buttons.sending") : t("buttons.downloadData")}
        </button>

        <button
          onClick={async () => {
            if (selectedFiles.length === 0) {
              showInfo(t("messages.selectAtLeastOneNice"));
              return;
            }
            if (!zipPassword) {
              showError(t("messages.generatePasswordFirst"));
              return;
            }
            if (!hasCopiedPassword) {
              showInfo(t("messages.copyPasswordFirst"));
              return;
            }

            const ok = await confirmDialog({
              title: t("titles.deleteAndDownload"),
              message: buildClearConfirmMessage(),
              confirmText: t("buttons.downloadAndDelete"),
              cancelText: t("buttons.abort"),
              variant: "danger",
            });
            if (!ok) return;

            const pwd = await promptAdminPassword({
              title: t("titles.adminAuth"),
              confirmText: t("buttons.confirmAndSend"),
              cancelText: t("buttons.cancel"),
              variant: "danger",
            });
            if (!pwd) return;

            setClearAfter(true);
            setAdminPassword(pwd);
            await confirmExport(pwd);
          }}
          disabled={!zipPassword || !hasCopiedPassword || loading}
          className={styles.dangerBtn}
        >
          {loading ? t("buttons.sending") : t("buttons.clearAndDownload")}
        </button>
      </div>

      {zipPassword && (
        <div className={styles.zipPasswordBox}>
          <p>
            <b>{t("labels.zipPassword")}:</b> {t("labels.passwordHidden")}
          </p>
          <button
            onClick={() => {
              navigator.clipboard
                .writeText(zipPassword)
                .then(() => {
                  setHasCopiedPassword(true);
                  showSuccess(t("messages.passwordCopied"));
                })
                .catch(() => {
                  setHasCopiedPassword(false);
                  showError(t("messages.passwordCopyFailed"));
                });
            }}
          >
            {t("buttons.copy")}
          </button>
          <small>{t("labels.passwordExpires")}</small>
        </div>
      )}

      <CenteredModal
        open={dialog.open}
        title={dialog.title}
        onClose={closeDialog}
        size="sm"
        actions={dialog.actions}
      >
        {dialog.kind === "prompt" ? (
          <div className={styles.passwordPrompt}>
            <input
              type="password"
              autoFocus
              placeholder={t("placeholders.adminPassword")}
              value={promptPassword}
              onChange={(e) => setPromptPassword(e.target.value)}
              className={styles.passwordInput}
            />
          </div>
        ) : typeof dialog.message === "string" ? (
          <div className={styles.dialogText}>{dialog.message}</div>
        ) : (
          dialog.message
        )}
      </CenteredModal>
    </div>
  );
}

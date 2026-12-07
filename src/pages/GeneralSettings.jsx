import React, { useEffect, useState } from "react";
import styles from "./Settings.module.scss";
import CenteredModal from "../components/ui/CenteredModal";
import Spinner from "../components/src/components/Spinner";
import { useTranslation } from "react-i18next";

const API_BASE = import.meta.env.VITE_API_BASE;
// Visitor.jsx ile aynı yardımcılar
const onlyDigits = (s = "") => (s || "").replace(/\D/g, "");

// Yazarken canlı maske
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

// Görüntüleme/kaydetme için normalize
const formatPhoneTR = (val) => {
  const local = onlyDigits(val).replace(/^90/, "").slice(-10);
  if (!local) return "";
  const p1 = local.slice(0, 3);
  const p2 = local.slice(3, 6);
  const p3 = local.slice(6, 8);
  const p4 = local.slice(8, 10);
  return `+90 ${p1} ${p2} ${p3} ${p4}`.trim();
};

export default function GeneralSettings() {
  const { t } = useTranslation("generalSettings");

  const [settings, setSettings] = useState({
    address: "",
    phone: "",
    email: "",
    taxNo: "",
    mersisNo: "",
  });
  // Kaynak (ilk yüklenen) değerleri tut — değişiklik tespiti için
  const [initial, setInitial] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  // Modal dialog
  const [dialog, setDialog] = useState({
    open: false,
    title: "",
    message: "",
    actions: [],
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
    openDialog({ title: t("titles.warn"), message: msg, variant: "primary" });
  // Visitors.jsx’tekiyle aynı onay diyaloğu
  const confirmDialog = ({
    title = t("titles.confirm"),
    message = "",
    confirmText = t("buttons.confirm"),
    cancelText = t("buttons.cancel"),
    variant = "primary",
  }) =>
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
    });

  useEffect(() => {
    fetch(`${API_BASE}/settings`)
      .then((res) => res.json())
      .then((data) => {
        if (data) {
          const loaded = {
            address: data.address || "",
            phone: formatPhoneTR(data.phone || ""),
            email: data.email || "",
            taxNo: data.tax_no || "",
            mersisNo: data.mersis_no || "",
          };
          setSettings(loaded);
          setInitial(loaded); // ilk halleri kaydet
        }
      })

      .catch(() => {
        showError(t("messages.fetchFail"));
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === "phone") {
      // canlı maske
      const masked = formatPhoneTRLive(value);
      setSettings((prev) => ({ ...prev, phone: masked }));
    } else {
      setSettings((prev) => ({ ...prev, [name]: value }));
    }
  };

  const save = async () => {
    if (
      !settings.address ||
      !settings.phone ||
      !settings.email ||
      !settings.taxNo ||
      !settings.mersisNo
    ) {
      showError(t("messages.fillAll"));
      return;
    }

    // e-mail '@' zorunlu
    if (!settings.email.includes("@")) {
      showError(t("messages.invalidEmail"));
      return;
    }

    // telefon 10 hane + +90 maskesi
    const phoneDigits = onlyDigits(settings.phone).replace(/^90/, "");
    if (phoneDigits.length !== 10) {
      showError(t("messages.invalidPhone"));
      return;
    }
    // Değişiklikleri tespit et
    const currentNormalized = {
      address: settings.address,
      phone: formatPhoneTR(settings.phone),
      email: settings.email,
      taxNo: settings.taxNo,
      mersisNo: settings.mersisNo,
    };
    const before = initial || {};

    const labelMap = {
      address: t("labels.address"),
      phone: t("labels.phoneRaw"),
      email: t("labels.email"),
      taxNo: t("labels.taxNo"),
      mersisNo: t("labels.mersisNo"),
    };

    const changedKeys = Object.keys(currentNormalized).filter(
      (k) => (before[k] ?? "") !== (currentNormalized[k] ?? "")
    );

    if (changedKeys.length === 0) {
      showInfo(t("messages.noChanges"));
      return;
    }

    const labelList = changedKeys.map((k) => labelMap[k]);
    const scope =
      changedKeys.length === 1
        ? t("messages.scopeSingular")
        : t("messages.scopePlural");

    const ok = await confirmDialog({
      title: t("messages.confirmSaveTitle"),
      message: t("messages.confirmSaveMsg", {
        fields: labelList.join(", "),
        scope,
      }),
      confirmText: t("messages.confirmSaveBtn"),
      variant: "primary",
    });
    if (!ok) return;

    setSaving(true);
    try {
      const payload = {
        address: settings.address,
        phone: formatPhoneTR(settings.phone), // 👈 normalize
        email: settings.email,
        tax_no: settings.taxNo,
        mersis_no: settings.mersisNo,
      };

      const res = await fetch(`${API_BASE}/settings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        credentials: "include", // ✅ cookie (token) gönderilsin
      });

      if (!res.ok) throw new Error("Kayıt başarısız");

      showSuccess(t("messages.updateSuccess"));
      // kaydedilen değerleri yeni “ilk hâl” yap
      setInitial({
        address: currentNormalized.address,
        phone: currentNormalized.phone,
        email: currentNormalized.email,
        taxNo: currentNormalized.taxNo,
        mersisNo: currentNormalized.mersisNo,
      });

      // 🔔 Header.jsx zil ikonu güncellensin
      window.dispatchEvent(new Event("notifications-updated"));
      // eslint-disable-next-line no-unused-vars
    } catch (err) {
      showError(t("messages.updateFail"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.generalForm}>
      {loading ? (
        <p>{t("status.loading")}</p>
      ) : (
        <>
          <div className={styles.formGrid}>
            <div className={styles.formField}>
              <label>{t("labels.address")}</label>
              <input
                name="address"
                value={settings.address}
                onChange={handleChange}
              />
            </div>

            <div className={styles.formField}>
              <label>{t("labels.phoneRaw")}</label>
              <input
                name="phone"
                value={settings.phone}
                onChange={handleChange}
              />
            </div>

            <div className={styles.formField}>
              <label>{t("labels.email")}</label>
              <input
                name="email"
                value={settings.email}
                onChange={handleChange}
              />
            </div>

            <div className={styles.formField}>
              <label>{t("labels.taxNo")}</label>
              <input
                name="taxNo"
                value={settings.taxNo}
                onChange={handleChange}
              />
            </div>

            <div className={styles.formField}>
              <label>{t("labels.mersisNo")}</label>
              <input
                name="mersisNo"
                value={settings.mersisNo}
                onChange={handleChange}
              />
            </div>
          </div>

          <button className={styles.saveBtn} onClick={save} disabled={saving}>
            {saving ? (
              <>
                <Spinner size={16} />
              </>
            ) : (
              t("buttons.save")
            )}
          </button>
        </>
      )}
      <CenteredModal
        open={dialog.open}
        title={dialog.title}
        onClose={closeDialog}
        size="sm"
        actions={dialog.actions}
      >
        {dialog.message}
      </CenteredModal>
    </div>
  );
}

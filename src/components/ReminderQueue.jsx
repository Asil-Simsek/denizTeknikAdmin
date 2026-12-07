// src/components/ReminderQueue.jsx
import React, { useMemo, useState } from "react";
import CenteredModal from "../components/ui/CenteredModal";
import { useTranslation } from "react-i18next";

const pad = (n) => String(n).padStart(2, "0");
const toLocalInputValue = (d = new Date()) => {
  const yyyy = d.getFullYear();
  const mm = pad(d.getMonth() + 1);
  const dd = pad(d.getDate());
  const hh = pad(d.getHours());
  const mi = pad(d.getMinutes());
  return `${yyyy}-${mm}-${dd}T${hh}:${mi}`;
};
const toIsoFromLocal = (localStr) => new Date(localStr).toISOString();

/** TR (UTC+03) “şimdi” – cihaz TZ’sinden bağımsız */
const nowInTR = () => {
  const localOffsetMin = -new Date().getTimezoneOffset(); // east-positive
  const trOffsetMin = 180; // UTC+03
  const deltaMin = trOffsetMin - localOffsetMin;
  return new Date(Date.now() + deltaMin * 60_000);
};
/** >= date olan ilk 15’lik slot (00/15/30/45) */
const ceilToQuarter = (date) => {
  const d = new Date(date.getTime());
  d.setSeconds(0, 0);
  const m = d.getMinutes();
  const add = (15 - (m % 15)) % 15;
  d.setMinutes(m + add);
  return d;
};

export default function ReminderQueue({
  open,
  onCancel,
  targetIds = [],
  onSuccess,
  title, // i18n fallback içeride
  createdBy,
}) {
  const { t } = useTranslation("reminderQueue");

  // ✅ min = TR now → sonraki 15’lik slot
  const minTR = useMemo(() => ceilToQuarter(nowInTR()), []);
  const [whenLocal, setWhenLocal] = useState(() => toLocalInputValue(minTR));
  const [msg, setMsg] = useState("");
  const [saving, setSaving] = useState(false);

  const resolvedTitle = title ?? t("titles.createQueue");

  const handleCreate = async () => {
    if (!whenLocal || targetIds.length === 0) return;
    const whenIso = toIsoFromLocal(whenLocal);
    setSaving(true);

    // BE controller'ının beklediği payload:
    //  { contactId, scheduledAt, note, deliveryMode, createdBy }
    const payload = (contactId) => ({
      contactId,
      scheduledAt: whenIso,
      note: msg?.trim() || t("labels.defaultNote"),
      deliveryMode: "daily",
      createdBy: createdBy || "unknown",
    });

    const okAll = await Promise.all(
      targetIds.map((contactId) =>
        fetch("/api/reminder-queue", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(payload(contactId)),
        })
          .then((r) => r.ok)
          .catch(() => false)
      )
    ).then((arr) => arr.every(Boolean));

    onSuccess?.({
      whenIso,
      message: msg.trim(),
      ids: [...targetIds],
      error: !okAll,
    });

    setSaving(false);
    onCancel?.();
  };

  // ⛔️ Geçmiş/ara dakika yazılırsa otomatik snap et
  const handleChange = (e) => {
    const v = e.target.value;
    const picked = new Date(v);
    if (isNaN(picked)) return setWhenLocal(v);

    if (picked < minTR) {
      setWhenLocal(toLocalInputValue(minTR));
      return;
    }
    const snapped = ceilToQuarter(picked);
    setWhenLocal(toLocalInputValue(snapped));
  };

  return (
    <CenteredModal
      open={open}
      title={resolvedTitle}
      onClose={onCancel}
      actions={[
        { label: t("buttons.cancel"), variant: "secondary", onClick: onCancel },
        {
          label: saving ? t("buttons.saving") : t("buttons.create"),
          variant: "primary",
          onClick: handleCreate,
          autoFocus: true,
          disabled: saving || !targetIds.length,
        },
      ]}
    >
      <div style={{ display: "grid", gap: 10 }}>
        <label style={{ fontWeight: 600 }}>{t("labels.datetime24h")}</label>
        <input
          type="datetime-local"
          value={whenLocal}
          onChange={handleChange}
          min={toLocalInputValue(minTR)}
          step={900}
          style={{ padding: 8 }}
        />
        <label style={{ fontWeight: 600, marginTop: 6 }}>
          {t("labels.noteOptional")}
        </label>
        <textarea
          value={msg}
          onChange={(e) => setMsg(e.target.value)}
          placeholder={t("placeholders.note")}
          style={{ padding: 8, minHeight: 90 }}
        />
      </div>
    </CenteredModal>
  );
}

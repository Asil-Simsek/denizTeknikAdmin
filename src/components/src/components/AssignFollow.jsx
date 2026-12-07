import React, { useMemo, useState, useEffect } from "react";

/**
 * AssignFollow
 * - Atama: source'ı "form" veya kullanıcı username'ine çevirir (PATCH /api/contact/:id)
 * - Takip: tarih+saat seç, ISO gönder (POST /api/contact/:id/follow)
 *
 * Props:
 * - contact: { id, source, follow_at?, name? }
 * - usersArr: [{ username, ... }]
 * - getSource: (contact) => string  // yoksa "form"
 * - onPatched?: (patchObj) => void  // UI'ı anında güncellemek için
 * - showError(msg), showSuccess(msg), confirmDialog(opts)
 */
export default function AssignFollow({
  contact,
  usersArr = [],
  getSource = (c) => (c?.source && String(c.source).trim()) || "form",
  onPatched,
  showError = (m) => alert(m),
  showSuccess = (m) => alert(m),
  confirmDialog = async () => true,
}) {
  const usernames = useMemo(
    () =>
      (usersArr || [])
        .map((u) => u?.username)
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b, "tr")),
    [usersArr]
  );

  // Atama (source)
  const [selectedSource, setSelectedSource] = useState(getSource(contact));
  const [assignLoading, setAssignLoading] = useState(false);

  // Takip
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [followLoading, setFollowLoading] = useState(false);

  // (Opsiyonel) geri sayım göstergesi (contact.follow_at varsa)
  const [countdown, setCountdown] = useState("");
  useEffect(() => {
    if (!contact?.follow_at) return;
    const tick = () => {
      const diff = new Date(contact.follow_at) - new Date();
      if (diff <= 0) {
        setCountdown("Zamanı geldi");
        return;
      }
      const totalMin = Math.floor(diff / 60000);
      const hh = Math.floor(totalMin / 60);
      const mm = totalMin % 60;
      setCountdown(
        totalMin >= 60
          ? `${hh} sa ${String(mm).padStart(2, "0")} dk`
          : `${totalMin} dk`
      );
    };
    tick();
    const t = setInterval(tick, 30_000);
    return () => clearInterval(t);
  }, [contact?.follow_at]);

  const handleAssign = async () => {
    if (!contact?.id) return;
    try {
      setAssignLoading(true);
      const ok = await confirmDialog({
        title: "Atama Onayı",
        message: `Kaynağı "${selectedSource}" yapalım mı?`,
        confirmText: "Evet, Güncelle",
      });
      if (!ok) return;

      const res = await fetch(`/api/contact/${contact.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: selectedSource }),
      });
      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        showError(txt || "Atama başarısız.");
        return;
      }
      showSuccess("Atama güncellendi.");
      onPatched?.({ source: selectedSource });
    } catch (e) {
      console.error(e);
      showError("Atama başarısız.");
    } finally {
      setAssignLoading(false);
    }
  };

  const handleFollow = async () => {
    if (!contact?.id) return;
    if (!date || !time) {
      showError("Takip için gün ve saat seçin.");
      return;
    }
    const iso = new Date(`${date}T${time}:00`).toISOString();
    try {
      setFollowLoading(true);
      const ok = await confirmDialog({
        title: "Takip Onayı",
        message: `Takip zamanı: ${date} ${time}\nOnaylıyor musunuz?`,
        confirmText: "Evet, Kaydet",
      });
      if (!ok) return;

      const res = await fetch(`/api/contact/${contact.id}/follow`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ at: iso }),
      });
      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        showError(txt || "Takip oluşturulamadı.");
        return;
      }
      showSuccess("Takip kaydedildi. Zamanı geldiğinde bildirim gidecek.");
      onPatched?.({ follow_at: iso });
    } catch (e) {
      console.error(e);
      showError("Takip oluşturulamadı.");
    } finally {
      setFollowLoading(false);
    }
  };

  return (
    <div style={{ marginTop: 12, display: "grid", gap: 12 }}>
      {/* ATAMA */}
      <div>
        <div style={{ fontWeight: 600, marginBottom: 6 }}>Atama</div>
        <div
          style={{
            display: "flex",
            gap: 8,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <select
            value={selectedSource}
            onChange={(e) => setSelectedSource(e.target.value)}
          >
            <option value="form">form</option>
            {usernames.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
          <button type="button" onClick={handleAssign} disabled={assignLoading}>
            {assignLoading ? "Kaydediliyor..." : "Atamayı Kaydet"}
          </button>
        </div>
        <small style={{ opacity: 0.75 }}>
          Seçtiğin kullanıcı adı, kaydın <code>source</code> alanına yazılır.
        </small>
      </div>

      {/* TAKİP */}
      <div>
        <div style={{ fontWeight: 600, marginBottom: 6 }}>Takip</div>
        <div
          style={{
            display: "flex",
            gap: 8,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
          <button type="button" onClick={handleFollow} disabled={followLoading}>
            {followLoading ? "Gönderiliyor..." : "Takip Başlat"}
          </button>
          {contact?.follow_at && (
            <span style={{ opacity: 0.8 }}>
              (Kalan: {countdown || "-"} /{" "}
              {new Date(contact.follow_at).toLocaleString("tr-TR")})
            </span>
          )}
        </div>
        <small style={{ opacity: 0.75 }}>
          Zamanı geldiğinde atanmış kullanıcıya ve admin’e “
          {contact?.name || "Müşteri"} için takip zamanınız geldi” bildirimi
          gider.
        </small>
      </div>
    </div>
  );
}

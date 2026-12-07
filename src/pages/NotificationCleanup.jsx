import React from "react";
import styles from "./NotificationCleanup.module.scss";
import CenteredModal from "../components/ui/CenteredModal";
export default function NotificationCleanup() {
  const deleteAllNotifications = () => {
    if (
      window.confirm("Tüm bildirimleri silmek istediğinizden emin misiniz?")
    ) {
      fetch("/api/notifications/admin", { method: "DELETE" }).then((res) => {
        if (res.ok) {
          alert("Tüm bildirimler silindi.");
          window.dispatchEvent(new Event("notifications-updated"));
        } else {
          alert("Silme işlemi başarısız.");
        }
      });
    }
  };

  const downloadAndDeleteNotifications = () => {
    fetch("/api/notifications/export")
      .then((res) => res.blob())
      .then((blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "bildirimler.pdf";
        a.click();
        window.URL.revokeObjectURL(url);
      })
      .then(() => {
        return fetch("/api/notifications/admin", { method: "DELETE" });
      })
      .then(() => {
        alert("✅ Bildirimler indirildi ve silindi.");
        window.dispatchEvent(new Event("notifications-updated"));
      });
  };

  return (
    <div className={styles.notificationsSection}>
      <h3>Bildirim Temizliği</h3>

      <button className={styles.dangerBtn} onClick={deleteAllNotifications}>
        Bildirimleri Sil
      </button>

      <button
        className={styles.secondaryBtn}
        onClick={downloadAndDeleteNotifications}
      >
        Yedekle ve Sil (PDF olarak indir)
      </button>
    </div>
  );
}

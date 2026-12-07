import React from "react";
import styles from "./Header.module.scss"; // Header ile aynı stilleri kullanıyoruz
import { FaTimes } from "react-icons/fa";

export default function DeleteNotification({ notif, onDelete }) {
  const formatDateTime = (timestamp) =>
    new Date(timestamp).toLocaleString("tr-TR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <li key={notif.id} className={`${styles.notifItem} ${styles.unreadNotif}`}>
      <div className={styles.notifContent}>
        <span className={styles.message}>{notif.message}</span>
        <small>Silinme: {formatDateTime(notif.created_at)}</small>
      </div>
      <button className={styles.notifDelete} onClick={() => onDelete(notif.id)}>
        <FaTimes />
      </button>
    </li>
  );
}

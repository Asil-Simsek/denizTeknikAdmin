import React, { useEffect, useState } from "react";
import axios from "axios";
import styles from "./Settings.module.scss";
import { useTranslation } from "react-i18next";

export default function UserVisitInfo() {
  const { t } = useTranslation("userVisitInfo");

  const [deviceName, setDeviceName] = useState("");
  const [users, setUsers] = useState([]);

  useEffect(() => {
    const ua = navigator.userAgent;
    let device = "Bilinmeyen Cihaz";
    if (/Windows/i.test(ua)) device = "Windows PC";
    else if (/Mac/i.test(ua)) device = "Mac";
    else if (/Linux/i.test(ua)) device = "Linux PC";
    else if (/Android/i.test(ua)) device = "Android";
    else if (/iPhone|iPad/i.test(ua)) device = "iOS";
    setDeviceName(device);
  }, []);

  // Ziyaret bilgisini gönder
  useEffect(() => {
    (async () => {
      if (!deviceName) return;
      try {
        let lat = null,
          lon = null;
        try {
          const perm = await (navigator.permissions?.query({
            name: "geolocation",
          }) || Promise.resolve({ state: "prompt" }));
          if (perm.state === "granted" || perm.state === "prompt") {
            const pos = await new Promise((res, rej) =>
              navigator.geolocation.getCurrentPosition(res, rej, {
                enableHighAccuracy: true,
                timeout: 8000,
                maximumAge: 60000,
              })
            );
            lat = String(pos.coords.latitude);
            lon = String(pos.coords.longitude);
          }
        } catch (err) {
          console.warn("[visit-info] Konum alınamadı:", err?.message || err);
        }

        await axios.patch(
          `${import.meta.env.VITE_API_BASE}/users/visit-info`,
          { deviceName, lat, lon },
          { withCredentials: true }
        );
      } catch (err) {
        console.error("Ziyaret bilgileri kaydedilemedi:", err);
      }
    })();
  }, [deviceName]);

  // Kullanıcı listesini çek
  useEffect(() => {
    axios
      .get(`${import.meta.env.VITE_API_BASE}/users`, { withCredentials: true })
      .then((res) => setUsers(res.data))
      .catch(() => setUsers([]));
  }, []);

  const isOnline = (lastOnline, lastOffline) =>
    lastOnline &&
    (!lastOffline || new Date(lastOnline) > new Date(lastOffline));

  const formatDate = (iso) => (iso ? new Date(iso).toLocaleString() : "—");

  return (
    <div className={styles.sectionContent}>
      <div className={styles.tableCard}>
        <div className={styles.tableHeader}>
          <div className={styles.headerLeft}>
            <h4 className={styles.title}>{t("titles.list")}</h4>
          </div>
        </div>

        {users.length === 0 ? (
          <div className={styles.emptyState}>{t("empty")}</div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>{t("headers.user")}</th>
                  <th>{t("headers.ip")}</th>
                  <th>{t("headers.device")}</th>
                  <th>{t("headers.location")}</th>
                  <th>{t("headers.lastOnline")}</th>
                  <th>{t("headers.lastOffline")}</th>
                  <th>{t("headers.status")}</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const online = isOnline(u.lastOnline, u.lastOffline);
                  return (
                    <tr key={u.id}>
                      <td className={styles.cellStrong}>{u.username}</td>
                      <td className={styles.mono}>{u.lastIp || "—"}</td>
                      <td>{u.deviceName || "—"}</td>
                      <td className={styles.truncate} title={u.location || ""}>
                        {u.location || "—"}
                      </td>
                      <td className={styles.mono}>
                        {formatDate(u.lastOnline)}
                      </td>
                      <td className={styles.mono}>
                        {formatDate(u.lastOffline)}
                      </td>
                      <td>
                        <span
                          className={`${styles.badge} ${
                            online ? styles.badgeSuccess : styles.badgeDanger
                          }`}
                        >
                          <span
                            className={`${styles.dot} ${
                              online ? styles.dotSuccess : styles.dotDanger
                            }`}
                          />
                          {online ? t("status.online") : t("status.offline")}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

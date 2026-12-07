import React from "react";
import Header from "../components/Header";
import Sidebar from "../components/Sidebar";
import styles from "./Dashboard.module.scss";

export default function Dashboard({ page }) {
  return (
    <div className={styles.dashboardLayout}>
      <Sidebar />
      <div className={styles.mainContent}>
        <Header />
        <main className={styles.pageArea}>
          {page || <p>❌ Sayfa bulunamadı</p>}
        </main>
      </div>
    </div>
  );
}

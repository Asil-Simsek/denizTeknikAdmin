import React, { useState, useEffect } from "react";
import styles from "./DisabledRegions.module.scss";
import turkeyData from "../data/turkeyData.json";
import CenteredModal from "../components/ui/CenteredModal";
import Spinner from "../components/src/components/Spinner";
import { useTranslation } from "react-i18next";

const API_BASE = import.meta.env.VITE_API_BASE;
const PROVINCES = turkeyData.map((item) => item.il);

const DISTRICTS = turkeyData.reduce((acc, cur) => {
  acc[cur.il] = cur.ilceler;
  return acc;
}, {});

export default function DisabledRegions() {
  const { t } = useTranslation("disabledRegions");

  const [provinceSearch, setProvinceSearch] = useState("");
  const [districtSearch, setDistrictSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all"); // "all" | "enabled" | "disabled"

  const [list, setList] = useState([]);
  const [newProv, setNewProv] = useState("İzmir");
  const [newDist, setNewDist] = useState("");

  // Ekle / Toggle / Sil için yüklenme durumları
  const [adding, setAdding] = useState(false);
  const [toggling, setToggling] = useState({}); // { [id]: true }
  // eslint-disable-next-line no-unused-vars
  const [togglingAction, setTogglingAction] = useState({}); // { [id]: 'enable' | 'disable' }
  const [deleting, setDeleting] = useState({}); // { [id]: true }

  // --- Dialog state (modal) ---
  const [dialog, setDialog] = useState({
    open: false,
    title: "",
    message: "",
    actions: [],
  });
  const closeDialog = () => setDialog((d) => ({ ...d, open: false }));
  const openDialog = ({
    title = t("infoTitle"),
    message = "",
    variant = "primary",
  }) =>
    setDialog({
      open: true,
      title,
      message,
      actions: [
        { label: t("ok"), variant, onClick: closeDialog, autoFocus: true },
      ],
    });
  const showInfo = (msg, title = t("infoTitle")) =>
    openDialog({ title, message: msg, variant: "primary" });
  const showSuccess = (msg) =>
    openDialog({ title: t("successTitle"), message: msg, variant: "primary" });
  const showError = (msg) =>
    openDialog({ title: t("errorTitle"), message: msg, variant: "danger" });
  // Visitors.jsx'teki gibi evrensel onay diyaloğu
  const confirmDialog = ({
    title = t("confirmTitle"),
    message = "",
    confirmText = t("confirm"),
    cancelText = t("cancel"),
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

  const toggle = async (id, enabled) => {
    const region = list.find((r) => r.id === id);
    if (!region) return;

    // Aynı duruma tıklanırsa uyarı ver ve çık
    if (region.enabled === enabled) {
      showInfo(
        t("messages.alreadyState", {
          province: region.province,
          district: region.district,
          state: enabled ? t("labels.enabled") : t("labels.disabled"),
        })
      );
      return;
    }

    const ok = await confirmDialog({
      title: t("confirmTitle"),
      message: t("confirmBlocks.toggle.message", {
        province: region.province,
        district: region.district,
        state: enabled ? t("labels.enabled") : t("labels.disabled"),
      }),
      confirmText: t("confirmBlocks.toggle.confirm"),
    });
    if (!ok) return;

    // Row spinner state
    setTogglingAction((s) => ({ ...s, [id]: enabled ? "enable" : "disable" }));
    setToggling((s) => ({ ...s, [id]: true }));

    // ✅ optimistik güncelle
    setList((lst) => lst.map((r) => (r.id === id ? { ...r, enabled } : r)));

    fetch(`${API_BASE}/disabled-regions`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        id: region.id,
        province: region.province,
        district: region.district,
        enabled,
      }),
    })
      .then((res) => {
        if (!res.ok) throw new Error("update failed");
        window.dispatchEvent(new Event("notifications-updated"));
        showSuccess(t("messages.statusUpdated"));
      })
      .catch((err) => {
        console.error("Güncelleme hatası:", err);
        showError(t("messages.statusNotUpdated"));
        // ⬅️ Hatalıysa geri al
        setList((lst) =>
          lst.map((r) => (r.id === id ? { ...r, enabled: !enabled } : r))
        );
      })
      .finally(() => {
        setToggling((s) => ({ ...s, [id]: false }));
        setTogglingAction((s) => {
          const { [id]: _, ...rest } = s;
          return rest;
        });
      });
  };

  const deleteRegion = async (id, province, district) => {
    const ok = await confirmDialog({
      title: t("confirmTitle"),
      message: t("confirmBlocks.delete.message", { province, district }),
      confirmText: t("confirmBlocks.delete.confirm"),
      variant: "danger",
    });
    if (!ok) return;

    setDeleting((s) => ({ ...s, [id]: true }));

    fetch(
      `${API_BASE}/disabled-regions?province=${encodeURIComponent(
        province
      )}&district=${encodeURIComponent(district)}`,
      { method: "DELETE", credentials: "include" }
    )
      .then((res) => {
        if (!res.ok) throw new Error("delete failed");
        setList((lst) => lst.filter((r) => r.id !== id));
        window.dispatchEvent(new Event("notifications-updated"));
        showSuccess(t("messages.deleted"));
      })
      .catch(() => {
        showError(t("messages.notDeleted"));
      })
      .finally(() => setDeleting((s) => ({ ...s, [id]: false })));
  };

  useEffect(() => {
    fetch(`${API_BASE}/disabled-regions`)
      .then((res) => {
        if (!res.ok) throw new Error("fetch failed");
        return res.json();
      })
      .then((data) => {
        const mappedList = data.map((item) => ({
          id: item.id,
          province: item.province,
          district: item.district,
          enabled: item.enabled,
        }));
        setList(mappedList);
      })
      .catch((err) => {
        console.error("Veri çekme hatası:", err);
      });
  }, []);

  const add = async () => {
    if (!newDist) return showInfo(t("messages.selectDistrict"));

    const ok = await confirmDialog({
      title: t("confirmTitle"),
      message: t("confirmBlocks.add.message", {
        province: newProv,
        district: newDist,
      }),
      confirmText: t("confirmBlocks.add.confirm"),
    });
    if (!ok) return;

    setAdding(true);

    const newItem = {
      province: newProv,
      district: newDist,
      enabled: true, // default: Aktif
    };

    fetch(`${API_BASE}/disabled-regions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(newItem),
    })
      .then((res) => {
        if (!res.ok) throw new Error("save failed");
        return res.json();
      })
      .then((saved) => {
        setList((lst) => [...lst, saved]);
        setNewDist("");
        window.dispatchEvent(new Event("notifications-updated"));
        showSuccess(t("messages.added"));
      })
      .catch((err) => {
        console.error("Kayıt sırasında hata:", err);
        showError(t("messages.notAdded"));
      })
      .finally(() => setAdding(false));
  };

  const filteredList = list
    .filter((r) => {
      const prov = provinceSearch.trim().toLowerCase();
      const dist = districtSearch.trim().toLowerCase();

      return (
        (!prov || r.province.toLowerCase().startsWith(prov)) &&
        (!dist || r.district.toLowerCase().startsWith(dist))
      );
    })
    .filter((r) => {
      if (statusFilter === "enabled") return r.enabled;
      if (statusFilter === "disabled") return !r.enabled;
      return true;
    });

  // Seçili ilde zaten kayıtlı olan ilçeler (dropdown'da disable edeceğiz)
  const takenDistricts = new Set(
    list.filter((r) => r.province === newProv).map((r) => r.district)
  );

  return (
    <>
      <div className={styles.controls}>
        <input
          type="text"
          placeholder={t("placeholders.searchProvince")}
          value={provinceSearch}
          onChange={(e) => setProvinceSearch(e.target.value)}
        />
        <input
          type="text"
          placeholder={t("placeholders.searchDistrict")}
          value={districtSearch}
          onChange={(e) => setDistrictSearch(e.target.value)}
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          title={t("tooltips.filterStatus")}
        >
          <option value="all">{t("filters.all")}</option>
          <option value="enabled">{t("filters.enabledOnly")}</option>
          <option value="disabled">{t("filters.disabledOnly")}</option>
        </select>
      </div>

      <div className={styles.panel}>
        <div className={styles.form}>
          <select
            value={newProv}
            onChange={(e) => {
              setNewProv(e.target.value);
              setNewDist("");
            }}
            title={t("tooltips.selectProvince")}
          >
            {PROVINCES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            value={newDist}
            onChange={(e) => setNewDist(e.target.value)}
            title={t("tooltips.selectDistrict")}
          >
            <option value="">{t("labels.selectDistrictPlaceholder")}</option>
            {(DISTRICTS[newProv] || []).map((d) => {
              const disabled = takenDistricts.has(d);
              return (
                <option
                  key={d}
                  value={d}
                  disabled={disabled}
                  title={disabled ? t("labels.alreadyExists") : ""}
                >
                  {d}
                  {disabled ? ` (${t("labels.registered")})` : ""}
                </option>
              );
            })}
          </select>

          <button className={styles.Add} onClick={add} disabled={adding}>
            {adding ? (
              <>
                <Spinner size={16} />{" "}
                <span style={{ marginLeft: 8 }}>{t("buttons.adding")}</span>
              </>
            ) : (
              t("buttons.add")
            )}
          </button>
        </div>

        <table className={styles.table}>
          <thead>
            <tr>
              <th>{t("table.province")}</th>
              <th>{t("table.district")}</th>
              <th>{t("table.status")}</th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 ? (
              <tr>
                <td colSpan={3}>{t("table.empty")}</td>
              </tr>
            ) : (
              filteredList.map((r) => (
                <tr key={r.id}>
                  <td data-label={t("table.province")}>{r.province}</td>
                  <td data-label={t("table.district")}>{r.district}</td>
                  <td data-label={t("table.status")}>
                    <div className={styles.toggleWrapper}>
                      <div className={styles.toggleBtns}>
                        <button
                          className={`${styles.toggleBtn} ${
                            r.enabled
                              ? styles.activeBtnSelected
                              : styles.activeBtn
                          }`}
                          onClick={() => toggle(r.id, true)}
                          disabled={!!toggling[r.id] || !!deleting[r.id]}
                          title={t("tooltips.setEnabled")}
                        >
                          {toggling[r.id] || deleting[r.id] ? (
                            <Spinner size={14} />
                          ) : (
                            t("labels.enabled")
                          )}
                        </button>

                        <button
                          className={`${styles.toggleBtn} ${
                            !r.enabled
                              ? styles.disabledBtnSelected
                              : styles.disabledBtn
                          }`}
                          onClick={() => toggle(r.id, false)}
                          disabled={!!toggling[r.id] || !!deleting[r.id]}
                          title={t("tooltips.setDisabled")}
                        >
                          {toggling[r.id] || deleting[r.id] ? (
                            <Spinner size={14} />
                          ) : (
                            t("labels.disabled")
                          )}
                        </button>
                      </div>

                      <p className={styles.statusLabel}>
                        {r.enabled ? t("labels.enabled") : t("labels.disabled")}
                      </p>
                    </div>

                    <button
                      className={styles.deleteBtn}
                      onClick={() => deleteRegion(r.id, r.province, r.district)}
                      disabled={!!deleting[r.id] || !!toggling[r.id]}
                      title={t("tooltips.delete")}
                    >
                      {toggling[r.id] || deleting[r.id] ? (
                        <Spinner size={14} />
                      ) : (
                        t("buttons.delete")
                      )}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <CenteredModal
        open={dialog.open}
        title={dialog.title}
        onClose={closeDialog}
        size="sm"
        actions={dialog.actions}
      >
        {dialog.message}
      </CenteredModal>
    </>
  );
}

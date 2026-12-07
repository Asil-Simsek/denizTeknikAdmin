/* eslint-disable no-unused-vars */
// Content.jsx
import React, { useState, useEffect } from "react";
import styles from "./Content.module.scss";
import CenteredModal from "../components/ui/CenteredModal";
import { useTranslation } from "react-i18next";

// API tarafıyla sağlam eşleşme için sabit "id" kullanıyoruz (UI metni i18n'den gelir)
const SECTIONS = [
  { id: "ürün", labelKey: "sections.product" },
  { id: "montaj", labelKey: "sections.assembly" },
  { id: "taahhüt", labelKey: "sections.commitment" },
  { id: "viessmann", labelKey: "sections.viessmann" },
  { id: "baymak", labelKey: "sections.baymak" },
  { id: "airfel", labelKey: "sections.airfel" },
  { id: "diğer markalar", labelKey: "sections.otherBrands" },
  { id: "hakkımızda", labelKey: "sections.about" },
  { id: "anonslar", labelKey: "sections.announcements" },
];

// [BLOK: helper] ——— JSON güvenli okuma
function safeParseArray(str) {
  if (typeof str !== "string") return null;
  try {
    const v = JSON.parse(str);
    return Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}

export default function Content() {
  const { t } = useTranslation("content");

  // [BLOK: dialog] ——— genel dialog + confirmDialog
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
        {
          label: t("ok"),
          variant,
          onClick: closeDialog,
          autoFocus: true,
        },
      ],
    });
  const showInfo = (msg, title = t("infoTitle")) =>
    openDialog({ title, message: msg, variant: "primary" });
  const showSuccess = (msg) =>
    openDialog({ title: t("successTitle"), message: msg, variant: "primary" });
  const showError = (msg) =>
    openDialog({ title: t("errorTitle"), message: msg, variant: "danger" });

  // [BLOK: confirmDialog] ——— stil/logic Settings/UserManagement ile birebir uyumlu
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

  // [BLOK: state-items] ——— mevcut/önceki + formlar
  const [items, setItems] = useState(
    SECTIONS.map((s) =>
      s.id === "anonslar"
        ? { titles: [], current: null, previous: null }
        : { pairs: [{ title: "", body: "" }], current: null, previous: null }
    )
  );

  // [BLOK: toggle] ——— başlık yanındaki ok ile aç/kapa + scroll
  const [openMap, setOpenMap] = useState(
    () => Object.fromEntries(SECTIONS.map((_, i) => [i, false])) // başlangıç: kapalı
  );
  const headersRef = React.useRef({});
  const SCROLL_GAP = 10;
  const scrollHeaderToTop = (idx) => {
    const el = headersRef.current[idx];
    if (!el) return;
    const sticky =
      document.querySelector("[data-sticky-header]") ||
      document.querySelector("header.sticky") ||
      null;
    const stickyH = sticky?.getBoundingClientRect().height || 0;
    el.style.scrollMarginTop = `${stickyH + SCROLL_GAP}px`;
    el.scrollIntoView({
      behavior: "smooth",
      block: "start",
      inline: "nearest",
    });
  };
  const toggleSection = (idx) => {
    setOpenMap((prev) => {
      const nowOpen = !prev[idx];
      const next = { ...prev, [idx]: nowOpen };
      if (nowOpen) setTimeout(() => scrollHeaderToTop(idx), 30);
      return next;
    });
  };

  // [BLOK: busy] ——— Yayınla/Güncelle/Geri Al tetiklenince tüm butonları kilitle + spinner
  const [busy, setBusy] = useState(false);

  const API_BASE = import.meta.env.VITE_API_BASE;

  // === Anonslar (başlık listesi) işlemleri ===
  const handleAnnouncementChange = (sectionIndex, titleIndex, value) => {
    const updated = [...items];
    updated[sectionIndex].titles[titleIndex] = value;
    setItems(updated);
  };

  const handleAddAnnouncement = (sectionIndex) => {
    const updated = [...items];
    updated[sectionIndex].titles.push("");
    setItems(updated);
  };

  const handleRemoveAnnouncement = (sectionIndex, titleIndex) => {
    const updated = [...items];
    updated[sectionIndex].titles.splice(titleIndex, 1);
    setItems(updated);
  };

  // === Çoklu Başlık–İçerik (pairs) işlemleri ===
  const handlePairChange = (sectionIndex, pairIndex, key, value) => {
    const updated = [...items];
    const pair = updated[sectionIndex].pairs[pairIndex] || {
      title: "",
      body: "",
    };
    updated[sectionIndex].pairs[pairIndex] = { ...pair, [key]: value };
    setItems(updated);
  };

  const addPair = (sectionIndex) => {
    const updated = [...items];
    updated[sectionIndex].pairs.push({ title: "", body: "" });
    setItems(updated);
  };

  const removePair = (sectionIndex, pairIndex) => {
    const updated = [...items];
    updated[sectionIndex].pairs.splice(pairIndex, 1);
    if (updated[sectionIndex].pairs.length === 0) {
      updated[sectionIndex].pairs.push({ title: "", body: "" });
    }
    setItems(updated);
  };

  // === Initial load ===
  useEffect(() => {
    fetch(`${API_BASE}/content`)
      .then((res) => res.json())
      .then((refreshed) => {
        const enriched = SECTIONS.map((s) => {
          const section = s.id; // API anahtarı
          const current = refreshed.find(
            (item) => item.section === section && item.version === "current"
          );
          const previous = refreshed.find(
            (item) => item.section === section && item.version === "previous"
          );

          if (section === "anonslar") {
            return {
              titles: current?.title ? JSON.parse(current.title) : [],
              current,
              previous,
            };
          }

          // Çoklu başlık–içerik (geri uyum)
          const titlesArr =
            safeParseArray(current?.title) ??
            (current?.title ? [current.title] : []);
          const bodiesArr =
            safeParseArray(current?.body) ??
            (current?.body ? [current.body] : []);
          const len = Math.max(titlesArr.length, bodiesArr.length) || 1;
          const pairs = Array.from({ length: len }, (_, i) => ({
            title: titlesArr[i] ?? "",
            body: bodiesArr[i] ?? "",
          }));

          return { pairs, current, previous };
        });

        setItems(enriched);
      })
      .catch((err) => {
        console.error("İçerik yüklenemedi:", err);
      });
  }, [API_BASE]);

  // === Güncelle ===
  const handleUpdate = async (index) => {
    const section = SECTIONS[index].id;

    const payload =
      section === "anonslar"
        ? {
            id: items[index].current?.id,
            section,
            title: JSON.stringify(items[index].titles),
          }
        : {
            id: items[index].current?.id,
            section,
            title: JSON.stringify(items[index].pairs.map((p) => p.title)),
            body: JSON.stringify(items[index].pairs.map((p) => p.body)),
          };

    try {
      const res = await fetch(`${API_BASE}/content/update`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error(t("errors.updateFailed"));
      showSuccess(t("messages.updated", { section }));
      window.dispatchEvent(new Event("notifications-updated"));
    } catch (err) {
      showError(t("errors.generic", { msg: err.message }));
    }
  };

  // === Geri Al ===
  const handleRevert = async (index) => {
    const section = SECTIONS[index].id;

    try {
      const res = await fetch(`${API_BASE}/content/revert?section=${section}`, {
        method: "PATCH",
        credentials: "include",
      });

      if (!res.ok) throw new Error(t("errors.revertFailed"));

      // Yeniden yükle
      const refreshed = await fetch(`${API_BASE}/content`).then((r) =>
        r.json()
      );

      const enriched = SECTIONS.map((s) => {
        const sec = s.id;
        const current = refreshed.find(
          (item) => item.section === sec && item.version === "current"
        );
        const previous = refreshed.find(
          (item) => item.section === sec && item.version === "previous"
        );

        if (sec === "anonslar") {
          return {
            titles: current?.title ? JSON.parse(current.title) : [],
            current,
            previous,
          };
        }

        const titlesArr =
          safeParseArray(current?.title) ??
          (current?.title ? [current.title] : []);
        const bodiesArr =
          safeParseArray(current?.body) ??
          (current?.body ? [current.body] : []);
        const len = Math.max(titlesArr.length, bodiesArr.length) || 1;
        const pairs = Array.from({ length: len }, (_, i) => ({
          title: titlesArr[i] ?? "",
          body: bodiesArr[i] ?? "",
        }));

        return { pairs, current, previous };
      });

      setItems(enriched);
      showSuccess(t("messages.reverted", { section }));
      window.dispatchEvent(new Event("notifications-updated"));
    } catch (err) {
      showError(t("errors.generic", { msg: err.message }));
    }
  };

  // === Yayınla (tüm bölümler) ===
  const handlePublish = async () => {
    try {
      await Promise.all(
        items.map((item, index) => {
          const section = SECTIONS[index].id;

          const body = {
            section,
            title:
              section === "anonslar"
                ? JSON.stringify(item.titles)
                : JSON.stringify(item.pairs.map((p) => p.title)),
            body:
              section === "anonslar"
                ? ""
                : JSON.stringify(item.pairs.map((p) => p.body)),
          };

          return fetch(`${API_BASE}/content`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }).then((res) => {
            if (!res.ok) throw new Error(t("errors.saveFailed"));
          });
        })
      );
      window.dispatchEvent(new Event("notifications-updated"));
      showSuccess(t("messages.published"));

      // Modal kapat → yenile
      setDialog((d) => ({
        ...d,
        actions: [
          {
            label: t("ok"),
            variant: "primary",
            autoFocus: true,
            onClick: () => {
              closeDialog();
              window.location.reload();
            },
          },
        ],
      }));
    } catch (err) {
      showError(t("messages.notPublished"));
    }
  };

  // [BLOK: click-wrappers] ——— istenen “confirm + tüm butonlar disabled + spinner”
  const onPublishClick = async () => {
    const ok = await confirmDialog({
      title: t("confirmBlocks.publish.title"),
      message: t("confirmBlocks.publish.message"),
      confirmText: t("confirmBlocks.publish.confirm"),
      cancelText: t("cancel"),
      variant: "primary",
    });
    if (!ok) return;

    setBusy(true);
    try {
      await handlePublish();
    } finally {
      setBusy(false);
    }
  };

  const onUpdateClick = async (index) => {
    const label = t(SECTIONS[index].labelKey);
    const count =
      SECTIONS[index].id === "anonslar"
        ? items[index].titles.length
        : items[index].pairs.length;

    const ok = await confirmDialog({
      title: t("confirmBlocks.update.title"),
      message: t("confirmBlocks.update.message", { section: label, count }),
      confirmText: t("confirmBlocks.update.confirm"),
      cancelText: t("cancel"),
      variant: "primary",
    });
    if (!ok) return;

    setBusy(true);
    try {
      await handleUpdate(index);
    } finally {
      setBusy(false);
    }
  };

  const onRevertClick = async (index) => {
    const label = t(SECTIONS[index].labelKey);
    const ok = await confirmDialog({
      title: t("confirmBlocks.revert.title"),
      message: t("confirmBlocks.revert.message", { section: label }),
      confirmText: t("confirmBlocks.revert.confirm"),
      cancelText: t("cancel"),
      variant: "danger",
    });
    if (!ok) return;

    setBusy(true);
    try {
      await handleRevert(index);
    } finally {
      setBusy(false);
    }
  };

  const onAddClick = async (index, isAnnouncements) => {
    const label = t(SECTIONS[index].labelKey);
    const ok = await confirmDialog({
      title: t("confirmBlocks.add.title"),
      message: isAnnouncements
        ? t("confirmBlocks.add.messageTitle", { section: label })
        : t("confirmBlocks.add.messagePair", { section: label }),
      confirmText: t("confirmBlocks.add.confirm"),
      cancelText: t("cancel"),
      variant: "primary",
    });
    if (!ok) return;
    if (isAnnouncements) handleAddAnnouncement(index);
    else addPair(index);
  };

  const onRemoveClick = async (index, rowIndex, isAnnouncements) => {
    const label = t(SECTIONS[index].labelKey);
    const ok = await confirmDialog({
      title: t("confirmBlocks.remove.title"),
      message: t("confirmBlocks.remove.message", {
        section: label,
        kind: isAnnouncements ? t("labels.title") : t("labels.contentTitle"),
        n: rowIndex + 1,
      }),
      confirmText: t("confirmBlocks.remove.confirm"),
      cancelText: t("cancel"),
      variant: "danger",
    });
    if (!ok) return;
    if (isAnnouncements) handleRemoveAnnouncement(index, rowIndex);
    else removePair(index, rowIndex);
  };

  return (
    <div className={styles.container} data-busy={busy ? "true" : "false"}>
      {SECTIONS.map((section, index) => (
        <div
          key={section.id}
          className={`${styles.section} ${
            openMap[index] ? styles.open : styles.closed
          }`}
        >
          {/* [BLOK: sectionHeader] ——— sol: ok, ortada başlık; sağda “Ekle” */}
          <div
            ref={(el) => (headersRef.current[index] = el)}
            className={styles.sectionHeader}
          >
            <button
              type="button"
              className={styles.chevronBtn}
              aria-expanded={openMap[index] ? "true" : "false"}
              onClick={() => toggleSection(index)}
              disabled={busy}
              title={openMap[index] ? t("tooltips.close") : t("tooltips.open")}
            >
              {openMap[index] ? "▼" : "▶"}
            </button>

            <h3 className={styles.sectionTitle}>{t(section.labelKey)}</h3>

            {section.id === "anonslar" ? (
              <button
                type="button"
                className={styles.addButton}
                onClick={() => onAddClick(index, true)}
                disabled={busy}
                title={t("tooltips.addTitle")}
              >
                {t("addTitleBtn")}
              </button>
            ) : (
              <button
                type="button"
                className={styles.addButton}
                onClick={() => onAddClick(index, false)}
                disabled={busy}
                title={t("tooltips.addPair")}
              >
                {t("addPairBtn")}
              </button>
            )}
          </div>

          {/* [BLOK: sectionBody] ——— toggle ile aç/kapa */}
          <div className={styles.sectionBody} aria-hidden={!openMap[index]}>
            {section.id === "anonslar" ? (
              <div>
                {items[index].titles.map((title, idx) => (
                  <div key={idx} className={styles.announcementItem}>
                    <button
                      className={styles.closeBtn}
                      onClick={() => onRemoveClick(index, idx, true)}
                      disabled={busy}
                      title={t("tooltips.removeTitle")}
                    >
                      ×
                    </button>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) =>
                        handleAnnouncementChange(index, idx, e.target.value)
                      }
                      disabled={busy}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <>
                {items[index].pairs.map((p, idx) => (
                  <div key={idx} className={styles.pairRow}>
                    <button
                      className={styles.removePairBtn}
                      onClick={() => onRemoveClick(index, idx, false)}
                      disabled={busy}
                      title={t("tooltips.removePair")}
                    >
                      ×
                    </button>

                    <div className={styles.pairCol}>
                      <label>
                        <span>{t("labels.titleN", { n: idx + 1 })}</span>
                        <textarea
                          className="titleArea"
                          rows={4}
                          value={p.title}
                          onChange={(e) =>
                            handlePairChange(
                              index,
                              idx,
                              "title",
                              e.target.value
                            )
                          }
                          disabled={busy}
                        />
                      </label>
                    </div>
                    <div className={styles.pairCol}>
                      <label>
                        <span>{t("labels.bodyN", { n: idx + 1 })}</span>
                        <textarea
                          className="contentArea"
                          rows={5}
                          value={p.body}
                          onChange={(e) =>
                            handlePairChange(index, idx, "body", e.target.value)
                          }
                          disabled={busy}
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </>
            )}

            {items[index].previous && (
              <div className={styles.previousBox}>
                <h4>{t("previousVersion")}</h4>

                {section.id === "anonslar" ? (
                  <>
                    {(safeParseArray(items[index].previous.title) ?? []).map(
                      (ttext, i) => (
                        <p key={i}>
                          <strong>{t("prev.titleN", { n: i + 1 })}</strong>{" "}
                          {ttext}
                        </p>
                      )
                    )}
                  </>
                ) : (
                  (() => {
                    const prevTitles =
                      safeParseArray(items[index].previous.title) ??
                      (items[index].previous.title
                        ? [items[index].previous.title]
                        : []);
                    const prevBodies =
                      safeParseArray(items[index].previous.body) ??
                      (items[index].previous.body
                        ? [items[index].previous.body]
                        : []);
                    const len = Math.max(prevTitles.length, prevBodies.length);
                    return Array.from({ length: len }, (_, i) => (
                      <div key={i} style={{ marginBottom: "0.5rem" }}>
                        <p>
                          <strong>{t("prev.titleN", { n: i + 1 })}</strong>{" "}
                          {prevTitles[i] ?? ""}
                        </p>
                        <p>
                          <strong>{t("prev.bodyN", { n: i + 1 })}</strong>{" "}
                          {prevBodies[i] ?? ""}
                        </p>
                      </div>
                    ));
                  })()
                )}
              </div>
            )}

            {/* [BLOK: actions] ——— ortala + disabled + spinner */}
            <div className={styles.actions}>
              <button
                className={styles.updateBtn}
                onClick={() => onUpdateClick(index)}
                disabled={busy}
              >
                {t("updateBtn")}
              </button>
              <button
                className={styles.revertBtn}
                onClick={() => onRevertClick(index)}
                disabled={busy}
              >
                {t("revertBtn")}
              </button>
            </div>
          </div>
        </div>
      ))}

      <div className={styles.publishBar}>
        <button
          className={styles.publishBtn}
          onClick={onPublishClick}
          disabled={busy}
        >
          {t("publishBtn")}
        </button>
      </div>

      {/* Genel dialog */}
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

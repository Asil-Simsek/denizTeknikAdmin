import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import styles from "./CenteredModal.module.scss";

export default function CenteredModal({
  open,
  title,
  children,
  onClose,
  actions = [],
  size = "md",
  disableBackdropClose = false,
}) {
  const overlayRef = useRef(null);

  // Modal açıkken body scroll kilidi + gerçek viewport yüksekliği (mobil için)
  useEffect(() => {
    if (!open) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const setVh = () => {
      const vh = window.innerHeight * 0.01;
      document.documentElement.style.setProperty("--vh", `${vh}px`);
    };
    setVh();
    window.addEventListener("resize", setVh);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("resize", setVh);
    };
  }, [open]);

  if (!open) return null;

  const handleOverlayClick = (e) => {
    if (disableBackdropClose) return;
    if (e.target === e.currentTarget) onClose?.();
  };

  return createPortal(
    <div
      ref={overlayRef}
      className={styles.overlay}
      onClick={handleOverlayClick}
      role="dialog"
      aria-modal="true"
      aria-labelledby="centered-modal-title"
      // Her zaman gerçek viewport yüksekliği kadar olsun (tam ortalama garantisi)
      style={{ minHeight: "calc(var(--vh, 1vh) * 100)" }}
    >
      <div className={`${styles.modal} ${styles[size]}`}>
        {title && (
          <h3 id="centered-modal-title" className={styles.title}>
            {title}
          </h3>
        )}

        <div className={styles.body}>{children}</div>

        {actions.length > 0 && (
          <div className={styles.actions}>
            {actions.map((a, i) => (
              <button
                key={i}
                type={a.type || "button"}
                onClick={a.onClick}
                disabled={a.disabled}
                autoFocus={a.autoFocus}
                className={`${styles.btn} ${
                  a.variant === "danger"
                    ? styles.danger
                    : a.variant === "secondary"
                    ? styles.secondary
                    : styles.primary
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

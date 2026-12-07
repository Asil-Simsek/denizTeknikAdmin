import React, { useState, useEffect } from "react";
import i18n from "../i18n";
import { FaGlobe, FaCheck } from "react-icons/fa";
import styles from "./LanguageSwitcher.module.scss";

const LANGS = [
  { code: "tr", label: "Türkçe" },
  { code: "en", label: "English" },
];

export default function LanguageSwitcher() {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState(i18n.language || "tr");

  useEffect(() => {
    const saved = (() => {
      try {
        return localStorage.getItem("lang");
      } catch {
        return null;
      }
    })();
    if (saved && saved !== lang) {
      setLang(saved);
      i18n.changeLanguage(saved);
    }
  }, [lang]); // mount

  const change = (code) => {
    setLang(code);
    i18n.changeLanguage(code);
    try {
      localStorage.setItem("lang", code);
    } catch {/* empty */}
    setOpen(false);
  };

  return (
    <div className={styles.wrapper}>
      <button
        className={styles.trigger}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        title="Change language / Dili değiştir"
      >
        <FaGlobe />
        <span className={styles.current}>{lang.toUpperCase()}</span>
      </button>

      {open && (
        <ul className={styles.menu} role="listbox">
          {LANGS.map((l) => (
            <li
              key={l.code}
              role="option"
              aria-selected={lang === l.code}
              className={styles.item}
              onClick={() => change(l.code)}
            >
              <span className={styles.label}>{l.label}</span>
              {lang === l.code && <FaCheck className={styles.check} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

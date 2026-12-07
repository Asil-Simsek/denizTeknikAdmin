import React, { useState, useEffect } from "react";
import styles from "./FormattedPriceInput.module.scss";

export default function FormattedPriceInput({ value, onChange }) {
  const [raw, setRaw] = useState(value || "");

  useEffect(() => {
    setRaw(value || "");
  }, [value]);

  const handleChange = (e) => {
    const numeric = e.target.value.replace(/\D/g, "");
    setRaw(numeric);
    onChange?.(numeric);
  };

  const formatStyledPrice = (val) => {
    if (!val) return "";

    const num = Number(val) / 100;
    const formatted = new Intl.NumberFormat("tr-TR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(num);

    return formatted
      .replace(/\./g, '<span class="price-separator">.</span>')
      .replace(/,/g, '<span class="price-separator">,</span>');
  };

  return (
    <div className={styles.priceInputWrapper}>
      <input
        type="text"
        inputMode="numeric"
        placeholder="₺"
        value={raw}
        onChange={handleChange}
        className={styles.input}
      />
      <div
        className={styles.formattedDisplay}
        dangerouslySetInnerHTML={{
          __html: formatStyledPrice(raw) + ' <span class="tl">₺</span>',
        }}
      />
    </div>
  );
}

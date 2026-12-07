import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import styles from "./Login.module.scss";
import LanguageSwitcher from "../components/LanguageSwitcher";
export default function UsernameReset() {
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [answer, setAnswer] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const [securityQuestion, setSecurityQuestion] = useState("");

  // ✅ Artık username-reset endpoint'i çağrılıyor
  const sendResetCode = async () => {
    try {
      const res = await fetch("/api/auth/username-reset/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (res.ok) {
        const data = await res.json();
        setSecurityQuestion(data.question);
        setStep(2);
      } else {
        const msg = await res.text();
        setError(msg || "E-posta hatalı.");
      }
    } catch {
      setError("Sunucuya ulaşılamadı.");
    }
  };

  const verifyCode = async () => {
    try {
      const res = await fetch("/api/auth/username-reset/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code, answer }),
      });
      if (res.ok) {
        setStep(3); // ✅ artık buradan 3. adıma geçiyoruz
      } else {
        const message = await res.text();
        setError(message || "Doğrulama başarısız.");
      }
    } catch {
      setError("Sunucu hatası.");
    }
  };

  const confirmUsername = async () => {
    try {
      const res = await fetch("/api/auth/username-reset/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code, answer, newUsername }),
      });
      if (res.ok) {
        alert("Kullanıcı adı değiştirildi ✅");
        navigate("/login");
      } else {
        const msg = await res.text();
        setError(msg);
      }
    } catch {
      setError("Sunucu hatası.");
    }
  };

  return (
    <>
      <div
        className={styles.langWrapper}
        style={{ display: "flex", justifySelf: "right" }}
      >
        <LanguageSwitcher />
      </div>
      <div className={styles.container}>
        <form className={styles.loginForm} onSubmit={(e) => e.preventDefault()}>
          <h2 className={styles.resetTitle}>Kullanıcı Adı Değiştir</h2>
          {error && <div className={styles.error}>{error}</div>}

          {step === 1 && (
            <>
              <div className={styles.resetField}>
                <label>E-posta</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setError("");
                    setEmail(e.target.value);
                  }}
                  required
                />
              </div>
              <button
                className={`${styles.submit} ${styles.resetSubmit}`}
                onClick={sendResetCode}
              >
                Kod Gönder
              </button>
            </>
          )}

          {step === 2 && (
            <>
              <div className={styles.resetField}>
                <label>Kod</label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value.trim())}
                />
              </div>

              {securityQuestion && (
                <div className={styles.resetField}>
                  <label>Güvenlik Sorusu</label>
                  <label>{securityQuestion}</label>
                  <input
                    type="text"
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                  />
                </div>
              )}

              <button className={styles.resetSubmit} onClick={verifyCode}>
                Doğrula
              </button>
            </>
          )}

          {step === 3 && (
            <>
              <div className={styles.resetField}>
                <label>Yeni Kullanıcı Adı</label>
                <input
                  type="text"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                />
              </div>
              <button className={styles.resetSubmit} onClick={confirmUsername}>
                Değiştir
              </button>
            </>
          )}
        </form>
      </div>
    </>
  );
}

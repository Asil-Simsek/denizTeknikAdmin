import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import styles from "./Login.module.scss"; // aynı stil kullanılabilir
import { useTranslation } from "react-i18next";
import LanguageSwitcher from "../components/LanguageSwitcher";
export default function PasswordReset() {
  const { t } = useTranslation("passwordReset");

  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [answer, setAnswer] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const [securityQuestion, setSecurityQuestion] = useState("");
  const [username, setUsername] = useState("");

  const sendResetCode = async () => {
    try {
      const res = await fetch("/api/auth/password-reset/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, email }),
      });
      if (res.ok) {
        const data = await res.json();
        setSecurityQuestion(data.question);
        console.log("Gelen veri:", data);
        setStep(2);
      } else {
        setError(t("messages.userOrEmailInvalid"));
      }
    } catch {
      setError(t("messages.serverUnreachable"));
    }
  };

  const verifyCode = async () => {
    try {
      const res = await fetch("/api/auth/password-reset/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code, answer }),
      });
      if (res.ok) {
        setStep(3);
      } else {
        const message = await res.text(); // backend mesajı öncelikli
        setError(message || t("messages.verifyFailed"));
      }
    } catch {
      setError(t("messages.serverError"));
    }
  };

  const confirmReset = async () => {
    try {
      const res = await fetch("/api/auth/password-reset/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, newPassword }),
      });
      if (res.ok) {
        navigate("/login");
      } else {
        setError(t("messages.resetFailed"));
      }
    } catch {
      setError(t("messages.serverError"));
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
          <h2 className={styles.resetTitle}>{t("title")}</h2>
          {error && <div className={styles.error}>{error}</div>}

          {step === 1 && (
            <>
              <div className={styles.resetField}>
                <label>{t("labels.username")}</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => {
                    setError("");
                    setUsername(e.target.value);
                  }}
                  required
                />
              </div>
              <div className={styles.resetField}>
                <label>{t("labels.email")}</label>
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
                {t("buttons.sendCode")}
              </button>
            </>
          )}

          {step === 2 && (
            <>
              <div className={styles.resetField}>
                <label>{t("labels.code")}</label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value.trim())}
                />
              </div>

              {securityQuestion && (
                <div className={styles.resetField}>
                  <label>{t("labels.securityQuestion")}</label>
                  <label>{securityQuestion}</label>
                  <input
                    type="text"
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                  />
                </div>
              )}

              <button className={styles.resetSubmit} onClick={verifyCode}>
                {t("buttons.verify")}
              </button>
            </>
          )}

          {step === 3 && (
            <>
              <div className={styles.resetField}>
                <label>{t("labels.newPassword")}</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <button className={styles.resetSubmit} onClick={confirmReset}>
                {t("buttons.changePassword")}
              </button>
            </>
          )}
        </form>
      </div>
    </>
  );
}

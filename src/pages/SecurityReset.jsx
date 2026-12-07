import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import styles from "./Login.module.scss";
import { useTranslation } from "react-i18next";
import LanguageSwitcher from "../components/LanguageSwitcher";
export default function SecurityReset() {
  const { t } = useTranslation("securityReset");

  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [answer, setAnswer] = useState("");
  const [question, setQuestion] = useState(""); // mevcut güvenlik sorusu (varsa)
  const [newQuestion, setNewQuestion] = useState("");
  const [newAnswer, setNewAnswer] = useState("");
  const [newAnswer2, setNewAnswer2] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const sendResetCode = async () => {
    try {
      const res = await fetch("/api/auth/security-reset/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (res.ok) {
        const data = await res.json(); // { message, question? }
        setQuestion(data.question || "");
        setStep(2);
      } else {
        const msg = await res.text();
        setError(msg || t("messages.emailInvalid"));
      }
    } catch {
      setError(t("messages.serverUnreachable"));
    }
  };

  const verifyCode = async () => {
    try {
      const res = await fetch("/api/auth/security-reset/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code, answer }),
      });
      if (res.ok) {
        setStep(3);
      } else {
        const msg = await res.text();
        setError(msg || t("messages.verifyFailed"));
      }
    } catch {
      setError(t("messages.serverError"));
    }
  };

  const confirmReset = async () => {
    try {
      const res = await fetch("/api/auth/security-reset/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          code,
          answer,
          newQuestion,
          newAnswer,
          newAnswer2,
        }),
      });
      if (res.ok) {
        alert(t("messages.updated"));
        navigate("/login");
      } else {
        const msg = await res.text();
        setError(msg || t("messages.updateFailed"));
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

              {/* Email doğruysa backend question dönecek → hem kod hem cevap istenir */}
              {question ? (
                <div className={styles.resetField}>
                  <label>{t("labels.securityQuestion")}</label>
                  <label>{question}</label>
                  <input
                    type="text"
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                  />
                </div>
              ) : null}

              <button className={styles.resetSubmit} onClick={verifyCode}>
                {t("buttons.verify")}
              </button>
            </>
          )}

          {step === 3 && (
            <>
              <div className={styles.resetField}>
                <label>{t("labels.newQuestion")}</label>
                <input
                  type="text"
                  value={newQuestion}
                  onChange={(e) => setNewQuestion(e.target.value)}
                />
              </div>
              <div className={styles.resetField}>
                <label>{t("labels.newAnswer")}</label>
                <input
                  type="password"
                  value={newAnswer}
                  onChange={(e) => setNewAnswer(e.target.value)}
                />
              </div>
              <div className={styles.resetField}>
                <label>{t("labels.newAnswerAgain")}</label>
                <input
                  type="password"
                  value={newAnswer2}
                  onChange={(e) => setNewAnswer2(e.target.value)}
                />
              </div>
              <button className={styles.resetSubmit} onClick={confirmReset}>
                {t("buttons.save")}
              </button>
            </>
          )}
        </form>
      </div>
    </>
  );
}

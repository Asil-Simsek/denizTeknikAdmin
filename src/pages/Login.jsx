import React, { useRef, useState } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";

import styles from "./Login.module.scss";
import ReCAPTCHA from "react-google-recaptcha";
import { useTranslation } from "react-i18next";
import LanguageSwitcher from "../components/LanguageSwitcher";
export default function Login() {
  const { t, i18n } = useTranslation("login");

  function detectDevice() {
    const ua = navigator.userAgent || "";
    if (/iPhone|iPad|iPod/i.test(ua)) return "iOS";
    if (/Android/i.test(ua)) return "Android";
    if (/Windows/i.test(ua)) return "Windows PC";
    if (/Mac/i.test(ua)) return "Mac";
    if (/Linux/i.test(ua)) return "Linux PC";
    return "Bilinmeyen Cihaz";
  }

  const [step, setStep] = useState("login");
  const [twoFACode, setTwoFACode] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const navigate = useNavigate();
  const location = useLocation();
  const next = React.useMemo(() => {
    const sp = new URLSearchParams(location.search);
    return sp.get("next") || "/dashboard/visitors";
  }, [location.search]);
  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const r = await fetch("/api/me", {
          credentials: "include",
          headers: { Accept: "application/json" },
          cache: "no-store",
        });
        if (!cancelled && r.ok) navigate(next, { replace: true });
      } catch {
        /* empty */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [navigate, next]);

  const siteKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY;
  const recaptchaRef = useRef();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const isTrusted = document.cookie.includes("trusted=true");

    try {
      // GPS
      let latitude = null,
        longitude = null;
      try {
        const position = await new Promise((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 0,
          });
        });
        latitude = position.coords.latitude;
        longitude = position.coords.longitude;
      } catch {
        setError(t("messages.gpsRequired"));
        return;
      }

      // reCAPTCHA
      const token = recaptchaRef.current?.getValue();
      if (!token) {
        setError(t("recaptcha.required"));
        return;
      }

      // Tek POST
      const res = await fetch(`/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          username,
          password,
          rememberMe,
          recaptchaToken: token,
          trusted: isTrusted ? "true" : "false",
          lat: String(latitude),
          lon: String(longitude),
          deviceName: detectDevice(),
        }),
      });

      if (res.status === 200) {
        recaptchaRef.current?.reset();
        navigate(next, { replace: true });
        return;
      }

      if (res.status === 202) {
        setStep("verify");
        return;
      }

      const text = await res.text();
      setError(text || t("messages.invalidCredentials"));
    } catch (err) {
      console.error("❌ Giriş isteği hatası:", err);
      setError(err?.message || t("messages.serverUnreachable"));
    } finally {
      recaptchaRef.current?.reset();
    }
  };

  const handleVerify = async () => {
    try {
      let lat = null,
        lon = null;
      try {
        const pos = await new Promise((res, rej) =>
          navigator.geolocation.getCurrentPosition(res, rej, {
            enableHighAccuracy: true,
            timeout: 8000,
            maximumAge: 60000,
          })
        );
        lat = String(pos.coords.latitude);
        lon = String(pos.coords.longitude);
      } catch {
        // izin verilmezse sorun değil, IP fallback çalışır
      }
      const res = await fetch(`/api/auth/verify-code`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          username,
          code: twoFACode,
          rememberMe,
          lat,
          lon,
          deviceName: detectDevice(),
        }),
      });

      if (res.status === 200) {
        recaptchaRef.current?.reset();
        navigate(next, { replace: true });
      } else {
        const text = await res.text();
        setError(text || t("messages.invalidOrExpiredCode"));
      }
    } catch (err) {
      console.error("verify-code isteği başarısız:", err);
      setError(t("messages.verificationFailed"));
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
        <form
          className={styles.loginForm}
          onSubmit={step === "login" ? handleSubmit : (e) => e.preventDefault()}
        >
          <h2>
            <div className={styles.headerBox}>{t("title")}</div>
          </h2>

          {error && <div className={styles.error}>{error}</div>}

          {step === "login" ? (
            <>
              <div className={styles.field}>
                <label htmlFor="username">{t("labels.username")}</label>
                <input
                  id="username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => {
                    setError("");
                    setUsername(e.target.value);
                  }}
                  required
                />
              </div>

              <div className={styles.field}>
                <label htmlFor="password">{t("labels.password")}</label>
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setError("");
                    setPassword(e.target.value);
                  }}
                  required
                />
              </div>

              <div className={styles.rememberRow}>
                <input
                  id="rememberMe"
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                <label htmlFor="rememberMe">{t("labels.rememberMe")}</label>
              </div>

              <div className={styles.recaptchaBox}>
                <ReCAPTCHA
                  sitekey={siteKey}
                  ref={recaptchaRef}
                  hl={i18n.language?.startsWith("en") ? "en" : "tr"}
                />
              </div>

              <button type="submit" className={styles.submit}>
                {t("buttons.login")}
              </button>

              <div className={styles.forgotPassword}>
                <Link to="/password-reset">{t("links.forgotPassword")}</Link>
              </div>

              {username === "admin" && (
                <div className={styles.changeUsername}>
                  <Link to="/username-reset">{t("links.changeUsername")}</Link>
                </div>
              )}

              {username === "admin" && (
                <div className={styles.changeUsername}>
                  <Link to="/security-reset">
                    {t("links.changeSecurityQuestion")}
                  </Link>
                </div>
              )}
            </>
          ) : (
            <>
              <div className={styles.field}>
                <p>{t("messages.codeSent")}</p>
                <input
                  placeholder={t("messages.codePlaceholder")}
                  value={twoFACode}
                  onChange={(e) => setTwoFACode(e.target.value.trim())}
                />
              </div>
              <button
                type="button"
                className={styles.submit}
                onClick={handleVerify}
              >
                {t("buttons.verify")}
              </button>
            </>
          )}
        </form>
      </div>
    </>
  );
}

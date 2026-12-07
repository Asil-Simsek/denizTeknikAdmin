import React, { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import SecurityReset from "../pages/SecurityReset";
import Login from "../pages/Login";
import Dashboard from "../pages/Dashboard";
import Visitors from "../pages/Visitors";
import Settings from "../pages/Settings";
import PasswordReset from "../pages/PasswordReset";
import UsernameReset from "../pages/UsernameReset";
import MailViewer from "../pages/MailViewer";
import { useLocation } from "react-router-dom";

function ProtectedRoute({ element }) {
  const [authorized, setAuthorized] = useState(null);
  const location = useLocation();

  // Rota değişince doğrulama
  useEffect(() => {
    fetch("/api/me", { credentials: "include", cache: "no-store" })
      .then((res) => setAuthorized(res.ok))
      .catch(() => setAuthorized(false));
  }, [location.key]);

  // Logout anında F5’siz rerender: özel olayı dinle
  useEffect(() => {
    const force = () => {
      setAuthorized(null); // "Yükleniyor..." göster
      fetch("/api/me", { credentials: "include", cache: "no-store" })
        .then((res) => setAuthorized(res.ok))
        .catch(() => setAuthorized(false));
    };
    window.addEventListener("auth:force-check", force);
    return () => window.removeEventListener("auth:force-check", force);
  }, []);

  if (authorized === null) return <div>Yükleniyor...</div>;

  if (!authorized) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  return element;
}

export default function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/password-reset" element={<PasswordReset />} />
        <Route path="/username-reset" element={<UsernameReset />} />

        <Route
          path="/dashboard/visitors"
          element={
            <ProtectedRoute element={<Dashboard page={<Visitors />} />} />
          }
        />

        <Route
          path="/dashboard/settings"
          element={
            <ProtectedRoute element={<Dashboard page={<Settings />} />} />
          }
        />

        <Route path="*" element={<Navigate to="/login" replace />} />
        <Route path="/mail" element={<MailViewer />} />
        <Route path="/security-reset" element={<SecurityReset />} />
      </Routes>
    </BrowserRouter>
  );
}

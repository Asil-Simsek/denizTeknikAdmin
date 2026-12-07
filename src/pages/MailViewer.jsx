import React, { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import styles from "./MailViewer.module.scss";

export default function MailViewer() {
  const location = useLocation();

  const email = useMemo(
    () => new URLSearchParams(location.search).get("email") || "",
    [location.search]
  );

  // /mail?email=...&name=Ali%20Veli olarak gelirse direkt kullan
  const urlName = useMemo(
    () => new URLSearchParams(location.search).get("name") || "",
    [location.search]
  );

  const [displayName, setDisplayName] = useState(urlName); // ekranda gösterilecek isim
  const [loading, setLoading] = useState(false);
  const [conv, setConv] = useState({ items: [], nextPageToken: null });
  const [error, setError] = useState("");

  const [activeThreadId, setActiveThreadId] = useState(null);
  const [activeThreadSubject, setActiveThreadSubject] = useState("");
  const [threadMessages, setThreadMessages] = useState([]);
  const [replySubject, setReplySubject] = useState("");
  const [replyBody, setReplyBody] = useState("");

  // URL'de name yoksa, tablodan otomatik getir (email eşleşmesiyle)
  useEffect(() => {
    if (!email || urlName) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/contact", { credentials: "include" });
        const data = await res.json();
        if (!cancelled && Array.isArray(data)) {
          const found = data.find(
            (c) => (c.email || "").toLowerCase() === email.toLowerCase()
          );
          if (found?.name) setDisplayName(found.name);
        }
      } catch {
        /* sessiz geç */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [email, urlName]);

  useEffect(() => {
    if (!email) return;
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const res = await fetch(
          `/api/gmail/messages?email=${encodeURIComponent(email)}&max=30`
        );
        const data = await res.json();
        if (data?.error) throw new Error(data.error);
        setConv({
          items: data.items || [],
          nextPageToken: data.nextPageToken || null,
        });
      } catch (e) {
        setError(e.message || "Konuşmalar alınamadı.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [email]);

  const openThread = async (threadId, subject) => {
    setActiveThreadId(threadId);
    setActiveThreadSubject(subject || "");
    setReplySubject(subject ? `Re: ${subject}` : "Re:");
    setThreadMessages([]);
    try {
      const res = await fetch(`/api/gmail/thread/${threadId}`);
      const data = await res.json();
      if (Array.isArray(data)) setThreadMessages(data);
      else if (data?.error) throw new Error(data.error);
    } catch (e) {
      alert(e.message || "Thread alınamadı.");
    }
  };

  const sendReply = async () => {
    if (!activeThreadId) return;
    try {
      const res = await fetch(`/api/gmail/thread/${activeThreadId}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: email,
          subject: replySubject || `Re: ${activeThreadSubject || ""}`,
          body: replyBody || "",
        }),
      });

      const data = await res.json();
      if (!res.ok || data?.error)
        throw new Error(data?.error || "Yanıt gönderilemedi.");

      await openThread(activeThreadId, activeThreadSubject);
      setReplyBody("");
    } catch (e) {
      alert(e.message || "Yanıt gönderilemedi.");
    }
  };

  if (!email) {
    return (
      <div className={styles.wrap}>
        <div className={styles.header}>
          <h2>Mail Görüntüle</h2>
        </div>
        <div className={styles.empty}>Geçerli bir e-posta verilmedi.</div>
      </div>
    );
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.header}>
        <div className={styles.titleBlock}>
          <div className={styles.kvRow}>
            <span className={styles.kvKey || styles.kvKeyOne}>
              Müşteri İsmi:
            </span>
            <span className={styles.kvVal}>{displayName || "-"}</span>
          </div>
          <div className={styles.kvRow}>
            <span className={styles.kvKey}>Müşteri Email:</span>

            <span className={styles.kvVal}>{email}</span>
          </div>
          <div className={styles.space}></div>
        </div>

        <div className={styles.headerActions}>
          <button onClick={() => window.close()} className={styles.btnGhost}>
            Sekmeyi Kapat
          </button>
        </div>
      </div>

      {loading && <div className={styles.info}>Yükleniyor…</div>}
      {error && <div className={styles.error}>Hata: {error}</div>}

      <div className={styles.layout}>
        <aside className={styles.sidebar}>
          {(conv.items || []).length === 0 && !loading && (
            <div className={styles.empty}>
              Bu e-posta ile konuşma bulunamadı.
            </div>
          )}
          {conv.items.map((m) => (
            <div
              key={m.id}
              className={`${styles.threadItem} ${
                activeThreadId === m.threadId ? styles.active : ""
              }`}
              onClick={() => openThread(m.threadId, m.subject)}
              title={m.snippet}
            >
              <div className={styles.threadSubject}>
                {m.subject || "(konu yok)"}
              </div>
              <div className={styles.threadMeta}>
                <span className={m.outgoing ? styles.badgeOut : styles.badgeIn}>
                  {m.outgoing ? "Gönderilen" : "Alınan"}
                </span>
                <span>
                  · {m.date ? new Date(m.date).toLocaleString("tr-TR") : "-"}
                </span>
              </div>
              <div className={styles.threadSnippet}>{m.snippet}</div>
            </div>
          ))}
        </aside>

        <main className={styles.detail}>
          {!activeThreadId && (
            <div className={styles.help}>Soldan bir konuşma seçin.</div>
          )}

          {!!activeThreadId && (
            <>
              <div className={styles.threadHeader}>
                <div>
                  <strong>Konu:</strong> {activeThreadSubject || "(konu yok)"}
                </div>
                <div className={styles.threadId}>
                  Thread ID: {activeThreadId}
                </div>
              </div>

              <div className={styles.messages}>
                {threadMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`${styles.msg} ${
                      msg.outgoing ? styles.outgoing : styles.incoming
                    }`}
                  >
                    <div className={styles.msgTop}>
                      <span className={styles.from}>
                        {msg.outgoing ? "Siz" : msg.from || ""}
                      </span>
                      <span className={styles.date}>
                        {msg.date
                          ? new Date(msg.date).toLocaleString("tr-TR")
                          : "-"}
                      </span>
                    </div>
                    <div className={styles.subject}>{msg.subject}</div>
                    <div className={styles.snippet}>{msg.snippet}</div>
                  </div>
                ))}
                {threadMessages.length === 0 && (
                  <div className={styles.empty}>Mesaj yok.</div>
                )}
              </div>

              <div className={styles.replyBox}>
                <input
                  type="text"
                  value={replySubject}
                  onChange={(e) => setReplySubject(e.target.value)}
                  placeholder="Konu"
                />
                <textarea
                  value={replyBody}
                  onChange={(e) => setReplyBody(e.target.value)}
                  placeholder="Yanıtınızı yazın…"
                />
                <button
                  type="button"
                  onClick={sendReply}
                  className={styles.btnPrimary}
                >
                  Yanıtı Gönder
                </button>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}

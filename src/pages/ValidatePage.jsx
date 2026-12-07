import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

// Backend ile aynı hash burada sabit olacak!
const EXPECTED_HASH = "a4702b1e5cb4c5c5..."; // generateQrHash(QR_SECRET) çıktısını buraya yaz

export default function ValidatePage() {
  const [searchParams] = useSearchParams();
  const [result, setResult] = useState(null);

  useEffect(() => {
    const queryHash = searchParams.get("q");
    if (!queryHash) {
      setResult("missing");
    } else if (queryHash === EXPECTED_HASH) {
      setResult("valid");
    } else {
      setResult("invalid");
    }
  }, [searchParams]);

  return (
    <div style={{ textAlign: "center", marginTop: "100px" }}>
      {result === "valid" && (
        <h2 style={{ color: "green" }}>✅ Belge Orijinal</h2>
      )}
      {result === "invalid" && (
        <h2 style={{ color: "red" }}>❌ Geçersiz Belge</h2>
      )}
      {result === "missing" && (
        <h2 style={{ color: "gray" }}>⚠️ QR kod verisi eksik</h2>
      )}
    </div>
  );
}

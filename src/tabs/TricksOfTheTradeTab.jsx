import { useState, useEffect } from "react";
import { supabase, SUPABASE_URL, SUPABASE_KEY } from "../supabase";
import { prependLineToDocx } from "../docxAppend";
import { colors } from "../theme";

function viewUrl(url) {
  if (/\.docx?$/i.test(url)) {
    return `https://view.officeapps.live.com/op/view.aspx?src=${encodeURIComponent(url)}`;
  }
  return url;
}

// Public read URL -> the storage write endpoint for the same object.
function storageWriteUrl(publicUrl) {
  return publicUrl.replace("/object/public/", "/object/");
}

export default function TricksOfTheTradeTab({ name }) {
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState("");
  const [status, setStatus] = useState("idle"); // idle | saving | success | error

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("tricks_of_the_trade")
        .select("id, label, url")
        .ilike("author", name)
        .order("created_at");
      if (error) console.error(error);
      if (!cancelled) {
        setDocs(data || []);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [name]);

  const wordDoc = docs.find((d) => /\.docx?$/i.test(d.url));

  async function handleAdd() {
    const text = note.trim();
    if (!text || !wordDoc) return;

    setStatus("saving");
    try {
      const res = await fetch(wordDoc.url, { cache: "no-store" });
      if (!res.ok) throw new Error(`Could not download current document (${res.status})`);
      const arrayBuffer = await res.arrayBuffer();

      const blob = await prependLineToDocx(arrayBuffer, text);

      const putRes = await fetch(storageWriteUrl(wordDoc.url), {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${SUPABASE_KEY}`,
          "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        },
        body: blob,
      });
      if (!putRes.ok) throw new Error(`Upload failed (${putRes.status})`);

      setNote("");
      setStatus("success");
      setTimeout(() => setStatus("idle"), 2500);
    } catch (err) {
      console.error(err);
      setStatus("error");
    }
  }

  return (
    <div>
      <h1 style={{ fontSize: 28, fontWeight: "bold", marginBottom: 4 }}>Tricks of the Trade</h1>
      <p style={{ color: colors.textSecondary, marginBottom: 20 }}>Notes from personal experience.</p>

      {loading && <p style={{ color: colors.textSecondary, fontSize: 14 }}>Loading...</p>}

      {!loading && docs.length === 0 && (
        <p style={{ color: colors.textSecondary, fontSize: 14 }}>Nothing here yet for {name}.</p>
      )}

      {!loading && wordDoc && (
        <div style={{ display: "flex", gap: 8, marginBottom: 20, maxWidth: 520 }}>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleAdd();
            }}
            placeholder="Type a note or piece of experience..."
            style={{
              flex: 1,
              padding: "10px 12px",
              borderRadius: 6,
              border: `1px solid ${colors.border}`,
              fontSize: 14,
              background: colors.surface,
              color: colors.textPrimary,
            }}
          />
          <button
            onClick={handleAdd}
            disabled={status === "saving" || !note.trim()}
            style={{
              padding: "10px 18px",
              borderRadius: 6,
              border: "none",
              background: status === "saving" ? colors.grayMid : colors.gold,
              color: colors.bg,
              fontWeight: "bold",
              fontSize: 14,
              cursor: status === "saving" ? "default" : "pointer",
            }}
          >
            {status === "saving" ? "Adding..." : "Add"}
          </button>
        </div>
      )}
      {status === "success" && (
        <p style={{ color: colors.success, fontSize: 13, marginTop: -12, marginBottom: 16 }}>
          Added to the top of {wordDoc?.label}.
        </p>
      )}
      {status === "error" && (
        <p style={{ color: colors.danger, fontSize: 13, marginTop: -12, marginBottom: 16 }}>
          Something went wrong adding that note — nothing was changed. Try again.
        </p>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {docs.map((d) => (
          <a
            key={d.id}
            href={viewUrl(d.url)}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              background: colors.surface,
              border: `1px solid ${colors.border}`,
              borderRadius: 8,
              padding: 14,
              textDecoration: "none",
              color: colors.gold,
              fontSize: 14,
              fontWeight: "bold",
              maxWidth: 420,
            }}
          >
            📄 {d.label}
          </a>
        ))}
      </div>
    </div>
  );
}

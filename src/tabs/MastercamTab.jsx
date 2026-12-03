import { useState, useEffect, useRef } from "react";
import { supabase, SUPABASE_URL } from "../supabase";
import { colors } from "../theme";

const BUCKET = "mastercam-pdfs";
const CHUNK_SIZE = 1500; // characters per chunk — rough, not token-exact

// Break extracted text into roughly CHUNK_SIZE-character pieces, preferring
// to break on paragraph/sentence boundaries so chunks stay coherent.
function chunkText(text) {
  const chunks = [];
  let remaining = text.trim();
  while (remaining.length > 0) {
    if (remaining.length <= CHUNK_SIZE) {
      chunks.push(remaining);
      break;
    }
    let cut = remaining.lastIndexOf("\n\n", CHUNK_SIZE);
    if (cut < CHUNK_SIZE * 0.5) cut = remaining.lastIndexOf(". ", CHUNK_SIZE);
    if (cut < CHUNK_SIZE * 0.5) cut = CHUNK_SIZE;
    chunks.push(remaining.slice(0, cut + 1).trim());
    remaining = remaining.slice(cut + 1).trim();
  }
  return chunks.filter((c) => c.length > 0);
}

// A print is a reference/practice blueprint (exercise drawing), not
// instructional lesson content — identified by the naming convention used
// throughout the library ("-ex-1a", "-ExA", "-Exercise-1", etc.), rather than
// by assuming the main lesson file's name always ends right after the lesson
// number (it doesn't — e.g. "Mill-Lesson-7- New.pdf").
function isPrint(filename) {
  return /-ex-|exa|exb|exercise/i.test(filename);
}

// Orders documents by lesson number (so Lesson 2 comes before Lesson 10,
// unlike plain alphabetical sorting), with each lesson's exercise prints
// grouped right after its main file.
function lessonSortKey(filename) {
  const m = filename.match(/lesson[\s-]*(\d+)([a-z]?)/i);
  const number = m ? parseInt(m[1], 10) : Infinity;
  const suffix = m ? m[2].toUpperCase() : "";
  return { number, suffix };
}

function compareDocs(a, b) {
  const ka = lessonSortKey(a.filename);
  const kb = lessonSortKey(b.filename);
  if (ka.number !== kb.number) return ka.number - kb.number;
  if (ka.suffix !== kb.suffix) return ka.suffix.localeCompare(kb.suffix);
  const printA = isPrint(a.filename);
  const printB = isPrint(b.filename);
  if (printA !== printB) return printA ? 1 : -1;
  return a.filename.localeCompare(b.filename);
}

async function extractText(file) {
  // Loaded on demand — pdfjs-dist is large (~2MB with its worker) and most
  // tabs never touch a PDF, so it shouldn't be in the app's main bundle.
  const [pdfjsLib, { default: workerUrl }] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.mjs?url"),
  ]);
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
  let fullText = "";
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items.map((item) => item.str).join(" ");
    fullText += pageText + "\n\n";
  }
  return fullText;
}

export default function MastercamTab() {
  const [docs, setDocs] = useState([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [status, setStatus] = useState("");
  const [uploading, setUploading] = useState(false);
  const [confirmedEducational, setConfirmedEducational] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    loadDocs();
  }, []);

  async function loadDocs() {
    setLoadingDocs(true);
    const { data, error } = await supabase
      .from("mastercam_chunks")
      .select("filename, chunk_index, storage_path")
      .order("filename");
    if (error) {
      console.error(error);
    } else {
      const byFile = {};
      for (const row of data) {
        if (!byFile[row.filename]) byFile[row.filename] = { count: 0, storagePath: row.storage_path };
        byFile[row.filename].count += 1;
      }
      setDocs(
        Object.entries(byFile)
          .map(([filename, { count, storagePath }]) => ({
            filename,
            count,
            url: `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${encodeURIComponent(storagePath)}`,
          }))
          .sort(compareDocs)
      );
    }
    setLoadingDocs(false);
  }

  async function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";

    // Hard gate, not just a disabled button — belt and suspenders. No file
    // ever reaches storage/the database without this confirmed first.
    if (!confirmedEducational) {
      setStatus("Blocked: you must confirm this is educational material before uploading.");
      return;
    }

    setUploading(true);
    setStatus(`Reading ${file.name}...`);

    try {
      const text = await extractText(file);
      if (!text.trim()) {
        setStatus(`No extractable text found in ${file.name} (might be a scanned/image-only PDF).`);
        setUploading(false);
        return;
      }

      setStatus(`Uploading ${file.name}...`);
      const storagePath = `${Date.now()}-${file.name}`;
      const { error: uploadError } = await supabase.storage.from(BUCKET).upload(storagePath, file);
      if (uploadError) throw uploadError;

      const chunks = chunkText(text);
      setStatus(`Saving ${chunks.length} chunks...`);

      const rows = chunks.map((content, i) => ({
        filename: file.name,
        chunk_index: i,
        content,
        storage_path: storagePath,
      }));
      const { error: insertError } = await supabase.from("mastercam_chunks").insert(rows);
      if (insertError) throw insertError;

      setStatus(`Done — ${file.name} saved as ${chunks.length} chunks.`);
      loadDocs();
    } catch (err) {
      console.error(err);
      setStatus(`Error: ${err.message || String(err)}`);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <h1 style={{ fontSize: 28, fontWeight: "bold", marginBottom: 4 }}>Mastercam</h1>
      <p style={{ color: colors.textSecondary, marginBottom: 24 }}>
        Upload Mastercam PDFs — they get stored and broken into searchable text that Wadsworth can
        search and reference.
      </p>

      <div
        style={{
          background: colors.warningBg,
          border: `1px solid ${colors.danger}`,
          borderRadius: 8,
          padding: "14px 16px",
          marginBottom: 16,
        }}
      >
        <div style={{ fontWeight: "bold", color: colors.danger, marginBottom: 6, fontSize: 14 }}>
          ⚠ Educational material only — no proprietary work content
        </div>
        <p style={{ margin: 0, fontSize: 13, color: colors.textPrimary, lineHeight: 1.5 }}>
          This app must never contain a real customer job print, real part number, or any drawing or
          program from paid shop work — Mastercam training course material (lessons/exercise prints)
          is fine. Uploading proprietary employer/customer information here can be a breach of
          confidentiality and, in many jurisdictions, trade secret misappropriation — with real legal
          and employment consequences. If you're unsure whether a file is proprietary, treat it as
          proprietary and don't upload it.
        </p>
      </div>

      <label style={{ display: "flex", alignItems: "flex-start", gap: 8, marginBottom: 16, fontSize: 13, color: colors.textPrimary, cursor: "pointer" }}>
        <input
          type="checkbox"
          checked={confirmedEducational}
          onChange={(e) => setConfirmedEducational(e.target.checked)}
          style={{ marginTop: 2 }}
        />
        I confirm this file is educational/training material only — not a proprietary print, job, or
        part number from paid work.
      </label>

      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf"
        onChange={handleFileChange}
        disabled={uploading || !confirmedEducational}
        style={{ display: "none" }}
      />
      <button
        onClick={() => fileInputRef.current?.click()}
        disabled={uploading || !confirmedEducational}
        title={!confirmedEducational ? "Check the confirmation box above first" : ""}
        style={{
          padding: "8px 16px",
          background: colors.gold,
          color: colors.bg,
          fontWeight: "bold",
          border: "none",
          borderRadius: 6,
          cursor: uploading || !confirmedEducational ? "default" : "pointer",
          fontSize: 14,
          opacity: uploading || !confirmedEducational ? 0.5 : 1,
        }}
      >
        {uploading ? "Working..." : "+ Upload PDF"}
      </button>

      {status && <p style={{ marginTop: 12, fontSize: 13, color: colors.textSecondary }}>{status}</p>}

      {loadingDocs && <p style={{ marginTop: 24, color: colors.textSecondary, fontSize: 14 }}>Loading...</p>}
      {!loadingDocs && docs.length === 0 && (
        <p style={{ marginTop: 24, color: colors.textSecondary, fontSize: 14 }}>None yet.</p>
      )}
      {!loadingDocs && docs.length > 0 && (
        <>
          <DocList title="Lesson Notes" docs={docs.filter((d) => !isPrint(d.filename))} />
          <DocList title="Print Parts" docs={docs.filter((d) => isPrint(d.filename))} />
        </>
      )}
    </div>
  );
}

function DocList({ title, docs }) {
  if (docs.length === 0) return null;
  return (
    <div style={{ marginTop: 24 }}>
      <h3 style={{ fontSize: 16, marginBottom: 8, color: colors.textPrimary }}>
        {title} <span style={{ color: colors.textSecondary, fontWeight: "normal" }}>({docs.length})</span>
      </h3>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {docs.map((d) => (
          <div
            key={d.filename}
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              background: colors.surface,
              border: `1px solid ${colors.border}`,
              borderRadius: 8,
              padding: "10px 14px",
            }}
          >
            <div>
              <div style={{ fontSize: 14, color: colors.textPrimary }}>{d.filename}</div>
              <div style={{ fontSize: 12, color: colors.textSecondary }}>{d.count} chunks</div>
            </div>
            <a
              href={d.url}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                fontSize: 13,
                color: colors.gold,
                textDecoration: "none",
                fontWeight: "bold",
                whiteSpace: "nowrap",
              }}
            >
              Open PDF
            </a>
          </div>
        ))}
      </div>
    </div>
  );
}

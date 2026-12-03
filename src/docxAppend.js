import JSZip from "jszip";

function escapeXml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

// Inserts `text` as a new paragraph at the very top of a .docx's body,
// leaving every existing paragraph and all formatting untouched.
export async function prependLineToDocx(arrayBuffer, text) {
  const zip = await JSZip.loadAsync(arrayBuffer);
  const path = "word/document.xml";
  const xml = await zip.file(path).async("string");

  const paragraph = `<w:p><w:r><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;
  const marker = "<w:body>";
  const idx = xml.indexOf(marker);
  if (idx === -1) {
    throw new Error("Could not find <w:body> in document.xml");
  }
  const insertAt = idx + marker.length;
  const newXml = xml.slice(0, insertAt) + paragraph + xml.slice(insertAt);

  zip.file(path, newXml);
  return zip.generateAsync({ type: "blob" });
}

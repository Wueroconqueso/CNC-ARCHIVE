import { useState } from "react";
import { getActiveName, setActiveName } from "./identity";
import { colors } from "./theme";

export default function NameBadge({ name, onChange }) {
  const [editing, setEditing] = useState(!name);
  const [draft, setDraft] = useState(name);

  function save() {
    const trimmed = draft.trim();
    if (!trimmed) return;
    setActiveName(trimmed);
    onChange(trimmed);
    setEditing(false);
  }

  if (editing) {
    return (
      <div
        style={{
          position: "absolute",
          top: 12,
          right: 12,
          zIndex: 20,
          display: "flex",
          gap: 6,
          background: colors.surface,
          border: `1px solid ${colors.border}`,
          borderRadius: 6,
          padding: 6,
        }}
      >
        <input
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && save()}
          placeholder="Your name"
          style={{
            border: "none",
            outline: "none",
            fontSize: 13,
            width: 100,
            background: "transparent",
            color: colors.textPrimary,
          }}
        />
        <button
          onClick={save}
          style={{
            border: "none",
            background: colors.gold,
            color: colors.bg,
            fontWeight: "bold",
            borderRadius: 4,
            fontSize: 12,
            padding: "2px 8px",
            cursor: "pointer",
          }}
        >
          Set
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={() => {
        setDraft(name);
        setEditing(true);
      }}
      title="Click to change name"
      style={{
        position: "absolute",
        top: 12,
        right: 12,
        zIndex: 20,
        border: `1px solid ${colors.border}`,
        background: colors.surface,
        borderRadius: 6,
        padding: "8px 12px",
        fontSize: 13,
        color: colors.gold,
        cursor: "pointer",
      }}
    >
      {name}
    </button>
  );
}

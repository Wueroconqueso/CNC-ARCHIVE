import { useState, useEffect } from "react";
import { supabase } from "../supabase";
import { colors } from "../theme";

export default function GCodesTab() {
  const [gcodes, setGcodes] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase.from("gcodes").select("*").order("sort_order");
      if (error) console.error(error);
      if (!cancelled) {
        setGcodes(data || []);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div>
      <h1 style={{ fontSize: 28, fontWeight: "bold", marginBottom: 4 }}>G-Codes</h1>
      <p style={{ color: colors.textSecondary, marginBottom: 24 }}>
        Common milling G-codes. Core set is standard, but always check your specific control's manual.
      </p>
      {loading && <p style={{ color: colors.textSecondary, fontSize: 14 }}>Loading...</p>}
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {gcodes.map((g) => (
          <div key={g.code} style={{ background: colors.surface, border: `1px solid ${colors.border}`, borderRadius: 8, padding: 16 }}>
            <div style={{ display: "flex", gap: 10, alignItems: "baseline", marginBottom: 6 }}>
              <span
                style={{
                  fontFamily: "ui-monospace, Consolas, monospace",
                  background: colors.surfaceInfo,
                  color: colors.goldLight,
                  padding: "2px 10px",
                  borderRadius: 12,
                  fontSize: 14,
                  fontWeight: "bold",
                }}
              >
                {g.code}
              </span>
            </div>
            <p style={{ margin: "0 0 6px", fontSize: 14, color: colors.textPrimary }}>{g.definition}</p>
            <p style={{ margin: 0, fontSize: 13, color: colors.textSecondary }}>Example: {g.example}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

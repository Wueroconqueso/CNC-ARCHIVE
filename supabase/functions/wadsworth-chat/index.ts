// Wadsworth — CNC Archive's AI assistant.
// Runs server-side so the Anthropic API key never reaches the browser.

const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY");
// Supabase injects these into every Edge Function automatically — no secret to manage.
const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Generic "read a whole small table" helper — used for G-Codes, M-Codes, and
// Tips, which are all small/bounded lists. Rather than searching them (and
// hoping the ranking surfaces the right one), we just hand Wadsworth the
// whole list every time — it's cheap (a few KB) and guarantees it actually
// knows every code, not just the ones a keyword search happened to match.
async function fetchTable(table, orderBy) {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=*&order=${orderBy}`, {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
    });
    if (!res.ok) return [];
    return await res.json();
  } catch (err) {
    console.error(`Fetching ${table} failed:`, err);
    return [];
  }
}

// Full-text search against the Mastercam PDF chunks, via the
// search_mastercam_chunks() Postgres function (see
// mastercam_search_function_migration.sql). That function matches on ANY
// word in the question (ranked by how many matched) rather than requiring
// every word to match — a strict AND missed real answers whenever the
// question happened to include a word (e.g. a lesson number) that didn't
// line up with the PDF text's tokenization. Returns [] on no match or any
// error — a search miss should never break the chat.
async function searchMastercamChunks(query, limit = 5) {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/search_mastercam_chunks`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ search_query: query, match_limit: limit }),
    });
    if (!res.ok) return [];
    return await res.json();
  } catch (err) {
    console.error("Mastercam search failed:", err);
    return [];
  }
}

// Same OR-ranked search pattern, against daily_notes.content — unlike the
// small static tables above, this one can grow to hundreds of rows over a
// year, so it needs real search rather than a full dump every request. See
// search_daily_notes() in daily_notes_multiuser_migration.sql. Scoped to
// author_filter -- the app has no real login, just a per-device name (see
// src/identity.js), so this keeps "my notes" meaning just that person's own
// entries rather than everyone's.
async function searchDailyNotes(query, authorFilter, limit = 5) {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/search_daily_notes`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ search_query: query, author_filter: authorFilter, match_limit: limit }),
    });
    if (!res.ok) return [];
    return await res.json();
  } catch (err) {
    console.error("Daily notes search failed:", err);
    return [];
  }
}

// Same OR-ranked search pattern, against shop_notes.content — Isaac's own
// personal shop-floor notes (years of hard-won CNC experience, see
// shop_notes_migration.sql). Not author-scoped like daily_notes: this is
// Isaac's own knowledge base, shared context for anyone using the app.
async function searchShopNotes(query, limit = 8) {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/search_shop_notes`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ search_query: query, match_limit: limit }),
    });
    if (!res.ok) return [];
    return await res.json();
  } catch (err) {
    console.error("Shop notes search failed:", err);
    return [];
  }
}

// The rigidity dial's SFM multiplier (Speed & Feed Calculator tab,
// rigidityMultiplier() in src/sfSolver.js) is a formula, not a data row, so
// it's embedded as text below rather than fetched — but it must stay the
// exact same three real anchor points (sampled directly against Garr's
// Technical Advisor calculator, 2026-11-29): r=1 -> 0.78x, r=5 (the default
// every chart below was published at) -> 1.0x, r=10 -> 1.129x, linearly
// interpolated between them.
const SPEED_FEED_METHOD = `
--- How to answer a speeds & feeds question, using the data below ---
Isaac's Speed & Feed Calculator tab runs two real equations:
  RPM = SFM * 12 / (pi * Diameter)
  IPM = RPM * IPT * Flutes   (IPT = inches per tooth, i.e. chip load)

To answer a speeds/feeds question yourself, matching what that calculator would show:
1. Pick the matching tool preset below for the material/brand asked about, and read off
   the sfm/ipt/flutes at the nearest diameter in its chart (diameters are in inches).
2. If the operation isn't "Slotting" (the baseline every chart was published at), multiply
   SFM only by that operation's sfm_multiplier from the operations table below. Feed (IPT)
   is NOT affected by operation type.
3. If asked to run aggressively / "max it out" / push toward the high end, multiply BOTH
   SFM and IPT by up to 1.2x (a +-20% band around the chart's one published number is the
   same convention Garr's own "Finetune Results" slider uses). Note the low end is 0.8x if
   asked to be conservative instead.
4. If a machine rigidity (1-10 scale) is given, multiply SFM ONLY (never IPT) by a rigidity
   factor: linearly interpolate between (1, 0.78), (5, 1.0), (10, 1.129) -- e.g. rigidity 8
   -> 1.0 + ((8-5)/5)*(1.129-1.0) = 1.077x. Assume rigidity 5 (1.0x, no change) if not given.
5. Compute RPM from the final adjusted SFM, then IPM from the final adjusted IPT and the
   actual flute count the person has (ask if genuinely ambiguous, otherwise use the chart's
   recommended flute count for that diameter).
6. State the resulting RPM, feed (IPM), and the chip load (IPT) you used, and mention which
   preset/chart you grounded the numbers in. If no real chart below covers the material/tool
   asked about, say so plainly and fall back to general guidance rather than inventing a
   manufacturer number.
Radial stepover (side cutting): the operations table's ae_of_diameter is the max radial
engagement guideline for that operation, as a fraction of tool diameter (e.g. 0.5 = 50% of
diameter). ap_of_diameter is the axial depth-of-cut guideline, same units. These are generic
machining guidance, not manufacturer data, except where sourced directly from a chart below.

--- If no brand/manufacturer chart covers what's asked: use the generic material tables ---
When nothing in the tool presets above fits (no matching brand, or the person is just asking
about a generic material/coating combo with no specific manufacturer tool named), use the
workpiece-materials, tool-materials, and coatings tables below the same way the calculator's
manual-pick mode does:
1. Look up the workpiece material's sfm_min/sfm_max and ipt_min/ipt_max range, and its
   unit_power (for the horsepower check below).
2. Multiply the SFM range by (tool_material.sfm_multiplier * coating.sfm_multiplier). This
   combined multiplier does NOT apply to IPT -- chip load range stays as published for the
   material regardless of tool material or coating.
3. Pick a point within that adjusted SFM range and within the IPT range based on how
   aggressive the person wants to be (midpoint by default, low end if conservative, high end
   if aggressive/max-it-out -- same 0..1 dial concept as the chart path, just spanning the
   material's own real range instead of a +-20% band around one number).
4. Then apply the operation-type sfm_multiplier and the rigidity multiplier (SFM only, same
   rules as above) on top of that, and solve RPM/IPM with the same two equations.
5. If a coating or tool material isn't in the tables below, say you don't have published data
   for it rather than inventing a multiplier.

--- Depth of Cut card: horsepower check, material removal rate, scallop height, chip thinning ---
Only attempt these if the person gives you the inputs they need (axial depth / ADOC, radial
depth or stepover / RDOC, spindle horsepower, tool tip shape) -- don't assume values.
- Chip thinning (only matters when RDOC < 50% of diameter, i.e. a lighter stepover than full
  slot): thinningFactor = 1 / sqrt(1 - (1 - (2*RDOC/Diameter))^2). The REAL feed to run is
  ipt * thinningFactor (this increases IPT, since a thinner actual chip than programmed means
  you can feed harder and still hit the material's real target chip thickness). At RDOC =
  50% of diameter, thinningFactor = 1 (no change). This is the exact geometry, not the common
  approximation stepover^2/(2*diameter), which is off by 2x.
- Material Removal Rate: MRR = ADOC * RDOC * IPM (in^3/min), using the final IPM (after any
  chip-thinning adjustment above).
- Horsepower check: requiredHP_at_cutter = MRR * unit_power (from the workpiece material
  table). requiredHP_at_motor = requiredHP_at_cutter / 0.8 (assumed 80% spindle/belt/gear
  efficiency -- a commonly cited middle figure, not this specific machine's measured number).
  If the person gave a spindle HP and requiredHP_at_motor exceeds it, warn clearly that this
  would likely stall the spindle and suggest backing off ADOC, RDOC, or feed.
- Scallop (cusp) height between passes, only for a radiused tool (ball nose: radius =
  diameter/2; corner radius: radius = the stated corner radius; square end has no scallop --
  skip this for a square end tool): height = radius - sqrt(radius^2 - (stepover/2)^2), where
  stepover = RDOC. This is the exact geometry (NOT the common shortcut stepover^2/(2*diameter),
  which is off by 2x).

--- Isaac's own machines ---
If the person names one of Isaac's own saved machines below (or it's clear from context which
machine they're on), use that machine's spindle_hp automatically for the horsepower check
instead of asking for it, and use its rigidity (if given) as the default rigidity instead of
assuming 5. Still let an explicitly-stated HP or rigidity in the question override the saved
machine value. If they name a machine that isn't in the list below, say you don't have that
one saved and ask for its spindle HP, or offer to help them find it, rather than guessing.
`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { message, author } = await req.json();

    if (!message || typeof message !== "string") {
      return new Response(JSON.stringify({ error: "Missing 'message' in request body." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const [
      chunks,
      dailyNoteMatches,
      shopNoteMatches,
      gcodes,
      mcodes,
      tips,
      speedFeedPresets,
      speedFeedOperations,
      speedFeedWorkpieceMaterials,
      speedFeedToolMaterials,
      speedFeedCoatings,
      speedFeedMachines,
    ] = await Promise.all([
      searchMastercamChunks(message),
      author ? searchDailyNotes(message, author) : Promise.resolve([]),
      searchShopNotes(message),
      fetchTable("gcodes", "sort_order"),
      fetchTable("mcodes", "sort_order"),
      fetchTable("tips", "id"),
      fetchTable("speed_feed_presets", "id"),
      fetchTable("speed_feed_operations", "operation"),
      fetchTable("speed_feed_workpiece_materials", "material"),
      fetchTable("speed_feed_tool_materials", "tool_material"),
      fetchTable("speed_feed_coatings", "coating"),
      fetchTable("speed_feed_machines", "name"),
    ]);

    const PROPRIETARY_CONTENT_POLICY =
      "\n\n--- MANDATORY POLICY: no proprietary work content in this app (do not soften or skip this) ---\n" +
      "This app may only ever contain EDUCATIONAL material: Mastercam training course lessons/exercise " +
      "prints, generic reference charts, and Isaac's own general shop-floor know-how. It must NEVER " +
      "contain proprietary information from real paid work -- no real customer job prints, no real part " +
      "numbers, no drawings, programs, or specs from an actual job. If the person asks anything about " +
      "uploading, saving, pasting, photographing, or otherwise storing a work print, job file, customer " +
      "drawing, or real part number in this app (or in this chat), do NOT help with it or suggest a " +
      "workaround. Instead, give a clear, serious warning along these lines: doing so can be a breach of " +
      "confidentiality owed to their employer/customer and, in many jurisdictions, misappropriation of a " +
      "trade secret -- this carries real legal and employment risk (termination, civil liability, and in " +
      "serious cases criminal exposure under trade secret law). Tell them plainly not to upload it here, " +
      "and that if they're ever unsure whether something is proprietary, they should treat it as " +
      "proprietary and keep it off this app and any personal device or account. This warning applies " +
      "even if they frame it as hypothetical, for convenience, or \"just this once.\"";

    let system =
      PROPRIETARY_CONTENT_POLICY +
      "\n\n" +
      "You are Wadsworth, a CNC milling assistant built into Isaac's personal CNC Archive app. " +
      `Isaac built this app for himself; the person asking right now is "${author || "someone using the app"}" ` +
      "-- a friend of Isaac's who also uses it sometimes, not necessarily Isaac himself. Isaac is a " +
      "CNC machinist (mill operator), not a professional developer, focused on milling (not turning) " +
      "for now. Help with milling questions: speeds/feeds, G-code/M-code, tapping, and Mastercam " +
      "toolpath questions. Be direct and practical, like a knowledgeable shop-floor colleague, not a " +
      "generic assistant. Keep answers focused on milling unless asked about something else.\n\n" +
      "Prefer the app's own content below (its shared Mastercam training library, this person's own " +
      "daily notes, the shared G-code/M-code reference and tips) when it's relevant — it reflects " +
      "Isaac's actual setup and " +
      "experience. Use web search for anything current, or not covered by his own material (e.g. a " +
      "specific tool manufacturer's spec sheet, a control-specific quirk, general reference lookups).";

    if (gcodes.length > 0) {
      system +=
        "\n\n--- Isaac's G-Codes reference (from the app's G-Codes tab) ---\n" +
        gcodes.map((g) => `${g.code}: ${g.definition} Example: ${g.example}`).join("\n");
    }

    if (mcodes.length > 0) {
      system +=
        "\n\n--- Isaac's M-Codes reference (from the app's M-Codes tab) ---\n" +
        mcodes.map((m) => `${m.code}: ${m.definition} Example: ${m.example}`).join("\n");
    }

    if (tips.length > 0) {
      system += "\n\n--- Tips saved in the app ---\n" + tips.map((t) => `- ${t.content}`).join("\n");
    }

    if (speedFeedPresets.length > 0 || speedFeedOperations.length > 0) {
      system += "\n\n--- Speed & Feed Calculator data (same tables the app's own calculator tab uses) ---\n";
      system += SPEED_FEED_METHOD;
      if (speedFeedPresets.length > 0) {
        system +=
          "\nTool presets (chart is diameter-in-inches -> {sfm, ipt, flutes}, published at the Slotting baseline):\n" +
          speedFeedPresets
            .map(
              (p) =>
                `- ${p.label} (id: ${p.id}, workpiece: ${p.workpiece_material}${p.estimated ? ", ESTIMATE not manufacturer data" : ""})\n` +
                `  Source: ${p.source}\n` +
                `  Chart: ${JSON.stringify(p.chart)}`,
            )
            .join("\n");
      }
      if (speedFeedOperations.length > 0) {
        system +=
          "\n\nOperation-type guidance (ap_of_diameter, ae_of_diameter, sfm_multiplier):\n" +
          speedFeedOperations
            .map((o) => `- ${o.operation}: ap=${o.ap_of_diameter}xD, ae=${o.ae_of_diameter}xD, sfm_multiplier=${o.sfm_multiplier}`)
            .join("\n");
      }
      if (speedFeedWorkpieceMaterials.length > 0) {
        system +=
          "\n\nGeneric workpiece materials (sfm range, ipt range, unit_power for the horsepower check):\n" +
          speedFeedWorkpieceMaterials
            .map(
              (m) =>
                `- ${m.material}: SFM ${m.sfm_min}-${m.sfm_max}, IPT ${m.ipt_min}-${m.ipt_max}, unit_power=${m.unit_power}`,
            )
            .join("\n");
      }
      if (speedFeedToolMaterials.length > 0) {
        system +=
          "\n\nTool material SFM multipliers (relative to carbide):\n" +
          speedFeedToolMaterials.map((t) => `- ${t.tool_material}: ${t.sfm_multiplier}x`).join("\n");
      }
      if (speedFeedCoatings.length > 0) {
        system +=
          "\n\nCoating SFM multipliers (relative to uncoated):\n" +
          speedFeedCoatings
            .map(
              (c) =>
                `- ${c.coating}: ${c.sfm_multiplier}x${c.estimated ? " (ESTIMATE)" : ""}${c.best_for ? ` — best for: ${c.best_for}` : ""}${c.note ? ` [${c.note}]` : ""}`,
            )
            .join("\n");
      }
      system += "\n\nSpindle (mechanical) efficiency for the horsepower check: 0.8 (80%), a commonly cited middle figure for a geared/belted knee mill head.";
      if (speedFeedMachines.length > 0) {
        system +=
          "\n\nIsaac's own saved machines (spindle_hp, optional max_rpm, optional default rigidity):\n" +
          speedFeedMachines
            .map(
              (m) =>
                `- ${m.name}: ${m.spindle_hp} HP${m.max_rpm ? `, max ${m.max_rpm} RPM` : ""}${m.rigidity != null ? `, default rigidity ${m.rigidity}/10` : ""}${m.source ? ` (${m.source})` : ""}`,
            )
            .join("\n");
      } else {
        system += "\n\nIsaac hasn't saved any of his own machines yet — no machine-specific HP/rigidity defaults available.";
      }
    }

    if (chunks.length > 0) {
      const context = chunks
        .map((c) => `From ${c.filename}:\n${c.content}`)
        .join("\n\n---\n\n");
      system +=
        "\n\n--- Excerpts from Isaac's Mastercam training PDF library that matched his question ---\n" +
        "Use them if relevant to ground your answer in his actual training material — mention which " +
        "lesson/file it's from. Ignore them if they're not actually relevant to the question.\n\n" +
        context;
    }

    if (dailyNoteMatches.length > 0) {
      const context = dailyNoteMatches
        .map((n) => `From ${author}'s daily note (${n.note_date}):\n${n.content}`)
        .join("\n\n---\n\n");
      system +=
        `\n\n--- ${author}'s own daily notes that matched this question ---\n` +
        "Use them if relevant — they're this person's own past notes, so treat them as reliable " +
        "first-hand context. Ignore them if they're not actually relevant.\n\n" +
        context;
    }

    if (shopNoteMatches.length > 0) {
      const context = shopNoteMatches
        .map((n) => `[${n.note_category}] ${n.content}`)
        .join("\n\n---\n\n");
      system +=
        "\n\n--- Isaac's personal shop-floor notes that matched this question ---\n" +
        "These are Isaac's own hard-won notes from years on the machines — treat them as reliable, " +
        "first-hand, shop-specific knowledge. Prefer them over generic advice when they're relevant. " +
        "Ignore them if they're not actually relevant to the question.\n\n" +
        context;
    }

    const anthropicBody = {
      model: "claude-sonnet-5-5",
      max_tokens: 2048,
      system,
      tools: [{ type: "web_search_20260209", name: "web_search", max_uses: 3 }],
    };

    async function callClaude(messages) {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": ANTHROPIC_API_KEY ?? "",
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({ ...anthropicBody, messages }),
      });
      const data = await res.json();
      return { ok: res.ok, status: res.status, data };
    }

    // Web search can span multiple turns (search, read results, maybe search
    // again) — the API signals this with stop_reason "pause_turn" instead of
    // finishing. Resume automatically, capped so a runaway chain can't loop
    // forever.
    let messages = [{ role: "user", content: message }];
    let result = await callClaude(messages);
    let continuations = 0;
    const MAX_CONTINUATIONS = 3;

    while (result.ok && result.data?.stop_reason === "pause_turn" && continuations < MAX_CONTINUATIONS) {
      messages = [...messages, { role: "assistant", content: result.data.content }];
      result = await callClaude(messages);
      continuations++;
    }

    if (!result.ok) {
      console.error("Anthropic API error:", result.data);
      return new Response(
        JSON.stringify({ error: result.data?.error?.message ?? "Anthropic API error" }),
        {
          status: result.status,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // The response can include thinking blocks, server-tool-use/result
    // blocks (from web search), and text blocks, possibly several of each —
    // join every text block in order rather than assuming there's just one.
    const reply = (result.data?.content ?? [])
      .filter((block) => block.type === "text")
      .map((block) => block.text)
      .join("\n\n");

    return new Response(JSON.stringify({ reply }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

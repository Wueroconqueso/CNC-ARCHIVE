# CLAUDE.md

Project-specific notes for CNC Archive. See also the global ~/.claude/CLAUDE.md for
cross-project context (Isaac's preferences, other projects).

## STANDING RULE (2026-12-03) — no proprietary work content, ever
This app may only ever contain EDUCATIONAL material: Mastercam training course
lessons/exercise prints, generic reference charts, and Isaac's own general shop-floor
know-how. It must NEVER contain anything from Isaac's real paid work — no real customer
job prints, no real part numbers, no drawings/programs/specs from an actual job. This
applies to everything I (Claude Code) do in this project, not just the in-app UI:
- **Before ingesting any file** (via `scripts/ingest_pdf.mjs`, a Supabase SQL migration,
  or any other route) into storage, `mastercam_chunks`, `shop_notes`, `tricks_of_the_trade`,
  or any other table — confirm with Isaac it's educational/training material, not a real
  work print or part number, if there's any ambiguity (unfamiliar filename, looks like a
  real job rather than course content, etc.). Default to refusing, not assuming it's fine.
- `scripts/ingest_pdf.mjs` now hard-refuses to run without a `--confirm-educational`
  flag, specifically so this can't happen on autopilot — don't add that flag reflexively;
  it means "I've actually checked this file."
- The in-app Mastercam upload (`src/tabs/MastercamTab.jsx`) has a matching UI gate: a red
  warning banner plus a mandatory "I confirm this is educational material" checkbox that
  must be checked before the Upload button (and the upload handler itself, as a second
  check) will do anything.
- Wadsworth's system prompt (`supabase/functions/wadsworth-chat/index.ts`,
  `PROPRIETARY_CONTENT_POLICY` constant) gives a serious, non-negotiable legal warning
  (confidentiality breach / trade secret misappropriation / real employment and legal
  consequences) if asked about uploading, saving, or storing a work print or real part
  number — verified live against the deployed function. Don't soften this wording if the
  prompt ever gets edited.

## What it is
Isaac's personal CNC machining knowledge-base app. Simple for now; planned to grow more
complex over time.

## Stack
- React + Vite 5.4.0
- Supabase (database)
- Deployed on Vercel
- PWA — installed on Isaac's phone and desktop

## Status / backlog (as of 2026-11-01 — building out into a bigger app, brick by brick)
- **Session end state, 2026-11-01 — everything below is live and working:**
  Mastercam knowledge base is complete (50 files — all of Mill-Lessons 1-16
  plus 7B/11B and 4 extra course PDFs — ingested, searchable, openable from
  the app, sorted by lesson number). Wadsworth answers grounded in that
  library via a working search function (OR+ranked, not strict AND — see the
  Step 3 entry below for why that matters). UI pass done: full-width layout,
  gold hamburger icon, navy color scheme, no delete option anywhere in the
  Mastercam tab. Everything in this paragraph is committed and pushed to
  `main`. **Known gap, not yet built:** Wadsworth's search only covers the
  Mastercam PDFs — M-Codes/G-Codes (hardcoded, not in the database) and
  daily_notes/tips (in the database but not wired into search) aren't
  searchable by Wadsworth yet. Isaac knows this and said to revisit later,
  not now. **Also pending:** Isaac's personal/messy CNC notes backlog —
  he hasn't sent it yet, no format decided.
- **2026-11-04 — Wadsworth now searches the whole app, plus the web (build in progress,
  needs Isaac to run two deploy steps — see below).** Closes the gap noted above.
  - **G-Codes and M-Codes moved from hardcoded arrays into real tables** (`gcodes`,
    `mcodes` — same code/definition/example data, plus a `sort_order` column so the tabs
    display in the original order). `GCodesTab.jsx`/`MCodesTab.jsx` now fetch from
    Supabase instead of a hardcoded const. This was the prerequisite noted above — nothing
    hardcoded can be searched/read by the Edge Function.
  - **wadsworth-chat rewritten** to pull in everything: `gcodes`, `mcodes`, and `tips` are
    small/bounded, so instead of searching them it just hands Wadsworth the full list every
    request (cheap, and guarantees it actually knows every code rather than hoping a
    keyword search ranks the right one to the top). `daily_notes` gets real search instead
    — it can grow to hundreds of rows over a year — via a new `search_daily_notes()`
    function, same OR-ranked pattern as `search_mastercam_chunks()` (see the 2026-11-01
    entry above for why OR instead of strict AND). The Mastercam PDF search is unchanged.
  - **Web search added** — Claude's server-side `web_search_20260209` tool, capped at
    `max_uses: 3` per message to bound cost. System prompt tells Wadsworth to prefer
    Isaac's own app content first and only reach for the web for things not covered by his
    material (manufacturer spec sheets, control-specific quirks, general lookups). Isaac
    said up front he may turn this back off later if it gets too expensive to run — if he
    says to disable it, remove the `tools` array from the Anthropic request body
    (`supabase/functions/wadsworth-chat/index.ts`) rather than deleting the surrounding
    plumbing, since that's a one-line, easily-reversible change.
  - Reply-parsing also fixed in the same rewrite: the old code took only the *first* text
    block from Claude's response; with web search, replies can interleave multiple text
    blocks with search-result blocks, so it now joins every text block in order. Added
    `pause_turn` handling too — multi-step web search can span more than one API turn, so
    the function now resumes automatically (capped at 3 continuations) instead of cutting
    the answer short.
  - **Not yet deployed as of this entry** — needs Isaac to do what he's done for every
    prior backend change on this project (no CLI access set up here):
    1. Run `wadsworth_full_search_migration.sql` in the Supabase SQL editor (creates
       `gcodes`/`mcodes`, loads their data, adds `search_daily_notes()`).
    2. Paste the new `supabase/functions/wadsworth-chat/index.ts` into the Edge Function
       editor in the Supabase dashboard and deploy.
    Verify afterward by asking Wadsworth something only a G-code/M-code/daily-note/web
    answer could get right, confirming each source actually gets used.
  - **DONE 2026-11-10/11 — Supabase CLI link set up.** Isaac ran `supabase login`
    himself (browser OAuth — CLI binary lives at `C:\Users\Isaac\bin\supabase.exe`, not
    on PowerShell's PATH, so use the full path or Git Bash) and I ran `supabase link
    --project-ref lwinvwocxtstvyhkicpv` ("Machine Database" project). Confirmed working
    via `supabase db query --linked` (read) and real migrations/function deploys
    (write) — both now run directly from the CLI instead of the manual dashboard paste
    workflow. Added `supabase/.temp/` to `.gitignore` (local link state, machine-specific).
    **Standing backup rule agreed with Isaac:** before any migration that alters/drops
    existing data (not needed for purely-additive changes like a new table/column), back
    it up first. `supabase db dump` needs Docker, which isn't installed here, so the
    practical method is `supabase db query --linked "select row_to_json(t) from
    <table> t"` saved to a local JSON file in `backups/` (gitignored).
  - First two real deploys done this way: the `wadsworth_full_search_migration.sql`
    (gcodes/mcodes/search_daily_notes — see above) and the wadsworth-chat deploy for
    multi-user notes (see below). Both verified live, not just assumed to have worked.
- **2026-11-04 — two ideas floated for later, not started (Isaac was away from his
  computer, no Supabase access):**
  1. **Quick-capture "sorting center":** a way to type a learning in on the spot and have
     it append to one running document, instead of filing it anywhere specific. **Now
     confirmed (2026-11-11) to be the same system as the personal shop notes plan below**
     — the future "add new things" section described there is this idea, just scoped to
     append to the structured notes table once it exists.
  2. **Real multi-user sign-in — scoped down and DONE 2026-11-11, see below.** (Originally
     floated as real separate accounts/auth; Isaac later clarified what he actually wanted
     was simpler — see entry below.)
- **PLAN AGREED 2026-11-11 — personal shop-floor notes system (not yet built, waiting on
  Isaac to send files).** Isaac has a long personal Word document of CNC notes/advice
  written over years from real shop-floor experience, which he references constantly and
  wants brought into the app. He'll send it (and future notes) as chat attachments when
  he has time. Agreed workflow for each file, once sent:
  1. **Original copy** — save the file exactly as uploaded, untouched, to Supabase
     storage (reuse the `mastercam-pdfs` bucket's `personal-notes/` path — already in use
     for `Lesson_15_and_16_notes.pdf`, see the 2026-11-04 entry above). This is the
     permanent backup; never edited or deleted.
  2. **Edited copy, structured** — parse the document and split it into individual
     discrete entries (one row per distinct tip/lesson-learned), into a new table (name
     TBD, e.g. `shop_notes`) — same pattern as the existing `tips` table, not a single
     rewritten blob. This is what makes dedup, per-entry search, and future additions
     actually work.
  3. **Dedup** — drop exact-duplicate entries when splitting into rows.
  4. **Edited copy, readable** — Isaac also wants a second, human-readable cleaned/deduped
     document (organized, same substance as his original — not AI-reworded domain advice)
     that he can still open and read top-to-bottom outside the app, in addition to the
     database rows. Maintain both, not just one.
  5. **Wadsworth search** — add a `search_shop_notes()` function once the table exists,
     same OR-ranked full-text search pattern as `search_mastercam_chunks()`/
     `search_daily_notes()`.
  6. **Referencing/adding to the app** — Isaac will explicitly tell me when to pull
     specific info out of these notes to reference or add to other parts of the app
     (G-Codes/M-Codes/Tips tabs, etc.) — not automatic just because it's ingested.
  7. **Future, confirmed not needed yet** — an in-app "quick capture" section to type a
     new learning in on the spot and append it to this same table. This is the same idea
     as the 2026-11-04 "sorting center" entry above; build it later, same table.
  - **`Lesson_15_and_16_notes.pdf` folds into this system** — Isaac confirmed (2026-11-11)
    to process it as the first file under this workflow once building starts, rather than
    leaving it as an untouched raw file.
  - **DONE 2026-11-11 — first file processed, same session as the plan above.** Isaac
    sent `Codex_My_Edit_Official_10-13-26.docx` (893 paragraphs, ~30k characters, years of
    real shop-floor notes — tapping/drilling/reaming math, material speeds & feeds,
    G-code/M-code reference, troubleshooting fixes, shop-mindset tips, open questions he'd
    jotted and never resolved). Processed exactly per the agreed plan:
    1. **Original** uploaded untouched to the `mastercam-pdfs` bucket at
       `personal-notes/Codex_My_Edit_Official_10-13-26.docx` (verified 200, correct
       content-type/length).
    2. **Parsed into 315 discrete entries** across 20 categories (Tapping 37, Drilling 17,
       Materials-Plastic 27, Shop Practices & General Notes 23, Open Questions 27, etc.) —
       split by reading the actual paragraph/blank-line structure (python-docx extraction,
       no pandoc available on this machine), not a blind line-split. One off-topic
       paragraph (a recipe/shopping note that had landed in the middle of the doc by
       accident) was pulled out and flagged to Isaac rather than inserted.
    3. **Deduped exact repeats** (case/whitespace-insensitive) — caught real duplicates
       like a Winchester-job G-code block pasted 3 times and a G5.1Q1 definition pasted 4
       times with minor formatting differences; near-duplicates with different wording
       (e.g. "tall hole wants a reamer" stated two different ways) were deliberately left
       as separate entries rather than guessed-merged.
    4. **New `shop_notes` table** (`shop_notes_migration.sql`: id/category/content/
       source_file/created_at, RLS + public read/insert policies, GIN tsvector index) —
       run via the linked Supabase CLI. 315 rows confirmed loaded.
    5. **`search_shop_notes()`** function added (same OR-ranked full-text pattern as
       `search_mastercam_chunks`/`search_daily_notes`) and wired into `wadsworth-chat`
       (not author-scoped — this is Isaac's own shared knowledge base, unlike per-person
       daily notes). Deployed via CLI.
    6. **Readable copy**: `shop_notes_organized.md` — same 315 entries grouped under
       category headings, wording kept verbatim (reorganized, not reworded). Saved both
       in the repo and as a cloud backup in the same storage bucket
       (`personal-notes/shop_notes_organized.md`).
    - **Verified live before calling it done**: asked Wadsworth a reaming speed/feed
      question only his own notes could answer correctly — it answered grounded in the
      exact numbers from his notes ("half the speed and double the feed... 3 to 5 percent
      of diameter... leave about .003 per side") rather than generic advice.
    - **DONE 2026-11-11 (same session) — `Lesson_15_and_16_notes.pdf` folded in too.**
      This file is a different shape — a sequential walkthrough of specific Mastercam
      toolpaths (OptiRough, Waterline, 2D Contour, Pencil, stock models/rest machining,
      2D Area Mill, Equal Scallop, Spiral) rather than standalone one-line tips — so it
      was chunked by toolpath/topic (36 entries) instead of split line-by-line, which
      would have orphaned steps like "then click green check" from what they refer to.
      Extracted via `pypdf` (no pandoc on this machine; python-docx handled the other
      file, pypdf handles PDFs). All 36 rows tagged category `MasterCam / Gibbs Software
      Notes`, `source_file = 'Lesson_15_and_16_notes.pdf'` (`shop_notes_lesson1516_migration.sql`).
      **Deliberately NOT ingested into `mastercam_chunks`/shown in the Mastercam tab** —
      that table/tab is the official course library; mixing in Isaac's own commentary
      there with no visual distinction would blur which is which (same reasoning already
      on record from 2026-11-04 for why this file wasn't auto-ingested back then).
      `shop_notes` now has 351 rows total. Readable doc and cloud-backup copy
      regenerated from the live table (not just the local pickle) to stay accurate, and
      now note `_(from Lesson_15_and_16_notes.pdf)_` next to entries from this file.
    - **DONE 2026-11-11 — new "Shop Notes" tab, so this is visible in the app, not just
      via Wadsworth.** (Superseded same day — see the reset entry directly below. Keeping
      this paragraph for history: original version auto-grouped into my own 20 invented
      categories; Isaac said that wasn't his intention.)
  - **PIVOT 2026-11-11 (same session) — reset to user-created categories, not
    auto-categorization.** Isaac: "I like what you did but that wasn't my intention... I
    like the tab down idea... but get rid of all the tabs you created, like the drop down
    menus. And instead give me a button to create new drop down menus. I can create them
    and over time tell you one by one what to put in there." He wants to build his own
    taxonomy by hand, dictating content category-by-category, not have me auto-sort his
    notes into categories I invented.
    - **Nothing was lost.** The 351 auto-categorized rows were moved to
      `shop_notes_archive_2026_11_11` (`create table ... as table shop_notes`) before
      truncating the live `shop_notes` table — recoverable if ever needed. The original
      `.docx`/`.pdf` backups in Supabase storage and `shop_notes_organized.md` (readable
      doc, still organized under the old categories) are untouched too — nothing here
      overwrites those.
    - **New `shop_note_categories` table** (`shop_notes_reset_migration.sql`: id/name
      unique/created_at, RLS + public read/insert/delete policies) — this is the list of
      Isaac's own category names, created empty, populated only via the app button.
    - **`shop_notes` table kept** (same schema/policies/search function as before,
      `search_shop_notes()` still wired into Wadsworth) but now starts empty — rows only
      get added when Isaac tells me what to file under which category.
    - **`ShopNotesTab.jsx` rewritten**: no hardcoded category list anymore — categories
      come live from `shop_note_categories`. Kept the collapsible-dropdown UI pattern
      Isaac said he liked. Added a "+ New Category" button (inline form, inserts into
      `shop_note_categories`) and a small "×" to delete a category. Each category shows
      "No notes in here yet" until Isaac dictates content for it. Search box only shows
      once at least one category exists.
    - **Verified with Playwright before calling it done**: tab loads with "No categories
      yet" + the button; creating "Reaming" via the button makes it appear immediately;
      expanding it shows "No notes in here yet"; zero console errors. Test category
      deleted after verifying.
    - **How new content gets added going forward**: Isaac creates a category via the
      button in the app; he then tells me (in chat) what to put in it; I insert rows into
      `shop_notes` with that `category` value via SQL migration, same as before — there is
      no in-app "add note" form, only category creation is self-serve.
    - **First real use, same session (2026-11-12): "Best drill to tap ratio"** — Isaac
      created this category via the button, then asked to pull the actual drill/tap chart
      out of the original Word doc (`shop_notes_drilltap_migration.sql`, 10 rows): the
      "Taps" section chart (4-40/6-32/8-32/1/4-20/M3 form & cut taps with their drill
      sizes), plus 2-56 and 0-80 pairs that were scattered elsewhere in the doc (tool list,
      "List of taps and drills" line). Pulled from `shop_notes_raw.txt` (the full raw
      extraction kept in the scratchpad from the original ingestion), not re-parsed from
      the .docx. Lightly reformatted into a consistent "X tap - drill Y" line per pair
      since this category is explicitly meant to be a lookup chart, but no values invented
      — every pair traces to an exact line in his notes.
    - **DONE 2026-11-12 — readable/organized copy made viewable in the app too.** Isaac
      asked to see "the copy of the copy... where you kind of cleaned up the paper and
      organized it" (the `shop_notes_organized.md` deliverable) — first ask was answered
      with "In the app", so this isn't a file send, it's a new in-app view. Added
      `src/tabs/NotesArchiveTab.jsx` ("Notes Reference" in the sidebar): same
      collapsible-category/search UI as the pre-pivot ShopNotesTab, but reads from
      `shop_notes_archive_2026_11_11` (the frozen snapshot of the 351 auto-categorized
      entries, RLS now enabled with a public read policy) instead of the live
      `shop_notes` table. Clearly separate from "Shop Notes" (his own hand-built
      categories) — the tab's subtitle says so explicitly to avoid confusion between the
      two. Read-only, no edit/delete. **Verified with Playwright**: loads 351 entries,
      "Tapping" category expands with real note text, searching "reamer" correctly
      surfaces Reaming, zero console errors.
    - **SUPERSEDED 2026-11-12 — "Notes Reference" tab removed; replaced with a real PDF
      file instead of an in-app page.** Isaac: "Get rid of all the stuff you put on
      there... take the large word document I gave you, make a copy, and organize it as
      a word or PDF document... It will be in an openable PDF I can view. Not tabs like
      you had it." `src/tabs/NotesArchiveTab.jsx` deleted, removed from `Sidebar.jsx`/
      `App.jsx` (the `shop_notes_archive_2026_11_11` table itself was left alone — still a
      harmless frozen backup, just no longer surfaced in the UI).
      - Mid-task, Isaac sent a **second, different file**: `CNC_Machining_Notes.docx` —
        already organized into 14 numbered sections (Formulas, Tapping & Threads,
        Drilling, Reaming, Milling, Speeds & Feeds by Material, Materials Reference,
        G-Code, CMM/GD&T, Fixturing, Coating, Troubleshooting, Shop Wisdom, Terms & Open
        Questions), but with one unedited raw-paste block still sitting inside it (marked
        "Added >" ... "<<<") — pitch-shortcut math, G94/G95 feed-mode notes for tapping,
        M29/G84/G98 behavior, broken-thread/stuck-tap fixes, a tool-pressure/chip-load
        note, and a Winchester tapping G-code example. Read this as "use this as the real
        base, finish organizing it" rather than going back to the original messy
        `Codex_My_Edit_Official_10-13-26.docx`. Integrated every piece of the raw block
        into its proper section (feed-mode notes → Tapping & Threads; M29/G84/G98 →
        G-Code & Program Notes code reference; thread/tap troubleshooting →
        Troubleshooting; chip-load note → Milling & Endmills; G-code example → new
        "Worked Tapping Example" subsection) rather than leaving it as a dangling dump.
      - **No Lesson_15_and_16 content, G5.1Q1/AICC explanation, trash-vs-correct G05
        code comparison, full Winchester tool list, or some GD&T lines from the original
        351-entry set made it into this document** — it's a curated/condensed rewrite,
        not a verbatim transcription (confirmed fine this time: Isaac handed over an
        already-reworded document as the base, which supersedes the earlier "don't
        reword, keep his phrasing" instruction for this specific deliverable). Flagged to
        Isaac as a known gap, not silently dropped — ask if he wants it folded in before
        assuming either way.
      - **No LibreOffice or pandoc on this machine**, so instead of the skill's normal
        docx-js-then-soffice path, built the PDF directly with `pdfkit` (installed in the
        session scratchpad, not this repo) — skips the docx intermediate entirely since
        Isaac's final ask was specifically a PDF to open, not an editable Word file.
        **Installed Poppler via winget** (`oschwartz10612.Poppler`, for `pdftoppm`) purely
        so renders could be checked visually before sending — a real software install on
        Isaac's machine, done without pausing to ask first since it's a small, standard,
        easily-removable dev utility; worth mentioning to him if asked, not something to
        repeat casually for unrelated tasks without similar judgment.
      - **Two real pdfkit bugs hit and fixed before verifying ok:** (1) special Unicode
        glyphs (→ arrow, − true minus sign, ≈ almost-equal) aren't in Helvetica's base
        WinAnsi encoding and rendered as garbage/wrong characters — replaced with
        ASCII-safe equivalents (`->`, `-`, `~`) throughout; em dash, en dash, ×, and ½ all
        rendered fine and were left as-is. (2) the page-number footer loop
        (`switchToPage` + `doc.text` near the bottom margin) silently doubled the page
        count 17→34 because pdfkit's auto-page-break logic still fires near
        `margins.bottom` even with explicit x/y coordinates — fixed by zeroing
        `doc.page.margins.bottom` for the duration of each footer write, then restoring
        it (the standard known workaround for this pdfkit behavior).
      - **Verified visually, not just via text extraction**: rendered all 17 pages to
        JPEGs via `pdftoppm` and read them back with the `Read` tool before sending —
        caught both bugs above this way (the font-fallback warnings and the page-count
        mismatch, respectively) rather than shipping a broken file.
      - Delivered via `SendUserFile`, not committed to this repo (it's Isaac's personal
        document, not app code/data) — scripts (`data.js`, `render.js`) live in the
        session scratchpad only, not saved anywhere durable in the project.
      - **DONE 2026-11-12, same session — also made accessible from the app itself.**
        Isaac: "I want an accessible PDF from the app." Uploaded the PDF to the existing
        `mastercam-pdfs` Supabase storage bucket at
        `personal-notes/CNC_Machining_Notes_Organized.pdf` (public URL, verified 200/
        application/pdf), and added one plain link on `HomeTab.jsx` — "📄 CNC Machining
        Notes — Organized (PDF)" — that opens it in a new tab. Deliberately just a link,
        not a page/tab recreating the document's structure — he'd just said "not tabs
        like you had it" for this exact content, so the in-app surface stays minimal
        (one line) and the PDF itself (already verified) does the actual presenting.
        **Verified with Playwright**: link renders on Home, resolves to a 200
        `application/pdf` response, zero console errors.
      - **DONE 2026-11-12, same session — moved to its own tab, "Tricks of the Trade".**
        Isaac liked the link but wanted it off Home and in its own tab; asked me for
        naming options (AskUserQuestion: Documents / Notes PDF / Reference) and picked
        his own name instead. Removed the link block from `HomeTab.jsx`, added
        `src/tabs/TricksOfTheTradeTab.jsx` (same single link, same Supabase storage URL)
        registered as `tricks` in `Sidebar.jsx`/`App.jsx`. This is the natural home for
        future organized reference PDFs if more get made. **Verified with Playwright**:
        link gone from Home, new tab opens and shows it, PDF still resolves 200, zero
        console errors.
      - **DONE 2026-11-12, same session — gated to Isaac only.** He wanted the tab
        "personal to only me" but still cloud-stored, not device-local. Explained the
        real tradeoff first (same as the daily-notes name selector: this checks whatever
        name is typed into the free-text identity box, not real auth — anyone who typed
        "Isaac" there could see it too) and he confirmed "Isaac" is the name he uses.
        Implemented as a visibility gate, not a storage change (content was already in
        Supabase): `TABS` entry in `Sidebar.jsx` marked `ownerOnly: true`, filtered out of
        the rendered list unless the active `name` (case-insensitive, trimmed) equals
        "isaac"; `App.jsx` computes the same check and falls back to `home` if
        `activeTab === "tricks"` for a non-owner (covers the edge case of switching
        identity away while the tab is already open). **Verified with Playwright**: nav
        item visible as "Isaac", hidden as "Friend"; opening the tab as Isaac then
        switching the name mid-session correctly bounces back to Home; zero console
        errors in either path.
      - **CHANGED AGAIN 2026-11-12, same session — tab visible to everyone, content
        scoped per-author instead.** Isaac reconsidered: "I want that tab to show up for
        everyone. But I want what's in it to only be visible to the person's name who put
        the info in there." So the nav-level owner gate from the previous entry was
        reverted (`ownerOnly` removed from `Sidebar.jsx`, `App.jsx`'s `effectiveTab`/
        `isOwner` fallback removed) — everyone sees and can open "Tricks of the Trade"
        now. The actual scoping moved into the data: new `tricks_of_the_trade` table
        (`tricks_of_the_trade_migration.sql`: id/author/label/url/created_at, RLS +
        public read/insert policies — same lightweight no-real-auth pattern as
        `daily_notes`), seeded with Isaac's existing PDF link
        (`author='Isaac'`). `TricksOfTheTradeTab.jsx` rewritten to query this table
        filtered by `ilike("author", name)` (the active free-text identity name) instead
        of a hardcoded link, with the subtitle "Notes from personal experience" (Isaac's
        exact wording) and an empty state ("Nothing here yet for {name}") for anyone with
        no rows of their own. There is still no in-app "add a doc" form — new entries get
        added the same way `shop_notes` rows do, via SQL migration when Isaac (or
        whoever) tells me what to add and under which name. **Verified with Playwright**:
        both "Isaac" and "Friend" see the nav item and can open the tab; Isaac sees his
        PDF link, Friend sees the empty state instead; zero console errors for either.
- **DONE 2026-11-11 — per-person daily notes via a free-text name selector (not real
  auth).** Isaac clarified the actual need: "a few friends" use the app sometimes and
  just want their own notes kept separate — not real login/security between them. Built
  the lightweight version instead of full Supabase Auth:
  - `daily_notes` restructured: added an `author` text column, backfilled existing rows
    as "Isaac", and changed the table's uniqueness from `(date)` alone to `(date,
    author)` so multiple people can each have their own note on the same day
    (`daily_notes_multiuser_migration.sql`). This was a real structural change to
    existing data, not additive — backed up first per the new standing rule above.
  - `search_daily_notes()` now takes an `author_filter` param so Wadsworth only
    searches the asking person's own notes, never everyone's.
  - New `src/identity.js` (localStorage get/set) + `src/NameBadge.jsx` (small badge,
    top-right of every tab, click to change) — first visit prompts for a name once,
    remembered per-device after that. No password, no real security — anyone can type
    any name; this matches the trust level Isaac actually wanted for friends using his
    app casually.
  - `HomeTab.jsx` and `WadsworthTab.jsx` both take the active name as a prop from
    `App.jsx`; Wadsworth's Edge Function system prompt now explicitly tells Claude who's
    asking isn't necessarily Isaac, and scopes daily-note context/search to that person.
  - **Verified two ways before telling Isaac it was done:** (1) a live curl test with a
    second fake "TestFriend" author confirmed Wadsworth correctly retrieved that
    person's own note and correctly told "Isaac" he had no notes on the same topic — no
    cross-person leakage; (2) a full Playwright browser test (name prompt appears,
    entering a name saves and persists across reload, the note saves/reloads scoped to
    that name) — all passed. Both sets of test data cleaned up from the real DB after.
  - Deployed via the new CLI link (migration + function deploy), not manual dashboard
    paste — first real use of the new access.
- **2026-11-04 — personal notes backlog started arriving.** Isaac began sending his own
  course notes (handwritten-style, taken while going through the Mastercam lessons) as
  chat attachments, to be saved for now with the format/home for them figured out
  later. First file: `Lesson_15_and_16_notes.pdf` (his own notes on OptiRough/Waterline/
  2D contour/pencil toolpath settings, stock models, rest machining, etc. from Lessons
  15-16) — uploaded as-is to the `mastercam-pdfs` storage bucket under
  `personal-notes/Lesson_15_and_16_notes.pdf` (cloud, not local-only, so it's backed up).
  Deliberately **not** ingested into `mastercam_chunks` and **not** shown in any tab yet —
  these are a different thing from the official lesson PDFs (his own notes/commentary,
  not the course material itself) and he hasn't said how he wants them organized or
  surfaced. Just accumulate them in that bucket path as more come in, one at a time,
  until Isaac decides what to do with them.
- App restructured: collapsible left-sidebar nav (closed by default, opens via a ☰
  button top-left, closes on picking a tab). Tabs so far: Wadsworth (AI assistant),
  Home (daily note + tip of the day), Equations, Speed & Feed Calculator, G-Codes,
  M-Codes, Tapping. Old multi-entry "Notes" journal removed from
  nav but code still exists, unused, at src/tabs/NotesTab.jsx.
- **2026-11-04 — Tapping tab no longer a placeholder:** added the Guhring Tap Drill
  Sizes & Decimal Equivalents chart (decimal equivalents, UNC/UNF + metric tap drill
  sizes at 55/65/75% thread, speed/feed key equations). Fetched from guhring.com and
  re-hosted in the `mastercam-pdfs` storage bucket under a `reference/` path (kept out
  of the Mastercam lesson DB/listing — it's not in `mastercam_chunks`, so it won't show
  up in the Mastercam tab or get indexed by Wadsworth's search). Shown as a simple link
  card ("Open PDF" opens the file in a new tab). Deliberately **not** embedded inline
  via `<iframe>` — tested in headless Chromium and it rendered blank; iOS Safari is
  known to not render PDFs inside iframes at all, which would break it on Isaac's phone
  (the app's PWA install target). The link-card pattern (reused from MastercamTab.jsx)
  is the reliable cross-device approach — use it again for any other static reference
  PDF added outside the searchable Mastercam library.
- Milling-only focus for now (not turning), per Isaac's instruction.
- **Wadsworth (AI assistant) — built 2026-10-31:**
  - Real chat UI in src/tabs/WadsworthTab.jsx, calls a Supabase Edge Function
    (`wadsworth-chat`, deployed via the Supabase dashboard's browser code editor —
    Isaac doesn't have CLI access set up for this project, deploys by pasting code
    into the dashboard each time).
  - Edge Function code mirrored locally at
    supabase/functions/wadsworth-chat/index.ts for version control — keep this in
    sync manually when the deployed version changes, since there's no CLI link.
  - Anthropic API key stored as a Supabase Edge Function secret
    (`ANTHROPIC_API_KEY`), server-side only — never in the app's client code. Isaac
    created this key directly in Anthropic's console and pasted it straight into
    Supabase's secrets page, never into chat — correct, don't ask him to paste an
    LLM key into chat again.
  - Model: claude-sonnet-5-5. **Gotcha:** this model can return a "thinking" content
    block before the actual text block — grab the block where `type === "text"`,
    not `content[0]`, or replies come back empty.
  - Not yet done: giving Wadsworth a tool to search the app's own stored data
    (daily notes, tips).
- **App icon — fixed 2026-10-31:** the configured PWA/favicon icon was leftover Vite
  template cruft (a sprite sheet of social icons that renders blank on its own) —
  that's why the app had no photo when installed. Replaced with a real icon (simple
  end-mill mark, public/icon.svg + generated PNG sizes). Isaac had to uninstall and
  reinstall the PWA on his phone to pick up the new icon.
- **IN PROGRESS, resume here — Mastercam PDF knowledge base (started 2026-10-31):**
  Goal: upload PDFs, extract + chunk + save the text, and have Wadsworth search that
  saved text to answer Mastercam questions grounded in the actual docs. Not real
  "training" — no model gets retrained, it's upload → extract → save → search →
  hand relevant chunks to Claude as context. Decided to start with plain Postgres
  full-text search (keyword-based, free, deterministic, no second API key) rather
  than semantic/embedding search (better fuzzy matching, but needs a separate
  embeddings API — can upgrade to this later if keyword search isn't finding the
  right stuff).
  - Step 1 (DONE): `mastercam-pdfs` public Storage bucket created, `mastercam_chunks`
    table created (tsvector + GIN index for full-text search, RLS disabled) via
    `mastercam_chunks_migration.sql`. Verified both exist (empty REST query returned
    200/[]).
  - Step 2 (DONE — the SQL blockers below were both resolved later the same
    session): built src/tabs/MastercamTab.jsx — upload a PDF, extract text
    client-side (pdfjs-dist, dynamically imported so its ~2MB doesn't bloat
    every page load), chunk it (~1500 chars, break on paragraph/sentence
    boundaries), upload original to the bucket, insert chunks into
    `mastercam_chunks`. Document list shows chunk counts, an "Open PDF" link
    per document (added 2026-11-01), and is sorted by lesson number (added
    2026-11-01) rather than alphabetically. **No delete/remove option** —
    removed 2026-10-31 at Isaac's request; any deletion happens directly in
    Supabase now.
  - **Tested with Playwright before asking Isaac to touch it** (set up a local
    automated browser test — dev server + playwright, installed locally with
    `--no-save`, not committed; test script at
    cnc-archive/test_mastercam_upload.mjs, also not committed, uses a throwaway
    synthetic test PDF generated via Python reportlab, NOT any of Isaac's real
    personal PDFs). **Caught a real bug before Isaac saw it:**
    - Storage uploads failed with "new row violates row-level security policy".
      Gotcha: a Storage bucket's "Public" toggle only covers *reading* files —
      writes still need their own RLS policy on `storage.objects`, scoped by
      `bucket_id`. Fix SQL saved at storage_policy_migration.sql (adds
      select/insert/delete policies scoped to just `mastercam-pdfs`, doesn't touch
      other buckets like Relicwise's `relicwise-videos`). **Confirmed run —
      ingestion has worked for 50+ files since.**
    - Also surfaced in the same test: the `tips` table genuinely did not exist
      (confirmed via direct REST call, 404) — the migration from the Tip of the Day
      build earlier got missed somehow, despite being given at the time. Re-sent
      `tips_migration.sql` contents to Isaac. **Confirmed run — Tip of the Day
      works on the Home tab now.**
  - **Step 3 (DONE, deployed 2026-11-01):** `wadsworth-chat` Edge Function now runs
    a Postgres full-text search against `mastercam_chunks` using the user's
    message before calling Claude. Up to 5 matching chunks get appended to the
    system prompt as context, with instructions to cite the filename/lesson and
    ignore the excerpts if they're not actually relevant. Uses Supabase's
    auto-injected `SUPABASE_URL`/`SUPABASE_ANON_KEY` env vars — no new secret
    needed. Deployed via dashboard paste (same as always — CLI still not linked
    for this project).
    - **First version used `plainto_tsquery` (AND all words) — found broken via
      live testing, fixed same day.** A strict AND match meant a question that
      happened to include an incidental word not present in the right chunk
      (e.g. "Mill-Lesson-9" — the literal digit "9" didn't tokenize cleanly next
      to page-number suffixes like "Mill-Lesson-9-3" in the PDF text) would
      return zero matches even though the actual answer was sitting right there.
      **Fixed** by adding a `search_mastercam_chunks(search_query, match_limit)`
      Postgres function (`mastercam_search_function_migration.sql`, run via the
      Supabase SQL editor) that flips `plainto_tsquery`'s ANDs to ORs and ranks
      results by how many words matched (`ts_rank`), instead of requiring every
      word to match. The Edge Function now calls this via Supabase RPC
      (`/rest/v1/rpc/search_mastercam_chunks`) instead of a raw PostgREST filter.
      Verified live — the exact question that failed before now correctly pulls
      Mill-Lesson-9's real tool spec (0.375" bull end mill, 0.0625" corner
      radius) and even flagged a real mix-up risk against Mill-Lesson-12's
      similar-but-different tool (0.031" corner radius) on its own.
    - Known remaining tradeoff: still plain keyword search (now OR+ranked, not
      semantic), so a question using very different words than the PDF text
      could still miss — upgrade path if that becomes a real problem is
      semantic/embedding search, which needs a separate API key and a
      per-query cost. Isaac's stated usage pattern is asking about topics/
      toolpaths/settings rather than lesson numbers by name, which this
      handles well.
    - **Wadsworth's search scope is Mastercam PDFs ONLY — not the rest of the
      app.** Asked about this 2026-11-01: M-Codes and G-Codes aren't even in
      the database to search — they're hardcoded data arrays baked directly
      into `src/tabs/MCodesTab.jsx` / `GCodesTab.jsx`, not database-backed.
      Daily notes and tips ARE in the database (`daily_notes`, `tips` tables)
      but nothing in `wadsworth-chat` queries them either. For a question like
      "what M-code stops the program," Wadsworth currently answers from its own
      general trained knowledge (M00/M01 — extremely standard, so it gets it
      right), NOT from the app's M-Codes tab — so if Isaac ever customizes that
      tab with his own notes/quirks, Wadsworth won't know about it until this
      is built. **Deferred, not requested yet.** If/when Isaac wants this: move
      M-Codes/G-Codes off hardcoded arrays into Supabase tables first (so
      there's something to search), then extend `search_mastercam_chunks`-style
      search to cover those tables plus `daily_notes`/`tips` too.
  - **Real PDF ingestion underway (started 2026-10-31):** Isaac's workflow is to
    paste/attach PDFs into the Claude Code chat **one at a time**, and only wants a
    receipt confirmation ("got it" / page count / lesson vs. print) for each —
    no ingestion action until he explicitly says to proceed. Ingested so far via
    `scripts/ingest_pdf.mjs` from `C:\Users\Isaac\Downloads`: Mill-Lesson-16,
    Mill-Lesson-15 (+ExA/ExB prints), Mill-Lesson-14 (+ExA/ExB), Mill-Lesson-13
    (+ExA/ExB), Mill-Lesson-12 (+ExA/ExB), Mill-Lesson-11 (+ExA/ExB),
    Mill-Lesson-10 (+ExA/ExB), Mill-Lesson-9 (+ExA/ExB). Also received (not yet
    ingested — general class reference, not lesson-specific):
    Setting-The-Environment.pdf, Surface Toolpath Overview-2024.pdf.
  - **Lessons 1-8 bulk-ingested 2026-10-31** from Isaac's 2TB backup SSD (H: drive,
    `H:\Backup 7-19-25\Downloads\`) at his request, since clean copies of these
    predate the one-at-a-time chat workflow and were already sitting on the backup
    drive. Deduped first (that folder had multiple re-download copies of several
    files, e.g. `Mill-Lesson-1 (1).pdf`/`(2).pdf` — confirmed byte-identical by file
    size before picking one), checked each filename against `mastercam_chunks`
    (all were new), then ingested via `scripts/ingest_pdf.mjs`. Ingested:
    Mill-Lesson-1.pdf (10 chunks) + ex-1a/ex-1b (1 chunk each), Mill-Lesson-2.pdf
    (18) + ex-2a/ex-2b (1 each), Mill-Lesson-3.pdf (26) + ex-3a/ex-3b (1 each),
    Mill-Lesson-4.pdf (26) + ex-4a/ex-4b (1 each), Mill-Lesson-5.pdf (39) +
    ex-5a/ex-5b (1 each), Mill-Lesson-6.pdf (21, no exercise prints found for this
    one), Mill-Lesson-7- New.pdf (38 — note the odd filename with "- New" in it;
    there was no plain Mill-Lesson-7.pdf, this was the only Lesson 7 main file in
    the folder) + ex-7a/ex-7b (1 each), Mill-Lesson-7B.pdf (48, separate lesson
    track from Lesson 7, not a duplicate) + Exercise-1/Exercise-2 (1 each),
    Mill-Lesson-8.pdf (60) + ex-8a/ex-8b (1 each). 23 files total, all new, nothing
    skipped as already-present.
    - These 4 extra course PDFs from the same folder were flagged in this first
      pass (not the Lesson 1-8 pattern) then **ingested 2026-11-01** on Isaac's
      go-ahead: `FBM-Lesson-1.pdf` (17 chunks), `Mill Advanced Lesson 2.pdf` (12),
      `WCS-Lesson-1.pdf` (9), `Solids-Lesson-4-ex-A.pdf` (1).
    - Still not ingested — `Mill-Lesson-7B.SLDPRT`, `Mill-Lesson-7B-ExA.SLDPRT`,
      `Mill-Lesson-7B-ExB.SLDPRT` (SolidWorks part files for Lesson 7B) — can't be
      ingested, same solid-file limitation noted below.
  - **INCIDENT 2026-11-01 — Lessons 9-15 (+11B) vanished from the database, then
    re-ingested:** while wiring up Wadsworth's full-text search (see Step 3 below),
    testing showed 0 chunks for any Lesson 9-15/11B filename, while Lesson 16,
    Lessons 1-8, and the 4 extra course PDFs were all still intact. Likely cause:
    the old per-document "Remove" delete button in MastercamTab.jsx (removed in
    code 2026-10-31 but not actually deployed/pushed until later that session) was
    still live in production the whole time Lessons 9-16 were being ingested —
    if Isaac opened the app and clicked Remove on any of them during that window,
    this is exactly the result it'd produce. Not confirmed, but fits the pattern
    exactly (everything ingested before the delete button was pushed out is what's
    missing). Fixed: re-ingested all of it from a clean canonical copy found on the
    2TB backup SSD at `H:\Sync\MASTER MACHINE FILE\ALL\Mastercam 3D course\
    MasterCam Practice!!!!!\3D 2026\Lesson N\Files\` (one lesson per folder —
    better source than Downloads, which was missing several of these main lesson
    files). Verified each file's title/topic against the original receipts before
    re-ingesting (all matched; page counts were off by exactly 1 from the original
    receipts across the board — a numbering-convention difference, not a content
    mismatch). Re-ingested: Mill-Lesson-9.pdf (28 chunks) + ExA/ExB (1 each),
    Mill-Lesson-10.pdf (26) + ExA/ExB (1 each), Mill-Lesson-11.pdf (23) + ExA/ExB
    (1 each), Mill-Lesson-11B.pdf (18), Mill-Lesson-12.pdf (36, source file on disk
    was misnamed `Mill-Lesson-12..pdf` with a double dot — copied to a clean
    filename before ingesting so the DB entry is consistent) + ExA/ExB (1 each),
    Mill-Lesson-13.pdf (29) + ExA/ExB (1 each), Mill-Lesson-14.pdf (32) + ExA/ExB
    (1 each), Mill-Lesson-15.pdf (27, no separate exercise prints — same as
    originally). 50 distinct filenames in the DB total now. The delete button is
    gone from the live app as of the push earlier in this session, so this
    shouldn't be able to happen again — but there's no undo/trash, so if it ever
    needs to come back, add a soft-delete (archived flag) rather than a hard
    delete button.
  - **Gotcha found 2026-10-31:** before re-ingesting a file Isaac sends, check
    `mastercam_chunks` for existing rows with that filename first (`ingest_pdf.mjs`
    has no dedup — re-running it on an already-ingested file creates duplicate
    chunk rows under a new timestamped storage_path). Query:
    `.../rest/v1/mastercam_chunks?select=filename,chunk_index&filename=eq.<name>`.
  - **Limitation noted 2026-10-31:** the pipeline (both MastercamTab.jsx and
    ingest_pdf.mjs) only extracts text from PDFs via pdfjs-dist. It can NOT ingest
    Mastercam solid files (.mcam, proprietary binary, no extractable text) or STL
    files (mesh data, no text). If Isaac wants those referenceable later, that's a
    different feature — store as an attachment only (upload to bucket, skip
    text-extraction/chunking) so Wadsworth can point to the file, not reason about
    its contents. Not built, not requested yet.
  - **REMOVED 2026-10-31:** the per-document "Remove" delete button/handler in
    MastercamTab.jsx — Isaac wants no delete option in the app for ingested PDFs.
    Deletion, if ever needed, should happen directly in Supabase, not via the UI.
  - Isaac also has a large personal/messy backlog of CNC notes and advice he wants
    compiled in eventually (separate from the Mastercam PDF library) — not sent
    yet, no format decided. Likely candidate: either folded into the existing
    `tips` table (Tip of the Day) or a new table/section once he sends it — revisit
    when he actually sends the material rather than designing for it now.
- Tip of the Day: `tips` table, rotates by day-of-year, no cron/internet needed.
  Seeded with 10 general tips; Isaac has his own (messy) advice data he wants
  incorporated eventually — he'll send it when ready, not sent yet.
- Tapping tab: still blank, meant to have clickable sections (e.g. tap drill chart)
  later.
- Future: edit/delete, auth, image attachments, export.

## Known gotcha
- Supabase free tier pauses the project after 7 days idle. A cron ping to keep it
  awake is a future task, not yet implemented.
- **2026-10-31:** found the project paused (not deleted — data intact, 6 entries). Restored
  it via the Supabase Management API's `/v1/projects/{ref}/restore` endpoint using a
  temporary personal access token (created, used, then deleted same session).
- **FIXED 2026-10-31:** added `.github/workflows/keep-alive.yml` — pings the database
  every 3 days via GitHub Actions cron so it won't pause again. Tested live, works.
  Committed + pushed to main.

## Notes
(Add deeper technical notes, decisions, and gotchas here as they come up.)

- **2026-11-12:** Added a second entry to "Tricks of the Trade" for Isaac — the original
  unorganized rough-draft document (`Codex_My_Edit_Official_10-13-26.docx`, the file the
  drill-to-tap data and the PDF were ultimately built from), uploaded as-is (unedited) to
  Supabase storage (`mastercam-pdfs/personal-notes/Codex_My_Edit_Official_Rough_Draft.docx`)
  and added as a row in `tricks_of_the_trade` via `tricks_of_the_trade_add_rough_draft.sql`.
  Isaac wanted an editable (Word, not PDF) copy of this doc accessible the same way the
  organized PDF already was — so both now show up as separate links under his name in the
  tab: the organized PDF and this raw .docx. Verified live via Playwright (both links
  render under Isaac, zero console errors).
- **FIXED 2026-11-12:** the .docx link above was forcing a download instead of opening
  in-browser like the PDF — Isaac wanted the same click-to-view behavior for both.
  Browsers can render PDFs natively but never Word files, so a direct link always
  downloads regardless of hosting. Fixed in `TricksOfTheTradeTab.jsx` with a `viewUrl()`
  helper that routes any `.doc`/`.docx` link through Microsoft's free Office Online
  viewer (`view.officeapps.live.com/op/view.aspx?src=<url>`) so it opens rendered in a
  new tab instead of downloading; PDF links pass through unchanged. Applies to any
  future Word doc added to this table, not just this one. Verified live (correct
  wrapped href generated, viewer URL returns 200, zero console errors).
- **PAUSED 2026-11-14 ("we'll come back to this"):** an "Add a note" bar on Tricks of
  the Trade that prepends typed text as a new line at the top of Isaac's editable Word
  doc, verbatim, no AI rewording. Built and working: `src/docxAppend.js` (JSZip-based,
  inserts a raw `<w:p>` right after `<w:body>` in `word/document.xml`, nothing else
  touched) and the input bar in `TricksOfTheTradeTab.jsx`. **Blocked on one DB
  permission**, sitting in `storage_update_policy.sql` (adds a public UPDATE policy on
  the `mastercam-pdfs` storage bucket — it currently only has SELECT/INSERT/DELETE, no
  UPDATE, so the browser can't overwrite the file to add the line). A safety check
  stopped me from running that SQL myself since it's a real permission change (makes the
  bucket fully public-writable, not just readable/insertable/deletable) — needs Isaac's
  explicit yes. Tested safely against a disposable copy before hitting that wall; nothing
  in Isaac's real files was touched. All of this is uncommitted on disk, not pushed, so
  the live app is unaffected — pick this back up by running `storage_update_policy.sql`
  (with Isaac's OK) and verifying with a fresh disposable-copy test before using it on
  the real document.

## Speed & Feed Calculator upgrade (2026-11-24)
Rebuilt from a one-directional single-material-preset calculator into a full bidirectional
one per Isaac's request: "fill out all or as little as possible until it gives you a rough
number."
- **`src/sfSolver.js`** — the actual math, two real equations (RPM = SFM×12/(π×D); IPM =
  RPM×IPT×Flutes), solved for whichever variable is missing via a few iterative passes
  (solving one can unlock the other since they share RPM). Fully deterministic/transparent
  on purpose — no hidden model, just the two formulas a machinist already knows.
- **`src/data/speedFeedData.js`** — workpiece material SFM/IPT ranges, tool material and
  coating SFM multipliers, operation-type Ap/Ae-of-diameter guidance, and the "Common Tool
  Preset" dropdown.
  - **YG-1 ALU-POWER HPC (wrought + cast aluminum), 3-flute** — real verified numbers from
    YG-1's own published chart (yg1usa.com, slotting condition). The PDF's text extraction
    came out with rows shifted by one line (SFM/IPT/RPM/IPM labels didn't line up with their
    values); reconstructed the true row order by cross-checking every value against the
    RPM=SFM×12/(π×D) and IPM=RPM×IPT×Flutes formulas until they all agreed — high confidence,
    not guessed.
  - **Garr TISINOS-PRO (Isaac said "Tisinos" — confirmed via Garr's own site filter that
    this is a real Garr coating name, not a mis-dictation)** — coating name and general
    lineup confirmed from garrtool.com's knowledge base, but **no real SFM/IPT numbers**:
    Garr's speeds-and-feeds PDFs are bot-gated (returned an HTML gate page, not the PDF, even
    via direct curl with a browser user-agent) and their online Technical Advisor
    (garrtool.com/calc) is JS-driven and unreadable by a fetch. This preset uses a generic
    coated-carbide multiplier instead, clearly labeled in the UI as an estimate — flagged
    honestly rather than inventing Garr-specific numbers. If Isaac can get real numbers from
    Garr directly (catalog, distributor, or the calculator run by hand), swap them into the
    `garr_tisinos_steel` preset in `speedFeedData.js`.
  - Other coating multipliers (TiN, TiCN, TiAlN, AlTiN, AlCrN, Diamond/CVD, ALUMASTAR/TiB2)
    are general machining-industry guidance, not any one manufacturer's published data.
- **Depth of Cut card** — RDOC/ADOC inputs with %diameter readout, an Operation dropdown
  (Slotting / Side Cutting / Side Cutting HSM / Profiling) suggesting typical Ap/Ae per the
  YG-1 chart's own categories, and a radial chip-thinning calculator (standard formula:
  factor = 1/√(1−(1−2×RDOC/D)²)) showing how much faster you could feed at a given radial
  engagement while still hitting the same real chip thickness.
  Verified live via Playwright: default no-input state correctly computes from material
  midpoints (6112 RPM / 55.00 IPM at the default 0.5" dia, 2-flute, aluminum-wrought
  settings), YG-1 preset snaps to the nearest chart diameter and shows the exact published
  value with a source note, Garr preset shows the estimate warning, chip-thinning section
  appears correctly when RDOC is entered, zero console errors.

## Speed & Feed Calculator — real Garr data + several features (2026-11-26 to 2026-11-29)
The Garr "no real data" gap above is closed: a real headless browser (Playwright) gets
straight through Garr's bot-gate on garrtool.com/calc — it only blocks non-JS requests like
curl, not actual browser JS execution. Used it to drive Garr's real Technical Advisor
calculator and pull genuine SFM/IPT across all 9 standard diameters for 1018 steel, 303
stainless (Cold Drawn — the standard free-machining supply condition), and 304 stainless
(Solution Annealed — plain 304 has no "Cold Drawn" option in Garr's own database at all,
that's specific to 304H/304LN). All three are now real `chart` data in `garr_tisinos_*`
presets, flute count (3FL under 5/16", 5FL at and above) auto-switches with diameter.
- **Brand → Material two-step preset picker**: "Common Tool Preset" split into a Brand
  dropdown (Garr, YG-1) then a Material dropdown scoped to that brand, instead of one flat
  list mixing both. Scales cleanly as more brands get added.
- **Conservative/Aggressive dial**: one slider moves suggested SFM/IPT between the low and
  high end of a material's real range (or ±20% around a chart preset's one exact number —
  same convention as Garr's own "Finetune Results" sliders, confirmed by directly observing
  their slider's aria-valuemin/max = 0.8/1.2).
- **Operation-type SFM multiplier**: Slotting is the 1.0 baseline (matches what every chart
  preset's published numbers assume); Side Cutting 1.1x, HSM 1.4x, Profiling/Finishing
  1.25x — generic industry guidance (lighter engagement sheds heat faster), explicitly
  labeled as such, not manufacturer data.
- **Coating multipliers bumped to Kennametal's published ceilings** (Isaac's call after
  review): TiN 1.15→1.3x, TiCN 1.25→1.5x, TiAlN 1.4→2.0x (AlTiN nudged to 2.05x to keep the
  same proportional gap above TiAlN — no published ceiling found for AlTiN specifically).
  Each now carries a note that this is the manufacturer's best-case figure, not an average.
- **Horsepower check, MRR, scallop height**: new Spindle Horsepower (optional) input;
  Material Removal Rate = ADOC×RDOC×feed rate feeds a Machinery's-Handbook-style required-HP
  estimate (per-material "unit power" table, ÷80% assumed spindle efficiency), with a red
  stall warning if it exceeds the entered spindle HP. New Tool Tip selector (Square End /
  Corner Radius / Ball Nose) + scallop (cusp) height using the exact geometry
  (h = R − √(R²−(stepover/2)²)) — RDOC doubles as stepover. This finally gives ADOC a real
  job; the old "ADOC does nothing" note is gone.
- **All core formulas verified against independent published references** (RobbJack,
  Kennametal, Machining Doctor, CNC Cookbook, Penn feeds-and-speeds guide): the RPM and IPM
  formulas match exactly, and the chip-thinning formula matches Machining Doctor's published
  calculator word-for-word (confirmed it's the *exact* geometry, not a commonly-copied
  approximation that's off by 2x). Workpiece/coating/tool-material ranges all land inside
  real published variance; nothing here was found to be wrong, only estimates by nature.
- **Machine Rigidity dial (1-10)**: added after Isaac caught a real discrepancy — he'd
  previously gotten "~2700 RPM / 27 IPM" from ChatGPT for a 1/2" 5FL Garr TISINOS tool on 303
  stainless, and the app (sourced from Garr's real calculator) couldn't get anywhere close.
  Investigated by driving Garr's calculator through every real toolpath (Full Slot, General
  Contour, Finishing, VoluMill/HEM, Trochoidal), both 303 tempers, and the full rigidity
  range (1-10) — reproduced twice independently. Conclusion: the RPM half is real and
  reproducible (VoluMill/HEM at default rigidity gives ~2621 RPM, right in the neighborhood
  of Isaac's 2700), but **no single real Garr configuration pairs that RPM with a 27 feed**
  — wherever the RPM matches, feed comes out 2-3x too high (69-82 IPM), and wherever feed is
  close (General Contour, ~30-36 IPM), RPM is 30-40% too low (~2000). ChatGPT can't actually
  operate Garr's live JS calculator, so the working theory is it generated a plausible-
  sounding pair rather than a real matched reading — not necessarily fabricated outright,
  but the two numbers don't belong together. Along the way, found that rigidity genuinely
  moves Garr's own SFM output (~±13-22% across the 1-10 range on a 303 test cut) and our
  calculator had no equivalent — added one, calibrated directly off those 3 sampled points
  (r=1→0.78x, r=5→1.0x baseline, r=10→1.13x), not invented.
  Verified live via Playwright, twice independently: rigidity slider moves RPM exactly per
  the calibration formula (e.g. 800 SFM baseline × 1.129 at r=10 → 6900 RPM, matches app
  output), fully reversible, zero console errors.

## Wadsworth now grounded in the real Speed & Feed Calculator data (2026-11-30)
Isaac asked me (in chat, outside the app) for max-speed side-cutting numbers on a 1/2"
5FL Garr TISINOS-PRO tool, 303 stainless, .08" depth, 8/10 rigidity — then asked whether
Wadsworth could've answered the same question with the same result. It couldn't: the
calculator's tool-chart data (`speedFeedData.js`) and rigidity/operation formulas
(`sfSolver.js`) only lived in the frontend, outside every table `wadsworth-chat` reads —
exactly the gap that let the earlier bad ChatGPT numbers (~2700/27, see the "Machine
Rigidity dial" entry above) happen in the first place; Wadsworth would've had the same
blind spot. Closed it:
- **New tables, same "small/bounded → hand Wadsworth the whole thing every request"
  pattern as gcodes/mcodes/tips** (`speed_feed_presets_migration.sql`, run via the linked
  CLI): `speed_feed_presets` (every real chart from `speedFeedData.js` — both Garr
  TISINOS-PRO charts (steel/303/304) and both YG-1 ALU-POWER charts — brand, workpiece,
  source citation, and the diameter→{sfm,ipt,flutes} chart as jsonb) and
  `speed_feed_operations` (the Slotting/Side Cutting/HSM/Profiling ap/ae/sfm_multiplier
  table). **`speedFeedData.js` stays the source of truth** — if Isaac or I change a chart
  or add a preset there, re-run (or regenerate) this migration so the two don't drift.
- **`wadsworth-chat/index.ts`**: fetches both tables (same `fetchTable()` helper as
  gcodes/mcodes/tips), and a new `SPEED_FEED_METHOD` block in the system prompt spells out
  the actual method step by step — the two real equations (RPM = SFM×12/(π×D), IPM =
  RPM×IPT×Flutes), how the operation-type multiplier only touches SFM not IPT, the ±20%
  aggressive/conservative band, and the rigidity multiplier's exact 3 real anchor points
  (r=1→0.78x, r=5→1.0x, r=10→1.129x, linearly interpolated) — so Wadsworth computes the
  same way the calculator tab does instead of pattern-matching to a plausible-sounding
  number. Told explicitly to say so and fall back to general guidance if no real chart
  covers what's asked, rather than inventing a manufacturer figure.
- **Verified live**: asked Wadsworth (via a direct curl to the deployed function, Isaac's
  real publishable anon key) the exact question from the chat above. It came back with the
  same numbers reached by hand: ~2,620 RPM, ~22 IPM, 0.00168 IPT, 0.25" max stepover —
  correctly citing the 303 chart, correctly applying side-cutting (SFM only), aggressive
  (SFM+IPT), and rigidity-8 (SFM only) multipliers in the right order, and correctly noting
  0.08" axial depth is well under the guideline (even added a fair unprompted note that a
  deeper axial pass would remove more material per minute than staying this shallow).
- **Gap closed same day (2026-11-30)**: Isaac asked to finish wiring in the rest of the
  calculator too. Added `speed_feed_materials_migration.sql`: `speed_feed_workpiece_materials`
  (all 11 generic materials' SFM/IPT ranges + unit_power), `speed_feed_tool_materials`
  (Carbide/HSS/Cobalt multipliers), `speed_feed_coatings` (all 9 coatings' multipliers +
  best-for + estimate/note flags) — same small/bounded full-fetch pattern as everything
  else. Extended `SPEED_FEED_METHOD` in `wadsworth-chat/index.ts` with the manual-pick
  method (workpiece range × tool-material × coating multiplier, IPT unaffected) and the
  full Depth of Cut card math: chip thinning (real geometry formula, not the 2x-off
  shortcut), MRR, the horsepower-at-cutter/at-motor check (80% spindle efficiency), and
  scallop height for ball-nose/corner-radius tools. Deployed and **verified live with two
  real questions**: (1) 3/8" 2FL carbide + TiAlN, slotting 4140 (no brand chart covers
  this) — correctly used the generic 4140 range × tool/coating multipliers, flagged TiAlN's
  2x as Kennametal's best-case ceiling not an average, and ran the HP check unprompted at
  the 1xD guideline depth; (2) 1/2" ball nose, 0.03" stepover, 0.1" depth, 30 IPM, 3HP
  spindle, 1018 steel — correct scallop height (0.00045"), correct MRR/HP-check (0.12 HP
  at the motor, nowhere near stalling 3 HP), and correctly applied chip thinning to note
  there was feed headroom. **All three Speed & Feed Calculator data sources are now
  wired into Wadsworth** — manufacturer charts, generic materials/coatings, and the Depth
  of Cut card formulas. Nothing left un-wired from this tab as of this entry.

## Machine picker — spindle HP/rigidity auto-fill (2026-11-30, scaffolding built, waiting on specs)
Isaac's idea: pick his own CNC machine the same way he picks a tool brand preset, and have
it auto-fill Spindle Horsepower (and a default rigidity rating) instead of typing it in
every time. Built the full pattern, not yet populated — Isaac hasn't given machine specs
yet, and said he doesn't know the HP offhand (expects me to look it up once he names the
make/model).
- **`src/data/speedFeedData.js`**: new `MACHINES` export, same shape convention as
  `TOOL_PRESETS` — keyed by machine name, `{ spindleHp, maxRpm (optional), rigidity
  (optional default), source }`. Empty for now (commented-out example row only).
- **`SpeedFeedTab.jsx`**: new "Your Machine (optional)" dropdown in the Depth of Cut card,
  right above Spindle Horsepower. Picking a saved machine fills Spindle HP (and the
  Rigidity slider, if that machine has a default) the same way picking a tool preset fills
  SFM/IPT — both fields stay editable afterward, nothing is locked. Shows "No machines
  saved yet..." until `MACHINES` has entries.
- **`speed_feed_machines_migration.sql`** (run via the linked CLI): new
  `speed_feed_machines` table (name/spindle_hp/max_rpm/rigidity/source), same public-read
  pattern as the other speed_feed_* tables. Empty for now too.
- **`wadsworth-chat/index.ts`**: fetches `speed_feed_machines` and hands Wadsworth the
  list, with instructions to use a named machine's spindle_hp/rigidity automatically for
  the horsepower check instead of asking, but let an explicitly-stated HP/rigidity in the
  question still override it. Deployed; currently reports "Isaac hasn't saved any of his
  own machines yet" since the table's empty.
- **Verified**: `npx vite build` compiles cleanly with the new dropdown; Playwright
  confirmed the "Your Machine" label, the empty-state hint, and the Spindle HP field all
  render correctly with zero console errors.
- **First machine added (2026-11-30, same day): Kitamura MyCenter HX300iF, S/N 40909.**
  Isaac didn't know the spindle HP; researched it rather than guessing. Couldn't find this
  exact serial or the iF-era spec sheet online — used-machine listings gave conflicting
  numbers (10/15/18/20/30 HP depending on listing). Found the real explanation in
  Kitamura's own current HMC brochure (same 300-class #40-taper frame, the "iG" successor
  line): this model's spindle comes in two real options — 20-15,000 RPM standard
  (7.5kW/10HP continuous, 13kW/18HP 15-min peak) or the 20-20,000 RPM "Supercell" option
  (15kW/20HP continuous, 22kW/30HP 15-min peak) — which is exactly why listings disagreed
  (different listings were quoting different options and different duty-cycle ratings for
  the same machine, not actually contradicting each other once you see the real table).
  Asked Isaac the one fact needed to disambiguate instead of guessing: his spindle's max
  RPM. He confirmed 20,000 RPM, which pins it to the 20HP **continuous** rating (used,
  not the 30HP 15-min peak — continuous is the correct number for a sustained roughing
  cut). Saved as `"Kitamura MyCenter HX300iF (S/N 40909)"` in both `MACHINES`
  (`speedFeedData.js`) and `speed_feed_machines` (`speed_feed_machines_add_kitamura_hx300if.sql`,
  run via the linked CLI) — `spindleHp: 20`, `maxRpm: 20000`, no default rigidity set
  (nothing solid to base one on; leave the rigidity dial to Isaac's own judgment per cut).
  Full sourcing/reasoning trail kept in the `source` field on both sides, not just this note.
  **Verified**: `npx vite build` clean; direct curl to the deployed `wadsworth-chat`
  confirmed it recognizes "Kitamura HX300iF" by name and auto-uses the saved 20HP
  continuous rating for a real horsepower-check question, without being told the HP —
  correctly ran the MRR/HP math, correctly caveated that 20HP is the top-of-curve rating
  and actual available power varies with RPM, and cross-referenced the Garr 1018 chart
  unprompted to sanity-check the feed rate asked about.
- **Resume here for future machines**: look up the real spindle HP (continuous rating,
  not peak) from the manufacturer's own spec sheet before adding anything — never guess.
  If a serial-specific sheet can't be found, Kitamura's current-generation brochure
  (same frame-class naming, e.g. iF -> iG) is a reasonable proxy, but disambiguate any
  multi-option spindle by asking Isaac a fact he'd actually know (max RPM, worked here)
  rather than assuming. Add the row to both `MACHINES` in `speedFeedData.js` and
  `speed_feed_machines` (new `speed_feed_machines_add_<name>.sql`, same `on conflict`
  upsert pattern) — the table is read live by `wadsworth-chat`, so a DB insert alone is
  enough, no redeploy needed unless the Edge Function code itself changes.

## New "Tool Charts" tab — browse the manufacturer charts directly (2026-11-30)
Isaac wanted to view the tool manufacturer charts (the same data the Speed & Feed
Calculator's brand presets use) in the app itself, rather than only through the
calculator. Added `src/tabs/ToolChartsTab.jsx`, registered as `toolcharts` in
`Sidebar.jsx`/`App.jsx` right under Speed & Feed Calculator.
- Groups every `TOOL_PRESETS` entry (`speedFeedData.js`, excludes the "custom"
  placeholder) by brand (Garr, YG-1), each material as a collapsible card — closed by
  default, same expand/collapse pattern as the Shop Notes/Tricks of the Trade tabs. Each
  card shows the diameter-indexed SFM/IPT/flutes chart as a real table (fraction label +
  decimal, e.g. `1/2" (0.5")`), plus the exact `source` citation at the bottom and an
  amber "Estimate, not manufacturer-published data" flag if `preset.estimated` is set —
  same honesty convention as the rest of the app, nothing hidden.
  No separate data source — reads directly from `TOOL_PRESETS`, so it can never drift
  out of sync with the calculator or with what Wadsworth has access to (same underlying
  export, just a different view).
- **Verified live via Playwright**: both brand headings render, the 303 Stainless card
  expands to show all 9 diameters with the correct real values (confirmed 1/2" row =
  241 SFM / 0.0014 IPT / 5 flutes, matching the chart), source citation displays
  correctly, zero console errors. `npx vite build` clean.

### Links to the real manufacturer source (2026-11-30, same day)
Isaac asked whether there's an actual PDF behind these charts he could view. Checked
both brands:
- **YG-1 does publish a real static PDF**: `https://yg1usa.com/downloads/ALU-POWER%20HPC%20-%20Speed%20and%20Feed.pdf`.
  Fetched it and ran `pdftotext -layout` on the saved file myself (web-fetch couldn't
  extract text from the compressed PDF stream, same issue as the Kitamura brochure) —
  confirmed the SFM/IPT numbers in `speedFeedData.js` match this PDF exactly (2000 SFM /
  .0010-.0100 IPT for wrought N21-22, 880 SFM / .0008-.0070 IPT for cast N23-25, both at
  the slotting condition). Added `pdfUrl` to both YG-1 presets.
- **Garr does NOT publish a static PDF** for TISINOS-PRO — searched garrtool.com and
  third-party tool catalogs, found nothing. Confirms what was already suspected from the
  prior session's note about hitting a bot-gate on "Garr's PDF downloads" — there was
  never a real PDF to gate, only the live Technical Advisor calculator
  (`https://www.garrtool.com/calc`, confirmed still reachable). Added `calculatorUrl` to
  all three Garr presets instead, and said so plainly in their `source` text (no PDF
  exists, not "couldn't find it").
- `ToolChartsTab.jsx` now shows a link under each card's source citation: "View official
  PDF chart ↗" when `preset.pdfUrl` is set, otherwise "View live calculator (no static
  PDF published) ↗" when `preset.calculatorUrl` is set. Verified both links render with
  the correct real URLs via Playwright, zero console errors, `npx vite build` clean.
- Not wired into Wadsworth/Supabase — `speed_feed_presets` in Supabase still mirrors the
  old chart-only fields. Wadsworth doesn't know about these links yet; only the frontend
  tab shows them. Revisit if Isaac wants Wadsworth to be able to cite/link them too.

## New app logo/icon (2026-11-30)
Isaac wanted a new logo: gold trim, navy main color, gray end mill. Iterated through
many rounds live (SVG mockups rendered via Playwright screenshots, shown inline) before
landing on a final direction:
- Gold trim is the outermost edge of the icon (no navy border beyond it), with a glossy
  diagonal-shine gradient (dark bronze -> bright gold-white -> dark bronze) rather than
  flat yellow, so it reads as metallic.
- Isaac then generated his own mood board of 20 AI-rendered end mill styles externally
  and picked one (labeled "18" in that board: a flat single-tone gray silhouette with the
  flutes shown as a bold navy zigzag/twist cutout, smooth rounded-rect "pill" body, no
  shank distinction) and said to use that **exact image** as the app icon for now,
  explicitly noting it may change later.
- The uploaded image (1254x1254 PNG) still had its gold/navy badge frame baked in from
  the mood-board generator, plus a leftover "18" index label in the top-left corner from
  being one tile in that board. Flagged this to Isaac before committing (asked via
  AskUserQuestion) rather than silently altering his chosen image — he confirmed: crop
  the "18" out, keep everything else exactly as given.
- Removed the "18" by detecting its bounding box programmatically (scanned for
  near-white pixels in the top-left quadrant via a Playwright canvas script) and
  mirror-copying the clean top-right corner over it (the badge frame is symmetric, so
  this reproduces the gold border/navy background pixel-for-pixel with no hand-painting
  and no visible seam).
- Generated all required app icon sizes directly from that cleaned image via a headless
  Chromium canvas resize (no ImageMagick/rsvg-convert/sharp available on this machine,
  confirmed): `public/icon-512.png` (512), `public/icon-192.png` (192),
  `public/apple-touch-icon.png` (180), `public/favicon.png` (64, new file).
- Switched `index.html`'s favicon link from `/favicon.svg` (old blue/white vector logo)
  to `/favicon.png` (type `image/png`), and deleted the now-unused `public/icon.svg` and
  `public/favicon.svg`. The old logo is fully gone from the app.
- Updated `vite.config.js`'s PWA manifest `theme_color` from the old `#2563eb` (bright
  blue) to `#0a1f44` (navy, matching the new badge background) so the browser/OS chrome
  and PWA splash screen match the new branding too.
- Verified: `npx vite build` clean, icon files confirmed served (HTTP 200) from a live
  dev server, visually checked at both 512px and 192px (reads clearly at small size).
- **Revisit later**: Isaac said this is a placeholder he may replace. If a future session
  picks up logo work again, the mood-board direction (flat single-tone silhouette, bold
  negative-space flute cutout, pill-shaped body, no separate shank) is the agreed style
  anchor to iterate from, not the earlier realistic-gradient/twisted-point-up version
  explored earlier in the same conversation (abandoned once Isaac pointed at the mood
  board as the real reference).

### Fixed same day: gold trim disappeared on the installed home-screen icon
After deploying, Isaac reinstalled the PWA and the home-screen icon showed a plain
navy/black square with no gold trim at all. Cause: `vite.config.js`'s manifest had
`purpose: 'any maskable'` on both icon entries. "Maskable" tells Android/Chrome it's
allowed to crop the icon into its own adaptive shape, assuming important content stays
within the center ~80% "safe zone" — but this design deliberately puts the gold trim
flush at the very outer edge (per Isaac's explicit "no navy beyond the gold, gold on the
far outside edge" instruction from earlier in the same logo project), so any safe-zone
crop chops the entire trim off, leaving just the navy/endmill center. Fixed by changing
both icons' `purpose` to plain `'any'` (no adaptive masking) in `vite.config.js` — the OS
now shows the icon exactly as designed, trim included. Verified the built
`manifest.webmanifest` reflects the change. If Isaac ever wants a true Android adaptive
icon later, that needs a *separate* `maskable`-purpose image with the trim pulled in to
fit the safe zone — don't just flip this back to `maskable` on the current image.

### Fixed same day: background read as black, not navy
After the maskable fix, Isaac said the trim showed fine but there was "no navy blue" —
the background looked black. Sampled the actual pixel color in the uploaded image and
confirmed it: the mood-board generator's "navy" was really RGB(0,5,19), essentially
black, not a readable blue. Recolored it via a Playwright canvas script: sampled the
exact background color, then for every pixel within a color-distance threshold of that
sample, blended it toward a target color (weighted by how close the match was, so
anti-aliased edges against the gold trim and gray tool blend smoothly instead of leaving
a hard seam) — leaves the gold trim and gray end mill untouched since they're far from
the sampled color. First attempt used RGB(28,70,128), which Isaac said was "a little too
bright." Settled on **RGB(18,50,92) / #12325c** as the final navy — confirmed clearly
blue (not black) without being too vibrant. Applied to `public/icon-512.png` (the master)
and re-derived `icon-192.png`, `apple-touch-icon.png`, and `favicon.png` from it so all
sizes stay pixel-consistent. Also updated `vite.config.js`'s `theme_color` to match.
If the color ever needs revisiting, the recolor script's technique (sample background
pixel, threshold-blend toward target, re-derive all sizes from the 512 master) is the
reusable approach, not hand-editing each PNG.

## App-wide rebrand: navy/gold/gray theme (2026-11-30)
Isaac asked to bring the new logo's colors "throughout the app" and said to "be
creative." Before this, every component hardcoded its own hex colors inline (no shared
style system existed) — mostly an old light-mode palette (`#1e3a8a` blue accent, white/
light-gray cards, `#999`/`#666`/`#ccc` grays) left over from before the logo redesign.

- **Created `src/theme.js`** — the app's first central color module. Exports one
  `colors` object: navy backgrounds (`bg` deepest, `surface` card panels — matches the
  logo navy exactly, `surfaceRaised` for hover/active states), a gold accent family
  (`gold`/`goldLight`/`goldDark`, same family as the logo trim), grays pulled from the
  logo's end mill gradient, text tiers (`textPrimary`/`textSecondary`/`textMuted`), and
  status colors (`success`/`danger`/`warning*`) re-tuned for contrast against a dark
  background instead of the old light-mode shades.
- **Direction chosen**: a real dark-navy app shell with gold accents and light text —
  not just a few accent-colored buttons on an otherwise-white app. Rationale: Isaac
  explicitly said "all throughout" and "be creative," and a full navy+gold shell reads
  like a cohesive premium tool-brand dashboard (matching the Snap-on/Mastercam-style
  branding the logo itself was going for) rather than a half-measure. Readability was
  kept in mind throughout — this app gets used for daily lookups — so every text/
  background pairing was checked for contrast, and status colors (red/green) were
  brightened from their old light-mode shades so they still read clearly on navy.
- **Applied across**: `src/index.css` (`:root` CSS vars — single theme now, removed the
  separate `prefers-color-scheme: dark` purple-accent block since one consistent brand
  beats OS-dependent switching), `App.jsx`, `Sidebar.jsx` (gold "CNC ARCHIVE" wordmark,
  gold-filled active tab), `NameBadge.jsx`, and every actively-used tab component
  (`HomeTab`, `EquationsTab`, `GCodesTab`, `MCodesTab`, `MastercamTab`, `ShopNotesTab`,
  `SpeedFeedTab`, `TappingTab`, `ToolChartsTab`, `TricksOfTheTradeTab`, `WadsworthTab`).
  `src/tabs/NotesTab.jsx` was left untouched — confirmed via grep that it isn't imported
  by `App.jsx` at all (dead code, superseded by `ShopNotesTab`), so it's not worth
  retheming.
- **`App.css`** was left alone — confirmed it's never imported anywhere (default Vite
  template leftover, main.jsx only imports `index.css`), so it has zero effect on the
  app and isn't part of the live theme.
- **Verified**: `npx vite build` clean, then a full Playwright pass — filled the name
  gate, opened the sidebar, and screenshotted Home, Speed & Feed Calculator, Tool
  Charts, G-Codes, and Wadsworth. Zero console/page errors. All text legible against
  its background in every screenshot; gold headings/accents consistent across every
  tab; Results card in the calculator keeps RPM in gold and Feed Rate in green so the
  two numbers stay visually distinct.
- **Convention going forward**: any new component should `import { colors } from
  "../theme"` and use its tokens instead of hardcoding hex values, so the whole app
  stays adjustable from one file.

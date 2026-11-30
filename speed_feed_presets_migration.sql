-- Gives Wadsworth the same real tool-chart data the Speed & Feed Calculator
-- tab uses (src/data/speedFeedData.js), so asking Wadsworth a speeds/feeds
-- question can give the same grounded answer as using the calculator
-- directly, instead of falling back to Wadsworth's general trained
-- knowledge (which is where the earlier ChatGPT-vs-real-Garr-data mismatch
-- came from — see the "Machine Rigidity dial" entry in CLAUDE.md,
-- 2026-11-29). Small/bounded tables, same "hand Wadsworth the whole table
-- every request" pattern as gcodes/mcodes/tips (see
-- wadsworth_full_search_migration.sql) rather than search.
--
-- Source of truth stays src/data/speedFeedData.js — if that file changes,
-- re-run (or re-generate) this migration so the two don't drift apart.

-- ============================================================
-- Tool presets (the diameter-indexed SFM/IPT charts)
-- ============================================================
create table if not exists speed_feed_presets (
  id text primary key,
  label text not null,
  brand text not null,
  material_label text not null,
  tool_material text not null,
  coating text not null,
  workpiece_material text not null,
  baseline_operation text not null,
  estimated boolean not null default false,
  source text not null,
  chart jsonb not null
);

alter table speed_feed_presets enable row level security;
drop policy if exists "Public read speed_feed_presets" on speed_feed_presets;
create policy "Public read speed_feed_presets" on speed_feed_presets for select using (true);
grant select on speed_feed_presets to anon;

insert into speed_feed_presets (id, label, brand, material_label, tool_material, coating, workpiece_material, baseline_operation, estimated, source, chart) values
(
  'garr_tisinos_steel',
  'Garr — TISINOS-PRO coated carbide (Steel)',
  'Garr',
  'Steel (1018)',
  'Carbide',
  'TISINOS-PRO (Garr)',
  'Mild Steel (1018)',
  'Slotting',
  false,
  'Pulled directly from Garr''s own Technical Advisor calculator (garrtool.com/calc) on 2026-11-26 — not an estimate. Material: 1018 Cold Drawn (120 HBW / 70 KSI). Toolpath: Full Slot (Power-Milling), i.e. Ap=0.5xD axial, Ae=1.0xD radial (full slot). Machine: CAT40V spindle, ER collet, 5/10 rigidity, 18000 RPM / 800 IPM machine limits (Garr''s own defaults). Flute count is Garr''s own per-diameter recommendation (3FL under 5/16", 5FL at 5/16" and up).',
  '{"0.125":{"sfm":378,"ipt":0.0004,"flutes":3},"0.1875":{"sfm":378,"ipt":0.0006,"flutes":3},"0.25":{"sfm":378,"ipt":0.0008,"flutes":3},"0.3125":{"sfm":420,"ipt":0.001,"flutes":5},"0.375":{"sfm":420,"ipt":0.0012,"flutes":5},"0.5":{"sfm":420,"ipt":0.0017,"flutes":5},"0.625":{"sfm":420,"ipt":0.0021,"flutes":5},"0.75":{"sfm":420,"ipt":0.0025,"flutes":5},"1.0":{"sfm":420,"ipt":0.0033,"flutes":5}}'
),
(
  'garr_tisinos_303',
  'Garr — TISINOS-PRO coated carbide (303 Stainless)',
  'Garr',
  'Stainless Steel (303)',
  'Carbide',
  'TISINOS-PRO (Garr)',
  'Stainless Steel (303)',
  'Slotting',
  false,
  'Pulled directly from Garr''s own Technical Advisor calculator (garrtool.com/calc) on 2026-11-26 — not an estimate. Material: 303 Cold Drawn (19 HRC / 78 KSI), the standard free-machining stainless bar condition. Toolpath: Full Slot (Power-Milling). Machine: CAT40V spindle, ER collet, 5/10 rigidity, 18000 RPM / 800 IPM machine limits (Garr''s own defaults). Flute count is Garr''s own per-diameter recommendation (3FL under 5/16", 5FL at 5/16" and up).',
  '{"0.125":{"sfm":217,"ipt":0.0003,"flutes":3},"0.1875":{"sfm":217,"ipt":0.0005,"flutes":3},"0.25":{"sfm":217,"ipt":0.0007,"flutes":3},"0.3125":{"sfm":241,"ipt":0.0009,"flutes":5},"0.375":{"sfm":241,"ipt":0.001,"flutes":5},"0.5":{"sfm":241,"ipt":0.0014,"flutes":5},"0.625":{"sfm":241,"ipt":0.0017,"flutes":5},"0.75":{"sfm":241,"ipt":0.002,"flutes":5},"1.0":{"sfm":241,"ipt":0.0027,"flutes":5}}'
),
(
  'garr_tisinos_304',
  'Garr — TISINOS-PRO coated carbide (304 Stainless)',
  'Garr',
  'Stainless Steel (304)',
  'Carbide',
  'TISINOS-PRO (Garr)',
  'Stainless Steel (304/316)',
  'Slotting',
  false,
  'Pulled directly from Garr''s own Technical Advisor calculator (garrtool.com/calc) on 2026-11-26 — not an estimate. Material: 304 Solution Annealed (20 HRC / 78 KSI), the standard bar-stock condition (plain 304 has no ''Cold Drawn'' option in Garr''s database — that''s specific to the 304H/304LN sub-grades). Toolpath: Full Slot (Power-Milling). Machine: CAT40V spindle, ER collet, 5/10 rigidity, 18000 RPM / 800 IPM machine limits (Garr''s own defaults). Flute count is Garr''s own per-diameter recommendation (3FL under 5/16", 5FL at 5/16" and up).',
  '{"0.125":{"sfm":217,"ipt":0.0003,"flutes":3},"0.1875":{"sfm":217,"ipt":0.0005,"flutes":3},"0.25":{"sfm":217,"ipt":0.0007,"flutes":3},"0.3125":{"sfm":241,"ipt":0.0009,"flutes":5},"0.375":{"sfm":241,"ipt":0.001,"flutes":5},"0.5":{"sfm":241,"ipt":0.0014,"flutes":5},"0.625":{"sfm":241,"ipt":0.0017,"flutes":5},"0.75":{"sfm":241,"ipt":0.002,"flutes":5},"1.0":{"sfm":241,"ipt":0.0027,"flutes":5}}'
),
(
  'yg1_alupower_wrought',
  'YG-1 ALU-POWER HPC, 3-flute — Aluminum (wrought)',
  'YG-1',
  'Aluminum (wrought — 6061/7075 etc.)',
  'Carbide',
  'Uncoated',
  'Aluminum (6061 / wrought)',
  'Slotting',
  false,
  'YG-1''s own published ALU-POWER HPC speed & feed chart (yg1usa.com), slotting condition (Ap=1.0D, Ae=1.0D), material N21-22. Fixed 3 flutes at every diameter (unlike the Garr presets, which switch flute count by size).',
  '{"0.125":{"sfm":2000,"ipt":0.001,"flutes":3},"0.1875":{"sfm":2000,"ipt":0.0015,"flutes":3},"0.25":{"sfm":2000,"ipt":0.003,"flutes":3},"0.3125":{"sfm":2000,"ipt":0.0038,"flutes":3},"0.375":{"sfm":2000,"ipt":0.0045,"flutes":3},"0.5":{"sfm":2000,"ipt":0.006,"flutes":3},"0.625":{"sfm":2000,"ipt":0.0066,"flutes":3},"0.75":{"sfm":2000,"ipt":0.0075,"flutes":3},"1.0":{"sfm":2000,"ipt":0.01,"flutes":3}}'
),
(
  'yg1_alupower_cast',
  'YG-1 ALU-POWER HPC, 3-flute — Aluminum (cast alloy)',
  'YG-1',
  'Aluminum (cast alloy)',
  'Carbide',
  'Uncoated',
  'Aluminum (cast alloy)',
  'Slotting',
  false,
  'YG-1''s own published ALU-POWER HPC speed & feed chart (yg1usa.com), slotting condition (Ap=1.0D, Ae=1.0D), material N23-25. Fixed 3 flutes at every diameter.',
  '{"0.125":{"sfm":880,"ipt":0.0008,"flutes":3},"0.1875":{"sfm":880,"ipt":0.0012,"flutes":3},"0.25":{"sfm":880,"ipt":0.002,"flutes":3},"0.3125":{"sfm":880,"ipt":0.0025,"flutes":3},"0.375":{"sfm":880,"ipt":0.004,"flutes":3},"0.5":{"sfm":880,"ipt":0.005,"flutes":3},"0.625":{"sfm":880,"ipt":0.0055,"flutes":3},"0.75":{"sfm":880,"ipt":0.006,"flutes":3},"1.0":{"sfm":880,"ipt":0.007,"flutes":3}}'
)
on conflict (id) do update set
  label = excluded.label,
  brand = excluded.brand,
  material_label = excluded.material_label,
  tool_material = excluded.tool_material,
  coating = excluded.coating,
  workpiece_material = excluded.workpiece_material,
  baseline_operation = excluded.baseline_operation,
  estimated = excluded.estimated,
  source = excluded.source,
  chart = excluded.chart;

-- ============================================================
-- Operation-type guidance (src/data/speedFeedData.js OPERATIONS)
-- Every chart above is published at the Slotting baseline (sfm_multiplier
-- = 1.0, full radial engagement). Lighter engagement sheds heat faster, so
-- it's conventional to run those passes at a higher SFM.
-- ============================================================
create table if not exists speed_feed_operations (
  operation text primary key,
  ap_of_diameter numeric not null,
  ae_of_diameter numeric not null,
  sfm_multiplier numeric not null
);

alter table speed_feed_operations enable row level security;
drop policy if exists "Public read speed_feed_operations" on speed_feed_operations;
create policy "Public read speed_feed_operations" on speed_feed_operations for select using (true);
grant select on speed_feed_operations to anon;

insert into speed_feed_operations (operation, ap_of_diameter, ae_of_diameter, sfm_multiplier) values
('Slotting', 1.0, 1.0, 1.0),
('Side Cutting', 1.5, 0.5, 1.1),
('Side Cutting (HSM, light radial)', 2.0, 0.05, 1.4),
('Profiling / Finishing', 0.1, 0.2, 1.25)
on conflict (operation) do update set
  ap_of_diameter = excluded.ap_of_diameter,
  ae_of_diameter = excluded.ae_of_diameter,
  sfm_multiplier = excluded.sfm_multiplier;

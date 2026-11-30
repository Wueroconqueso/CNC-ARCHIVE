-- Closes the second gap from the speed_feed_presets_migration.sql work:
-- Wadsworth could already answer manufacturer-chart questions (Garr/YG-1
-- presets), but not the calculator's "manual pick" path (a generic
-- workpiece material + tool material + coating, no brand chart) or its
-- Depth of Cut card (horsepower check, MRR, scallop height, chip
-- thinning). This migration adds the remaining data tables; the formulas
-- for the Depth of Cut card live as instructions in wadsworth-chat's
-- system prompt instead (see SPEED_FEED_METHOD in index.ts), same split
-- as speed_feed_presets/speed_feed_operations vs. the rigidity formula.
--
-- Source of truth stays src/data/speedFeedData.js + src/sfSolver.js — if
-- those change, re-run (or regenerate) this migration so they don't drift.

-- ============================================================
-- Workpiece materials (WORKPIECE_MATERIALS) — generic SFM/IPT ranges used
-- when no manufacturer chart preset applies, plus unitPower (Kp) for the
-- horsepower check.
-- ============================================================
create table if not exists speed_feed_workpiece_materials (
  material text primary key,
  sfm_min numeric not null,
  sfm_max numeric not null,
  ipt_min numeric not null,
  ipt_max numeric not null,
  unit_power numeric not null
);

alter table speed_feed_workpiece_materials enable row level security;
drop policy if exists "Public read speed_feed_workpiece_materials" on speed_feed_workpiece_materials;
create policy "Public read speed_feed_workpiece_materials" on speed_feed_workpiece_materials for select using (true);
grant select on speed_feed_workpiece_materials to anon;

insert into speed_feed_workpiece_materials (material, sfm_min, sfm_max, ipt_min, ipt_max, unit_power) values
('Aluminum (6061 / wrought)', 600, 1000, 0.003, 0.006, 0.3),
('Aluminum (cast alloy)', 400, 900, 0.0015, 0.005, 0.3),
('Mild Steel (1018)', 300, 450, 0.002, 0.004, 1.1),
('Alloy Steel (4140)', 250, 400, 0.0015, 0.0035, 1.2),
('Stainless Steel (304/316)', 120, 220, 0.001, 0.0025, 1.3),
('Stainless Steel (303)', 150, 250, 0.0012, 0.003, 1.0),
('Cast Iron', 250, 400, 0.003, 0.006, 0.8),
('Brass', 500, 800, 0.003, 0.006, 0.6),
('Tool Steel (hardened 40-55 HRc)', 80, 180, 0.0008, 0.002, 1.8),
('Titanium', 60, 120, 0.001, 0.002, 1.0),
('Delrin / Acetal (plastic)', 400, 700, 0.003, 0.006, 0.1)
on conflict (material) do update set
  sfm_min = excluded.sfm_min, sfm_max = excluded.sfm_max,
  ipt_min = excluded.ipt_min, ipt_max = excluded.ipt_max,
  unit_power = excluded.unit_power;

-- ============================================================
-- Tool materials (TOOL_MATERIALS) — SFM multiplier relative to carbide.
-- ============================================================
create table if not exists speed_feed_tool_materials (
  tool_material text primary key,
  sfm_multiplier numeric not null
);

alter table speed_feed_tool_materials enable row level security;
drop policy if exists "Public read speed_feed_tool_materials" on speed_feed_tool_materials;
create policy "Public read speed_feed_tool_materials" on speed_feed_tool_materials for select using (true);
grant select on speed_feed_tool_materials to anon;

insert into speed_feed_tool_materials (tool_material, sfm_multiplier) values
('Carbide', 1.0),
('HSS', 0.35),
('Cobalt (HSSCo)', 0.5)
on conflict (tool_material) do update set sfm_multiplier = excluded.sfm_multiplier;

-- ============================================================
-- Coatings (COATINGS) — SFM multiplier relative to uncoated, plus best-for
-- guidance and notes (several are manufacturers' own published ceilings,
-- flagged as such rather than conservative averages).
-- ============================================================
create table if not exists speed_feed_coatings (
  coating text primary key,
  sfm_multiplier numeric not null,
  best_for text,
  estimated boolean not null default false,
  note text
);

alter table speed_feed_coatings enable row level security;
drop policy if exists "Public read speed_feed_coatings" on speed_feed_coatings;
create policy "Public read speed_feed_coatings" on speed_feed_coatings for select using (true);
grant select on speed_feed_coatings to anon;

insert into speed_feed_coatings (coating, sfm_multiplier, best_for, estimated, note) values
('Uncoated', 1.0, 'General purpose, especially non-ferrous', false, null),
('TiN', 1.3, 'General purpose, low heat resistance, good lubricity', false, 'Kennametal''s own published ceiling ("20-30% higher speeds than uncoated") — their best-case figure, not a conservative average. If the setup isn''t fully rigid or well-coolant-fed, dial back toward Conservative.'),
('TiCN', 1.5, 'Aluminum, brass, bronze — good abrasion resistance', false, 'Kennametal''s own published ceiling ("up to 50% higher speeds than uncoated") — their best-case figure, not a conservative average.'),
('TiAlN', 2.0, 'Steels, stainless, cast iron, up to ~40 HRc', false, 'Kennametal''s own published ceiling ("up to 100% higher speeds than uncoated") — their best-case figure, not a conservative average.'),
('AlTiN', 2.05, 'Hard materials >38 HRc, titanium, Inconel', true, 'No published ceiling found for AlTiN specifically — kept proportionally above TiAlN''s published ceiling, same gap as before. Treat as an estimate.'),
('TISINOS-PRO (Garr)', 1.35, 'Garr''s general-purpose high-performance coating', true, 'Generic coated-carbide estimate for use outside the dedicated Garr chart presets. For 1018/303/304 steel use the garr_tisinos_* preset in speed_feed_presets instead — real manufacturer data, not an estimate.'),
('ALUMASTAR / TiB2 (Garr)', 1.1, 'Aluminum alloys — low aluminum affinity, resists built-up edge', false, null),
('AlCrN', 1.3, 'Titanium, Inconel, carbon fiber — hot hardness', false, null),
('Diamond (CVD)', 1.5, 'Composites, graphite, fiberglass', false, null)
on conflict (coating) do update set
  sfm_multiplier = excluded.sfm_multiplier, best_for = excluded.best_for,
  estimated = excluded.estimated, note = excluded.note;

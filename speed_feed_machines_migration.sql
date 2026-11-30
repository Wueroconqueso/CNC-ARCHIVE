-- Isaac's own CNC machines, looked up once per machine (spindle HP from the
-- manufacturer's spec sheet, not guessed) so the Speed & Feed Calculator's
-- Machine picker can auto-fill Spindle HP (and a default rigidity rating),
-- and so Wadsworth can answer "will my <machine> stall on this cut" without
-- Isaac having to restate the HP every time. Same small/bounded full-fetch
-- pattern as gcodes/mcodes/tips/speed_feed_*.
--
-- Empty until Isaac gives machine make/model — source of truth is
-- src/data/speedFeedData.js's MACHINES export; keep both in sync.

create table if not exists speed_feed_machines (
  name text primary key,
  spindle_hp numeric not null,
  max_rpm numeric,
  rigidity numeric,
  source text
);

alter table speed_feed_machines enable row level security;
drop policy if exists "Public read speed_feed_machines" on speed_feed_machines;
create policy "Public read speed_feed_machines" on speed_feed_machines for select using (true);
grant select on speed_feed_machines to anon;

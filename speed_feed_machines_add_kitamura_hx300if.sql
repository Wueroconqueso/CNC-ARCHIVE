insert into speed_feed_machines (name, spindle_hp, max_rpm, rigidity, source) values
(
  'Kitamura MyCenter HX300iF (S/N 40909)',
  20,
  20000,
  null,
  'Kitamura''s own HMC brochure (covers the HX300iG/400iG, the current-gen version of this older iF model, same 300-class #40-taper frame -- the exact iF-era spec sheet for this serial wasn''t found online). This model''s spindle comes in two options: 20-15,000 RPM standard (13kW/18HP 15-min peak, 7.5kW/10HP continuous) or the 20-20,000 RPM ''Supercell'' option (22kW/30HP 15-min peak, 15kW/20HP continuous). Isaac confirmed his machine''s max spindle speed is 20,000 RPM, so this uses that option''s 20HP CONTINUOUS rating (not the 30HP 15-min peak rating) -- continuous is the right number for a sustained roughing cut, not a brief spike.'
)
on conflict (name) do update set
  spindle_hp = excluded.spindle_hp,
  max_rpm = excluded.max_rpm,
  rigidity = excluded.rigidity,
  source = excluded.source;

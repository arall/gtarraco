// npm run checks : every check that needs no browser, one after the other; GitHub Actions runs it on each pull request. Needs python3 with Pillow.
// Left out: garbage_check.mjs (minutes, a measuring tool).
import { spawnSync } from 'node:child_process';

const CHECKS = ['asset_budgets', 'arrivals_check', 'bike_check', 'footing_check', 'calls_check', 'commutes_check', 'carjack_check', 'cries_check', 'crossing_check', 'drive_check', 'emt_check', 'footways_check', 'riders_check', 'skids_check', 'standoff_check', 'steps_check', 'frame_budget_check', 'front_start_check', 'ground_speed_check', 'hidden_ground_check', 'passing_check', 'passing_city', 'lost_card_check', 'outings_check', 'packed_scans_check', 'packed_pictures_check', 'paving_recheck', 'platforms_check', 'pool_check', 'porch_reads_check', 'preload_check', 'rail_mesh_check', 'render_restore_check', 'routines_check', 'traffic_check', 'transit_check', 'turns_check', 'vehicle_levels_check', 'weld_reuse_check', 'zebras_check'];
const bad = [];
for (const name of CHECKS) {
  const t = performance.now(), r = spawnSync(process.execPath, [`scripts/checks/${name}.mjs`], { encoding: 'utf8', timeout: 180000 });
  const ok = r.status === 0;
  console.log(ok ? 'ok  ' : 'BAD ', name, `${((performance.now() - t) / 1000).toFixed(1)} s`);
  if (name === 'asset_budgets' && ok) console.log(r.stdout.slice(r.stdout.indexOf('over their budget')).split('\n').slice(0, 40).map((l) => `       ${l.length > 220 ? `${l.slice(0, 220)}...` : l}`).join('\n').trimEnd());   // tells, and does not fail until the gate of docs/game_ready.md
  if (!ok) { bad.push(name); console.log(r.stdout, r.stderr, r.error?.message || ''); }
}
console.log(bad.length ? `${bad.length} bad: ${bad.join(', ')}` : 'all well');
process.exitCode = bad.length ? 1 : 0;

// npm run checks : every check that needs no browser, side by side, the long ones first; `npm run checks -- bike skids` only those whose name holds a word; GitHub Actions runs it on each pull request. Needs python3 with Pillow.
// Left out: garbage_check.mjs (minutes, a measuring tool).
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';

const CHECKS = ['asset_budgets', 'birds_check', 'arrivals_check', 'bike_check', 'footing_check', 'containers_check', 'route_check', 'calls_check', 'commutes_check', 'carjack_check', 'cries_check', 'crossing_check', 'drive_check', 'emt_check', 'footways_check', 'aside_check', 'riders_check', 'skids_check', 'standoff_check', 'steps_check', 'stride_check', 'tumble_check', 'gait_check', 'mount_check', 'frame_budget_check', 'front_start_check', 'ground_speed_check', 'hidden_ground_check', 'passing_check', 'passing_city', 'lost_card_check', 'outings_check', 'packed_scans_check', 'packed_pictures_check', 'paving_recheck', 'place_doors_check', 'platforms_check', 'pool_check', 'porch_reads_check', 'preload_check', 'rail_mesh_check', 'render_restore_check', 'routines_check', 'traffic_check', 'transit_check', 'turns_check', 'vehicle_levels_check', 'weld_reuse_check', 'walks_lane_check', 'shifts_lane_check', 'zebras_check'];
const LONG = ['traffic_check', 'asset_budgets', 'drive_check', 'porch_reads_check'], words = process.argv.slice(2), list = [...LONG, ...CHECKS.filter((n) => !LONG.includes(n))].filter((n) => !words.length || words.some((w) => n.includes(w))), bad = [];
if (!list.length) { console.error('no check of that name'); process.exit(1); }
const one = (name) => new Promise((done) => {
  const t = performance.now(), p = spawn(process.execPath, [`scripts/checks/${name}.mjs`], { timeout: 180000 }); let said = '', wrong = '';
  p.stdout.setEncoding('utf8').on('data', (d) => { said += d; }); p.stderr.setEncoding('utf8').on('data', (d) => { wrong += d; }); p.on('error', (e) => { wrong += e.message; });
  p.on('close', (code) => {
    const ok = code === 0; console.log(ok ? 'ok  ' : 'BAD ', name, `${((performance.now() - t) / 1000).toFixed(1)} s`);
    if (name === 'asset_budgets' && ok) console.log(said.slice(said.indexOf('over their budget')).split('\n').slice(0, 40).map((l) => `       ${l.length > 220 ? `${l.slice(0, 220)}...` : l}`).join('\n').trimEnd());   // tells, and does not fail until the gate of docs/game_ready.md
    if (!ok) { bad.push(name); console.log(said, wrong); } done();
  });
});
await Promise.all(Array.from({ length: Math.max(1, Math.min(8, availableParallelism() - 2)) }, async () => { while (list.length) await one(list.shift()); }));
console.log(bad.length ? `${bad.length} bad: ${bad.join(', ')}` : 'all well');
process.exitCode = bad.length ? 1 : 0;

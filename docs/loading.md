# Loading

- `stack()` in `src/surfaces.js` returns its texture at once, filled with the mean of each scan. The scans come after the files that the first picture needs (`fetchScans`), and one a frame once the ride has begun (`calmScans`).
- With `#skip` the game waits for all scans (`scansReady`), so that pictures taken by the scripts can be compared. `front.html` does the same.
- `ground`, `step` and `yards_ground` in `public/city/` are masks: they are kept as lossless WebP, never lossy. `scripts/build_city.py` and `scripts/yards.py` write them.
- Compare loading times with a server that compresses, as GitHub Pages does, on a quiet machine, and take turns between the two versions: times drift by several seconds as the machine warms up.

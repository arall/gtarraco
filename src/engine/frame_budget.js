/** Require sustained pressure before reallocating render targets. Ignore isolated loading spikes. */
export class FrameBudget {
  scale = 1;
  changes = 0;
  constructor() { this.reset(); }
  reset() {
    this.frames = this.slow = this.fast = this.streak = 0;
  }
  sample(ms) {
    if (!(ms > 0) || ms > 150) { this.reset(); return false; }
    if (ms > 21) this.slow++;
    if (ms <= 17.5) this.fast++;
    if (++this.frames < 90) return false;
    const full = this.scale === 1;
    const sustained = full ? this.slow >= 30 : this.fast >= 81;
    this.frames = this.slow = this.fast = 0;
    this.streak = sustained ? this.streak + 1 : 0;
    if (this.streak < (full ? 2 : 5)) return false;
    this.scale = full ? .85 : 1;
    this.changes++;
    this.reset();
    return true;
  }
}

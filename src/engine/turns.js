/**
 * One turn a frame for heavy work that can wait: new fronts, the redraw of the town's shadows, a side of the reflections. Each asks before it begins; when another has had its turn
 * in this frame it comes back in the next one, but none waits more than so many frames. Small steps with a clock of their own, such as the paving, do not ask.
 */
class Turns {
  frame = 0; busy = -1; since = new Map();

  /** Once a frame, before anybody asks. */
  next() { this.frame++; }

  /** May `who` go now? It has waited `most` frames at the longest. */
  ask(who, most = 4) {
    const begun = this.since.get(who) ?? this.frame; this.since.set(who, begun);
    if (this.busy === this.frame && this.frame - begun < most) return false;
    this.busy = this.frame; this.since.delete(who); return true;
  }

  /** `who` no longer needs it. */
  drop(who) { this.since.delete(who); }
}
export const turns = new Turns();

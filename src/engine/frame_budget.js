const STEPS = [1, 0.9, 0.8, 0.7, 0.6];
const SPAN = 1500, LEAST = 30, SETTLE = 10;           // a window: milliseconds, frames; frames left out after a change
const WAIT = 20000, LONGEST = 480000, SWING = 60000;   // before trying again; the wait doubles each time it was for nothing
const EVERY = 5, ANSWERS = 4, PENDING = 4;

/** The mean without the slowest eighth: what is loaded on the way is not the pace. */
const steady = (list) => { const l = [...list].sort((a, b) => a - b).slice(0, Math.ceil(list.length * 0.88)); return l.reduce((s, v) => s + v, 0) / l.length; };

/**
 * How large the picture is drawn, aiming at 60 frames a second on any screen. It gets smaller only when the card is what is slow.
 * Every change is a trial: the window after it tells whether it was worth it, and if not it is undone.
 * `timed`: the card says how long it took, through `heard`. Without that a smaller picture that brings nothing shows that the card is not to blame.
 */
export class FrameBudget {
  rung = 0; changes = 0; clock = 0; silent = 0;
  held = false;   // somebody else is timing the card: stay as it is
  trial = null; raised = -Infinity;
  downAt = 0; downWait = WAIT; upAt = 0; upWait = WAIT;

  constructor(timed = false) { this.timed = timed; this.reset(); }

  get scale() { return STEPS[this.rung]; }

  /** `all`: the picture has another size, so a trial has nothing left to be compared with. */
  reset(all = false) {
    this.paces = []; this.card = []; this.sent = []; this.span = this.streak = this.last = 0;
    if (all) this.trial = null;
  }

  /** A frame took the card `gpu` milliseconds; `sent`: how long the script took to send it. */
  heard(gpu, sent) { if (gpu > 0) { this.card.push(gpu); this.sent.push(sent); } }

  /** Once a frame, with the milliseconds since the one before. True when `scale` has changed. */
  sample(ms) {
    if (!(ms > 0) || ms > 150 || this.held) { this.reset(); return false; }
    this.clock += ms;
    if (this.skip > 0) { this.skip--; return false; }
    this.paces.push(ms); this.span += ms;
    if (this.span < SPAN || this.paces.length < LEAST) return false;
    if (this.timed && this.card.length < ANSWERS) {
      if (++this.silent < 3) { this.clear(); return false; }
      this.timed = false;
    }
    this.silent = 0;
    const now = this.read(); this.clear();
    return this.trial ? this.judge(now) : this.decide(now);
  }

  clear() { this.paces = []; this.card = []; this.sent = []; this.span = 0; }

  /** `says`: -1 the picture should be smaller, 1 there is room for a larger one. */
  read() {
    const pace = steady(this.paces);
    if (!this.timed) return { pace, says: this.paces.filter((v) => v > 21).length >= 0.3 * this.paces.length ? -1 : 0 };
    const gpu = steady(this.card), sent = steady(this.sent), larger = gpu * ((STEPS[this.rung - 1] ?? 1) / this.scale) ** 2;
    // A card that waits for the script counts the wait as its own time: then it takes no longer than the sending.
    if (gpu > 15.5 && gpu > 0.75 * pace && gpu > 1.15 * sent) return { pace, gpu, says: -1 };
    return { pace, gpu, says: larger < Math.max(13.5, 0.65 * pace) || gpu < 1.1 * sent ? 1 : 0 };
  }

  decide(now) {
    this.streak = now.says && now.says === this.last ? this.streak + 1 : 1; this.last = now.says;
    if (now.says < 0 && this.streak >= 2 && this.clock >= this.downAt && this.rung < STEPS.length - 1) {
      // Two steps when one cannot be enough, or did not show: screens hide small gains between two of their beats.
      const far = this.timed ? now.gpu > 24 : this.downWait > WAIT;
      return this.move(Math.min(STEPS.length - 1, this.rung + (far ? 2 : 1)), now);
    }
    if (this.rung && this.clock >= this.upAt && (!this.timed || (now.says > 0 && this.streak >= 3))) return this.move(this.rung - 1, now);
    return false;
  }

  judge(now) {
    const { from, pace, gpu } = this.trial, smaller = this.rung > from, timed = this.timed && gpu;
    const worth = smaller ? (timed ? now.gpu < 0.95 * gpu : now.pace < 0.92 * pace) : timed ? now.says >= 0 : now.pace < Math.max(17.5, 1.06 * pace);
    const later = (wait) => Math.min(LONGEST, wait * 2), { clock } = this;
    this.trial = null;
    if (smaller && worth) { this.upWait = clock - this.raised < SWING ? later(this.upWait) : WAIT; this.upAt = clock + this.upWait; this.downWait = WAIT; }
    if (!smaller && worth) { this.raised = clock; this.upAt = clock + SPAN * 5; }
    if (!smaller && !worth) { this.upWait = later(this.upWait); this.upAt = clock + this.upWait; }
    // Slow all the same, whatever the size.
    if (smaller ? !worth : worth && !this.timed && now.says < 0) { this.downAt = clock + this.downWait; this.downWait = later(this.downWait); }
    if (worth) return false;
    this.move(from); this.trial = null;
    return true;
  }

  move(rung, now) {
    this.trial = { from: this.rung, ...now };
    this.rung = rung; this.changes++; this.reset(); this.skip = SETTLE;
    return true;
  }
}

/** Asks the card now and then how long a picture took, and never waits for the answer. */
export class CardTimer {
  constructor(gl) { this.gl = gl; this.turn = 0; this.renew(); }

  /** Also after a lost context: what belonged to the old one is never answered. */
  renew() { this.ext = this.gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.asked = []; this.query = null; }

  /** Only one such question may be open at a time, and the panel of debug.js asks its own. */
  get taken() { return !!this.gl.getQuery(this.ext.TIME_ELAPSED_EXT, this.gl.CURRENT_QUERY); }

  begin(mark) {
    if (++this.turn % EVERY || this.asked.length >= PENDING) return;
    const q = this.gl.createQuery(); if (!q) return;
    this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q); this.query = { q, mark, since: performance.now() };
  }

  end() {
    if (!this.query) return;
    this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
    this.asked.push({ ...this.query, sent: performance.now() - this.query.since }); this.query = null;
  }

  /** `mark`: answers about pictures begun under another one no longer count. */
  answers(mark, tell) {
    const { gl, ext, asked } = this;
    if (!asked.length || !gl.getQueryParameter(asked[0].q, gl.QUERY_RESULT_AVAILABLE)) return;
    if (gl.getParameter(ext.GPU_DISJOINT_EXT)) { this.drop(); return; }
    do {
      const a = asked.shift(), ms = gl.getQueryParameter(a.q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(a.q);
      if (a.mark === mark) tell(ms, a.sent);
    } while (asked.length && gl.getQueryParameter(asked[0].q, gl.QUERY_RESULT_AVAILABLE));
  }

  drop() { for (const { q } of this.asked.splice(0)) this.gl.deleteQuery(q); }
}

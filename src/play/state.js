// What the player has and has done, kept in this browser. Characters and missions are data (public/); only what changes is here.
const KEY = 'gtarraco.play', FRESH = { cash: 20, bank: 150, bag: {}, stamina: 1, step: {}, done: [] };

export class State {
  constructor() {
    let kept = null;
    if (new URLSearchParams(location.search).get('play') !== 'new') try { kept = JSON.parse(localStorage.getItem(KEY)); } catch { /* private window */ }
    Object.assign(this, structuredClone(FRESH), kept); this.tired = false;
  }

  save() {
    const { cash, bank, bag, stamina, step, done } = this;
    try { localStorage.setItem(KEY, JSON.stringify({ cash, bank, bag, stamina, step, done })); } catch { /* private window */ }
  }

  /** Cash first, else the card. Whole cents, so that sums stay exact. */
  pay(price) {
    const from = this.cash >= price ? 'cash' : this.bank >= price ? 'bank' : null;
    if (from) this[from] = Math.round((this[from] - price) * 100) / 100;
    return from;
  }

  take(item, n = 1) { this.bag[item] = (this.bag[item] || 0) + n; if (this.bag[item] <= 0) delete this.bag[item]; }

  /** Effects of food and the like; bars that do not exist yet are passed over. */
  feel(effects = {}) { for (const [bar, v] of Object.entries(effects)) if (typeof this[bar] === 'number') this[bar] = v === 'full' ? 1 : Math.min(1, Math.max(0, this[bar] + v)); }

  /** May one sprint now? Asked once a frame. Who is spent has to get his breath back first. */
  sprint(want, dt) {
    if (this.stamina <= 0) this.tired = true; else if (this.stamina > 0.2) this.tired = false;
    const goes = want && !this.tired;
    this.stamina = Math.min(1, Math.max(0, this.stamina + (goes ? -dt / 25 : dt / 40)));
    return goes;
  }
}

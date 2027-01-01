// What the player has and has done, kept in this browser. Characters and missions are data (public/); only what changes is here.
// The game that goes on is written down by itself; the slots only when the player asks.
const KEY = 'gtarraco.play', SLOT = 'gtarraco.slot.', REST = 10, HALF = 0.5;
const FRESH = { cash: 20, bank: 150, bag: {}, health: 1, stamina: 1, day: 1, minute: null, step: {}, done: [], active: null, mark: null, at: null, skill: { breath: 0, legs: 0, wheel: 0 }, worked: {}, garage: [], people: [], outfits: ['blue', 'black'], wearing: 'blue' };
const KNOWN = 200, FADES = 6;   // neighbours who remember the player, at most: the latest; days until they have forgotten (guessed)
const LEARN = { breath: 1 / 900, legs: 1 / 25000, wheel: 1 / 50000 };   // for a second of running, a metre by bike, a metre by car
export const SLOTS = [1, 2, 3];

const read = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };   // private window
const write = (key, what) => { try { localStorage.setItem(key, JSON.stringify(what)); return true; } catch { return false; } };
const anew = () => new URLSearchParams(location.search).get('play') === 'new';
const cents = (v) => Math.round(v * 100) / 100;

/** Where the player was last, as a place to start from; null in a new game. */
export function lastPlace() {
  const at = anew() ? null : read(KEY)?.at;
  return at && ['x', 'z', 'yaw'].every((k) => Number.isFinite(at[k])) ? { x: at.x, z: at.z, to: [at.x - Math.sin(at.yaw) * 10, at.z - Math.cos(at.yaw) * 10] } : null;
}

export class State {
  constructor() { const kept = anew() ? null : read(KEY); this.begun = !!kept; this.set(kept); }

  set(kept) { for (const k of Object.keys(FRESH)) this[k] = structuredClone(kept?.[k] ?? FRESH[k]); if (typeof this.wearing === 'string') this.wearing = { top: this.wearing }; this.tired = false; this.unhurt = REST; }
  get kept() { return Object.fromEntries(Object.keys(FRESH).map((k) => [k, this[k]])); }
  save() { return write(KEY, this.kept); }

  /** Is there any copy to load? */
  get slots() { return SLOTS.some((n) => this.slot(n)); }
  slot(n) { return read(SLOT + n); }
  keep(n, street) { return write(SLOT + n, { ...this.kept, street, saved: Date.now() }); }

  /** Cash first, else the card. Whole cents, so that sums stay exact. */
  pay(price) {
    const from = this.cash >= price ? 'cash' : this.bank >= price ? 'bank' : null;
    if (from) this[from] = cents(this[from] - price);
    return from;
  }

  earn(sum) { this.cash = cents(this.cash + sum); }
  /** Takes a fine or a bill, from the bank first; no more than there is. Gives what was paid. */
  charge(sum) { const v = Math.min(sum, cents(this.cash + this.bank)), card = Math.min(v, this.bank); this.bank = cents(this.bank - card); this.cash = cents(this.cash - v + card); return v; }
  /** One gets better at what one does. */
  learn(what, much) { this.skill[what] = Math.min(1, this.skill[what] + much * LEARN[what]); }

  /** From one's pocket to the bank, or back when `sum` is negative; no more than there is. */
  deposit(sum) { const v = sum > 0 ? Math.min(sum, this.cash) : Math.max(sum, -this.bank); this.cash = cents(this.cash - v); this.bank = cents(this.bank + v); }

  /** What the player did to a neighbour (src/street/card.js), how often: { id, struck: 2 }. */
  recall(id) { return this.people.find((p) => p.id === id); }
  /** The same, if he still knows him by sight. */
  knows(id) { const p = this.recall(id); return p && this.day - (p.day ?? this.day) < FADES ? p : null; }
  remember(id, what) {
    const p = this.recall(id) ?? { id }; p[what] = (p[what] ?? 0) + 1; p.day = this.day;
    this.people = [...this.people.filter((q) => q !== p), p].slice(-KNOWN);
  }

  take(item, n = 1) { this.bag[item] = (this.bag[item] || 0) + n; if (this.bag[item] <= 0) delete this.bag[item]; }

  /** Effects of food and the like; bars that do not exist yet are passed over. */
  feel(effects = {}) { for (const [bar, v] of Object.entries(effects)) if (typeof this[bar] === 'number') this[bar] = v === 'full' ? 1 : Math.min(1, Math.max(0, this[bar] + v)); }

  /** May one sprint now? Asked once a frame. Who is spent has to get his breath back first. */
  sprint(want, dt) {
    if (this.stamina <= 0) this.tired = true; else if (this.stamina > 0.2) this.tired = false;
    const goes = want && !this.tired;
    this.stamina = Math.min(1, Math.max(0, this.stamina + (goes ? -dt / (25 * (1 + this.skill.breath)) : dt / 40)));
    return goes;
  }

  /** A blow is felt by many frames: what follows within half a second only counts for what it is worse. Gives what it cost. */
  hurt(harm) {
    const more = Math.max(0, harm - (this.unhurt < 0.5 ? this.blow : 0)); if (!more) return 0;
    this.blow = harm; this.unhurt = 0; this.health = Math.max(0, this.health - more); return more;
  }

  /** Small wounds close by themselves, but only up to half. */
  heal(dt) { this.unhurt += dt; if (this.unhurt > REST && this.health < HALF) this.health = Math.min(HALF, this.health + dt / 60); }
}

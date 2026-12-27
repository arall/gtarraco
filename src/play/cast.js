import { human } from '../street/human.js';

/** Shapes of the mouth for the letters of Catalan; those not named are like n. */
const MOUTH = { a: { open: 0.62 }, e: { open: 0.4, wide: 0.12 }, i: { open: 0.2, wide: 0.22 }, y: { open: 0.2, wide: 0.2 }, o: { open: 0.38, round: 0.45 }, u: { open: 0.14, round: 0.75 }, m: { press: 0.7 }, b: { press: 0.6 }, p: { press: 0.7 }, f: { open: 0.08, press: 0.25 }, v: { open: 0.08, press: 0.3 }, n: { open: 0.16 }, r: { open: 0.2 }, l: { open: 0.22 }, c: { open: 0.2 }, g: { open: 0.2 }, q: { open: 0.18, round: 0.2 } };

/** Somebody with a name: public/characters/<id>.json; `body` is one of public/people/humans/. */
export class Living {
  constructor(sheet, body) { this.sheet = sheet; this.walker = body; this.group = body.group; this.time = 0; }
  static async make(sheet) { return new Living(sheet, await human(sheet.body, { rhythm: sheet.look.rhythm, old: sheet.look.age > 60 ? 0.7 : 0 })); }
  /** `letter`: what is heard now, "" for silence, null when nobody knows. */
  update(dt, says, letter) {
    const t = this.time += dt, w = this.walker, m = letter == null ? (Math.sin(t * 15 + 2 * Math.sin(t * 3.7)) > 0 ? 'aeoi'[Math.floor(t * 4) % 4] : 'n') : letter; w.move(0, dt); w.talk(says);
    w.face(says ? { ...(MOUTH[m] || (m ? MOUTH.n : {})), brows: 0.45 * Math.max(0, Math.sin(t * 1.3)), smile: 0.1 } : { smile: 0.14 }, dt);
  }
}

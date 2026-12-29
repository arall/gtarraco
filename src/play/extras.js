import { Person } from '../street/folk.js';

/** People with a part of their own among those of the street: agents, passengers. They are drawn with the crowd, and move before it does. */
export class Extras {
  constructor(crowd) { this.crowd = crowd; this.spare = []; }
  /** Somebody who looks like this, with the card he has if he is a neighbour; null when there is no more room in the crowd. */
  get(look, card = null) {
    let w = this.spare.pop(); if (w) w.dress(look); else { w = new Person(look); this.crowd.group.add(w.group); }
    if (w.seat < 0) { this.spare.push(w); w.group.visible = false; return null; }
    w.group.visible = true; if (card) this.crowd.apart.add(card.id); return { walker: w, card, fallen: 0 };
  }
  free(one) { if (one.card) this.crowd.apart.delete(one.card.id); this.crowd.falls?.free(one); one.walker.group.visible = false; this.spare.push(one.walker); }
}

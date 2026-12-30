import { Person } from '../street/folk.js';

// Each cut refers to an existing piece of the men's rack in folk.json.
const cut = (as, price, colour, variant = 0, pattern) => ({ as, price, colour, variant, pattern });
export const rack = {
  hat: { bare: cut(null, 0), cap: cut('cap', 12, 0x292b33), fedora: cut('hat', 24, 0xb99c74), flat: cut('flat', 18, 0x60534b) },
  eyes: { none: cut(null, 0), shades: cut('shades', 15), glasses: cut('glasses', 18) },
  top: {
    blue: cut('tee', 0, 0x466b83), black: cut('tee', 0, 0x252529), red: cut('tee', 30, 0xb53c35), green: cut('tee', 25, 0x357052),
    polo: cut('shirt', 22, 0xe3daca), long: cut('long', 24, 0x973c32), knit: cut('long', 32, 0x416851, 1), jacket: cut('jacket', 55, 0x333a50),
    stripes: cut('tee', 16, 0x304976, 0, 'stripes'),
  },
  low: {
    denim: cut('jeans', 0, 0x436184), dark: cut('jeans', 32, 0x253145, 1), wool: cut('trousers', 38, 0x78726c), suit: cut('trousers', 42, 0x272932, 1),
    bermuda: cut('shorts', 0, 0xb99c74), shorts: cut('shorts', 18, 0x555f46, 1), cutoffs: cut('shorts', 21, 0x5c7994, 2),
  },
  shoes: { trainers: cut('shoes', 0, 0xe2ded2), leather: cut('leather', 45, 0x603b28), sport: cut('shoes', 35, 0x292b33, 1) },
};
export const initial = Object.fromEntries(Object.entries(rack).map(([slot, items]) => [slot, Object.keys(items)[0]]));
const body = { sex: 'man', rhythm: 0.5, age: 27, hair: 'short', hairs: 0x38291f, skin: 0xd5a585 };
export const makePlayer = () => new Person(body);
export function dress(player, wearing) {
  if (!player) return;
  const parts = Object.fromEntries(Object.entries(rack).map(([slot, items]) => [slot, items[wearing[slot]] ?? items[initial[slot]]]));
  // Hats share the crowd's bag dye, which otherwise defaults to the shoe colour.
  player.dress({ ...body, tops: parts.top.colour, lows: parts.low.colour, shoes: parts.shoes.colour, bags: parts.hat.colour, pattern: parts.top.pattern });
  player.equip(parts);
}

/** The signs of the screen and of the map, drawn for the game: outlines in a square of 24. */
const SIGNS = {
  heart: 'M12 20C5 15 3 11.500 3 8.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500C21 11.500 19 15 12 20Z', bolt: 'M13.500 2 5 13.500h6L10 22l9-12h-6.500Z', star: 'M12 2l3 6.600 7.200.8-5.400 4.900 1.500 7.100L12 17.800l-6.300 3.600 1.500-7.100L1.800 9.400 9 8.600Z',
  wallet: 'M3 7h16v12H3ZM3 7l12-3v3M14 11.500h7v3.500h-7Z', card: 'M2.500 5.500h19v13h-19ZM2.500 10h19M6 15h4', pin: 'M12 21.500C7 15.500 5 12.500 5 9.500a7 7 0 0 1 14 0c0 3-2 6-7 12ZM12 7v5M9.500 9.500h5',
  supermarket: 'M2 4h3l2.500 11h11L21 7H6M9 19.500v.5M17 19.500v.5', corner_shop: 'M4 10v10h16V10M3 10l2-6h14l2 6ZM10 20v-6h4v6', bakery: 'M3 13c0-5 4-7 9-7s9 2 9 7c0 3-2 4-4 4H7c-2 0-4-1-4-4ZM8 8l2 4M12 7l2 4M16 8l2 4', arms: 'M12 4a8 8 0 1 0 .01 0ZM12 1v6M12 17v6M1 12h6M17 12h6',
  pharmacy: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z', hospital: 'M6 4v16M18 4v16M6 12h12', police: 'M12 2.500 20 5v7c0 5-3.500 8-8 9.500C7.500 20 4 17 4 12V5Z', bank: 'M3 9l9-6 9 6ZM5 12v6M10 12v6M14 12v6M19 12v6M3 21h18', cash_machine: 'M2.500 5.500h19v13h-19ZM2.500 10h19M6 15h4',
  food: 'M7 2v20M4 2v5c0 4 6 4 6 0V2M17 22V2c-3 2-4 6-4 11h4', bar: 'M4 8h13v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5ZM17 10h2a2.500 2.500 0 0 1 0 5h-2M8 2v3M12 2v3', garage: 'M14 7a5 5 0 0 1 6.500-4.500L17 6l1 1 3.500-3.500A5 5 0 0 1 15 10L6 21l-3-3Z', home: 'M3 11l9-8 9 8M5.500 9.500V21h13V9.500M10 21v-6h4v6',
  delivery: 'M6 12.500a4 4 0 1 0 .01 0ZM18 12.500a4 4 0 1 0 .01 0ZM6 16.500l4-8h5l3 8M10 8.500l3 8H6M8 6h3', taxi: 'M3 17v-5l2.500-5h13L21 12v5ZM3 12h18M9 7V4h6v3M6 17v3M18 17v3', ambulance: 'M2 6h12v12H2ZM14 10h4l4 4v4h-8M8 9v6M5 12h6M6 18v2M18 18v2',
  missions: 'M5 3v18M5 4h13l-3 4 3 4H5', bag: 'M5 8h14l1 13H4ZM9 8V6a3 3 0 0 1 6 0v2', saves: 'M4 4h13l3 3v13H4ZM8 4v5h7V4M8 20v-6h8v6',
  phone: 'M6 3h4l2 5-2.500 2a12 12 0 0 0 5 5l2-2.500 5 2v4c0 1.500-1 2.500-2.500 2.500C10 20.500 3.500 14 3.500 5.500 3.500 4 4.500 3 6 3Z', person: 'M12 3a4 4 0 1 0 .01 0ZM4 21c0-5 3-8 8-8s8 3 8 8Z', bike: 'M6 12.500a4 4 0 1 0 .01 0ZM18 12.500a4 4 0 1 0 .01 0ZM6 16.500l4-7h6l2 7M10 9.500l3 7H6M8 7.500h3M16 9.500 15 6h3',
  eye: 'M1.500 12C5 6.500 8.500 5 12 5s7 1.500 10.500 7C19 17.500 15.500 19 12 19s-7-1.500-10.500-7ZM12 9a3 3 0 1 0 .01 0Z',
};
const FULL = ['heart', 'bolt', 'star'], shapes = {};

export function sign(name) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  e.setAttribute('viewBox', '0 0 24 24'); e.setAttribute('aria-hidden', 'true'); e.setAttribute('class', FULL.includes(name) ? 'sign full' : 'sign'); p.setAttribute('d', SIGNS[name]); e.append(p); return e;
}

/** On the map: a dark disc of radius `r` with the sign in it. */
export function stamp(c, name, u, v, r) {
  c.save(); c.translate(u, v); c.beginPath(); c.arc(0, 0, r, 0, 7); c.fillStyle = '#14191dea'; c.fill(); c.strokeStyle = '#ffffffd0'; c.lineWidth = 1; c.stroke();
  const k = r * 1.25 / 24; c.scale(k, k); c.translate(-12, -12); c.lineWidth = 2.6; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = '#fff'; c.stroke(shapes[name] ??= new Path2D(SIGNS[name])); c.restore();
}

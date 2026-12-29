import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Who comes after one, by stars: first the Guàrdia Urbana, then the Mossos d'Esquadra, then their public order unit (ARRO), then their special unit (GEI).
 * `cars` with how many there are of each, `crew` in one, `pace` metres a second added to a run. That they come in this order is a rule of the game.
 */
const GUT = '#141a2c', MOSSOS = '#161d33', ARRO = '#11141e', GEI = '#15171b';
const dress = (tops, lows, pattern, more) => ({ low: 'trousers', bag: '', top: 'shirt', pattern, tops, lows, shoes: '#0c0d0f', bags: tops, second: '#ffffff', pace: 1.4, ...more });
export const FORCES = {
  // What agents wear since 2023 (tarragona.cat): midnight blue, yellow shoulders, a cap with a chequered band, or none
  gut: { cars: [['gut_kuga', 5], ['gut_corolla', 2]], year: 2023, colour: 0xffffff, crew: 2, pace: 0, men: 0.75, look: dress(GUT, '#121726', 'police') },   // five and two were bought in 2023 and 2025
  // Since February 2023 (govern.cat, press note 479322): dark blue, a red yoke with white, a cap like that of baseball
  mossos: { cars: [['mossos_ateca', 1]], year: 2020, colour: 0xffffff, crew: 2, pace: 0.1, men: 0.75, look: dress(MOSSOS, '#141a2c', 'mossos') },
  arro: { cars: [['arro_sprinter', 1]], year: 2021, colour: 0xffffff, crew: 4, pace: 0, men: 0.9, helmet: 'riot', look: dress(ARRO, '#10131b', 'arro', { top: 'long' }) },
  // Guessed: nothing published was found about their cars and dress
  gei: { cars: [['gei_suv', 1]], year: 2022, colour: 0x14171c, crew: 3, pace: 0.5, men: 1, helmet: 'plain', look: dress(GEI, '#14161a', 'gei', { top: 'long' }) },
};
/** Which cars are after one at so many stars; the first that is missing comes next. */
export const COME = [[], ['gut'], ['mossos', 'gut'], ['mossos', 'mossos', 'gut'], ['arro', 'mossos', 'mossos'], ['gei', 'arro', 'gei', 'mossos']];

const SKINS = ['#e0b594', '#d3a07d', '#c08a66'], HAIRS = ['#2e2018', '#17120f', '#5a3d26'];
export function agent(force, dice) {
  const { look, men, helmet } = FORCES[force], one = (l) => l[Math.floor(dice() * l.length)], man = dice() < men;
  return { ...look, helmet, sex: man ? 'man' : 'woman', age: 26 + dice() * 26, hair: helmet ? 'bald' : man ? (dice() < 0.7 ? 'cap' : 'short') : 'tail', skin: one(SKINS), hairs: one(HAIRS), scale: (man ? 1.77 : 1.66) / 1.75 + (dice() - 0.5) * 0.06, wide: (helmet ? 1.06 : 1) + dice() * 0.05, rhythm: dice() };
}

/** Helmets, on the heads of those who wear one: the shell of all in one draw, the visors in another. */
export class Helmets {
  constructor(scene, most = 12) {
    const shell = new THREE.SphereGeometry(1, 20, 12, 0, 2 * Math.PI, 0, Math.PI * 0.56).scale(0.128, 0.14, 0.15), rim = new THREE.TorusGeometry(1, 0.07, 6, 24).rotateX(Math.PI / 2).scale(0.127, 0.14, 0.149).translate(0, -0.026, 0), neck = new THREE.SphereGeometry(1, 14, 8, Math.PI * 1.1, Math.PI * 0.8, Math.PI * 0.45, Math.PI * 0.22).scale(0.125, 0.15, 0.145);
    const visor = new THREE.SphereGeometry(1, 18, 8, Math.PI * 0.12, Math.PI * 0.76, Math.PI * 0.42, Math.PI * 0.32).scale(0.142, 0.165, 0.172);
    const make = (g, m) => { const o = new THREE.InstancedMesh(g, m, most); o.count = 0; o.visible = o.frustumCulled = false; scene.add(o); return o; };
    this.shell = make(mergeGeometries([shell, rim, neck]), new THREE.MeshStandardMaterial({ color: 0x0b0d12, roughness: 0.32, side: THREE.DoubleSide })); this.shell.castShadow = true;
    this.visor = make(visor, new THREE.MeshStandardMaterial({ color: 0xaebccb, roughness: 0.08, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }));
    this.most = most; this.at = new THREE.Matrix4(); this.up = new THREE.Matrix4().makeTranslation(0, 0.066, 0.014);
  }
  /** `people`: { bones, look }, after they have moved. */
  draw(people) {
    this.shell.count = this.visor.count = 0;
    for (const { bones, look } of people) {
      if (!look.helmet || this.shell.count >= this.most) continue;
      this.at.multiplyMatrices(bones.head.matrixWorld, this.up); this.shell.setMatrixAt(this.shell.count++, this.at); if (look.helmet === 'riot') this.visor.setMatrixAt(this.visor.count++, this.at);
    }
    for (const m of [this.shell, this.visor]) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }
  }
}

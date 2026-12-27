import start from 'jolt-physics/wasm';
import file from 'jolt-physics/jolt-physics.wasm.wasm?url';
import { Driving } from './driving.js';

/** Some 900 kB on the way: asked for only when somebody may take a car. */
export const loadDriving = async (town) => new Driving(await start({ locateFile: () => file }), town);

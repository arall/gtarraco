import { crown, portalOf, wings } from './cathedral_front.js';
import { cloister, east, nave, south } from './cathedral_body.js';
import { orchard, palace, paulRange, plaRange } from './cathedral_close.js';

/** The parts of the cathedral that need nothing of the ground, so that a worker can make them (cathedral_worker.js). */
export const MAKERS = { crown, portal: portalOf, wings, nave, east, south, cloister, palace, pla: plaRange, paul: paulRange, orchard };

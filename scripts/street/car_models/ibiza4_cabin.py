"""NOT the cabin of the Ibiza, which is step 5: only a dark floor, a lining and a ring for the steering wheel, so that the scripts run and nobody looks through the car. To be replaced."""
import numpy as np

import ibiza4 as c
from parts import circle, sheet, sweep, turn


def build(add, two, aside, over, badge, region, IN, patch):
    ss = np.linspace(.44, 2.24, 14)
    add('carpet', two(sheet(np.array([[(-(w := aside(s, .36) - .035), .345, s), (0, .36, s), (w, .345, s)] for s in ss]))), False, 'floor')
    add('carpet', two(sheet(np.array([[(x, y, s) for x in (-.78, 0, .78)] for s, y in ((.62, .34), (.47, .43), (.42, .60), (.46, .84))]))), False, 'floor')
    add('carpet', two(sheet(np.array([[(x, y, s) for x in (-.50, 0, .50)] for s, y in ((2.0, .34), (2.2, .40), (2.45, .55), (2.95, .56))]))), False, 'floor')
    for name in ('body', 'trim'):
        p, t, _ = region[name]
        m = p[t].mean(1)
        seen = (m[:, 2] > .36) & (m[:, 2] < 3.00) & (m[:, 1] > .32) & ((m[:, 1] > .93) | (m[:, 0] > .5)) & ~((m[:, 2] < .75) & (m[:, 1] > .9) & (m[:, 0] < .60) & (m[:, 1] < 1.1)) & ~((m[:, 2] > 2.8) & (m[:, 0] < .6))
        q, w, _ = patch(p + IN[name] * (.034 if name == 'body' else .020), t[seen])
        add('lining', (q, w[:, ::-1]), name='lining')
    (x, y, s), lean = c.STEERING
    a = np.linspace(0, 2 * np.pi, 41)
    ring = sweep(np.column_stack([.17 * np.cos(a), .17 * np.sin(a), 0 * a]), circle(.014, 8), up=(0, 0, 1))
    add('leather', two(turn(ring, rx=-lean, at=(x, y, s))), False, 'steering wheel')

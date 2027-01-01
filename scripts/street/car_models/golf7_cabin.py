"""Golf VII before facelift. GTD photo for fascia proportions only; depth,
ordinary three-spoke wheel, seats, doors and everything aft are estimates.
Coordinates in metres from the front axle, positive s towards the hatch.
"""
import numpy as np

import golf7 as c
from parts import box, circle, pad, sheet, sweep, turn


def build(add, two, aside, over, badge, region, IN, patch):
    centre, tilt = c.STEERING
    mid = centre[0]

    def cushion(name, tone, at, size, rx=0, both=False, e=.32):
        add(tone, turn(pad(size, e, 12, 7), rx=rx, at=at), both, name)

    def grid(name, tone, rows, both=False, wrap=False):
        add(tone, two(sheet(np.asarray(rows, float), wrap)), both, name)

    def inside(p, gap=.018):
        p = np.array(p, float)
        flat = p.reshape(-1, 3)
        for _ in range(3):
            d = c.body(*flat.T) + gap
            move = d > 0
            if not move.any():
                break
            flat[move] -= c.normal(flat[move]) * d[move, None]
        return p

    # Sloping face. The outer shoulders turn away towards the A posts.
    def face(x, y):
        return .664 + .32 * (.91-y) - .12 * np.maximum(abs(x)-.50, 0)

    rows = []
    for x in np.linspace(-.765, .765, 31):
        h = .998 - .052 * (x/.765)**4
        profile = [(.83, .26), (.96, .34), (h+.012, .48), (h+.009, .59)]
        profile += [(y, face(x, y)) for y in (h, .925, .80, .69)]
        profile += [(.65, .70), (.63, .46), (.83, .26)]
        rows.append([(x, y, s) for y, s in profile])
    dash = inside(rows)
    grid('dashboard', 'dash light', dash[:, :5])
    grid('dashboard', 'dash', dash[:, 4:])
    for edge in (dash[0], dash[-1]):
        grid('column', 'dash', np.stack([edge, np.tile(edge.mean(0), (len(edge), 1))], 1))

    # Small, flat controls are painted onto the dash by drawn.py.
    def plate(tone, x, y, w, h, z, name='glove box', radius=0):
        if radius:
            a = np.linspace(0, 2*np.pi, 20, endpoint=False)
            xy = np.column_stack([np.cos(a), np.sin(a)]) * radius
        else:
            xy = np.asarray(box(w, h))
        u, v = (xy + [x, y]).T
        p = np.column_stack([u, v, face(u, v)+z])
        t = np.array([[0, i, i+1] for i in range(1, len(p)-1)])
        add(tone, two((p, t)), False, name)

    # Twin vents (182 x 35 pixels), centred hazard switch, screen (112 x 75)
    # and three climate knobs at roughly 44 pixel intervals in the 480px view.
    plate('gloss', 0, .838, .294, .296, .002)
    for x, w, y in ((0, .266, .948), (-.641, .123, .909), (.641, .123, .909)):
        plate('light', x, y, w, .056, .003)
        plate('hole', x, y, w-.006, .050, .004)
        for dy in (-.014, -.005, .005, .014):
            plate('button', x, y+dy, w-.011, .003, .005)
        for dx in ((-.072, .072) if not x else (0,)):
            plate('steel', x+dx, y, .026, .004, .006)
    plate('button', 0, .948, .038, .05, .007)
    hazard = np.array([[-.009, .938], [.009, .938], [0, .953]])
    add('red glow', two((np.column_stack([hazard, face(*hazard.T)+.009]), np.array([[0, 1, 2]]))), False, 'glove box')
    plate('steel', 0, .844, .252, .127, .004)
    plate('black', 0, .844, .247, .123, .005)
    plate('screen', 0, .844, .167, .108, .006)
    for sign in (-1, 1):
        for y in (.891, .873, .855, .837):
            plate('button', sign*.104, y, .032, .016, .007)
            plate('white', sign*.104, y, .012, .002, .008)
    for x in np.linspace(-.09, .09, 7):
        plate('button', x, .764, .028, .016, .005)
        plate('light', x, .764, .009, .002, .006)
    for y, r, xs in ((.803, .014, (-.104, .104)), (.723, .023, (-.068, 0, .068)), (.787, .029, (-.64,))):
        for x in xs:
            add('steel', turn(sweep([(0, 0, 0), (0, 0, .015)], circle(r, 14)), rx=-.31,
                              at=(x, y, face(x, y)+.003)), False, 'knob')
            cushion('knob', 'dash', (x, y+.005, face(x, y)+.019), (1.82*r, 1.82*r, .009), -.31, e=.85)
    plate('steel', .36, .881, .424, .007, .003)
    plate('hole', .389, .795, .448, .003, .003)
    plate('button', .38, .772, .113, .025, .004)

    # Two recessed bowls beneath a single curved hood.
    hood = []
    for u in np.linspace(-1, 1, 19):
        h = .942 + .107*np.sqrt(max(0, 1-u**4))
        hood.append([(mid+.179*u, y, s) for y, s in ((.985, .46), (h, .572), (h, .70), (h-.009, .706), (h-.019, .639))])
    grid('column', 'dash', inside(hood))
    plate('black', mid, .949, .33, .167, .008, 'dials')
    plate('screen', mid, .947, .047, .084, .010, 'dials')
    for sign in (-1, 1):
        x = mid + sign*.093
        y = .946
        rim = np.array(circle(1, 24))
        rows = []
        for r, z in ((.064, .009), (.063, .033), (.06, .033), (.054, .011)):
            u, v = (rim*r + [x, y]).T
            rows.append(np.column_stack([u, v, face(u, v)+z]))
        grid('column', 'steel', rows[:3], wrap=True)
        grid('column', 'dash', rows[2:], wrap=True)
        plate('dials', x, y, 0, 0, .012, 'dials', .055)
        for i, a in enumerate(np.linspace(-2.32, 2.32, 25)):
            d = np.array([np.sin(a), np.cos(a)])
            u, v = d*.047 + [x, y]
            plate('white', u, v, .003, .003, .013, 'dials', .0025 if i%2 == 0 else .0012)
        add('red glow', sweep([(x, y, face(x, y)+.016), (x-.034, y-.029, face(x-.034, y-.029)+.016)],
                              box(.003, .002), up=(0, 0, 1)), False, 'needle')
        plate('button', x, y, 0, 0, .019, 'needle', .007)

    def wheel(part):
        return turn(part, rx=-tilt, at=centre)

    def spoke(tone, path, width, height):
        add(tone, wheel(sweep(path, box(width, height), up=(0, 0, 1))), False, 'steering wheel')

    ring = [[((.169+r)*np.cos(a), (.169+r)*np.sin(a), z) for r, z in circle(.017, 8)]
            for a in np.linspace(0, 2*np.pi, 41)]
    add('leather', wheel(two(sheet(np.array(ring), True))), False, 'steering wheel')
    for sign in (-1, 1):
        spoke('dash', [(sign*.054, 0, 0), (sign*.162, .016, 0)], .050, .026)
        spoke('steel', [(sign*.062, -.020, .014), (sign*.15, -.007, .014)], .006, .003)
        spoke('button', [(sign*.09, .009, .014), (sign*.137, .015, .014)], .025, .005)
        spoke('steel', [(sign*.044, -.051, 0), (sign*.016, -.16, 0)], .017, .018)
        add('dash', wheel(turn(pad((.137, .023, .025), .3, 10, 5), at=(sign*.132, .015, -.075))), False, 'stalk')
    add('dash', wheel(sweep([(0, 0, -.036), (0, 0, .022)], circle(.079, 28))), False, 'steering wheel')
    add('black', wheel(sweep([(0, 0, .022), (0, 0, .025)], circle(.034, 24))), False, 'steering wheel')
    badge(lambda q: wheel((q+[0, 0, .026], None))[0], .45, frame=False, tone='steel', name='steering wheel')
    add('dash', wheel(sweep([(0, 0, -.235), (0, 0, -.029)], circle(.068, 14))), False, 'column')

    # Console, gaiter, selector, electronic parking brake and padded armrest.
    grid('tunnel', 'dash', [[(x, y, s) for x, y in ((-.14, .31), (-.116, h-.01), (-.105, h), (.105, h), (.116, h-.01), (.14, .31))]
                            for s, h in ((.57, .685), (.744, .692), (.865, .548), (1.22, .525), (1.63, .51), (1.65, .34))])
    grid('console', 'gloss', [[(x, y, s) for x in (-.102, .102)] for s, y in ((.747, .692), (.87, .55), (1.19, .53))])
    grid('gaiter', 'leather', [[(x, y, .962+z) for x, z in circle(r, 14)] for r, y in ((.076, .538), (.051, .568), (.017, .62))], wrap=True)
    cushion('lever', 'steel', (0, .624, .962), (.036, .035, .036))
    cushion('lever', 'leather', (0, .665, .962), (.061, .078, .066), e=.68)
    cushion('lever', 'steel', (0, .701, .962), (.039, .007, .042), e=.8)
    cushion('hand brake', 'button', (-.055, .54, 1.104), (.043, .024, .06))
    cushion('arm rest', 'dash', (0, .576, 1.45), (.205, .158, .34))
    for x in (-.47, -.35, -.222):
        cushion('pedal', 'dash light', (x, .448, .515), (.062, .095, .021), .4)
    grid('floor', 'lining', inside([[(x, y, s) for x in (-.82, -.52, 0, .52, .82)]
                                    for s, y in ((.39, .78), (.40, .48), (.61, .316), (1.9, .316), (2.11, .44), (2.42, .71), (3.09, .72))]))

    # Front seats, raised bolsters, rear bench and five adjustable restraints.
    cushion('seat', 'dash', (.37, .405, 1.23), (.426, .187, .455), both=True)
    cushion('seat', 'cloth', (.37, .523, 1.21), (.485, .145, .506), .09, True)
    cushion('seat', 'cloth', (.37, .815, 1.49), (.46, .6, .156), .24, True)
    for x in (.18, .56):
        cushion('seat', 'lining', (x, .834, 1.427), (.112, .493, .167), .24, True, .61)
        cushion('seat', 'lining', (x, .569, 1.215), (.109, .118, .455), .09, True, .63)
    cushion('rear seat', 'cloth', (0, .555, 2.09), (1.39, .178, .476), .09)
    cushion('rear seat', 'cloth', (0, .824, 2.364), (1.38, .49, .177), .26)
    for x, y, s, name in ((.37, 1.21, 1.556, 'head rest'), (.452, 1.141, 2.43, 'rear head rest'), (0, 1.109, 2.43, 'rear head rest')):
        cushion(name, 'cloth', (x, y, s), (.236, .179, .132), .10, bool(x), .46)
        for dx in (-.063, .063):
            add('steel', sweep([(x+dx, y-.164, s), (x+dx, y-.064, s)], circle(.006, 6), up=(0, 0, 1)), bool(x), name)
    grid('shelf', 'lining', inside([[(x, .968, s) for x in (-.72, 0, .72)] for s in (2.43, 2.83, 3.16)]))

    # Follow the opaque skin only, preserving window cutouts and door joints.
    for key in ('body', 'trim', 'gap'):
        if key not in region:
            continue
        p, t = region[key][:2]
        x, y, s = p[t].mean(1).T
        keep = (s>.32) & (s<3.21) & ((y>.93) | ((x>.55) & (y>.32)))
        keep &= ~((y<.91) & (s>.46) & (s<2.1))
        if keep.any():
            q, triangles = patch(p, t[keep, ::-1])[:2]
            add('roof lining' if key != 'gap' else 'button', (inside(q, .024), triangles), True, 'lining')

    for a, b in ((.446, 1.554), (1.565, 2.48)):
        rows = []
        for s in np.linspace(a, b, 21):
            top = .932+.047*(s-.41)
            foot = .316 + max(0, s-2.09)*1.15
            arm = .696+.026*(s-a)
            profile = [(top, .018), (top-.01, .059), (top-.099, .064), (top-.108, .067),
                       (arm+.021, .072), (arm, .14), (arm-.054, .14), (arm-.082, .077), (.466, .073), (.324, .065)]
            rows.append([(c.half(s, max(y, foot))-d, max(y, foot), s) for y, d in profile])
        panels = inside(rows)
        for i, j, tone in ((0, 2, 'dash'), (2, 3, 'steel dark'), (3, 6, 'cloth'), (6, 9, 'button')):
            grid('door card', tone, panels[:, i:j+1], True)
        for edge in (panels[0], panels[-1]):
            grid('door card', 'dash', [edge, inside(edge+[.1, 0, 0])], True)
        s = a+.32
        y = .932+.047*(s-.41)-.071
        x = c.half(s, y)-.075
        cushion('door pull', 'hole', (x, y, s), (.024, .056, .183), both=True)
        cushion('door pull', 'steel', (x-.014, y+.004, s), (.016, .018, .123), -.09, True)
        cushion('door switch', 'black', (.769, .711, s+.151), (.049, .015, .113), both=True)
        cushion('speaker', 'dash', (.806, .479, a+.171), (.029, .159, .167), both=True, e=.87)
    grid('belt', 'lining', inside([[(x, y, s+ds) for ds in (-.023, .023)] for x, y, s in ((.685, 1.24, 1.656), (.736, .91, 1.612), (.712, .367, 1.609))], .036), True)
    cushion('inside mirror', 'dash', (0, 1.217, .944), (.238, .074, .046))
    cushion('inside mirror', 'steel', (0, 1.217, .967), (.215, .057, .008))
    cushion('inside mirror', 'dash', (0, 1.26, .91), (.038, .105, .046), -.49)
    cushion('sun visor', 'roof lining', (.349, 1.304, 1.115), (.432, .031, .152), -.21, True)
    cushion('roof console', 'button', (0, 1.342, 1.124), (.167, .051, .215), -.18)

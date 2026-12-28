"""Caputxins west of Prim. Panoramas 187, 189, 259 and 254 and the ortho
show the north walk, theatre wall and unmarked asphalt. Estimate the south
kerb behind cars and the lip at the plank door. Run 1832 at 1437664707.61
shows flush asphalt at the barred opening. The old ground
still carries its own centre line beyond the western limit.
"""
from ground_plan import LineString, Plan, Polygon, Street


def build():
    street = Street((-391, 370), (-378.3, 372.7))
    # West of the x=-398 grid line the terrain slopes into the theatre.
    # Stop on that line rather than carrying the kerb down the bank.
    def cut(t):
        return street.at((-7 - street.n[0] * t) / street.d[0], t)

    # 1437664706.88: the concrete runs down to asphalt at the downpipe.
    # Keep the short diagonal return under the lip of the stone wall.
    tip = street.at(-2.2, -3.77)
    door = street.at(11.94, -3.94)
    north = [cut(-4.85), street.at(-2.55, -4.85), tip,
             street.at(-1.4, -3.73), door, (-374.063, 369.473)]
    south = [cut(2.75),
             street.at(-4, 2.88), street.at(0, 2.94), (-375.608, 376.230)]
    outline = Polygon([cut(-5.95), street.at(-4, -5.6),
                       (-373.795, 368.299), (-375.916, 377.576),
                       street.at(0, 3.93), cut(3.85)])
    road = Polygon(north + south[::-1])
    plan = Plan(outline)
    plan.lay('concrete', outline, .14, street)
    plan.lay('road', road.intersection(outline), 0, street)
    # Only the longitudinal edges carry stone. Rounding the cut can leave
    # narrow slivers across the carriageway if inferred from the walk rings.
    for edge in (north[2:], south):
        plan.game_kerb('lime', LineString(edge), outline.difference(road), .14, .25)
    # Run 1832: plank door centred at
    # x=16.255 on c3130112CF5533A_0 in eye 259. Rise back to the sills.
    dips = [[*tip, *(-street.n), .38, 1.22, .015],
            [*door, *(-street.n), .65, .78, .035]]
    # Prim clears across the shared edge. Only the west end fades.
    ends = [[-398, 367.5, 1, 0, 7]]
    plan.write('public/city/ground/caputxins_prim.json', street, ends,
               dips=dips, fine=.35,
               note='South kerb behind parked vehicles, taper at the downpipe and plank door ramp estimated. '
                    'No centre line visible in run 1832 or the ortho. The old line resumes west '
                    'of the survey where the terrain falls towards the theatre.')


if __name__ == '__main__':
    build()

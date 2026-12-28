"""Narrow pavement at c3032917CF5523B_2. Width and tile size estimated
from the shop photograph. Keep the existing grade at the recessed doors.
"""
from ground_plan import Plan, Street


def build():
    wall = Street((-555.28, 118.31), (-541.98, 125.48))
    strip = wall.rect(0, -.06, wall.len, 1.05)
    plan = Plan(strip)
    plan.lay('panot', strip, .012, wall)
    plan.lay('band', wall.rect(0, .9, wall.len, 1.05), .012, wall)
    plan.write('public/city/ground/hello_nails.json', wall, [], sunk=0)


if __name__ == '__main__':
    build()

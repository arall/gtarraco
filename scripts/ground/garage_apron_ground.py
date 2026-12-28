"""Flush asphalt at c2930451CF5523B_6. The side transitions are estimated."""
from ground_plan import Plan, Street


def build():
    wall = Street((-581.68, 273.99), (-572.37, 279.01))
    apron = wall.poly([(.87, -.18), (4.78, -.18), (5.58, 3.6), (1.4, 3.6)])
    plan = Plan(apron)
    plan.lay('road', apron, .01, wall)
    plan.write('public/city/ground/garage_apron.json', wall, [], sunk=0)


if __name__ == '__main__':
    build()

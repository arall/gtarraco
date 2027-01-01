"""Which car the shared scripts work on. leon_car.py writes its name into CAR.npz, `@car`; lighten.py, through.py and bake.py read it there, so no car can get the measures of another.

What the module of a car has to give (leon.py is the example), lengths in metres, s from the front axle to the rear, y up from the road:
GAME           its name in public/cars/catalogue.json
L, WIDTH, H    the published size; BASE, TYRE, ARCH, RIM: wheelbase, radius of tyre, arch and rim; FRONT_END: s of the nose by the published length
plain, body    the solid, f(x, y, s) < 0 within, without and with what is pressed into it; normal(points); half(s, y): half its width
build(cell)    its skin, cut into panels: a Skin of shell.py
CURVES, SHAPE  the names of the curves and the numbers that fit.py may bend; nose, tail: s of the two ends by height
JOINTS         { joint: [[s, y, x], ...] } of the doors, from joints.py; A is the front edge of the driver's door, B its rear edge
SHEET, WHOLE   outline (s, y) of the driver's door as far as its window, and with the frame of the window
DOOR_FOOT      heights at which the front and the rear edge of that door end below
STEERING       ([x, y, s], lean) of the steering wheel; PLATES: heights of the front and the rear number plate
CARDS          what differs from the cards of drawn.py: { card: { key: value } }
ERRORS         may be left out: what differs from the millimetres of lighten.py, { level: { part: mm } }; `skin` in `light` and `far` as small as the budget lets it
PICTURED       may be left out: parts that the driven car has in its picture, not in its mesh, besides those of lighten.py
VIEWS          { photo: (file in local/cars/<name>/, [left, top, right, bottom]) } that make.py draws the car beside
"""
import importlib


def car(name):
    return importlib.import_module(name)


def of(D):
    """The car of an open .npz."""
    return car(str(D['@car']))

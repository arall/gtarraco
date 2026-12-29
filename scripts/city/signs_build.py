"""Makes public/city/signs.json from the traffic signs that were found and read by eye; src/city/stands.js builds them.

usage: signs_build.py      after signs_find.py, signals_place.py and signs_views.py
Writes [kind, x, z, turn, sheet, middle over the pavement, width, height] ...: kind `post` brings its own post, `hung` hangs on what stands there already.
Sheets are those of src/city/sheets.js without `sign_`. Places and heights were worked out from three panoramas or more; kinds were read off the sheets of signs_views.py.
Where they look was read there too and is 10 to 20 degrees sure. Small print on the plates is not that of the real ones where it could not be read.
The signs on the lamps of the Rambla Nova are in scripts/ground/promenade_things.py; what is there is not repeated here.
Moved out of the piers of the game, which stand a little before the real ones: (-222.52, 16.96) by 0.3 m, (-198.13, -20.72) by 1.2 m, (-204.23, -11.93) by 0.75 m, (-192.19, -16.81) by 0.45 m.
`t_...` are plates with words under a disc. Two that hung in the shade or behind flowers were not read and are left out.
Left out: the board of a car park on an arm at (-75.98, -82.33), guide boards, notices of works, and signs seen only from behind: (-288.6, 136.35) the lower one, (-162.93, 105.72), (-151.51, 212.82).
"""
import json
import math

from shapely.geometry import LineString, Point, Polygon
from shapely.ops import nearest_points
from shapely.strtree import STRtree

OUT = 'public/city/signs.json'
# the four ways of the streets beside the Rambla Nova: where a front looks, in degrees, 0 = +z, 90 = +x
A, B, C, D = -33.6, 56.4, 146.4, -123.6
SIZE = {'p_load': (.62, .86), 'p_motos_online': (.62, .86), 'p_permit': (.62, .86), 'p_market': (.62, .86), 'p_reserved': (.62, .86), 'kiss': (.52, .74), 'meter': (.36, .52), 'school': (.6, .9), 'hump': (.56, .92),
        'residential': (.84, .56), 'tow': (.62, .86), 'walk': (.6, .6), 'give': (.7, .62),
        'p_bus': (.62, .86), 'p_cambra': (.62, .86), 'p_saavedra': (.56, .92), 'p_hours': (.56, .9), 'school_speed': (.6, 1.15), 'zone10': (.56, .92), 'taxi': (.72, .66), 'motos': (.62, .5),
        'twoway': (.7, .62), 'warnwalk': (.7, .62), 'warnhump': (.7, .62)}
# x, z, then for each board: sheet, where it looks, its middle over the pavement
SIGNS = [
    # Claret: Codelearn corner from four panoramas, Rivisa from three. Heights and bearings estimated.
    (-580.49, -354.86, ('stop', C, 2.62)),
    (-576.38, -354.72, ('walk', C, 3.03), ('noleft', C, 2.41)),
    (-572.39, -341.47, ('closed', A, 2.53)),
    (-151.53, 212.79, ('deadend', -170, 2.45)),
    # Fortuny / Cardenal Cervantes: octagon and road marking; upper disc unseen from the front.
    (-360.17, 235.88, ('stop', -121, 2.26)),
    (-288.02, 21.27, ('p_load', C, 2.88)), (-291.96, 128.26, ('residential', B, 2.5)), (-281.21, 128.52, ('noleft', B, 3.03), ('stop', B, 2.4), ('closed', D, 3.03)),
    (-288.6, 136.35, ('closed', C, 3.63)), (-289.37, 140.25, ('nopark_load', D, 2.68)), (-223.58, -52.61, ('meter', B, 2.74), ('meter', D, 2.74)),
    (-222.52, 16.96, ('kiss', B, 2.27)), (-259.86, 39.7, ('p_motos', C, 2.61)), (-254.35, 43.4, ('walk', D, 2.58)), (-248.21, 47.52, ('closed', B, 2.7)),
    (-241.63, 60.97, ('closed', C, 3.27), ('give', A, 3.27), ('walk', A, 2.64)), (-244.72, 65.54, ('p_bike', D, 2.51)), (-222.6, 176.99, ('nopark_wheel', B, 2.39)),
    (-236.27, 195.98, ('nopark_load', B, 2.23)), (-243.69, 223.57, ('ahead', C, 2.79)), (-192.28, -32.71, ('hump', 15, 2.66)), (-200.6, -28.24, ('school', B, 2.35)),
    (-184.51, -27.68, ('p_motos_online', A, 2.38)), (-182.99, -26.16, ('noleft', 20, 2.52)), (-196.61, -25.39, ('closed', 115, 3.02), ('p_motos_online', 115, 2.27)),
    (-198.13, -20.72, ('kiss', B, 2.27)), (-189.17, -20.68, ('closed', D, 2.46)), (-192.19, -16.81, ('noright', A, 2.99), ('stop', A, 2.37)),
    (-204.23, -11.93, ('meter', 115, 2.47), ('meter', -65, 2.47)), (-215.83, 22.37, ('p_motos_online', A, 2.3)), (-197.92, 143.64, ('kiss', 90, 2.38)), (-207.06, 157.43, ('kiss', B, 2.19)),
    (-215.46, 166.84, ('p_market', C, 2.64)), (-204.86, 168.0, ('noleft', C, 2.88), ('t_load_9_11', C, 2.42)), (-219.11, 171.99, ('residential', 90, 2.7)), (-209.49, 177.54, ('lanes', 160, 2.12)),
    (-193.22, 182.4, ('noright', B, 2.73)), (-166.91, -72.56, ('meter', -16, 2.47), ('meter', 164, 2.47)), (-179.72, -24.52, ('p_permit', A, 2.75)), (-151.35, -5.81, ('meter', 45, 2.73), ('meter', -135, 2.73)),
    (-157.21, 96.02, ('tow', C, 2.32)), (-153.59, 97.69, ('closed', D, 2.5)), (-178.11, 109.91, ('nopark_load', B, 2.36)), (-143.23, 116.95, ('nopark_wheel', C, 2.56)),
    (-158.11, 203.39, ('oncoming', B, 2.55)), (-105.3, 14.68, ('walk', -175, 2.35)), (-123.11, 21.92, ('p_motos_online', 125, 2.27)), (-114.06, 28.36, ('p_load', D, 2.97)),
    (-126.58, 31.23, ('nopark_load', B, 2.99)), (-131.25, 38.27, ('meter', 154, 2.55), ('meter', -26, 2.55)), (-132.5, 56.88, ('p_reserved', D, 2.43)), (-138.2, 65.71, ('closed', A, 2.46)),
    (-133.6, 84.21, ('noright', B, 2.05)), (-113.09, 98.06, ('p_bike', A, 2.64)), (-60.1, -55.24, ('nopark', D, 2.39), ('t_territorial', D, 1.93)), (-84.26, -37.23, ('nostop', B, 2.33)),
    (-90.68, -26.75, ('nopark_load', B, 3.14), ('nostop', B, 2.5)), (-96.77, -16.9, ('nopark_wheel', B, 2.33)),
    # the rest of the streets whose panoramas are on this disk
    (-718.89, 173.9, ('p_bus', 150, 2.67)), (-711.27, 163.05, ('p_permit', -20, 2.35)), (-660.82, -292.7, ('walk', 65, 2.91)), (-670.4, -18.05, ('p_motos', 90, 2.39)),
    (-654.07, -23.42, ('walk', 14, 3.28), ('p_motos', -60, 2.67)), (-627.81, -15.02, ('noright', -108, 2.64), ('t_truck', -108, 2.18)), (-614.01, -9.07, ('p_motos', 154, 2.53)),
    (-610.01, -15.59, ('p_permit', -40, 2.76)), (-669.64, 186.93, ('p_bus', 160, 2.41)), (-650.14, 192.13, ('walk', -129, 2.87), ('p_bus', 160, 2.15)), (-628.49, 184.88, ('p_motos_online', -10, 2.41)),
    (-627.96, 198.16, ('motos', 170, 2.39)), (-620.87, 130.91, ('meter', 47, 2.65)), (-611.75, 158.78, ('p_motos', 130, 2.88), ('right', 110, 2.28)), (-611.03, 183.33, ('nostop', 45, 2.38)),
    (-605.52, 180.05, ('closed', 60, 2.47)), (-614.06, 207.05, ('p_permit', 121, 2.42)), (-610.47, 211.94, ('p_reserved', 115, 2.89)), (-596.49, -226.0, ('p_permit', -30, 2.95)),
    (-559.93, -260.53, ('school', 45, 2.82)), (-559.52, -201.38, ('p_bike', -40, 2.58)), (-557.17, -259.62, ('p', 80, 2.6)), (-591.52, -155.48, ('p_load', -165, 3.18)),
    (-581.2, -159.16, ('p_permit', -170, 2.69)), (-545.62, -192.21, ('p_motos', -30, 2.73)), (-537.62, -177.73, ('noleft', 80, 2.47)), (-528.06, -196.78, ('p_hours', 60, 2.32)),
    (-518.43, -191.56, ('p_load', -125, 2.85)), (-511.82, -169.89, ('noleft', 30, 2.83)), (-501.99, -163.3, ('meter', 81, 2.69), ('meter', -99, 2.69)), (-594.11, -38.35, ('p_load', 1, 2.4)),
    (-580.28, -43.31, ('p_load', 62, 2.21)), (-571.75, -46.17, ('p_wheel', 30, 2.51)), (-561.33, -50.14, ('walk', 80, 2.35)), (-537.2, -58.79, ('p_load', 13, 2.57)),
    (-525.14, -63.09, ('p_motos', 20, 2.43)), (-575.28, 5.78, ('p_permit', -20, 3.18)), (-569.72, 97.44, ('closed', -10, 2.91)), (-550.9, 30.11, ('p_motos', 135, 2.6)),
    (-550.55, 21.17, ('p_privada', -30, 3.17)), (-549.67, 21.72, ('p_load', -20, 2.97)), (-539.41, 28.02, ('p_load', -50, 2.93)), (-539.14, 51.37, ('walk', 121, 2.55)),
    (-534.74, 44.86, ('closed', 10, 2.72), ('noright', 155, 2.69)), (-529.56, 50.95, ('p_wheel', -135, 2.89)), (-584.82, 137.74, ('nopark', -128, 2.49)),
    (-576.88, 117.6, ('closed', -47, 2.93), ('keepright', -47, 2.3)), (-569.69, 193.89, ('p_permit', 45, 2.98)), (-524.97, 165.49, ('p_permit', 30, 2.98)), (-515.1, 159.17, ('p_load', 0, 2.92)),
    (-596.36, 216.08, ('closed', -95, 2.7), ('noright', 168, 2.12)), (-583.72, 209.28, ('p_motos', -135, 2.91)), (-572.17, 204.77, ('closed', 10, 2.31)), (-555.94, 213.06, ('p_permit', -75, 2.83)),
    # West junction: four panorama bearings; facing and board heights estimated from the photos.
    (-555.79, 350.20, ('walk', 122, 2.68)), (-555.73, 346.69, ('p_motos', 105, 2.22)),
    (-533.21, 335.35, ('novehicles_motos', -95, 2.48)), (-453.81, -218.62, ('walk', 104, 2.92)), (-486.66, -153.15, ('p_permit', -30, 2.8)), (-436.34, -119.71, ('p_motos', -25, 2.69)),
    (-415.85, -132.63, ('noleft', 140, 2.68)), (-414.2, -117.35, ('closed', -75, 3.07)), (-407.45, -128.91, ('noleft', 179, 2.87), ('round', 179, 2.25)), (-400.61, -108.44, ('p_cambra', 20, 3.04)),
    (-485.99, -76.87, ('p_load', 5, 3.01)), (-464.18, -72.16, ('p_motos_online', -160, 2.53)), (-461.72, -64.91, ('closed', 120, 3.54), ('t_except', 120, 3.08)), (-461.33, -66.72, ('walk', 140, 2.5)),
    (-497.16, 148.8, ('noright', 92, 3.0), ('give', 92, 2.36), ('closed', -30, 2.57)), (-490.44, 155.84, ('p_motos_online', -97, 2.58)), (-435.75, 186.4, ('nopark', -110, 2.15)),
    (-435.54, 167.09, ('p_permit', 50, 2.57)), (-423.08, 147.18, ('p_load', 0, 2.33)), (-497.83, 236.77, ('nopark_load', -30, 2.44)), (-488.54, 263.8, ('noright', -64, 3.02), ('give', -64, 2.42)),
    (-484.23, 244.69, ('meter', -58, 2.73)), (-460.44, 256.37, ('p_bike', -35, 2.55)), (-441.91, 262.09, ('nopark_load', -24, 2.37)), (-463.17, 451.39, ('walk', 141, 2.26)),
    (-453.91, 425.45, ('noleft', 125, 3.05), ('noright', 75, 2.6)), (-449.42, 435.19, ('closed', -97, 2.32)), (-422.77, 441.51, ('meter', 105, 2.72), ('meter', -75, 2.72)),
    (-402.94, 446.85, ('nopark_load', 165, 2.69)), (-314.63, -268.53, ('nopark_load', -128, 2.57)), (-395.99, -146.23, ('meter', 124, 2.65), ('meter', -56, 2.65)),
    (-379.25, -115.84, ('p_wheel', 15, 2.43)), (-378.7, -103.46, ('taxi', -175, 2.58)), (-378.33, -172.89, ('nopark_load', -120, 2.24)), (-367.35, -186.41, ('nopark', -160, 2.64)),
    (-346.42, -115.51, ('p_motos', -173, 2.91)), (-325.59, -137.13, ('meter', 105, 2.47), ('meter', -75, 2.47)), (-324.36, -118.26, ('noleft', -125, 2.9), ('stop', -125, 2.3)),
    (-315.1, -129.6, ('p_load', -155, 2.63)), (-314.56, -181.62, ('school_speed', 40, 2.72)), (-391.7, -47.95, ('p_load', 150, 2.92)), (-366.63, -31.16, ('school', -155, 2.98)),
    (-348.59, -19.32, ('walk', -140, 2.17)), (-338.87, -12.96, ('p_wheel', 130, 3.1), ('p_motos', 130, 2.5)), (-330.74, -47.45, ('p', 16, 2.32)), (-321.67, -40.96, ('walk', 10, 2.54)),
    (-305.11, -49.35, ('p_wheel', 50, 2.63)), (-316.0, 2.56, ('walk', -150, 3.05), ('p_motos', 130, 2.43)), (-327.61, 186.82, ('walk', -20, 2.85), ('closed', 109, 2.8)),
    (-323.34, 176.61, ('noright', -102, 3.02), ('stop', -102, 2.4), ('closed', 70, 2.2)), (-322.27, 189.57, ('noleft', -40, 3.02), ('p_motos', -120, 2.38)),
    (-315.22, 182.4, ('residential', -120, 2.45)), (-313.03, 175.16, ('nopark_load', -115, 3.41)), (-394.51, 293.53, ('walk', 90, 2.52)), (-385.33, 290.42, ('meter', 30, 2.68), ('meter', -150, 2.68)),
    (-377.9, 293.72, ('walk', 15, 2.53)), (-371.43, 296.76, ('p_motos', -20, 2.56)), (-366.45, 298.94, ('p_bike', -12, 2.67)), (-334.74, 209.49, ('nopark_load', -125, 3.16)),
    (-376.11, 375.57, ('noleft', -120, 2.68)), (-360.54, 379.17, ('deadend', 60, 3.3), ('oncoming', 60, 2.72), ('residential', 60, 2.2)), (-332.66, 339.64, ('nopark', 65, 2.43), ('t_square', 65, 1.97)),
    (-332.39, 358.56, ('p_permit', 164, 2.68)), (-329.7, 313.04, ('nopark', -5, 2.58), ('t_load', -5, 2.12)), (-325.82, 334.58, ('p_reserved', 50, 2.47)),
    (-320.9, 343.1, ('p_motos', -120, 2.87), ('noleft', -160, 2.05)), (-305.13, 323.05, ('left', -20, 1.83)), (-304.25, 381.07, ('p_motos', -95, 2.27)), (-302.3, 325.04, ('closed', -20, 2.57)),
    (-241.58, -213.04, ('p_privada', 127, 2.46)),
    (-394.11, 456.58, ('p_motos', 75, 2.25)), (-314.38, 420.12, ('nopark_load', -104, 2.63)), (-273.9, -272.84, ('p_wheel', -70, 2.39)), (-233.76, -205.44, ('noright', -158, 2.6), ('stop', -158, 2.0)),
    # Farmàcia Central, facing the approach to the crossing.
    (-226.15, -210.19, ('walk', -37, 2.5)),
    (-228.8, -201.31, ('closed', 51, 2.2)), (-222.26, -203.86, ('stop', 17, 3.05), ('right', 17, 2.47)), (-295.86, -159.11, ('closed', 170, 2.59)), (-275.88, -157.52, ('nopark', -94, 2.54)),
    (-258.11, -155.03, ('p_load', 155, 2.71)), (-255.08, -164.68, ('noleft', 50, 2.24)), (-243.5, -150.44, ('nostop', 130, 2.7), ('t_emergency', 130, 2.24)), (-228.36, -148.85, ('p_load', -164, 2.1)),
    (-201.6, -150.84, ('zone10', -40, 2.05)), (-297.55, -44.54, ('p_motos', -125, 2.87), ('nopark_wheel', -125, 2.27)), (-284.3, -65.63, ('p_motos', -125, 2.87)),
    (-280.8, -71.24, ('p_bike', -125, 2.62)), (-279.0, -90.34, ('left', 15, 2.99), ('t_parking', 15, 2.53)), (-278.89, -74.17, ('stop', -76, 2.9), ('noleft', -76, 2.27)),
    (-295.66, 285.92, ('nopark_load', 50, 2.27)), (-288.61, 277.85, ('give', -155, 2.34)), (-286.64, 271.24, ('closed', 60, 2.8), ('noleft', -71, 2.8)), (-282.37, 269.09, ('noright', 100, 2.05)),
    (-263.97, 236.28, ('p_permit', 55, 2.23)), (-258.13, 251.12, ('p_reserved', -130, 2.18)), (-257.17, 223.96, ('rightturn', -109, 2.9), ('stop', -109, 2.23), ('closed', 70, 2.17)),
    (-254.71, 244.97, ('p_permit', -115, 2.53)), (-249.19, 235.42, ('closed', -157, 2.25)), (-246.19, 230.55, ('leftturn', 30, 2.95), ('stop', 40, 2.3), ('closed', -166, 2.95)),
    (-218.1, 257.53, ('p_motos', 135, 2.9)), (-200.72, 271.59, ('stop', -61, 3.0), ('leftturn', -61, 2.4), ('closed', 137, 2.25)), (-292.68, 335.86, ('nopark_wheel', -105, 2.13)),
    (-253.1, 366.54, ('p_wheel', 110, 2.77)), (-249.3, 351.49, ('p_bike', 80, 2.52)), (-202.47, 357.37, ('deadend', 110, 2.45), ('closed', 115, 2.0)), (-281.78, 478.69, ('novehicles', 65, 2.64)),
    (-278.39, 465.22, ('closed', 20, 2.6), ('zone10', 113, 2.4)), (-275.16, 452.82, ('p_privada', 40, 2.55)), (-262.97, 432.77, ('meter', 120, 2.58), ('meter', -60, 2.58)),
    (-216.27, 437.61, ('meter', 20, 2.65), ('meter', -160, 2.65)), (-100.36, -356.04, ('nopark_load', 120, 2.66)), (-185.1, -168.67, ('nostop', -66, 2.39)), (-168.78, -137.49, ('p_saavedra', 55, 2.79)),
    (-160.39, -124.4, ('ahead', -125, 3.03)), (-157.39, -133.99, ('ahead', -73, 2.84)), (-142.95, -111.57, ('closed', 164, 3.0), ('p_reserved', 110, 2.3)), (-135.7, -107.51, ('stop', -80, 2.35)),
    (-133.65, -131.35, ('stop', 90, 2.61)), (-153.47, -94.66, ('p_bike', 63, 2.42)), (-145.78, -91.58, ('leftright', -50, 2.67)), (-196.83, 271.08, ('closed', -92, 2.39)),
    (-156.68, 302.2, ('hump', 71, 2.57)), (-145.01, 310.89, ('school', 66, 2.47)), (-121.46, 327.79, ('p_motos', 110, 2.33)), (-117.33, 330.84, ('right', 135, 2.94)),
    (-115.08, 319.37, ('walk', 117, 3.0), ('stop', 117, 2.43)), (-83.97, -339.47, ('p_motos', 150, 2.34)), (-99.01, -108.44, ('noleft', 35, 2.49)), (-88.81, -159.39, ('walk', 77, 2.9)),
    (-85.51, -154.33, ('walk', 168, 2.83)), (-48.34, -185.06, ('p', 100, 2.68)), (-33.42, -194.63, ('school', 104, 2.69)), (-23.4, -150.69, ('novehicles', -100, 2.61)),
    (-70.14, -89.17, ('school', 65, 2.92)), (-57.96, -58.37, ('p_hours', -130, 2.7)), (-45.18, -72.43, ('noright', 38, 3.8)), (-21.61, -40.73, ('p_motos', 145, 2.46)),
    (-13.39, -34.75, ('p_bike', 145, 2.34)), (-7.11, -25.6, ('novehicles', 157, 2.33)), (-4.94, -29.05, ('p_load', 145, 2.41)), (-71.65, 254.19, ('closed', 45, 2.4)),
    (-67.14, 249.46, ('walk', 150, 2.32)), (-65.57, 265.52, ('closed', -120, 1.88)), (-65.39, 259.84, ('give', 37, 2.99)), (-64.01, 271.36, ('nopark', -110, 2.48), ('t_social', -110, 2.02)),
    (-61.26, 240.98, ('ahead', 117, 2.72)), (1.11, -217.51, ('nopark', 36, 2.56)), (13.61, -230.82, ('walk', 92, 2.54)), (28.24, -217.4, ('noright', -65, 2.94), ('t_except', -65, 2.48)),
    (30.92, -263.39, ('nopark', -14, 2.44)), (35.24, -237.75, ('closed', -118, 2.63), ('t_except', -118, 2.17)), (38.9, -257.76, ('nopark', -66, 2.9)), (47.1, -218.51, ('closed', 69, 2.58)),
    (52.11, -209.91, ('closed', 145, 3.13), ('t_except', 145, 2.67)), (57.65, -216.96, ('closed', -120, 2.87), ('t_except', -120, 2.41)), (59.7, -222.02, ('closed', -46, 2.72)),
    (22.21, -182.89, ('deadend', -145, 2.8), ('noleft', -20, 2.77), ('stop', -20, 2.18)), (16.33, -14.7, ('p_permit', 145, 2.55)), (20.42, -28.07, ('p_motos', -30, 2.54)),
    (32.71, -19.55, ('p_load', -35, 2.72)), (36.49, -1.5, ('p_reserved', 145, 2.8)), (46.29, 5.3, ('taxi', 115, 2.43)), (62.82, 16.48, ('ahead', -159, 2.88), ('p_wheel', 145, 2.25)),
    (65.54, 2.2, ('p_motos', -30, 2.67)), (81.06, 12.75, ('nopark', -30, 2.66), ('t_24h', -30, 2.2)), (83.0, 30.02, ('p_reserved', 145, 2.76)), (91.93, 39.12, ('nopark', 145, 2.41)),
    (59.55, 252.55, ('novehicles', -133, 2.71)), (77.09, 210.98, ('right', 123, 3.05), ('give', 123, 2.45), ('closed', -11, 2.53)), (6.07, 316.47, ('deadend', 160, 2.51)),
    (116.29, -148.32, ('left', 137, 2.51)), (170.69, -116.89, ('closed', -75, 2.73)), (187.77, -101.78, ('closed', 30, 2.81)), (113.69, -15.15, ('twoway', 100, 2.5)),
    (124.23, -34.67, ('p_bike', -15, 2.49)), (129.93, -41.83, ('closed', 9, 2.36)), (135.43, -35.24, ('closed', -55, 2.4)), (189.11, -92.94, ('novehicles', -170, 2.41), ('t_load_6_11', -170, 1.95)),
    (100.51, 22.17, ('twoway', -25, 3.2), ('closed', -25, 2.63), ('t_load_parking', -25, 2.17)), (110.11, 48.28, ('p_wheel', 145, 2.87), ('nopark', 145, 2.23)), (118.22, 53.74, ('p_wheel', 140, 2.58)),
    (121.71, 66.33, ('p_bike', 40, 2.43)), (121.9, 60.32, ('novehicles', 159, 2.61), ('t_parking', 159, 2.15)), (123.78, 41.41, ('p_permit', -25, 2.88)),
    (129.37, 65.37, ('right', -67, 3.15), ('stop', -67, 2.55), ('novehicles', 177, 2.67), ('t_parking', 177, 2.21)), (153.9, 61.68, ('p_load', -35, 2.86)),
    (158.31, 79.97, ('noright', -170, 2.28), ('t_vehicles', -170, 1.82)), (163.57, 87.86, ('novehicles', 170, 3.58), ('t_vehicles', 170, 3.12)),
    (166.4, 85.89, ('nopark', 145, 2.94), ('t_security', 145, 2.48)), (168.65, 71.2, ('rightturn', 124, 2.6), ('stop', 124, 1.97)), (175.31, 69.66, ('closed', -30, 2.27)),
    (183.45, 97.65, ('nostop', 131, 2.72), ('t_security', 131, 2.26)), (191.67, 35.65, ('closed', 112, 2.33)), (198.99, 14.39, ('closed', 67, 3.63)), (126.61, 135.42, ('closed', -12, 2.69)),
    (127.3, 142.12, ('right', 171, 2.46)), (136.68, 127.99, ('right', -110, 3.02)), (144.88, 180.35, ('nostop', 118, 2.65), ('t_theatre', 118, 2.19)), (159.85, 154.35, ('nopark', 60, 2.37)),
    (163.49, 172.7, ('nopark', -73, 2.48), ('t_hotel', -73, 2.94)), (169.9, 158.4, ('notrucks', 170, 2.11)), (172.28, 149.53, ('nopark', -85, 2.26)),
    (187.81, 111.99, ('nopark', 60, 3.25), ('noleft', -15, 2.65), ('give', -15, 2.1)), (190.07, 105.87, ('deadend', 125, 2.67)), (232.52, -349.03, ('closed', 175, 3.07), ('t_rubbish', 175, 2.61)),
    (235.1, -362.16, ('p_motos', -45, 2.66)), (235.56, -359.7, ('closed', -50, 2.46)), (239.31, -322.85, ('closed', 141, 2.65)), (245.35, -327.91, ('left', -40, 2.37)),
    (248.35, -364.89, ('nopark_wheel', 25, 2.57)), (264.31, -301.07, ('p_motos', -115, 2.64)), (267.84, -374.93, ('nopark', 40, 2.33), ('closed', -60, 2.97)), (220.18, -255.87, ('left', 165, 2.72)),
    (261.74, -202.33, ('closed', -155, 2.47)), (271.2, -127.14, ('closed', -68, 2.34)), (299.66, -185.63, ('closed', 83, 2.55), ('t_load_6_11', 83, 2.09)), (221.51, -67.52, ('ahead', 137, 2.26)),
    (226.86, -70.5, ('closed', -35, 2.72)), (290.4, -11.16, ('novehicles', -93, 2.98), ('t_load_6_11', -93, 2.52)), (201.58, 93.47, ('noright', 25, 3.02)), (201.79, 20.71, ('ahead', 123, 2.92)),
    (218.96, 7.54, ('closed', -26, 2.85)), (227.7, 13.78, ('p', -155, 2.34)), (245.59, 98.99, ('give', 115, 2.55)),
    (260.18, 77.11, ('warnwalk', -35, 3.15), ('warnhump', -35, 2.5), ('t_60m', -35, 2.04)), (299.95, 29.45, ('walk', -115, 2.53)), (212.14, 100.4, ('p', 35, 2.7)),
    (214.0, 118.14, ('nopark', 145, 2.8), ('t_transport', 145, 2.34)), (225.35, 126.15, ('give', 178, 2.67)), (238.83, 134.93, ('taxi', 109, 2.54)),
    (257.51, 140.77, ('walk', -110, 3.12), ('taxi', 155, 2.52)), (266.23, 154.84, ('walk', -40, 2.68)), (268.38, 141.1, ('give', -20, 2.14)), (274.47, 118.52, ('walk', -60, 2.26)),
    (277.53, 101.72, ('give', 96, 3.6)), (262.94, 213.7, ('walk', 133, 2.84)), (281.41, 242.47, ('walk', 40, 2.68)), (289.62, 243.35, ('novehicles', -41, 1.96)), (367.25, -367.98, ('kiss', 138, 2.86)),
    (378.35, -312.62, ('p_motos', -125, 2.58)), (385.4, -336.43, ('closed', 84, 2.55), ('noright', 0, 1.95)), (386.38, -325.15, ('p_permit', -125, 2.27)),
    (312.88, -207.39, ('nopark', 50, 2.72), ('t_sunday', 50, 2.26)), (313.44, -221.81, ('p_motos', 135, 1.99)), (314.5, -220.32, ('nopark', 100, 2.39), ('t_sunday', 100, 1.93)),
    (316.36, -214.07, ('closed', 110, 3.41)), (327.77, -220.48, ('noleft', 15, 3.2), ('walk', 15, 2.6), ('closed', -112, 3.2)), (332.68, -231.21, ('nopark_wheel', -140, 2.36)),
    (340.82, -251.19, ('p_bike', -61, 2.42)), (346.08, -264.04, ('p_reserved', -115, 2.41)), (352.11, -273.09, ('p_reserved', -125, 2.33)), (328.98, -111.33, ('closed', 60, 2.46)),
    (340.54, -133.07, ('school', 131, 2.69)), (352.2, -147.42, ('novehicles', -173, 3.01), ('t_load_6_11', -173, 2.55)),
(369.65, -182.44, ('residential', 173, 3.4), ('novehicles', 173, 2.97), ('t_except', 173, 2.51)), (377.6, -178.6, ('nopark', 135, 3.1), ('t_load_8_12', 135, 2.64), ('t_blank', 135, 2.3)),
    (379.52, -190.53, ('novehicles', -20, 3.12), ('t_except', -20, 2.66)), (380.53, -189.9, ('ahead', 54, 2.47), ('closed', -59, 2.43), ('t_except', 54, 2.01)),
    (393.99, -174.74, ('p_motos', -154, 2.65)), (400.79, -337.72, ('noleft', 27, 2.8), ('closed', -114, 2.8)), (403.97, -324.84, ('kiss', 155, 1.92)),
]

# Moved for the game, whose walls, piers and traffic lights stand a little off the real ones: x, z of the list above, way in degrees, metres
MOVED = {(-461.72, -64.91): (120, .25), (-453.91, 425.45): (125, 1.25), (-262.97, 432.77): (120, .35), (-45.18, -72.43): (38, .15), (264.31, -301.07): (-115, .15)}
# From where the rules below put a post to the nearest place where nothing of the game hides its boards, measured in the running game
CLEAR = {(-449.5, 435.15): (-449.42, 434.97),
         (-452.89, 425.23): (-452.89, 425.43), (-422.77, 441.51): (-422.56, 441.3), (-305.13, 323.05): (-305.13, 322.95), (-262.99, 432.46): (-263.82, 432.12), (-204.23, -11.93): (-204.31, -12.11),
         (-151.35, -5.81): (-151.35, -5.71), (81.06, 12.75): (81.06, 12.85), (110.11, 48.28): (110.22, 48.0), (264.17, -301.13): (263.49, -301.45)}
# Built already with their square, in src/landmarks/prim.js and unio.js
BUILT = [(-302.3, 325.04), (-320.9, 343.1), (-332.66, 339.64), (-360.54, 379.17), (-325.82, 334.58)]
ARMS = [(-642.03, -17.2, 50, 6.1, 'noleft'), (-459.15, -63.1, 170, 5.8, 'closed', 't_except'), (101.94, 30.57, 34, 6.0, 'noright', 't_load_parking')]
ROOM = 1.4                                  # metres from the middle of a lane, so that no car drives through a post

promenade = json.load(open('public/city/promenade.json'))
# what a sign can hang on: x, z and how high it is
holders = [(*t[1:3], 3.4 if t[0] != 'mast' else 5) for t in promenade['things'] if t[0] in ('lamp1', 'lamp2', 'mast')]
holders += [(*p['p'], 4.2 if p.get('arms') else p['low'] + .85) for p in json.load(open('public/city/signals.json'))['posts']]
houses = []
for b in json.load(open('public/city/city.json'))['buildings']:
    r = b['r'][0]
    houses.append(Polygon(list(zip(r[::2], r[1::2]))).buffer(0))

lanes = [LineString(q['p']) for q in json.load(open('public/cars/roads.json'))['lanes']]


tree, slightly = STRtree(houses), [h.buffer(.04) for h in houses]


def inside(p):
    return any(slightly[i].contains(p) for i in tree.query(p.buffer(.1)))


def sunk(x, z, look, wide):
    """Does an edge of the board reach into a house?"""
    a = math.radians(look)
    return any(inside(Point(x + math.sin(a) * .13 + math.cos(a) * u, z + math.cos(a) * .13 - math.sin(a) * u)) for u in (-wide / 2, wide / 2))


def stuck(x, z, boards):
    at = Point(x, z)
    return inside(at) or any(sunk(x, z, look, SIZE.get(name, (.62,))[0]) for name, look, _ in boards) or min(q.distance(at) for q in lanes) < 1.1


out, moved, nudged, used = [], 0, 0, set()
for x, z, *boards in SIGNS:
    if any(math.dist((x, z), q) < 0.3 for q in BUILT):
        continue
    held = any(math.dist((x, z), p[:2]) < 0.3 and max(b[2] for b in boards) < p[2] for p in holders)
    for h in houses:
        if not held and h.buffer(0.1).contains(Point(x, z)):        # the wall of the plan lies a little before the real one
            q = nearest_points(h.buffer(0.15).exterior, Point(x, z))[0]
            if math.dist((x, z), (q.x, q.y)) > 0.8:
                print('far inside a house', (x, z), round(math.dist((x, z), (q.x, q.y)), 2), boards[0][0])
            x, z, moved = round(q.x, 2), round(q.y, 2), moved + 1
    if (x, z) in MOVED:
        way, far = MOVED[x, z]
        x, z = round(x + math.sin(math.radians(way)) * far, 2), round(z + math.cos(math.radians(way)) * far, 2)
    lane = min(lanes, key=lambda q: q.distance(Point(x, z)))
    at, near = lane.interpolate(lane.project(Point(x, z))), lane.distance(Point(x, z))
    if not held and 0.05 < near < ROOM:
        to = round(at.x + (x - at.x) / near * ROOM, 2), round(at.y + (z - at.y) / near * ROOM, 2)
        if not any(h.buffer(.1).contains(Point(to)) for h in houses):
            x, z = to
        else:
            print('no room between lane and wall', (x, z), boards[0][0])
    if not held and stuck(x, z, boards):        # the nearest place where every board is clear of the walls
        spots = [(r * .05, x + math.sin(a * math.pi / 8) * r * .05, z + math.cos(a * math.pi / 8) * r * .05) for r in range(1, 17) for a in range(16)]
        free = next((q for q in spots if not stuck(*q[1:], boards)), None)
        if free:
            x, z, nudged = round(free[1], 2), round(free[2], 2), nudged + 1
        else:
            print('still in a wall or in a lane', (x, z), boards[0][0])
    if (x, z) in CLEAR:
        used.add((x, z))
        x, z = CLEAR[x, z]
    for name, look, y in sorted(boards, key=lambda b: -b[2]):        # the highest brings the post
        out.append(['hung' if held else 'post', x, z, round(math.radians(look), 4), f'sign_{name}', y, *SIZE.get(name, (.62, .24) if name.startswith('t_') else (.62, .62))])
        held = True
assert used == set(CLEAR), set(CLEAR) - used
# on the arms of traffic lights, over the road
for x, z, look, y, *names in ARMS:
    for n, name in enumerate(names):
        out.append(['hung', x, z, round(math.radians(look), 4), f'sign_{name}', round(y - n * .46, 2), *SIZE.get(name, (.62, .24) if name.startswith('t_') else (.62, .62))])
json.dump(out, open(OUT, 'w'), separators=(',', ':'))
print('signs', len(out), 'posts', sum(s[0] == 'post' for s in out), 'moved out of walls', moved, 'a little aside', nudged)

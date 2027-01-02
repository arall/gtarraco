"""Arona KJ. Centre stack traced on the 505 x 900 cabin view.
Scale, depths, hidden trim, seat profiles and rear compartment are estimates.
"""
import numpy as np

import arona as c
from parts import box, circle, pad, sheet, sweep, turn


def build(add, two, aside, over, badge, region, IN, patch):
    centre, tilt = c.STEERING
    driver, height, axle = centre
    front, pillar, rear = (c.JOINTS[key][0][0] for key in 'ABC')
    width = c.WIDTH / 2 - .135
    floor = max(c.DOOR_FOOT) + .005

    def inside(rows, clearance=.019):
        rows = np.array(rows, float)
        p = rows.reshape(-1, 3)
        for _ in range(8):
            distance = c.body(*p.T) + clearance
            move = distance > .00005
            if not move.any():
                break
            p[move] -= distance[move, None] * c.normal(p[move])
        return rows

    def panel(name, tone, rows, both=False, wrap=False):
        add(tone, two(sheet(inside(rows), wrap)), both, name)

    def soft(name, tone, at, size, rx=0, both=False, e=.4):
        p, t = turn(pad(size, e, 10, 6), rx=rx, at=at)
        add(tone, (inside(p), t), both, name)

    def face(y):
        return axle - .282 + .24 * (height-y)

    # Flatten the small camera roll about the hazard switch. Nominal 260 mm bezel.
    def xy(uv):
        u, v = np.asarray(uv, float).T
        return np.column_stack(((u-242)*.00157, height+.048-(v-235+.04*(u-242))*.00165))

    def paint(tone, points, depth, name='glove box'):
        x, y = np.asarray(points).T
        p = inside(np.column_stack((x, y, face(y)+depth)))
        t = np.array([(0, i, i+1) for i in range(1, len(p)-1)])
        add(tone, two((p, t)), False, name)

    def rect(tone, u, v, w, h, depth):
        paint(tone, xy(np.array(box(w, h))+[u, v]), depth)

    def disc(tone, u, v, radius, depth):
        paint(tone, xy(np.array(circle(radius, 16))+[u, v]), depth)

    rows = []
    for x in np.linspace(-width, width, 29):
        top = height+.12-.029*(x/width)**4
        profile = [(.79, front-.17), (top-.048, front-.08), (top, front+.033),
                   (height+.089, face(height+.089)), (.625, face(.625)),
                   (.595, front+.025), (.79, front-.17)]
        rows.append([(x, y, s) for y, s in profile])
    dash = inside(rows)
    panel('dashboard', 'dash light', dash[:, :4])
    panel('dashboard', 'dash', dash[:, 3:])
    for edge in (dash[0], dash[-1]):
        panel('column', 'dash', [edge, np.tile(edge.mean(0), (len(edge), 1))])

    paint('light', xy([(137,260),(331,252),(361,322),(300,352),(181,357),(140,324)]), .002)
    paint('light', xy([(331,252),(689,237),(689,300),(370,326),(361,322)]), .002)
    rect('hole', 510, 336, 77, 13, .003)
    rect('button', 510, 338, 66, 6, .004)
    for u, v in ((192,238),(296,234),(-168,259),(647,226)):
        rect('button', u, v, 90, 28, .003)
        rect('hole', u, v, 86, 24, .004)
        for dy in (-7, 0, 7):
            rect('dash light', u, v+dy, 82, 2, .005)
        rect('steel', u, v, 20, 3, .006)
    rect('button', 244, 236, 20, 25, .006)
    paint('red glow', xy([(238,239),(248,239),(243,231)]), .008)
    paint('black', xy([(158,267),(324,262),(318,324),(302,345),
                       (183,347),(166,327)]), .005)
    rect('screen', 242, 305, 106, 68, .006)
    rect('black', 242, 382, 117, 31, .003)
    rect('screen', 242, 382, 59, 10, .005)
    for u, v in ((179,301),(304,298)):
        for dy in (-24,-12,16,27):
            rect('white', u, v+dy, 3, 4, .008)
    for u, v, r in ((179,301,5),(304,298,5),(201,382,8),(284,380,8)):
        disc('steel', u, v, r, .009)
        x, y = xy([(u,v)])[0]
        soft('knob', 'button', (x,y,face(y)+.013), (r*.0026,r*.0026,.015), e=.78)
    for u in range(215, 275, 10):
        for v in (372,392):
            rect('red glow', u, v, 4, 2, .007)

    # Instrument hood and paired clocks behind the rotating assembly.
    hood = []
    for u in np.linspace(-1, 1, 21):
        h = height+.019+.136*np.sqrt(1-u**4)
        hood.append([(driver+.179*u,y,s) for y,s in
                     ((height+.086,front),(h,front+.06),(h,axle-.236),(h-.015,axle-.23))])
    panel('column', 'dash', hood)
    origin = np.array([driver, height+.048])
    paint('black', np.array(box(.352,.144))+origin, .003, 'dials')
    paint('screen', np.array(box(.054,.069))+origin, .006, 'dials')
    for sign in (-1,1):
        at = origin+[sign*.097,0]
        for r, tone, z in ((.062,'steel',.005),(.059,'dials',.006)):
            paint(tone, np.array(circle(r,28))+at, z, 'dials')
        for i, a in enumerate(np.linspace(-2.27,2.27,25)):
            d = np.array([np.sin(a),np.cos(a)])
            tick = np.array(box(.002,.007 if i%3==0 else .003))
            paint('white', tick@np.array([[d[1],-d[0]],d])+.05*d+at, .008, 'dials')
        paint('red glow', at+np.array([[-.035,-.032],[-.002,.003],[.003,-.002]]), .01, 'needle')

    def wheel(part):
        return turn(part, rx=-tilt, at=centre)

    def rotating(tone, part):
        add(tone, wheel(part), False, 'steering wheel')

    ring = [[((.169+r)*np.cos(a),(.169+r)*np.sin(a),s) for r,s in circle(.016,8)]
            for a in np.linspace(0,2*np.pi,45)]
    rotating('leather', two(sheet(np.array(ring), True)))
    rotating('dash', turn(pad((.179,.148,.074),.65,16,8), at=(0,-.009,0)))
    for sign in (-1,1):
        rotating('black', turn(pad((.104,.056,.041),.42,10,6), at=(sign*.122,.007,0)))
        for j in (-1,0,1):
            rotating('button', turn(pad((.016,.018,.006),.42,6,4), at=(sign*.12+j*.019,.01,.022)))
        rotating('steel', sweep([(sign*.054,-.042,.017),(sign*.026,-.157,.009),
                                 (0,-.16,.009)],circle(.009,8),up=(0,0,1)))
        add('black', wheel(turn(pad((.148,.028,.031),.45,10,6),
                                at=(sign*.129,.014,-.092))), False, 'stalk')
    add('dash', wheel(sweep([(0,0,-.335),(0,0,-.024)],circle(.053,14))), False, 'column')
    badge(lambda q: wheel((q+[0,0,.038],None))[0], .36, frame=False,
          tone='steel', name='steering wheel')

    panel('floor','lining',[[(x,y,s) for x in (-width,-.55,0,.55,width)] for s,y in
          ((front-.16,.78),(front,.46),(front+.11,floor),(rear-.35,floor),
           (rear,.47),(c.BASE,.74),(c.tail(.74)-.08,.74))])
    for dx in (-.12,0,.122):
        soft('pedal','button',(driver+dx,.445,front+.06),(.068,.086,.029),.42)
    panel('tunnel','dash',[[(x,y,s) for x,y in ((-.126,floor),(-.109,h-.015),(-.092,h),
                          (.092,h),(.109,h-.015),(.126,floor))] for s,h in
          ((face(.63)-.09,.656),(face(.63),.647),(.735,.514),(pillar,.514),(pillar+.09,floor))])
    soft('tunnel','light',(0,.51,.913),(.209,.024,.372))
    for s,w,l in ((.793,.166,.09),(.967,.173,.183),(1.187,.091,.104)):
        soft('cup holder','hole',(.032 if s>1.1 else 0,.519,s),(w,.013,l))
    panel('gaiter','leather',[[(x,y,z+s) for x,z in circle(r,12)] for r,y,s in
          ((.071,.526,.969),(.041,.581,.949),(.016,.641,.915))],wrap=True)
    soft('lever','black',(0,.668,.915),(.055,.082,.061),e=.7)
    soft('lever','steel',(0,.704,.915),(.043,.015,.048),e=.76)
    soft('hand brake','black',(-.065,.566,1.182),(.036,.043,.285),.33)
    soft('tunnel','cloth',(0,.603,pillar-.049),(.194,.203,.33))

    seat = pillar-.31
    track = abs(driver)
    soft('seat','dash',(track,.439,seat),(.421,.192,.402),both=True)
    soft('seat','cloth',(track,.552,seat),(.452,.146,.48),.09,True)
    soft('seat','cloth',(track,.85,seat+.225),(.447,.616,.155),.224,True)
    for x in (track-.18,track+.18):
        soft('seat','dash',(x,.591,seat),(.102,.116,.452),.09,True,.58)
        soft('seat','dash',(x,.851,seat+.173),(.112,.535,.165),.224,True,.6)
    soft('belt','red glow',(.131,.588,seat+.141),(.026,.038,.06),both=True)
    soft('rear seat','cloth',(0,.552,rear-.058),(1.31,.185,.445),.09)
    soft('rear seat','cloth',(0,.85,rear+.196),(1.3,.58,.161),.25)
    for name,x,y,s in (('head rest',track,1.25,seat+.315),('rear head rest',.428,1.225,rear+.288)):
        soft(name,'dash',(x,y,s),(.225,.17,.128),.16,True,.53)
        for dx in (-.056,.056):
            add('steel',sweep([(x+dx,y-.15,s),(x+dx,y-.065,s)],circle(.006,6),up=(0,0,1)),True,name)
    panel('shelf','lining',[[(x,1.035,s) for x in (-.682,0,.682)]
                            for s in (rear+.25,c.BASE+.13,c.tail(1.035)-.065)])

    for key in ('body','trim','gap'):
        if key not in region:
            continue
        p,t = region[key][:2]
        x,y,s = p[t].mean(1).T
        sill = .92+.078*s
        keep = (s>front-.15) & (s<c.tail(1.04)) & ((y>sill-.044) | ((x>.55) & (y>floor)))
        keep &= ~((y<sill-.044) & (s>front) & (s<rear))
        if keep.any():
            q,tri = patch(p,t[keep,::-1])[:2]
            add('button' if key=='gap' else 'roof lining',(inside(q,.024),tri),True,'lining')
    for start,end in ((front,pillar-.014),(pillar+.014,c.JOINTS['C'][3][0])):
        rows = []
        for s in np.linspace(start,end,17):
            top = .92+.078*s
            foot = floor+max(0,s-(rear-.09))*1.25
            arm = .715+.052*(s-start)
            rows.append([(c.half(s,y)-d,y,s) for y,d in
                         ((top,.019),(top-.036,.068),(top-.14,.077),(arm,.14),
                          (arm-.055,.136),(arm-.09,.073),(foot,.06))])
        card = inside(rows)
        for i,j,tone in ((0,2,'dash'),(2,3,'cloth'),(3,6,'button')):
            panel('door card',tone,card[:,i:j+1],True)
        for edge in (card[0],card[-1]):
            panel('door card','dash',[edge,edge+[.075,0,0]],True)
        s = start+.306
        y = .82+.078*s
        x = c.half(s,y)-.078
        soft('door pull','hole',(x,y,s),(.033,.058,.157),both=True)
        soft('door pull','steel',(x-.019,y,s),(.019,.017,.118),both=True)
    panel('belt','lining',[[(c.half(s,y)-.105,y,s+d) for d in (-.023,.023)]
                           for s,y in ((pillar+.06,1.278),(pillar,.96),(pillar-.05,floor))],True)
    soft('inside mirror','dash',(0,1.313,.938),(.235,.076,.044))
    soft('inside mirror','steel',(0,1.313,.96),(.219,.061,.008))
    soft('inside mirror','dash',(0,1.357,.902),(.034,.112,.041),-.61)
    soft('sun visor','roof lining',(track,c.H-.135,1.124),(.422,.03,.159),.24,True)
    soft('roof console','button',(0,c.H-.111,1.106),(.146,.048,.167),.19)

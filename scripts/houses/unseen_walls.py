"""Walls of whole houses that are not counted as street walls although somebody standing in a street sees them.

Run it after parcels.py. Those that are fronts go into "street" in local/plan_fixes.json (then parcels.py again, and
house_plates.py new); bare side walls over a lower neighbour can stay as they are. usage: unseen_walls.py
"""
import numpy as np

import sys
sys.path.insert(0, 'scripts/panos')
import views

w=views.World();B=w.city['buildings'];n0=w.city['parcels_from']
for x in w.walls():
    b=B[x['b']]
    if x['b']<n0 or b['f'][0][x['edge']]=='2' or x['len']<1.5: continue
    p,q=x['p'],x['q'];d=(q-p)/x['len'];out=np.array([d[1],-d[0]])
    f=(np.arange(12)+.5)/12;X=p[0]+(q[0]-p[0])*f;Z=p[1]+(q[1]-p[1])*f
    best=np.zeros((2,12));who=set()
    for i in w.tree.query_ball_point((p+q)/2,45+x['len']/2):
        e=w.eye[i]
        if (e[0]-p[0])*out[0]+(e[2]-p[1])*out[1]<.8: continue
        far=np.hypot(X-e[0],Z-e[2]);hz=w.horizon(e,X,Z)
        for k,h in enumerate((x['low']+2.5,x['low']+.8*(x['top']-x['low']))):
            c=(h-e[1])/far>hz
            if c.any(): who.add(i)
            best[k]=np.maximum(best[k],c)
    s=best.mean(1)
    if s.max()>.3: print(w.name(x['b'],0,x['edge']),'flag',b['f'][0][x['edge']],'len',round(x['len'],1),'high',round(x['top']-x['low'],1),'seen low',round(s[0],2),'high',round(s[1],2),'from',len(who),'at',((p+q)/2).round().tolist(),'look',[round(v[0],2) for v in w.look(x,3)])

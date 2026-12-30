import * as THREE from 'three';
import { indoorPerson } from '../street/folk.js';

// Supermarket counter positions in room coordinates. The door faces +z.
const smooth = (t,a,b) => THREE.MathUtils.smoothstep(t,a,b);
const wrist = new THREE.Vector3(), elbow = new THREE.Vector3();

export function makeCashier(look) {
  const body=indoorPerson(look);
  return body && new Cashier(body);
}

class Cashier {
  constructor(body) {
    this.body=body; this.group=body.group; this.spot=body.person.group;
    const slip=this.slip=new THREE.Mesh(new THREE.BoxGeometry(.1,.003,.16),new THREE.MeshStandardMaterial({color:0xfff9e6}));
    slip.name='receipt'; this.group.add(slip);
  }

  start(who) {
    this.card=who;
    const p=this.body.person;
    p.dress(who.look);
    // Leave outdoor accessories behind after choosing the matching outfit.
    p.wears=p.wears.filter(([slot])=>slot!==6 && !(slot===7 && who.look.shades));
    this.work=0; this.receipt=0; this.slip.visible=false;
    return this;
  }

  sale() { this.receipt=1.8; }

  update(dt) {
    const {person:p}=this.body, b=p.bones;
    p.move(0,dt);
    if (this.receipt>0) this.receipt=Math.max(0,this.receipt-dt);
    else this.work+=dt;
    // Check the till, look up at the customer, then resume after each sale.
    const t=this.work%6, checking=smooth(t,.7,1.5)-smooth(t,3.7,4.6);
    const elapsed=1.8-this.receipt, serving=smooth(elapsed,0,.3)-smooth(elapsed,1.35,1.8);
    const reach=smooth(elapsed,.3,1)-smooth(elapsed,1.25,1.8);
    const turn=checking*(1-serving);
    b.chest.rotation.y=-.18-.24*turn;
    b.head.rotation.set(.03+.35*turn+.12*serving,-.21-.11*turn,0);
    b.waist.rotation.x=.06+.10*reach;
    this.group.updateMatrixWorld(true);
    p.back=p.root.getWorldQuaternion(p.back ?? new THREE.Quaternion()).invert();
    const tap=.025*turn*Math.sin(t*10);
    wrist.set(1.62-.09*turn,1.06+.1*turn+tap,-1.78+.1*turn);
    p.reach('rArm','rFore','rHand',p.root.worldToLocal(wrist),elbow.set(-1,-1,-.2));
    wrist.set(2.06,1.02+.06*serving-.065*reach,-1.77+.33*reach);
    p.reach('lArm','lFore','lHand',p.root.worldToLocal(wrist),elbow.set(1,-1,-.2));
    this.slip.visible=this.receipt>0 && elapsed>.22;
    if (this.slip.visible) {
      this.slip.position.set(2.06,.947,-1.66+.34*smooth(elapsed,.3,1));
    }
    this.body.write();
  }
}

import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const skin = 0xc08a68, tee = 0x2f4a5c, denim = 0x3a5678, ivory = 0xe4e0d6, ink = 0x202730;
// Repeating twill and mottled skin, in separate halves of one linear atlas.
function weave() {
  const data=new Uint8Array(256*512*4);
  let seed=327;
  for(let y=0;y<512;y++) for(let x=0;x<256;x++) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const noise=seed/4294967296-.5, a=x*Math.PI/128, b=y*Math.PI/128;
    const thread=Math.cos(32*(a+b))*.15+Math.sin(64*a)*Math.cos(32*b)*.13;
    const tone=y<256 ? .77+thread+.26*noise+.04*Math.sin(5*b+Math.sin(a)) :
      .88+.14*noise+.034*Math.sin(4*a+Math.cos(5*b))+.022*Math.sin(9*b+Math.sin(7*a));
    const v=Math.min(255,255*tone);
    data.set([v,v,v,255],4*(256*y+x));
  }
  const tex=new T.DataTexture(data,256,512);
  tex.wrapS=T.RepeatWrapping; tex.generateMipmaps=true;
  tex.minFilter=T.LinearMipmapLinearFilter; tex.magFilter=T.LinearFilter; tex.needsUpdate=true;
  return tex;
}
const cloth = new T.MeshStandardMaterial({ vertexColors:true, roughness:0.82,map:weave() });
const oval = (x,y,z,w,h,d) => new T.SphereGeometry(1,14,10).scale(w,h,d).translate(x,y,z);
const line = (r,...points) => new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p))),10,r,6);

// Cross sections: height, half width, depth and offset along the spine.
function loft(rows, fabric = '') {
  const p = [], indices = [], shade = [], n = fabric ? 36 : 24;
  const profile = new T.CatmullRomCurve3(rows.map(([y,w,d=w])=>new T.Vector3(w,y,d)),false,'catmullrom',.36);
  const count = (rows.length-1)*(fabric?4:2);
  for (let j=0;j<=count;j++) {
    const {x:w,y,z:d}=profile.getPoint(j/count);
    const t=j/count*(rows.length-1), i=Math.floor(t);
    const z=T.MathUtils.lerp(rows[i][3]||0,rows[i+1]?.[3]||0,t-i);
    const start = p.length/3;
    for (let i=0;i<n;i++) {
      const a=i*Math.PI*2/n, j=start+i, k=start+(i+1)%n;
      let r=1, ao=1, h=y;
      if(fabric) {
        const top=fabric==='shirt', sleeve=fabric==='sleeve';
        const u=top?(y-1.11)*2.1:y;
        const bunch=top?Math.exp(-((u-.17)**2)/.035):Math.exp(-((u-(sleeve?.44:.82))**2)/.03);
        const fold=Math.sin(47*u+3*Math.sin(a+.8)+1.4*Math.cos(3*a+u*5));
        const tension=Math.sin(8*a+u*5)+.6*Math.cos(13*a-u*3);
        r+=.015*tension+.046*bunch*fold;
        h+= (top?.005:.012)*Math.sin(3*a+2*u);
        ao=.9+.07*tension+.18*bunch*fold;
        if(top) ao*=1-.32*Math.exp(-((u-.92)**2)/.01);
        if(!top && !sleeve) ao*=.7+.3*Math.min(1,Math.abs(y)*3);
      }
      shade.push(ao); p.push(w*r*Math.sin(a),h,z+d*r*Math.cos(a));
      if (start) indices.push(j-n,k-n,j,j,k-n,k);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setIndex(indices); g.computeVertexNormals(); g.userData.shade=shade; return g;
}

export function painted(parts, material=cloth) {
  const g = mergeGeometries(parts.map(([hex,geo]) => {
    const color=new T.Color(hex), data=new Float32Array(geo.attributes.position.count*3);
    for(let i=0;i<data.length;i+=3) {
      const k=(geo.userData.shade?.[i/3]??1)*(material===cloth?1.18:1);
      data[i]=color.r*k; data[i+1]=color.g*k; data[i+2]=color.b*k;
    }
    if(material===cloth) {
      const pos=geo.attributes.position, uv=new Float32Array(pos.count*2);
      geo.computeBoundingBox();
      const size=geo.boundingBox.getSize(new T.Vector3());
      const flat=size.z>size.y, scale=Math.max(.107,size.x,size.z,Math.min(.5,size.y));
      for(let i=0;i<pos.count;i++) {
        const x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i);
        uv[i*2]=(x+.52*(flat?y:z))/scale;
        uv[i*2+1]=(hex===skin?.52:.02)+.46*(flat?z-geo.boundingBox.min.z:y-geo.boundingBox.min.y)/Math.max(.1,flat?size.z:size.y);
      }
      geo.setAttribute('uv',new T.BufferAttribute(uv,2));
    } else geo.deleteAttribute('uv');
    geo.setAttribute('color',new T.BufferAttribute(data,3)); return geo;
  }));
  const m=new T.Mesh(g,material); m.castShadow=m.receiveShadow=true; return m;
}

export function cyclist(bike) {
  const torso = [
    [denim,oval(0,1.105,.282,.164,.099,.125)],
    [tee,loft([[1.106,.151,.113,.28],[1.11,.183,.143,.28],[1.125,.185,.144,.274],[1.14,.179,.137,.27],[1.18,.175,.134,.254],[1.2,.179,.135,.248],[1.23,.166,.126,.235],[1.32,.161,.112,.206],[1.44,.196,.126,.15],[1.51,.214,.115,.12],[1.548,.196,.092,.105],[1.561,.143,.079,.095],[1.579,.063,.065,.09]],'shirt')],
    [0x203949,oval(0,1.567,.092,.086,.016,.081)],
    [skin,loft([[1.544,.086,.084,.085],[1.588,.063,.065,.073],[1.615,.059,.06,.062],[1.671,.065,.068,.046]])],
    [skin,loft([[1.622,.024,.035,-.016],[1.64,.058,.071,.007],[1.69,.077,.092,.016],[1.76,.083,.095,.019],[1.82,.065,.067,.02]])],
    [skin,oval(0,1.703,-.076,.014,.025,.02)],
    [0x2a1d15,oval(0,1.74,.067,.084,.093,.069)],
    [ink,oval(0,1.725,-.07,.079,.006,.008)],
    [ink,loft([[1.736,.079,.095,.028],[1.756,.106,.133,.029],[1.771,.111,.144,.031],[1.79,.11,.14,.032]])],
    [ivory,loft([[1.768,.112,.147,.031],[1.789,.114,.151,.033],[1.815,.11,.142,.03],[1.846,.093,.122,.025],[1.867,.067,.088,.023],[1.879,.035,.048,.022],[1.882,.001,.001,.022]])],
    [ink,oval(0,1.78,.182,.04,.013,.005)],
    [0xca3925,oval(0,1.78,.186,.033,.008,.003)],
  ];
  for(const s of [-1,1]) torso.push(
    [skin,oval(.081*s,1.701,.035,.015,.026,.016)],
    [ink,oval(.039*s,1.718,-.07,.038,.022,.012)],
    [ink,line(.004,[.07*s,1.725,-.07],[.085*s,1.726,0],[.083*s,1.71,.045])],
    [ink,line(.005,[.092*s,1.777,-.01],[.081*s,1.679,.008],[.05*s,1.629,-.013],[0,1.616,-.024])],
    [ink,line(.008,[.028*s,1.848,-.085],[.029*s,1.876,.017],[.03*s,1.856,.119],[.031*s,1.81,.171])],
    [ink,line(.007,[.07*s,1.844,-.035],[.07*s,1.861,.03],[.07*s,1.838,.113],[.07*s,1.81,.144])],
    [tee,line(.004,[.108*s,1.794,.078],[.09*s,1.792,.125],[.055*s,1.789,.165],[.036*s,1.788,.175])]);
  // Reflective yoke, articulated back pockets and a bound hem.
  for(const s of [-1,1]) torso.push(
    [0x78949a,line(.0035,[0,1.462,.271],[.08*s,1.47,.257],[.155*s,1.493,.211],[.193*s,1.52,.157])]);
  for(const i of [-1,0,1]) {
    const pocket=loft([[1.137,.034,.013,.399],[1.15,.048,.021,.398],[1.209,.048,.021,.374],[1.252,.046,.017,.347],[1.257,.045,.009,.343]]);
    const place=g=>g.translate(0,0,-.24).rotateY(i*.55).translate(.018*i,0,.249);
    torso.push([0x263e50,place(pocket)], [i===0?0xd39956:0x68828e,place(line(.003,[-.045,1.251,.348],[0,1.249,.365],[.045,1.251,.348]))]);
  }
  bike.body=painted(torso); bike.lean.add(bike.body);
  bike.limbs=[-1,1].map(s=>{
    const thigh=painted([[denim,loft([[-.15,.016],[-.11,.062],[.09,.088],[.43,.081],[.7,.065],[.84,.063],[1,.064],[1.08,.054],[1.13,.032],[1.145,.001]],'jeans')]]);
    const shin=painted([[denim,loft([[-.13,.008],[-.04,.056],[.12,.059],[.32,.063],[.72,.046],[.88,.045]],'jeans')],
      [0x597698,loft([[.86,.049],[.93,.048]])],[ivory,loft([[.9,.034],[1.05,.034]])]]);
    const arm=painted([[tee,loft([[-.199,.007],[-.18,.034],[-.115,.056],[.04,.073],[.25,.069],[.4,.064],[.48,.065],[.52,.066],[.53,.046]],'sleeve')],
      [0x65818a,loft([[.465,.068],[.477,.068]])],
      [skin,loft([[.5,.051],[.69,.049],[1,.039],[1.1,.02]])]]);
    const fore=painted([[skin,loft([[-.12,.008],[-.07,.034],[.04,.04,.038],[.19,.046,.043],[.36,.044,.039],[.57,.036,.034],[.79,.029,.026],[.94,.029,.024],[1,.028,.022],[1.07,.01]])],
      [ink,loft([[.864,.025],[.875,.032],[.91,.033],[.99,.031],[1.045,.025],[1.065,.01]])],
      [0x415767,loft([[.88,.0328],[.918,.0335]])],
      [0xc69454,loft([[.918,.0335],[.925,.0335]])]]);
    const foot=painted([[0xb49b77,oval(0,-.077,-.064,.052,.017,.137)], [ivory,oval(0,-.053,-.064,.053,.034,.137)],
      [ivory,oval(0,-.03,-.016,.049,.045,.086)], [tee,oval(0,-.032,.059,.037,.023,.012)],
      ...[0,1,2].map(i=>[0xc0baae,oval(0,-.003-i*.006,-.057-i*.015,.034,.004,.006)])]);
    // Hand local Z follows the swept grip; fingers curl around the outer edge.
    const palm = rows=>loft(rows).rotateZ(-Math.PI/2).rotateY(s<0?Math.PI:0).translate(0,.034,0);
    const hand=painted([
      [ink,palm([[-.078,.009,.014],[-.066,.027,.031],[-.048,.026,.032],[-.032,.023,.039],[-.009,.019,.045],[.009,.017,.044],[.021,.013,.039],[.027,.007,.033]])],
      [0x415767,palm([[-.065,.028,.032],[-.057,.029,.033],[-.053,.028,.034]])],
      [0xc98a49,palm([[-.057,.0295,.0335],[-.055,.0295,.034]])],
      [0x496171,oval(-s*.019,.052,0,.03,.008,.036)],
      ...[-1,1].map(t=>[0xd7ac72,line(.0012,[-s*.043,.056,.016*t],[-s*.026,.057,.028*t],[-s*.006,.055,.029*t],[s*.008,.05,.024*t])]),
      ...[-.006,.002].map(x=>[ivory,line(.0014,[s*(x-.017),.0595,-.015],[s*(x-.009),.0605,0],[s*(x-.017),.0595,.015])]),
      [ink,line(.015,[-s*.042,.03,-.014],[-s*.031,.016,-.038],[-s*.024,0,-.044])],
      [skin,line(.012,[-s*.026,.009,-.043],[-s*.019,-.012,-.043],[0,-.021,-.035])],
      ...[-.032,-.01,.011,.031].flatMap((z,i)=>{
        const x=s*[.03,.034,.032,.026][i], r=i===3?.009:.0104;
        return [[0x273440,line(r+.001,[0,.039,z],[x*.74,.031,z],[x,.015,z])],
          [0x3c4c58,oval(x*.53,.042,z,.013,.009,r*.93)],
          [skin,line(r,[x,.02,z],[x,.002,z],[x*.76,-.015,z],[x*.22,-.025,z])],
          [skin,oval(x*.22,-.025,z,r,r,r)],
          [0x819097,line(.001,[0,.052,z],[x*.5,.051,z],[x*.86,.04,z])]];
      })]);
    hand.position.set(.298*s,.4,.077); hand.rotation.y=s*.53; bike.bar.add(hand);
    bike.lean.add(thigh,shin,foot,arm,fore);
    return {s,thigh,shin,arm,fore,foot,hand};
  });
}

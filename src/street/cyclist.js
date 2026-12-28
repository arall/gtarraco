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


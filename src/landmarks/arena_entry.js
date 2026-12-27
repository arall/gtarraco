export function entrance({block,arch,face,point,far,ground,group,brick,clay,stone,iron}) {
  const d = 58.2;
  const [dx,,dz] = point(0,0,d+.4);
  const sill = ground.top(group.position.x+dx,group.position.z+dz);
  block(0,14,10,36.07,45,d,stone);
  block(0,14.38,36.07,36.3,45,58.36,0x797877);
  face(stone,point(-7,10,45),point(-7,36.3,45),point(7,36.3,45),point(7,10,45));
  block(0,14,10,19.65,46,d+.018,0xada08c);
  arch(0,12,23.45,1.5,true);
  block(0,3.04,sill-.25,sill+.06,d,58.65,stone);
  for (const x of [-1.5,0,1.5]) arch(x,30.3,32.7,.5);
  block(0,5.5,27,28.46,d,58.35,brick);
  block(0,5.6,30,30.29,d,58.49,clay);
  block(0,5.55,34.14,34.31,d,58.48,brick);

  // The raised parapet is backed by a flat roof. Wrap the coping over its crest.
  const profile = [[-3.1,36.3]];
  for(let i=0;i<=12;i++) profile.push([-Math.cos(i*Math.PI/12),37+.9*Math.sin(i*Math.PI/12)]);
  profile.push([3.1,36.3]);
  for(let i=1;i<profile.length;i++) {
    const p = (j,h,z) => point(profile[j][0],h ?? profile[j][1],z);
    const a = i-1;
    for(const z of [57.65,58.23]) {
      face(stone,p(a,36.1,z),p(i,36.1,z),p(i,null,z),p(a,null,z));
    }
    face(clay,p(a,null,58.48),p(i,null,58.48),p(i,null,57.65),p(a,null,57.65));
    face(brick,p(a,profile[a][1]-.22,58.48),p(i,profile[i][1]-.22,58.48),p(i,null,58.48),p(a,null,58.48));
  }
  for(let i=-4;i<=4;i++) block(i*.19,.125,35.3,35.96-.022*i*i,d,58.26,iron);

  for(const s of [-1,1]) {
    for(const x of [2.91,6.63]) {
      block(s*x,.86,10,36.52,57.55,58.55,brick);
      block(s*x,1.04,18,19.88,57.52,58.63,brick);
      block(s*x,1.12,35.1,35.41,57.52,58.7,clay);
      block(s*x,1.14,36.52,36.74,57.52,58.73,clay);
    }
    block(s*2.15,.62,18,23.45,d,58.43,brick);
    for(const y of [19.14,20.2,23.3,30.12,32.74,34.14,35.99]) {
      block(s*4.78,3.7,y,y+.15,d,y>34?58.76:58.39,brick);
      block(s*7,.34,y,y+.15,46.75,58.1,brick);
    }
    for(const z of [47.48,52.66,57.79]) block(s*7,.52,10,36.28,z-.34,z+.34,brick);
    block(s*7,.86,35.94,36.19,46.7,58.52,clay);
    for(const z of [50.05,55.22]) {
      sideArch(s,z,19.95,23.78,1.56);
      for(const u of [-.88,.88]) {
        sideArch(s,z+u,26.13,28.15,.59);
        sideArch(s,z+u,30.3,32.74,.59);
      }
      block(s*7,.4,25.87,26.06,z-2.22,z+2.22,brick);
    }

    // Two original folded ribbons on dark hanging panels.
    const x = s*4.77;
    block(x,2.08,23.55,29.88,d,58.44,0x192b3c);
    for(const y of [23.55,29.88]) block(x,2.2,y,y+.065,58.4,58.51,iron);
    if(far) continue;
    const ribbon = (i,k) => point(x+s*(.72*Math.sin(i*.46)+k),24.3+i*.25,58.46);
    for(let i=0;i<19;i++) {
      const tint = i%7<3 ? 0xf1bf77 : s<0 ? 0xe75a38 : 0x54be98;
      face(tint,ribbon(i,-.24),ribbon(i,.24),ribbon(i+1,.24),ribbon(i+1,-.24));
    }
    for(const y of [23.92,29.52]) block(x,1.7,y,y+.04,58.44,58.47,stone);
    for(let j=0;j<12;j++) block(s*(3.49+j*.23),.12,35.49,36,d,58.53,clay);
    // Brick corbels below the banner fixings.
    for(let i=-4;i<=4;i++) block(x+i*.235,.12,23.25,23.47,d,58.46,brick);
  }

  function sideArch(s,z,base,spring,r) {
    const p = (u,y,t=.03) => point(s*(7+t),y,z-s*u);
    const arc = (i,l) => p(l*Math.cos(i*Math.PI/12),spring+l*Math.sin(i*Math.PI/12));
    const glass = r>1 ? 0x493036 : 0x25303a;
    face(glass,p(-r,base),p(r,base),p(r,spring),p(-r,spring));
    for(let i=0;i<12;i++) {
      face(glass,p(0,spring),arc(i,r),arc(i+1,r));
      face(i%2?brick:clay,arc(i,r),arc(i,r+.21),arc(i+1,r+.21),arc(i+1,r));
    }
    if(far) return;
    for(const u of [-r-.1,r+.1]) block(s*7,.35,base,spring,z+u-.1,z+u+.1,brick);
    if(r<1) {
      for(let i=-2;i<=2;i++) block(s*7,.24,base,base+.69,z+i*.22-.038,z+i*.22+.038,brick);
      for(let i=0;i<4;i++) block(s*7,.28,base+i*.22,base+i*.22+.07,z-r,z+r,clay);
    } else {
      for(let i=-3;i<=3;i++) block(s*7,.19,spring,spring+Math.sqrt(r*r-i*i*.16),z+i*.4-.03,z+i*.4+.03,stone);
      block(s*7,.34,spring-.12,spring,z-r,z+r,clay);
    }
  }

  if(far) return;
  const letters = {T:[31,4,4,4,4,4,4],A:[14,17,17,31,17,17,17],R:[30,17,17,30,20,18,17],
    C:[15,16,16,16,16,16,15],O:[14,17,17,17,17,17,14],E:[31,16,16,30,16,16,31],N:[17,25,25,21,19,19,17]};
  for(const [i,c] of [...'TARRACO ARENA'].entries()) {
    letters[c]?.forEach((row,j)=>{
      for(let k=0;k<5;k++) if(row & (16>>k)) {
        const x=(i-6)*.24+(k-2)*.039, y=29.06-j*.04;
        const p=(a,b)=>point(x+a,y+b,58.31);
        face(0x171d29,p(0,0),p(.054,0),p(.054,.054),p(0,.054));
      }
    });
  }
}

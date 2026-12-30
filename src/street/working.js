import * as THREE from 'three';
import models from './working.json';
import { LAYERS, taken } from './livery.js';

// The viewers import these models up front. The city loads them on the first call.
const box = (x, y, X, Y) => [[x,y],[X,y],[X,Y],[x,Y]];
const round = (x, y, r) => Array.from({ length: 32 }, (_, i) => [x + r*Math.cos(i*Math.PI/16), y + r*Math.sin(i*Math.PI/16)]);
const paint = colour => [taken(colour), 255];

// Roof fittings share the skin's material and draw. The last argument is the same
// surface code as in car.js: 1 plastic, 2 metal, 4 blue lens; extra codes below.
function fittings({ L, top }, slices = 10, rows = 5) {
  const parts = [];
  function add(g, shade) {
    g.deleteAttribute('uv');
    g.setAttribute('dark', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(shade), 1));
    parts.push(g);
  }
  function block(x, y, z, w, h, l, shade, angle = 0) {
    add(new THREE.BoxGeometry(w,h,l).rotateZ(angle).translate(x,y,z), shade);
  }
  function pod(x, s, dy, w, h, l, shade) {
    add(new THREE.SphereGeometry(1,slices,rows).scale(w,h,l).translate(x,top(s)+dy,(s-.5)*L), shade);
  }
  return { parts, block, pod };
}

function taxiRoof(f, far) {
  const { parts, block, pod } = fittings(f), y = f.top(.49), z = -.01*f.L;
  block(0,y+.012,z,.48,.033,.174,1);
  block(0,y+.094,z,.46,.14,.15,5);
  for (const q of [-1,1]) {
    block(0,y+.099,z+q*.076,.255,.107,.005,1);
    block(-q*.17,y+.099,z+q*.076,.066,.104,.006,6);
    if (far) continue;
    // The two faces of the roof sign read left to right from opposite ends.
    const stroke = (x,h,a,b) => block(q*(x+a)/2,y+.1+(h+b)/2,z+q*.08,Math.hypot(a-x,b-h)+.008,.011,.004,7,Math.atan2(b-h,q*(a-x)));
    stroke(-.108,.035,-.056,.035); stroke(-.082,.035,-.082,-.035);
    stroke(-.05,-.035,-.024,.035); stroke(-.024,.035,.002,-.035); stroke(-.042,-.012,-.006,-.012);
    stroke(.016,.035,.067,-.035); stroke(.016,-.035,.067,.035); stroke(.093,-.035,.093,.035);
    pod(q*.51,.68,-.002,.025,.034,.91,2);
    for (const s of [.512,.85]) block(q*.51,f.top(s)+.005,(s-.5)*f.L,.045,.075,.119,1);
  }
  return parts;
}

function taxiPaint({ L, belt }, { side }) {
  const x = .294*L, y = belt(.294), height = y-.33;
  // Tiny alternating red and yellow squares along the diagonal of the front door.
  const p = (i,j) => [x+.53*j/36+.022*i, y-height*j/36+.017*i];
  side.inside(box(x,.33,x+1,y), () => {
    side.fill('gold',[p(0,0),p(6,0),p(6,40),p(0,40)]);
    for (let j=0;j<40;j++) for (let i=j%2;i<6;i+=2)
      side.fill('scarlet',[p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1)]);
  });
  // Small crowned city shield, above the licence number.
  const at = x+.612;
  side.fill('brass',[[at-.055,.774],[at+.055,.774],[at+.047,.688],[at,.66],[at-.047,.688]],.007);
  side.fill('gold',round(at,.724,.041));
  for (let j=-1;j<=1;j++) side.stroke('scarlet',[[at+j*.021,.695],[at+j*.021,.751]],.009);
  side.stroke('brass',[-2,-1,0,1,2].map(i=>[at+i*.023,.796-.016*(i%2===0?0:1)]),.014);
}

function taxiDetails({ H }, { ends: [nose] }) {
  for (const q of [-1,1]) for (let i=0;i<9;i++) {
    const x = q*(.016+.04*i);
    nose.stroke('chrome',[[x,.414*H],[x*1.1,(i<3?.517:.54)*H]],.009);
  }
}

function lettering({ g, k, big, L, say }, draw) {
  for (const [row, reverse] of [[LAYERS.left,false],[LAYERS.right,true]]) {
    g.setTransform(k,0,0,k,0,row*big*k);
    const x = s => reverse ? L-s : s, y = h => LAYERS.foot+1.4*big-h;
    draw((words,s,h,height,width) => say('black',words,x(s),y(h),height,width,'center',700));
  }
}

const taxi = {
  equipment: taxiRoof,
  paints: { gold: paint('#ffbf00'), scarlet: paint('#b32019'), brass: paint('#79431c') },
  livery: { of: 'taxi', draw: taxiPaint, details: taxiDetails, words: ctx => lettering(ctx, text => text('42',.294*ctx.L+.612,.584,.046,.064)) },
  // White-on-blue rear plate, including the variable digits sampled from the sheet.
  trimShader: `if (n.z > .7 && abs(vOn.x)<.26 && abs(vOn.y-plates.y)<.055 && vDark<.1)
      look.rgb=mix(vec3(.94),vec3(.004,.042,.34),smoothstep(.02,.75,look.r));
    if(vDark>6.5) look=vec4(1.,.7,.025,0.);
    else if(vDark>5.5) look=vec4(.005,.83,.11,.35);
    else if(vDark>4.5) look=vec4(.81,.82,.77,0.);`,
};

function semRoof(f, far) {
  // 24 small lenses and mounts up close; only the four corners at a distance.
  const { parts, pod } = far ? fittings(f,6,3) : fittings(f,8,4);
  for (const q of [-1,1]) {
    for (const s of [.346,.934]) pod(q*.594,s,-.012,.202,.088,.252,4);
    if (far) continue;
    for (const s of [.457,.59,.726,.844]) {
      pod(q*.802,s,-.045,.104,.066,.261,1);
      pod(q*.826,s,-.04,.093,.053,.232,4);
    }
    for (const s of [.319,.966]) pod(q*.207,s,-.002,.18,.054,.116,4);
  }
  return parts;
}

function semPaint({ L, W, H, axles }, { side, top, ends: [nose] }) {
  side.fill('lemon',box(0,0,L,H+.02)); top.fill('lemon',box(0,0,L,W/2));
  nose.fill('lemon',box(-W/2,0,W/2,H)); nose.fill('trim',box(-W/2,0,W/2,1.017));
  side.fill('trim',[[0,0],[1.01,0],[1.01,.68],[.31,.76],[0,1.05]]);
  side.fill('green',[[.19,.843],[.53,1.114],[.9,1.197],[1.49,.66],[.51,.66]]);
  for (const [a,b] of [[2.08,3.49],[4.79,L]])
    side.fill('green',[[a,1.283],[b,1.283],[Math.min(L,b+.45),.66],[a+.45,.66]]);
  side.fill('trim',box(1,.522,L,.704)); side.fill('trim',box(3.59,1.273,L-.216,1.325));
  for (const x of [1.57,3.652,5.66]) side.fill('amber',box(x,.56,x+.079,.601),.009);
  for (const [a,b,count] of [[1.462,axles[1]-.435,13],[axles[1]+.44,L,4]]) {
    side.fill('lime',box(a,.302,b,.521));
    const step = (b-a)/count;
    for (let i=0;i<count;i+=2) side.fill('blood',box(a+i*step,.306,a+(i+1)*step,.518));
  }
  for (let j=0;j<4;j++) {
    side.fill('blood',box(3.858+j*.157,1.566,3.954+j*.157,1.662));
    side.fill('blood',box(1.519+j*.026,.826,1.534+j*.026,.942));
  }
  side.fill('paint',round(5.17,1.776,.188));
  for (let i=0;i<26;i++) side.fill('gold',box(1.93+i*.147,2.476,2.032+i*.147,2.51));
  for (const s of [.29,.53]) top.fill('blood',box(s,.376,s+.134,.51));
  top.fill('trim',box(.64,.412,.796,.766),.014);
  for (let i=0;i<6;i++) top.stroke('mesh',[[.65+.024*i,.42],[.65+.024*i,.752]],.009);
}

function rearDoors({ W, H }, tail) {
  const half = W/2;
  tail.fill('lemon',box(-half,0,half,H)); tail.fill('trim',box(-half,0,half,.436));
  for (const q of [-1,1]) {
    const panel = box(0,.445,q*.83,1.37);
    tail.fill('lime',panel);
    tail.inside(panel, () => {
      for (let i=0;i<6;i++) {
        const y = .41+i*.31;
        tail.fill('blood',[[0,y],[q*.84,y-.644],[q*.84,y-.492],[0,y+.152]]);
      }
    });
    const pane = box(q*.092,1.423,q*.704,2.035);
    tail.fill('frame',pane,.057); tail.fill('glass',pane,.038);
    tail.text('chrome',[q*.394,1.578],q<0?'emergències':'mèdiques',.059);
    tail.stroke('joint',[[q*.825,.45],[q*.825,1.69],[q*.751,2.29],[0,2.29]],.012);
    tail.fill('blue',box(q*.468,.923,q*.61,.984),.015);
  }
  tail.stroke('joint',[[0,.445],[0,2.29]],.022);
  tail.fill('trim',box(.055,1.099,.235,1.156),.01);
  tail.text('trim',[0,2.187],'AMBULÀNCIA',.105);
  tail.fill('ruby',box(-.172,2.342,.172,2.384));
}

function semDetails(f, { side, ends: [nose] }) {
  for (let i=0;i<3;i++) nose.stroke('chrome',[[0,.316*f.H],[.088*Math.sin(i*2*Math.PI/3),.316*f.H+.088*Math.cos(i*2*Math.PI/3)]],.014);
  // Six arms on the frosted sliding-door window.
  const cx = 3.18, cy = 1.754;
  for (const [ink,width] of [['chrome',.129],['badge',.104]]) for (let j=0;j<3;j++) {
    const dx = Math.sin(j*Math.PI/3)*.219, dy = Math.cos(j*Math.PI/3)*.219;
    side.stroke(ink,[[cx-dx,cy-dy],[cx+dx,cy+dy]],width);
  }
  side.stroke('chrome',[[cx,cy-.17],[cx,cy+.17]],.014);
  side.stroke('chrome',Array.from({length:24},(_,i)=>[cx+.029*Math.sin(i*.75),cy-.125+i*.011]),.009);
  side.fill('blue',box(.654,.902,.75,.935),.012);
  for (const q of [-1,1]) nose.fill('blue',box(q*.54,.64,q*.61,.694),.011);
}

function semWords(ctx) {
  lettering(ctx, text => {
    text('AMBULÀNCIA',2.946,2.247,.149,1.26);
    text('112',5.17,1.724,.103,.235);
    text('emergències',4.141,1.817,.073,.644); text('mèdiques',4.061,1.724,.073,.48);
    text('Generalitat',1.832,.892,.047,.291); text('de Catalunya',1.848,.829,.047,.323);
    text('5202',5.514,1.064,.091,.324);
  });
  const {g,k,big,W,say} = ctx;
  g.setTransform(0,-k,-k,0,.49*k,(LAYERS.top*big+W/2)*k);
  say('black','emergències',0,0,.078,.65,'center'); say('black','mèdiques',0,.11,.078,.51,'center');
  // Mirror writing above the steep windscreen, projected with the windscreen itself.
  g.setTransform(0,k,-k,0,1.66*k,(LAYERS.top*big+W/2)*k);
  say('black','AMBULÀNCIA',0,0,.068,1.11,'center',800);
}

const sem = {
  equipment: semRoof, rearDoors,
  paints: { lemon: paint('#ffeb30'), green: paint('#008557'), lime: paint('#e4f80e'), gold: paint('#ecba00'), blood: paint('#c41822') },
  livery: { of: 'sem', draw: semPaint, details: semDetails, words: semWords },
};

export const working = Object.fromEntries(Object.entries(models).map(([id, model]) => {
  const fittings = { taxi, sem }[model.look.livery.of];
  return [id, { ...model, look: { ...model.look, ...fittings } }];
}));

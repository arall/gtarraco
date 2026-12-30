import * as THREE from 'three';

// Fleet 349. Door side estimated from 358. Canvas units in centimetres.
export function livery(body,number=349) {
  const red='#e20c27', dark='#11141d';
  function panel(w,h,x,y,z,yaw,scale,draw,lit=false) {
    const canvas=document.createElement('canvas');canvas.width=w*scale;canvas.height=h*scale;
    const c=canvas.getContext('2d');c.scale(scale,scale);draw(c);
    const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
    const Material=lit?THREE.MeshBasicMaterial:THREE.MeshStandardMaterial;
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w/100,h/100),new Material({map,alphaTest:.45}));
    mesh.rotation.y=yaw;mesh.position.set(x,y,z);body.add(mesh);
  }
  for(const side of [-1,1]){
    panel(1200,102,side*1.257,.8,0,side*Math.PI/2,1.5,c=>{
      c.fillStyle='#f4f3ef';c.fillRect(0,0,1200,102);
      c.save();c.transform(1,0,.55,1,0,0);c.fillStyle=red;
      for(const [x,w] of [[-80,194],[122,45],[176,35],[233,24],[294,14],[350,5],[803,5],[858,13],[914,25],[973,36],[1020,200]])c.fillRect(x,0,w,102);
      c.restore();c.fillStyle='#6a6467';for(const x of [150,400,780,1050])c.fillRect(x,0,1,102);
      for(const x of [300,900]){
        c.save();c.globalCompositeOperation='destination-out';c.beginPath();c.arc(x,80,61,Math.PI,2*Math.PI);c.lineTo(x+61,110);c.lineTo(x-61,110);c.fill();c.restore();
      }
      if(side>0)for(const x of [82,526,1118])c.clearRect(x-74,0,148,102);
    });
    panel(1200,39,side*1.255,2.715,0,side*Math.PI/2,1.5,c=>{
      c.fillStyle=dark;c.fillRect(0,0,1200,39);
      if(side>0){
        c.fillStyle='white';c.font='bold 11px sans-serif';c.textAlign='center';
        for(const x of [82,526,1118])c.fillText(x>1000?'ENTRADA':'SORTIDA',x,36);
        c.fillStyle='#ffb33c';c.font='bold 22px monospace';c.fillText('21',800,29);
        c.fillStyle=red;c.fillText(String(number),1169,22);
      }
    });
  }
  panel(229,43,0,2.704,-6.014,Math.PI,4,c=>{
    c.fillStyle=dark;c.fillRect(0,0,229,43);c.fillStyle='#ffaf35';c.font='bold 36px monospace';c.fillText('21',8,35);
    c.font='bold 18px monospace';c.fillText('ESTACIÓ-PG.TORROJA',53,19,168);c.fillText('P.I.TARRACO-ESTACIÓ',53,37,168);
  },true);
  panel(248,85,0,.73,-6.03,Math.PI,4,c=>{
    c.fillStyle=red;c.fillRect(0,0,248,85);
    for(const side of [0,1]){
      c.save();if(side){c.translate(248,0);c.scale(-1,1);}
      c.fillStyle='#302a32';c.beginPath();c.moveTo(0,40);c.lineTo(34,40);c.lineTo(56,62);c.lineTo(0,62);c.fill();
      c.fillStyle='#dddde0';c.beginPath();c.moveTo(2,42);c.lineTo(33,42);c.lineTo(51,60);c.lineTo(2,60);c.fill();
      c.strokeStyle='#747983';c.lineWidth=1.6;for(const x of [14,30]){c.beginPath();c.arc(x,51.8,6.8,0,2*Math.PI);c.stroke();}
      c.restore();
    }
    c.fillStyle='white';c.font='bold 17px sans-serif';c.fillText(String(number),77,27);
    c.fillStyle='#124c9c';c.fillRect(59,11,15,17);c.fillStyle='white';c.font='14px sans-serif';c.fillText('♿',59,24);
    if (number===349) { c.fillRect(96,69,56,12);c.fillStyle=dark;c.font='bold 10px monospace';c.fillText('6436 DBX',101,78); }
    c.font='italic bold 7px sans-serif';c.fillText('CITARO',156,45);
    c.translate(124,44);c.strokeStyle='#cfced3';c.lineWidth=1.6;c.beginPath();c.arc(0,0,13.6,0,Math.PI*2);c.fill();c.stroke();
    for(let i=0;i<3;i++){c.beginPath();c.moveTo(0,0);c.lineTo(0,-13.5);c.stroke();c.rotate(2*Math.PI/3);}
  });
}

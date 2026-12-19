import * as T from './three.module.js';
import { mergeGeometries } from './BufferGeometryUtils.js';

// July 2004 Blue Marble, NASA Earth Observatory. Simulate a printed, varnished
// chart at material creation time. The geographic base stays equirectangular.
function printedMap(source) {
  const c=document.createElement('canvas'), w=c.width=2048,h=c.height=w/2;
  const g=c.getContext('2d',{willReadFrequently:true});
  if (!g || !source.image?.width) return source;
  g.drawImage(source.image,0,0,w,h);
  const frame=g.getImageData(0,0,w,h), p=frame.data,sea=new Uint8Array(w*h);
  for(let i=0;i<sea.length;i++){
    const j=i*4;
    sea[i]=p[j+2]>p[j]+6 && p[j+2]>p[j+1]+3 && p[j]<115;
  }
  let seed=217;
  for(let i=0;i<sea.length;i++){
    const j=4*i;
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const grain=(seed>>>27)-15;
    const value=(p[j]*.5+p[j+1]*.4+p[j+2]*.1);
    const edge=(sea[i]!==sea[i-1]||sea[i]!==sea[i-w])?60:0;
    const dye=grain-edge;
    if(sea[i]){
      const v=dye+Math.min(15,value*.35);
      p[j]=223+v;p[j+1]=189+v;p[j+2]=135+v;
    }else{
      const v=dye+Math.min(104,value*.72);
      p[j]=81+v+p[j]*.17;p[j+1]=84+v*.78;p[j+2]=56+v*.63;
    }
  }
  g.putImageData(frame,0,0);
  g.strokeStyle='rgba(58,31,9,.48)';
  for(let i=0;i<36;i++){
    g.lineWidth=i%3?.8:1.55;g.beginPath();g.moveTo(i*w/36,0);g.lineTo(i*w/36,h);
    if(i<18){g.moveTo(0,i*w/36);g.lineTo(w,i*w/36)}
    g.stroke();
  }
  g.textAlign='center';g.fillStyle='#412a17';g.lineJoin='round';
  for(const [name,x,y] of [['E U R O P E',14,52],['A F R I C A',17,12],['A S I A',91,49],['A U S T R A L I A',134,-25],['N O R T H',-106,52],['A M E R I C A',-99,44],['S O U T H',-60,-7],['A M E R I C A',-59,-14],['Atlantic Ocean',-34,25],['Indian Ocean',74,-23],['Pacific Ocean',-131,-16],['Pacific Ocean',154,21]]){
    g.save();g.translate((x+180)*w/360,(90-y)*h/180);
    g.scale(1/Math.cos(y*Math.PI/180),1);
    g.font=name.includes('Ocean')?'italic 22px Georgia, serif':'bold 16px Georgia, serif';
    g.strokeStyle='#e7c181b5';g.lineWidth=2;g.strokeText(name,0,0);g.fillText(name,0,0);g.restore();
  }
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  return tex;
}

export function globe(wood,map){
  const root=new T.Group();root.name='Terrestrial globe';
  const brass=new T.MeshStandardMaterial({color:0xc79548,metalness:.46,roughness:.27});
  const dark=wood.clone();dark.color.multiplyScalar(.47);
  const ivory=new T.MeshStandardMaterial({color:0xefcd86,roughness:.45});
  const face=new T.MeshStandardMaterial({map:printedMap(map),roughness:.47});
  const parts=new Map(), pi=Math.PI;
  const h=1.05,tilt=-23.44*pi/180;
  function add(m,g,x=0,y=0,z=0){
    g.translate(x,y,z);
    if(!parts.has(m))parts.set(m,[]);
    parts.get(m).push(g);
  }
  const lathe=(m,points,x=0,z=0,n=28)=>
    add(m,new T.LatheGeometry(points.map(([y,r])=>new T.Vector2(r,y)),n),x,0,z);
  const rail=(m,r,y,t)=>add(m,new T.TorusGeometry(r,t,8,96).rotateX(pi/2),0,y,0);
  // Tripod and equal-radius stretchers converge on the meridian socket.
  for(let i=0;i<3;i++){
    const a=pi*(i*2/3-.5),x=.336*Math.cos(a),z=.336*Math.sin(a);
    lathe(brass,[[0,0],[0,.026],[.007,.03],[.025,.028],[.032,.021]],x,z);
    lathe(wood,[[.026,.022],[.044,.032],[.052,.031],[.068,.022],[.11,.018],[.126,.028],[.14,.026],[.15,.019],[.235,.028],[.262,.025],[.276,.021],[.527,.014],[.602,.019],[.646,.029],[.67,.028],[.684,.02],[.879,.016],[.908,.024],[.93,.031],[.953,.025],[.972,.021],[.994,.032],[1.028,.028]],x,z);
    for(const y of [.123,.642,.939,.997]){
      lathe(brass,[[y,.027],[y+.004,.031],[y+.01,.03],[y+.012,.025]],x,z);
    }
    const curve=new T.CatmullRomCurve3([
      new T.Vector3(0,.564,0),new T.Vector3(.49*x,.571,.49*z),
      new T.Vector3(.83*x,.617,.83*z),new T.Vector3(x,.655,z)
    ]);
    add(wood,new T.TubeGeometry(curve,24,.02,10));
    add(wood,new T.CylinderGeometry(.013,.013,.336,10).rotateZ(pi/2).rotateY(-a),x/2,.132,z/2);
  }
  lathe(wood,[[.076,0],[.09,.024],[.101,.031],[.124,.043],[.137,.045],[.151,.034],[.166,.021],[.187,.025],[.207,.02],[.238,.01],[.272,0]]);
  lathe(brass,[[.114,.042],[.119,.045],[.125,.046],[.131,.046]]);
  lathe(wood,[[.489,0],[.499,.024],[.521,.028],[.542,.036],[.558,.054],[.577,.05],[.597,.036],[.608,.026],[.644,.022],[.676,.03],[.688,.024],[.703,.038],[.722,.038],[.724,0]]);
  lathe(brass,[[.706,.039],[.721,.041],[.726,.037],[.73,.014],[.735,0]]);
  // Wooden horizon ring and thousandth-scale graduation details.
  lathe(wood,[[1.024,.326],[1.024,.35],[1.03,.359],[1.043,.362],[1.053,.361],[1.058,.355],[1.058,.325],[1.024,.326]],0,0,96);
  rail(brass,.361,1.05,.003);rail(dark,.356,1.03,.005);
  lathe(ivory,[[1.0585,.351],[1.0585,.33]],0,0,96);
  for(let j=0;j<120;j++){
    const a=j*pi/60, r=.346-(j%5===0?.004:0);
    add(dark,new T.BoxGeometry(j%5===0?.017:.008,.00085,.0016).rotateY(a),r*Math.cos(a),1.059,-r*Math.sin(a));
  }
  add(brass,new T.TorusGeometry(.317,.0085,10,128),0,h);
  add(brass,new T.CylinderGeometry(.008,.008,.69,20).rotateZ(tilt),0,h);
  for(const s of [-1,1]){
    add(brass,new T.SphereGeometry(.014,20,12),-s*.335*Math.sin(tilt),h+s*.335*Math.cos(tilt),0);
    add(dark,new T.CylinderGeometry(.024,.024,.004,20).translate(0,s*.305,0).rotateZ(tilt),0,h);
  }
  add(face,new T.SphereGeometry(.304,80,48).rotateY(-pi/2+.24).rotateZ(tilt),0,h);
  for(const [m,gs] of parts){
    const mesh=new T.Mesh(mergeGeometries(gs,false),m);
    mesh.castShadow=mesh.receiveShadow=true;root.add(mesh);
    gs.forEach(g=>g.dispose());
  }
  return root;
}

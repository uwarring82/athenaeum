import * as T from './three.module.js';
import { mergeGeometries } from './BufferGeometryUtils.js';

const PI=Math.PI, V=T.Vector3;

// Loft a stack of rounded rectangular sections. Profile entries give height
// above the base and horizontal inset, both in metres.
function field(w,d,r,profile) {
  const pos=[],uv=[],ix=[],N=24;
  profile.forEach(([h,inset],j)=>{
    const a=w/2-inset, b=d/2-inset, q=Math.max(.0002, Math.min(r-inset,a,b));
    for(let i=0;i<N;i++){
      const quadrant=Math.floor(i/6), angle=(quadrant+(i%6)/5)*PI/2;
      const x=(quadrant===0||quadrant===3?1:-1)*(a-q)+Math.cos(angle)*q;
      const z=(quadrant<2?1:-1)*(b-q)+Math.sin(angle)*q;
      pos.push(x,h,z); uv.push(.5+x/w,.5+z/d);
      if(j){
        let s=(j-1)*N+i, t=(j-1)*N+(i+1)%N;
        ix.push(s,s+N,t,t,s+N,t+N);
      }
    }
  });
  const k=N*(profile.length-1);
  for(let i=1;i<N-1;i++)ix.push(0,i,i+1,k,k+i+1,k+i);
  return geometry(pos,uv,ix);
}

function geometry(pos,uv,ix){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(ix); g.computeVertexNormals();
  return g;
}

function texture(n,m,fn) {
  const bytes=new Uint8Array(n*m*4);
  for(let j=0;j<m;j++)for(let i=0;i<n;i++)bytes.set(fn(i/n,j/m),4*(j*n+i));
  const map=new T.DataTexture(bytes,n,m,T.RGBAFormat);
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}

export function makeDesk(wood){
  const root=new T.Group(), batches=new Map();
  root.name='Writing desk';
  const standard=(color,roughness=.58,metalness=0,extra={})=>
    new T.MeshStandardMaterial({color,roughness,metalness,...extra});
  const brass=standard(0xc89142,.28,.45), antique=standard(0x86552a,.43,.32);
  const gold=standard(0xf6cf75,.32,.28);
  const dark=wood.clone();dark.color.multiplyScalar(.47);
  const light=wood.clone();light.color.multiplyScalar(1.34);
  const ink=standard(0x171820,.19,.15);
  let seed=814;
  const grain=texture(256,256,()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const c=165+(seed>>>26);
    return [c,c,c,255];
  });
  grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(3,3);
  const hide={map:grain,bumpMap:grain,bumpScale:.0011};
  const green=standard(0x1c493b,.6,0,hide), leather=standard(0x8d3c26,.49,0,hide);
  const shadowTex=texture(96,96,(u,v)=>{
    let f=Math.max(0,1-Math.hypot(u-.5,v-.5)*2);
    return [255,255,255,Math.round(255*f*f*(3-2*f))];
  });
  const shade=new T.MeshBasicMaterial({map:shadowTex,color:0x160b05,transparent:true,opacity:.61,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const add=(m,g,x=0,y=0,z=0)=>{
    g.translate(x,y,z);
    if(!batches.has(m))batches.set(m,[]);
    batches.get(m).push(g);
    return g;
  };
  const box=(m,x,y,z,w,h,d)=>add(m,new T.BoxGeometry(w,h,d),x,y,z);
  const slab=(m,x,y,z,w,h,d,r=.015,e=.002)=>{
    e=Math.min(h*.45,e);
    return add(m,field(w,d,r,[[0,e],[e,0],[h-e,0],[h,e]]),x,y,z);
  };
  const round=(m,x,z,points,n=24)=>
    add(m,new T.LatheGeometry(points.map(([h,r])=>new T.Vector2(r,h)),n),x,0,z);
  const orb=(m,x,y,z,w,h=w,d=w,n=12)=>add(m,new T.SphereGeometry(1,n,8).scale(w,h,d),x,y,z);
  function bar(m,a,b,r,r2=r,s=10){
    const from=new V(...a),to=new V(...b),v=to.clone().sub(from);
    const g=new T.CylinderGeometry(r2,r,v.length(),s);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),v.normalize()));
    add(m,g,...from.lerp(to,.5).toArray());
  }
  function line(m,pts,r,s=18,closed=false){
    const path=new T.CatmullRomCurve3(pts.map(p=>new V(...p)),closed);
    add(m,new T.TubeGeometry(path,s,r,6,closed));
  }
  const ao=(x,y,z,w,d)=>add(shade,new T.PlaneGeometry(w,d).rotateX(-PI/2),x,y,z);
  // Double moulded edge with a thin brass reveal.
  slab(dark,0,.7,0,2.074,.039,.984,.03,.008);
  slab(wood,0,.723,0,2.111,.018,1.016,.031,.006);
  slab(antique,0,.74,0,2.116,.005,1.022,.03,.001);
  add(wood,field(2.15,1.05,.034,[[0,.013],[.003,.009],[.008,.003],[.015,0],[.029,0],[.034,.003],[.036,.007]]),0,.744,0);

  // Turned legs, cast sabots, and independent drawer banks.
  for(const s of [-1,1]){
    for(const z of [-.395,.395]){
      const x=s*.915;
      ao(x,.003,z,.32,.32);
      round(antique,x,z,[[0,.001],[0,.037],[.012,.041],[.03,.041],[.04,.035],[.05,.044],[.055,.042]]);
      round(wood,x,z,[[.048,.04],[.06,.049],[.075,.05],[.093,.037],[.112,.033],[.316,.052],[.331,.061],[.34,.054],[.348,.047],[.36,.053],[.38,.066],[.397,.069],[.416,.056],[.427,.059]]);
      round(brass,x,z,[[.09,.038],[.096,.04],[.104,.038],[.108,.036]]);
      round(antique,x,z,[[.316,.052],[.322,.056],[.327,.055]]);
      for(let j=0;j<12;j++){
        const a=PI*j/6,dx=Math.cos(a),dz=Math.sin(a);
        bar(light,[x+.032*dx,.117,z+.032*dz],[x+.05*dx,.313,z+.05*dz],.0035,.005,6);
      }
      box(wood,x,.566,z,.137,.292,.137);
      slab(dark,x,.414,z,.155,.018,.155);
      slab(light,x,.432,z,.145,.011,.145);
    }
    const cx=.642*s;
    box(dark,cx,.571,0,.498,.282,.882);
    slab(wood,cx,.414,0,.53,.024,.935,.017,.007);
    box(wood,s*.408,.571,0,.033,.269,.926);
    // Recessed side panelling.
    box(dark,s*.958,.573,0,.039,.262,.67);
    box(wood,s*.979,.573,0,.011,.217,.603);
    box(light,s*.985,.573,0,.009,.184,.57);
    for(const y of [.464,.682])box(wood,s*.984,y,0,.013,.013,.629);
    for(let j=0;j<3;j++){
      const y=.481+.09*j;
      box(wood,s*.637,y,.451,.411,.084,.025);
      box(light,s*.637,y,.464,.382,.066,.007);
      pull(.637*s,y);
    }
  }
  function pull(x,y){
    orb(antique,x,y,.468,.056,.021,.005);
    for(const u of [-1,1]){
      orb(brass,x+.04*u,y,.473,.01,.01,.012);
      orb(gold,x+.04*u,y,.483,.0055);
    }
    line(brass,[[x-.041,y,.479],[x-.034,y-.016,.49],[x,y-.025,.492],[x+.034,y-.016,.49],[x+.041,y,.479]],.0036);
  }
  box(dark,0,.653,0,.787,.124,.895);
  box(wood,0,.651,.451,.769,.109,.024);
  box(light,0,.651,.464,.72,.082,.007);
  for(const x of [-.228,.228])pull(x,.657);
  orb(brass,0,.648,.47,.02,.025,.004);
  orb(ink,0,.652,.474,.004,.006,.001);
  box(ink,0,.644,.474,.006,.012,.002);

  // Inlaid tooled morocco writing surface.
  slab(dark,0,.78,.045,1.174,.004,.713,.036);
  slab(green,0,.784,.045,1.158,.003,.699,.032);
  for(const i of [0,.007]){
    const x=.554-i,z=.326-i,y=.78735;
    for(const s of [-1,1]){
      box(gold,s*x,y,.045,.00135,.00045,z*2);
      box(gold,0,y,.045+s*z,x*2,.00045,.00135);
      for(const q of [-1,1]){
        const a=s*(x-.027),b=.045+q*(z-.027);
        add(gold,new T.TorusGeometry(.026-i,.00066,5,30).rotateX(-PI/2),a,y,b);
        if(!i)add(gold,new T.BoxGeometry(.012,.0005,.012).rotateY(PI/4),a,y,b);
      }
    }
  }

  // Brass and cased green glass banker's light.
  const lx=-.785,lz=-.21;
  ao(lx,.7806,lz,.43,.36);
  round(antique,lx,lz,[[.78,0],[.78,.116],[.785,.123],[.79,.124],[.798,.116],[.804,.114],[.809,.098],[.81,.092],[.82,.077],[.828,.065],[.83,0]],48);
  for(const [h,r] of [[.795,.119],[.807,.102],[.826,.068]]){
    add(brass,new T.TorusGeometry(r,.003,8,48).rotateX(-PI/2),lx,h,lz);
  }
  round(brass,lx,lz,[[.825,.058],[.834,.056],[.84,.045],[.844,.032],[.855,.029],[.862,.033],[.872,.034],[.885,.024],[.895,.019],[1.041,.014],[1.051,.023],[1.061,.024],[1.07,.017],[1.079,0]],32);
  round(antique,lx,lz,[[.887,.022],[.891,.024],[.897,.022],[1.023,.018],[1.03,.021],[1.035,.02],[1.039,.014]]);
  for(let j=0;j<12;j++){
    const a=PI*j/6,x=Math.cos(a),z=Math.sin(a);
    bar(brass,[lx+.022*x,.896,lz+.022*z],[lx+.018*x,1.023,lz+.018*z],.0016,.0014,6);
  }
  const pivot=1.165;
  for(const s of [-1,1]){
    const x=lx+.17*s;
    line(brass,[[lx,1.048,lz],[lx+.06*s,1.056,lz],[lx+.14*s,1.081,lz],[x,1.113,lz],[x,pivot,lz]],.0065,30);
    orb(brass,x,pivot,lz,.015);
    bar(antique,[lx+s*.143,pivot,lz],[lx+s*.184,pivot,lz],.015,.009,18);
    orb(gold,lx+s*.184,pivot,lz,.005,.009,.009);
  }
  const enamel=texture(8,128,(_,v)=>{
    let g=60+105*Math.pow(Math.sin(v*PI),.7)+47*Math.exp(-Math.pow((v-.726)*42,2));
    return [g*.085,g,g*.52,255];
  });
  enamel.colorSpace=T.SRGBColorSpace;
  const glass=standard(0x034925,.17,.08,{emissive:0xffffff,emissiveMap:enamel,emissiveIntensity:1.04});
  const opal=new T.MeshBasicMaterial({color:0xffe6ad,side:T.DoubleSide});
  function shell(m,rad){
    const pos=[],uv=[],ix=[];
    const stations=[[-.149,.003],[-.148,.55],[-.144,.79],[-.137,.94],[-.124,1],[.124,1],[.137,.94],[.144,.79],[.148,.55],[.149,.003]];
    stations.forEach(([x,f],i)=>{
      for(let j=0;j<=32;j++){
        const t=-1.83+3.68*j/32;
        pos.push(lx+x,pivot+rad*f*Math.cos(t),lz+rad*1.1*f*Math.sin(t));
        uv.push(i/9,j/32);
        const k=i*33+j;
        if(i&&j)ix.push(k-34,k-33,k,k-34,k,k-1);
      }
    });
    add(m,geometry(pos,uv,ix));
  }
  shell(glass,.089);shell(opal,.0868);
  for(const s of [-1,1]){
    const z=lz+s*.094;
    line(glass,[[lx-.148,pivot,lz],[lx-.14,1.145,lz+s*.084],[lx-.123,1.141,z],[lx,1.141,z],[lx+.123,1.141,z],[lx+.14,1.145,lz+s*.084],[lx+.148,pivot,lz]],.0029,42);
  }
  orb(opal,lx,1.144,lz,.097,.022,.022,24);
  bar(antique,[lx+.107,1.145,lz+.025],[lx+.107,1.015,lz+.025],.0007);
  for(let i=0;i<20;i++)orb(brass,lx+.107,1.02+i*.006,lz+.025,.0018,.0018,.0018,6);
  orb(gold,lx+.107,1.012,lz+.025,.005,.008,.005);
  const glow=new T.PointLight(0xffc478,1.1,1.55,2);
  glow.position.set(lx,1.11,lz); root.add(glow);

  // Ebony pen tray and faceted ink bottle.
  ao(.787,.7806,-.105,.64,.41);
  slab(dark,.79,.78,-.081,.326,.019,.182,.024,.004);
  slab(antique,.79,.799,-.081,.31,.004,.161,.015);
  slab(wood,.79,.803,-.081,.303,.008,.155,.014);
  const bx=.844,bz=-.105;
  round(brass,bx,bz,[[.811,.051],[.817,.054],[.822,.05],[.824,.036]],16);
  round(ink,bx,bz,[[.819,.035],[.828,.048],[.86,.048],[.872,.037],[.879,.023]],8);
  round(brass,bx,bz,[[.872,.031],[.88,.032],[.888,.027],[.892,.031],[.897,.031],[.903,.016],[.903,0]]);
  orb(antique,bx,.906,bz,.009);
  for(const x of [.708,.83])orb(brass,x,.816,-.034,.009,.008,.008);
  bar(ink,[.674,.827,-.034],[.871,.827,-.034],.004,.007,16);
  bar(gold,[.87,.827,-.034],[.894,.827,-.034],.006,.0001);
  bar(brass,[.848,.827,-.034],[.852,.827,-.034],.007,.007);
  // Brass pocket magnifier resting on the writing surface.
  const mx=.738,mz=.215;
  ao(mx,.7806,mz,.205,.204);
  const lens=new T.MeshPhysicalMaterial({color:0xb7d4ce,roughness:.08,transparent:true,opacity:.22,depthWrite:false});
  orb(lens,mx,.790,mz,.066,.007,.066,32);
  add(brass,new T.TorusGeometry(.066,.007,10,48).rotateX(-PI/2),mx,.788,mz);
  bar(antique,[mx+.04,.789,mz+.05],[mx+.07,.791,mz+.0875],.009,.008);
  bar(dark,[mx+.07,.792,mz+.0875],[mx+.165,.793,mz+.206],.009,.013);
  orb(brass,mx+.165,.793,mz+.206,.013);
  // Armchair. Back posts stand clear of the desk lip.
  ao(0,.003,.55,1,.95);
  for(const s of [-1,1]){
    for(const z of [.35,.756]){
      const x=.207*s;
      bar(wood,[x*1.12,0,z+(z>.6?.041:-.037)],[x,.413,z],.016,.031,16);
      ao(x*1.12,.003,z+(z>.6?.041:-.037),.155,.155);
      orb(antique,x*1.12,.014,z+(z>.6?.041:-.037),.02,.014,.02);
      orb(wood,x,.335,z,.032,.058,.032);
    }
    const a=.224*s;
    line(wood,[[a,.405,.745],[a,.61,.77],[a,.85,.823],[a,.896,.839]],.027);
    orb(light,a,.886,.836,.03,.032,.03);
    line(wood,[[a,.415,.576],[a,.526,.597],[a,.57,.621],[a,.592,.754]],.019);
  }
  slab(dark,0,.377,.552,.491,.025,.486,.054,.005);
  slab(wood,0,.402,.552,.505,.026,.495,.061,.006);
  add(leather,field(.505,.495,.069,[[0,.013],[.009,.004],[.026,0],[.045,.007],[.055,.019],[.06,.049]]),0,.428,.552);
  for(const s of [-1,1])for(let i=0;i<15;i++)orb(brass,.252*s,.45,.377+.025*i,.0035,.0035,.0035,6);
  // Upholstered crest and lower rail.
  function back(m,x,y,z,w,h,d){
    const g=field(w,d,.025,[[0,.009],[.009,0],[h-.009,0],[h,.009]]);
    g.rotateX(.215);add(m,g,x,y,z);
  }
  back(wood,0,.56,.766,.442,.066,.047);
  back(wood,0,.609,.784,.433,.266,.047);
  back(leather,0,.619,.786,.394,.245,.07);
  back(light,0,.865,.838,.469,.046,.069);
  for(let i=0;i<14;i++){
    const x=(i-6.5)*.026;
    orb(brass,x,.635,.825,.004);
    orb(brass,x,.835,.869,.004);
  }
  for(const s of [-1,1])for(let j=1;j<8;j++){
    orb(brass,s*.171,.635+.025*j,.826+.00545*j,.004);
  }
  // Bake static pieces together so fine detail costs no extra draw calls.
  for(const [mat,parts] of batches){
    const g=mergeGeometries(parts,false);
    const mesh=new T.Mesh(g,mat);
    mesh.castShadow=!mat.transparent && mat!==opal;
    mesh.receiveShadow=!mat.transparent;
    root.add(mesh);
    parts.forEach(p=>p.dispose());
  }
  return root;
}

import * as T from './three.module.js';
import { mergeGeometries } from './BufferGeometryUtils.js';

function random(seed) {
  let n=seed>>>0;
  return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
}

let gilt,grain;
const frames=new WeakMap();
const colors=['#823126','#5e2422','#9e5028','#7d421d','#66551f','#2a5648',
  '#235051','#17394c','#32506b','#383957','#592b3c','#502e27','#682225',
  '#215044','#6d3020','#1b414c','#282e36','#693552','#734121','#55251e'];

function style(entry){
  // The same tooling and cloth follow the volume from the shelf to the desk.
  const rand=random((+entry.id*2654435761)>>>0);
  return {color:colors[Math.floor(rand()*colors.length)],foil:rand()>.42?'#f0cb87':'#e5bf76',
    theme:Math.floor(rand()*5),leaf:Math.floor(rand()*4),cartouche:rand()>.52};
}
function canvas(w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h;return c;
}
function grainOver(g,w,h){
  if(!grain){
    const c=grain=canvas(192,192),p=c.getContext('2d'),n=p.createImageData(192,192),rand=random(293);
    for(let i=0;i<n.data.length;i+=4){
      const v=rand()*255+(i%12===0?16:0);
      n.data[i]=n.data[i+1]=n.data[i+2]=v;
      n.data[i+3]=rand()<.035?120:58;
    }
    p.putImageData(n,0,0);
  }
  g.save();g.fillStyle=g.createPattern(grain,'repeat');g.globalCompositeOperation='overlay';
  g.fillRect(0,0,w,h);g.restore();
}
function gradient(g,w,h,stops){
  const a=g.createLinearGradient(0,0,w,h);
  for(const [x,c] of stops)a.addColorStop(x,c);return a;
}
function lettering(g,str,x,y,size,limit,foil,italic=false){
  g.font=(italic?'italic ':'')+size+'px Georgia, "Times New Roman", serif';
  g.textAlign='center';g.textBaseline='middle';
  g.fillStyle='#160703';g.fillText(str,x,y+size*.043,limit);
  g.fillStyle=foil;g.fillText(str,x,y,limit);
}
function rosette(g,x,y,r,n,tint){
  g.save();g.translate(x,y);
  g.fillStyle=g.strokeStyle=tint;g.lineWidth=r*.023;
  for(let i=0;i<n;i++){
    g.rotate(Math.PI*2/n);
    g.beginPath();g.moveTo(0,0);
    g.bezierCurveTo(-r*.34,-r*.4,-r*.22,-r*.6,0,-r);
    g.bezierCurveTo(r*.22,-r*.6,r*.34,-r*.4,0,0);g.stroke();
    g.beginPath();g.arc(0,-r*.67,r*.043,0,Math.PI*2);g.fill();
  }
  g.restore();
}
function emboss(g,entry){
  const {color,foil,theme,leaf,cartouche}=style(entry),w=640,h=960;
  g.fillStyle=color;g.fillRect(0,0,w,h);
  g.fillStyle=gradient(g,w,0,[[0,'#0009'],[.018,'#fff2'],[.038,'#0004'],[.052,'#0007'],
    [.063,'#ffe6b42a'],[.23,'#ffe6b409'],[.9,'#0000'],[.984,'#230f0428'],[1,'#0007']]);
  g.fillRect(0,0,w,h);
  g.translate(13,0);
  const gold=gradient(g,0,h,[[0,'#ba8542'],[.15,'#fce4a8'],[.37,foil],[.58,'#b9813d'],[.72,'#e1ba75'],[.94,'#ecc777'],[1,'#92612d']]);
  g.strokeStyle=gold;
  const frame=(x,wid)=>{g.lineWidth=wid;g.strokeRect(x,x-19,w-x*2,h-x*2+38)};
  frame(43,2.4);frame(50,1);frame(theme%2?70:61,theme%2?2:4);
  for(const s of [-1,1])for(const v of [-1,1]){
    g.save();g.translate(320+s*244,480+v*419);g.scale(-s,-v);
    rosette(g,20,20,24,4+leaf,foil);
    if(theme!==3){
      g.strokeStyle=foil;g.lineWidth=1.6;
      for(let j=0;j<2;j++){
        g.beginPath();g.moveTo(30,22);g.bezierCurveTo(58,-5,98,15,104,4);g.stroke();
        g.transform(0,1,1,0,0,0);
      }
    }
    g.restore();
  }
  // Wrap the catalogue title on word boundaries. Never replace long names
  // with an unrelated series label or an invented imprint.
  const str=entry.title.toUpperCase(),limit=446;
  let size=66,lines;
  do{
    g.font=size+'px Georgia, "Times New Roman", serif';lines=[];let line='';
    for(const word of str.split(/\s+/)){
      const l=line?line+' '+word:word;
      if(line&&g.measureText(l).width>limit){lines.push(line);line=word}else line=l;
    }
    if(line)lines.push(line);
    if(lines.length*size<233||size<24)break;
    size-=2;
  }while(true);
  const leading=Math.min(size*1.14,255/lines.length),middle=theme===3?344:309;
  if(cartouche){
    const y=middle-lines.length*leading/2-24,h=lines.length*leading+46;
    g.fillStyle='#14080855';g.fillRect(79,y,482,h);
    g.lineWidth=1.5;g.strokeStyle=gold;g.strokeRect(79,y,482,h);
  }
  lines.forEach((s,i)=>lettering(g,s,320,middle+(i-(lines.length-1)/2)*leading,size,limit,gold));
  g.save();g.translate(320,609);
  g.strokeStyle=foil;g.lineWidth=2;
  if(theme===1||theme===4){
    for(let i=0;i<32;i++){
      g.rotate(Math.PI/16);g.fillStyle=foil;
      g.fillRect(-1,75,2,i%4?23:46);
      if(!(i%4))g.fillRect(-4,112,8,7);
    }
    rosette(g,0,0,69,6+leaf,foil);
  }else if(theme===2){
    for(let i=0;i<5;i++){
      g.rotate(Math.PI/5);g.beginPath();g.ellipse(0,0,39,112,0,0,Math.PI*2);g.stroke();
    }
    rosette(g,0,0,27,6,foil);
  }else{
    for(const r of [99,107]){g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.stroke()}
    rosette(g,0,0,90,8+leaf*2,foil);
    rosette(g,0,0,58,8,foil);
  }
  g.restore();
  lettering(g,entry.author,320,799,40,440,gold,true);
  for(let s of [-1,1]){g.fillStyle=gold;g.fillRect(320+s*18,858,s*105,1.8)}
  rosette(g,320,859,12,4,foil);
}
export function cover(entry){
  const c=canvas(768,1152),g=c.getContext('2d',{alpha:false});
  g.save();g.scale(1.2,1.2);emboss(g,entry);g.restore();
  grainOver(g,c.width,c.height);return c;
}
function spine(g,entry){
  const {color,foil,theme,leaf,cartouche}=style(entry);
  g.fillStyle=color;g.fillRect(0,0,200,960);
  if(cartouche){
    g.fillStyle='#1b08076d';g.fillRect(0,161,200,585);
    g.strokeStyle=foil;g.lineWidth=1.6;g.strokeRect(24,178,152,549);
  }
  for(const y of [26,140,764,919]){
    g.fillStyle='#15070566';g.fillRect(0,y-7,200,20);
    g.fillStyle=color;g.fillRect(0,y-9,200,12);
    g.fillStyle='#ffe1a437';g.fillRect(0,y-10,200,5);
    g.fillStyle=foil;
    for(const d of [-17,0,17])g.fillRect(0,y+d,200,d?2.8:1.6);
  }
  rosette(g,100,83,34,4+leaf,foil);
  g.save();g.translate(100,454);g.rotate(Math.PI*.5);
  const words=entry.title.toUpperCase().split(/\s+/);
  if(entry.title.length>19&&words.length>1){
    let pivot=1;
    while(pivot+1<words.length&&words.slice(0,pivot).join(' ').length<entry.title.length*.41)pivot++;
    for(const [k,s] of [words.slice(0,pivot),words.slice(pivot)].entries())
      lettering(g,s.join(' '),0,(k-.5)*53,45,509,foil);
  }else lettering(g,entry.title.toUpperCase(),0,1,theme===2?60:54,509,foil);
  g.restore();
  lettering(g,entry.author.trim().split(/\s+/).pop(),100,843,39,159,foil,true);
  g.fillStyle=gradient(g,200,0,[[0,'#170d09a8'],[.22,'#fff4bf14'],[.64,'#45290911'],[1,'#0e0505bd']]);g.fillRect(0,0,200,960);
}

// A single atlas and draw call per case. The atlas matches the available
// frontage of each real book. No filler geometry is generated in empty rows.
function loadBooks(group,levels,rows,seed){
  // Keep the six retained canvas buffers below 43 MiB on phones.
  const compact=globalThis.matchMedia?.('(max-width: 760px), (max-height: 520px)')?.matches;
  const W=compact?1536:2048,H=compact?1200:1600,cell=H/levels.length;
  const atlas=canvas(W,H),g=atlas.getContext('2d',{alpha:false});
  const xyz=[],rgb=[],uv=[],norm=[],ix=[],volumes=group.userData.volumes=[],faces=[];
  const rand=random(719+seed*157),paper=random(221+seed*139);
  let geo;
  function add(entry,row,x,w,h,d,z,faceOut){
    const y=levels[row]+.001,half=w/2,bulge=faceOut?.0017:w*.12;
    const a=Math.round((x-half+1.1)*W/2.2),b=Math.round((x+half+1.1)*W/2.2),c=row*cell;
    const width=b-a;
    const color=style(entry).color;
    g.fillStyle=color;g.fillRect(a-3,c,width+6,cell);
    g.save();g.beginPath();g.rect(a,c+3,width,cell-31);g.clip();
    g.translate(a,c+3);g.scale(width/(faceOut?640:200),(cell-31)/960);
    if(faceOut)emboss(g,entry);else spine(g,entry);
    g.restore();
    for(let j=0;j<width;j++){
      g.fillStyle=paper()<.34?'#a7855f':'#e2cb9e';g.fillRect(a+j,c+cell-13,1,11);
    }
    const first=ix.length;
    const v=(u,t,r,s,k,nx,ny,nz,brightness)=>{
      xyz.push(x+u,y+t,z+r);
      rgb.push(brightness,brightness,brightness);
      norm.push(nx,ny,nz);uv.push((a+2+s*(width-4))/W,1-(c+k)/H);
    };
    const quad=()=>{
      const i=xyz.length/3-4;ix.push(i,i+1,i+2,i,i+2,i+3);
    };
    const curve=u=>bulge*(1-u*u),segments=faceOut?2:6;
    for(let j=0;j<segments;j++){
      const l=2*j/segments-1,r=l+2/segments;
      for(const [u,t] of [[l,0],[r,0],[r,h],[l,h]]){
        const nx=2*bulge*u/half,k=1/Math.hypot(1,nx);
        v(u*half,t,curve(u),(1+u)/2,t?6:cell-31,nx*k,0,k,t?.98:.78);
      }
      quad();
      for(const sign of [-1,1]){
        for(const [u,t] of [[l,0],[r,0],[r,1],[l,1]]){
          const back=sign===1?t:!t;
          v(u*half,sign===1?h:0,back?-d:curve(u),(u+1)/2,cell-(faceOut?20:9),0,sign,0,back?.38:.86);
        }
        quad();
      }
    }
    for(const s of [-1,1]){
      for(const [u,t] of [[0,0],[1,0],[1,h],[0,h]]){
        const back=s===1?u:1-u;
        v(s*half,t,-d*back,u,cell-(faceOut&&s===1?9:20),s,0,0,back?.39:.77);
      }
      quad();
    }
    for(const [u,t] of [[1,0],[-1,0],[-1,h],[1,h]])v(u*half,t,-d,.5,cell-20,0,0,-1,.49);
    quad();
    // Removing only this range from the index buffer preserves all face IDs
    // and lets WebGL, the CPU renderer and picking see exactly the same gap.
    const last=ix.length,indices=ix.slice(first,last);
    let hidden=false;
    function setHidden(next){
      if(next===hidden)return;
      hidden=next;
      if(next)geo.index.array.fill(indices[0],first,last);
      else geo.index.array.set(indices,first);
      geo.index.needsUpdate=true;
    }
    const volume={id:entry.id,row,width:w,height:h,depth:d+bulge,faceOut,color,
      center:new T.Vector3(x,y+h/2,z+(bulge-d)/2),
      hide(){setHidden(true)},show(){setHidden(false)}};
    volumes.push(volume);
    for(let i=first/3;i<last/3;i++)faces[i]=volume;
  }
  levels.forEach((y,row)=>{
    const entries=rows[row]||[],n=entries.length;
    if(!n)return;
    const dy=(levels[row+1]||2.877)-.032-y;
    const h=Math.min(.382,dy*.945),frontWidth=h*.648;
    const gap=.006,avail=2.158-gap*(n-1);
    // Mix face-out and spine-out bindings while keeping all cabinet bays
    // physically navigable even for a shorter catalogue.
    const count=Math.max(0,Math.min(n,Math.floor((avail-.081*n)/(frontWidth-.081))-(rand()<.38?1:0)));
    const shift=rand(),plan=entries.map((entry,j)=>{
      const faceOut=Math.floor((j+1)*count/n+shift)>Math.floor(j*count/n+shift);
      const weight=.89+rand()*.11;
      const height=h*weight;
      return {entry,faceOut,height,width:faceOut?height*.675:.067+rand()*.032};
    });
    const sum=plan.reduce((s,b)=>s+b.width,0),scale=Math.min(1.035,avail/sum);
    const spacing=n>1?Math.min(.11,(2.158-scale*sum)/(n-1)):0;
    let left=-(scale*sum+spacing*(n-1))/2;
    for(const b of plan){
      const w=b.width*scale,d=b.faceOut?.041+rand()*.023:.192+rand()*.045;
      add(b.entry,row,left+w/2,w,b.height,d,.128+rand()*.045,b.faceOut);
      left+=w+spacing;
    }
  });
  if(!volumes.length)return;
  grainOver(g,W,H);
  geo=new T.BufferGeometry();
  for(const [name,arr,stride] of [['position',xyz,3],['uv',uv,2],['normal',norm,3],['color',rgb,3]])
    geo.setAttribute(name,new T.Float32BufferAttribute(arr,stride));
  geo.setIndex(ix);
  const map=new T.CanvasTexture(atlas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const binding=new T.MeshStandardMaterial({map,roughness:.72,emissiveMap:map,emissive:0xffffff,
    emissiveIntensity:.125,vertexColors:true});
  const mesh=new T.Mesh(geo,binding);
  mesh.name='Reading collection';mesh.castShadow=mesh.receiveShadow=true;
  mesh.userData.volumeAt=faceIndex=>faces[faceIndex];
  group.add(mesh);
}

export function makeCase(wood,seed=1,display=false,rows=[]){
  const group=new T.Group();
  group.name=display?'Reading collection':'Walnut stacks';
  gilt??=new T.MeshStandardMaterial({color:0xc79551,roughness:.36,metalness:.53});
  const levels=display?[.65,1.10,1.732,2.12,2.51]:[.65,1.10,1.54,1.98,2.42];
  if(!frames.has(wood))frames.set(wood,[]);
  const cache=frames.get(wood),index=display?1:0;
  const {frame,pulls,timber}=cache[index]??=buildFrame(wood,levels,display);
  const put=(geo,mat,name,cast=true)=>{
    const mesh=new T.Mesh(geo,mat);
    mesh.name=name;mesh.castShadow=cast;mesh.receiveShadow=true;
    group.add(mesh);
  };
  put(frame,timber,'Frame');
  put(pulls,gilt,'Cabinet pulls',false);
  loadBooks(group,levels,rows,seed);
  return group;
}

function buildFrame(wood,levels,display) {
  const timber=wood.clone();timber.vertexColors=true;
  const rand=random(759),parts=[],brass=[];
  const shape=(g,x,y,z,tone=1,metal=false,ao=false)=>{
    if(!metal){
      const p=g.attributes.position,uv=g.attributes.uv,
        rgb=new T.BufferAttribute(new Float32Array(p.count*3),3);
      g.computeBoundingBox();
      const bounds=g.boundingBox.getSize(new T.Vector3());
      const sx=bounds.x,sy=bounds.y,u=rand()*.65,v=rand()*.65;
      for(let i=0;i<p.count;i++){
        const px=p.getX(i),py=p.getY(i),pz=p.getZ(i);
        // Keep the grain running along rails, and turn it up the stiles.
        const a=px+.43*pz,b=py+.23*pz;
        uv.setXY(i,u+(sy>sx?a:b)*1.3,v+(sy>sx?b:a)*.68);
        let shade=tone;
        if(ao){
          const dx=Math.abs(px)/(sx*.5),dy=Math.abs(py)/(sy*.5);
          shade*=1-.62*Math.pow(dx,7);
          shade*=1-.71*Math.pow(dy,3);
        }else if(g.attributes.normal.getY(i)<-.9)shade*=.58;
        rgb.setXYZ(i,shade,shade,shade);
      }
      g.setAttribute('color',rgb);
    }
    g.translate(x,y,z);
    (metal?brass:parts).push(g);
  };
  const rect=(x,y,z,w,h,d,v=1,metal=false,ao=false)=>{
    shape(new T.BoxGeometry(w,h,d,ao?14:1,ao?6:1,1),x,y,z,v,metal,ao);
  };
  const rod=(x,y,z,r,len,axis,tone,metal=false)=>{
    const g=new T.CylinderGeometry(r,r,len,10);
    if(axis==='x')g.rotateZ(Math.PI/2);
    if(axis==='z')g.rotateX(Math.PI/2);
    shape(g,x,y,z,tone,metal);
  };
  // Full-height sides, fluted pilasters with moulded feet and capitals.
  for(let side of [-1,1]){
    const x=1.15*side;
    rect(x,1.5,-.02,.1,3,.41,.76);
    rect(x,1.49,.18,.097,2.77,.029,.84);
    rect(x,1.71,.196,.073,2.04,.008,.45);
    for(let i=-2;i<=2;i++)
      rod(x+i*.014,1.71,.199,.005,2.032,'y',1.09);
    for(let y of [.66,2.759]){
      rect(x,y,.191,.099,.063,.036,1.08);
      for(let mid of [y-.035,y+.035])
        rect(x,mid,.193,.1,.011,.04,1.22);
    }
    rect(x,.36,.19,.09,.505,.036,.83);
    rect(x,.36,.209,.062,.46,.009,1.06);
  }
  // Plinth, continuous cornice, base joints and dentil course.
  const ledge=(y,h,f,tone)=>rect(0,y,(f-.225)/2,2.4,h,f+.225,tone);
  ledge(.042,.084,.195,.63);
  ledge(.087,.014,.219,1.2);
  ledge(.103,.018,.212,1.05);
  ledge(.113,.009,.203,.78);
  ledge(.61,.022,.211,.93);
  ledge(.628,.014,.222,1.2);
  ledge(2.897,.105,.173,.72);
  for(let i=-22;i<=22;i++)rect(i*.052,2.897,.185,.032,.049,.033,1.07);
  ledge(2.859,.014,.202,.97);
  ledge(2.931,.019,.205,1.04);
  ledge(2.946,.011,.213,1.23);
  ledge(2.966,.029,.209,.76);
  ledge(2.99,.02,.225,1.12);
  // Raised lower cupboard panels with inset fields, bead and brass pulls.
  rect(0,.348,-.025,2.2,.51,.363,.16);
  for(let j=0;j<4;j++){
    const x=(j-1.5)*.546;
    rect(x,.357,.169,.54,.477,.026,.87);
    rect(x,.357,.184,.441,.375,.006,.42);
    rect(x,.357,.189,.402,.337,.014,1.12);
    for(let s of [-1,1]){
      rect(x+s*.22,.357,.19,.009,.389,.017,1.17);
      rect(x,.357+s*.19,.19,.444,.009,.017,1.17);
      rect(x+s*.201,.357,.192,.009,.346,.012,.86);
      rect(x,.357+s*.168,.192,.406,.01,.012,.86);
    }
    const knobX=x+(j%2?-.245:.245);
    rod(knobX,.496,.188,.014,.009,'z',1,true);
    rod(knobX,.496,.2,.005,.02,'z',1,true);
    shape(new T.SphereGeometry(.012,12,8),knobX,.496,.211,1,true);
  }

  levels.forEach((y,i)=>{
    const top=(levels[i+1]||2.877)-.032;
    const featured=display&&i===1;
    rect(0,y-.016,-.016,2.2,.032,.418,.86);
    rect(0,y-.018,.191,2.198,.016,.009,1.07);
    rod(0,y-.005,.193,.0043,2.198,'x',1.19);
    rod(0,y-.029,.193,.0029,2.198,'x',1.05);
    if(featured)rect(0,y-.016,.196,2.197,.0028,.002,1,true);
    rect(0,(top+y)/2,-.2015,2.2,top-y,.047,featured?.64:.29,false,true);
  });
  return {frame:mergeGeometries(parts),pulls:mergeGeometries(brass),timber};
}

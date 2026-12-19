import {rows} from './collection.js'
import {ornaments} from './details.js'
import * as T from './three.module.js'
import {mergeGeometries} from './BufferGeometryUtils.js'
import {makeDesk} from './desk.js'
import {makeCase} from './shelves.js'
import {globe} from './globe.js'
const pi=Math.PI,half=pi/2, M=T.MeshStandardMaterial,B=T.MeshBasicMaterial
export const ids=[1342,11,1661,345,120,74,2701,84,200],dx=.20,dz=-2.09
export async function furnish(scene,soft){
 const loader=new T.TextureLoader()
 async function texture(path,u=1,v=1){
  const a=await loader.loadAsync(path)
  a.colorSpace=T.SRGBColorSpace;a.wrapS=a.wrapT=T.RepeatWrapping;a.repeat.set(u,v);a.anisotropy=4;return a
 }
 const [walnut,rosewood,parquet,garden,carpet,earth,...covers]=await Promise.all([
 texture('wood.jpg'),texture('dark.jpg'),texture('floor.jpg',2.45,2.7),texture('garden.png'),texture('rug.png'),texture('globe.jpg'),...ids.slice(0,8).map(i=>texture(i+'.jpg'))])
 const wood=new M({map:walnut,color:0xdfa678,roughness:.48})
 const dark=new M({map:rosewood,color:0x9b7156,roughness:.46})
 const brass=new M({color:0xe6b669,metalness:.43,roughness:.35})
 const trim=new M({color:0xb28555,roughness:.41,map:walnut})
 const plaster=new M({color:0xe7d4ae})
 const jade=new M({color:0x294239})
 function mesh(geo,mat,par,x,y,z,cast=true){
  const m=new T.Mesh(geo,mat);m.position.set(x,y,z);par.add(m)
  m.receiveShadow=true;m.castShadow=cast;return m
 }
 function slab(p,m,x,y,z,w,h,d){
  return mesh(new T.BoxGeometry(w,h,d),m,p,x,y,z)
 }
 function canvas(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h
  draw(c.getContext('2d'),w,h)
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map
 }
 const floor=mesh(new T.PlaneGeometry(5.4,6.2),new M({map:parquet,roughness:.49,color:0xc39c7c}),scene,0,0,0,false);floor.rotation.x=-half
 const rug=mesh(new T.PlaneGeometry(3.83,2.55),new M({map:carpet,roughness:.95,color:0xe5ceaa}),scene,-.05,.008,.47,false);rug.rotation.x=-half;rug.rotation.z=half
 const joinery=new T.Group();scene.add(joinery)
 // The wainscot rails, frame and glazing bars are full thickness light blockers.
 slab(joinery,jade,-2.14,1.71,-3.15,1.24,3.42,.10)
 slab(joinery,jade,2.34,1.71,-3.15,.84,3.42,.10)
 slab(joinery,wood,dx,.33,-3.15,3.44,.66,.10)
 slab(joinery,jade,dx,3.20,-3.15,3.44,.44,.10)
 for(let s of [-1,1])slab(joinery,jade,s*2.75,1.71,0,.1,3.42,6.2)
 slab(joinery,jade,0,1.71,3.15,5.4,3.42,.1)
 slab(joinery,plaster,0,3.46,0,5.4,.08,6.2)
 for(let n=0;n<4;n++){
  let g=new T.Group();joinery.add(g);g.rotation.y=n*half
  let L=n%2?6.2:5.4,Z=n%2?-2.7:-3.1
  for(let [y,h,d,m] of [[n?.42:.293,n?.84:.586,.035,wood],[.09,.18,.10,dark],[.178,.022,.122,trim],[.222,.02,.062,dark],[.79,.035,.075,dark],[.84,.045,.089,trim],[.88,.032,.066,wood],[3.07,.052,.09,wood],[3.1,.022,.11,brass],[3.22,.19,.15,dark],[3.33,.048,.22,wood],[3.37,.032,.29,trim],[3.403,.03,.35,dark]]){
   if(!n&&y>.65&&y<1)continue
   slab(g,m,0,y,Z+d/2,L,h,d)
  }
  for(let i=0;i<10;i++)slab(g,dark,(i-4.5)*L/10,n?.49:.39,Z+.027,.045,n?.55:.35,.033)
  for(let i=0;i<56;i++)slab(g,wood,(i-27.5)*L/56,3.24,Z+.16,.065,.114,.036)
 }
 for(let n=-1;n<=1;n++){
  for(let [y,w,m] of [[3.354,.12,wood],[3.397,.20,trim],[3.30,.073,dark]]){
   slab(joinery,m,n*1.6,y,0,w,.064,6.2)
   slab(joinery,m,0,y-.003,n*1.85,5.4,.064,w)
  }
 }
 // Beaded frames on the plaster coffers.
 for(const x of [-.8,.8])for(const z of [-.925,.925]){
  for(const s of [-1,1]){
   slab(joinery,trim,x+.642*s,3.407,z,.016,.026,1.55)
   slab(joinery,trim,x,3.407,z+s*.775,1.30,.026,.016)
  }
 }
 for(const s of [-1,1]){
  const x=dx+s*1.72
  slab(joinery,dark,x,1.82,-3.095,.135,2.56,.235)
  slab(joinery,trim,x-s*.065,1.82,-2.984,.034,2.42,.051)
  slab(joinery,brass,x+s*.04,1.82,-2.97,.012,2.42,.022)
  slab(joinery,wood,x+s*.105,1.82,-3.00,.058,2.48,.14)
 }
 for(let [y,h,d,m] of [[.595,.092,.23,dark],[.659,.057,.36,wood],[.692,.016,.32,trim],[2.99,.093,.23,dark],[3.04,.031,.29,wood]])slab(joinery,m,dx,y,-3.10,3.82,h,d)
 for(let i=-2;i<=2;i++){
  const w=Math.abs(i)==1?.062:.026
  slab(joinery,wood,dx+i*3.44/6,1.82,-3.095,w,2.32,.088)
  slab(joinery,trim,dx+i*3.44/6,1.82,-3.046,w*.55,2.32,.013)
 }
 for(let i=-1;i<=1;i++)slab(joinery,wood,dx,1.82+i*.58,-3.103,3.44,.032,.078)
 // A curved backdrop provides a persistent view even at a glancing angle.
 let sky=new T.PlaneGeometry(21.54,6.4,96,16),p=sky.attributes.position,uv=sky.attributes.uv
 for(let i=0;i<p.count;i++){
  const a=p.getX(i)/6.5,top=Math.max(0,uv.getY(i)-.75)*4
  p.setXYZ(i,6.5*Math.sin(a),p.getY(i)+1.55*top*top,-6.5*Math.cos(a))
  uv.setXY(i,.52+a/1.53,.002+.996*uv.getY(i))
 }
 garden.wrapS=T.MirroredRepeatWrapping
 mesh(sky,new B({map:garden,side:T.DoubleSide}),scene,dx,1.72,-2.95,false)
 // Continue the lawn beneath the curved backdrop for close views over the sill.
 const lawn=new T.PlaneGeometry(16,9,16,6)
 const coords=lawn.attributes.uv
 for(let i=0;i<coords.count;i++){
  const u=coords.getX(i),v=coords.getY(i)
  coords.setXY(i,.52+Math.atan2((u-.5)*16,2+7*v)/1.53,.014+.115*(1-v))
 }
 const grass=mesh(lawn,new B({map:garden,side:T.DoubleSide}),scene,dx,-1.47,-7.05,false)
 grass.rotation.x=-half
 const zenith=mesh(new T.PlaneGeometry(16,10),new B({color:0xc2dcf6,side:T.DoubleSide}),scene,dx,6.45,-7.15,false);zenith.rotation.x=half
 const velvet=new M({color:0x782d25,side:T.DoubleSide,roughness:.88,vertexColors:true})
 const braid=new M({color:0xd9a155,side:T.DoubleSide,metalness:.17})
 for(const s of [-1,1]){
  function curtain(lo,hi,m,over=0){
   const geo=new T.PlaneGeometry(1,1,86,32),a=geo.attributes.position
   for(let i=0;i<a.count;i++){
    let u=a.getX(i)+.5,v=lo+(hi-lo)*(.5-a.getY(i)),g=Math.exp(-((v-.595)**2)/.029),w=.69-.3*g+.14*v,
    fold=2*pi*(6*u+.07*Math.sin(6*v+u*5)+.12*v),r=.068+.019*v-.046*g
    a.setXYZ(i,dx+s*(1.838+(u-.5)*w+.064*g-.09*(1-v)),3.019-v*2.974+.015*Math.cos(fold)*v,-2.796+Math.sin(fold)*r+over)
   }
   geo.computeVertexNormals()
   if(m===velvet){
    const c=new T.BufferAttribute(new Float32Array(a.count*3),3)
    const normal=geo.attributes.normal
    for(let i=0;i<c.count;i++){
     const glow=.55+.47*Math.abs(normal.getZ(i))+.23*Math.abs(normal.getX(i))**7
     const val=glow*(.66+.36*Math.min(1,a.getY(i)))*(.96+.08*Math.random())
     c.setXYZ(i,val,val,val)
    }
    geo.setAttribute('color',c)
   }
   mesh(geo,m,scene,0,0,0)
  }
  curtain(0,1,velvet);curtain(.575,.603,braid,.013)
  for(let n=0;n<7;n++){
   const hoop=mesh(new T.TorusGeometry(.045,.007,7,18),brass,joinery,dx+s*(1.412+.111*n),3.022,-2.79)
   hoop.rotation.y=half
  }
  const end=dx+s*1.70
  mesh(new T.CylinderGeometry(.013,.013,.21,10),brass,joinery,end,1.162,-2.709)
  mesh(new T.CylinderGeometry(.021,.055,.15,18),braid,joinery,end,1.015,-2.709)
  mesh(new T.SphereGeometry(.041,16,12),brass,joinery,end,1.11,-2.709)
 }
 const rod=mesh(new T.CylinderGeometry(.022,.022,4.52,20),brass,joinery,dx,3.025,-2.78);rod.rotation.z=half
 for(const s of [-1,1])mesh(new T.SphereGeometry(.056),brass,joinery,dx+s*2.26,3.025,-2.78)
 // Coalesce all static architectural elements by surface finish.
 const batches=new Map();joinery.updateMatrixWorld(true)
 joinery.traverse(m=>{if(!m.isMesh)return
  if(!batches.has(m.material))batches.set(m.material,[])
  batches.get(m.material).push(m.geometry.applyMatrix4(m.matrixWorld))
 })
 scene.remove(joinery)
 for(const [mat,gs] of batches){mesh(mergeGeometries(gs),mat,scene,0,0,0);gs.forEach(g=>g.dispose())}
 const stacks=[]
 for(let i=0;i<6;i++){
  const s=i<2?-1:1,back=i>3
  const c=makeCase(wood,15+i,i==0,rows[i])
  c.position.set(back?(i==4?-1.2:1.2):s*2.475,0,back?2.871:(i%2?1.2:-1.2));c.rotation.y=back?pi:-s*half
  stacks.push(c);scene.add(c)
 }
 const desk=makeDesk(wood);desk.position.set(dx,0,dz);scene.add(desk)
 const orb=globe(wood,earth);orb.position.set(1.63,.005,1.86);scene.add(orb)
 // Soft occlusion beneath the cabinets and furniture supplements directional shadows.
 const ao=canvas(768,768,(c,w,h)=>{
  c.scale(w/5.4,h/6.2);c.translate(2.7,3.1)
  c.fillStyle='#160b04'
  for(let [x,z,b,d,blur] of [[0,2.9,5.4,.5,34],[-2.52,0,.52,5.5,35],[2.52,0,.52,5.5,35],[0,-3.13,5.4,.2,24],[dx,dz,2,.92,32],[dx,dz+.62,.54,.5,16],[1.63,1.86,.52,.52,25]]){
   c.shadowColor='#160b04';c.shadowBlur=blur;c.globalAlpha=.5;c.fillRect(x-b/2,z-d/2,b,d)
  }
 })
 const occlusion=mesh(new T.PlaneGeometry(5.4,6.2),new B({map:ao,transparent:true,depthWrite:false}),scene,0,.011,0,false);occlusion.rotation.x=-half
 // Nine hardbacks, sized and proportioned to the available reproductions.
 covers.push(canvas(640,946,(c,w,h)=>{
  c.fillStyle='#3c211f';c.fillRect(0,0,w,h);c.fillStyle=c.strokeStyle='#dfb873';c.textAlign='center'
  for(let n of [24,31,53]){c.lineWidth=n==31?4:2;c.strokeRect(n,n,w-n*2,h-n*2)}
  function line(text,y,size){c.font=size+'px Georgia,serif';c.fillText(text,w/2,y)}
  line('THE  PROJECT',170,30);line('GUTENBERG',249,62);line('ENCYCLOPEDIA',318,54);line('✵',558,149);line('VOLUME   I',714,38);line('MCMXI',837,26)
 }))
 const books=[],palette=[0x202642,0x972d32,0x163948,0x9c2020,0x402515,0x394975,0x30291e,0x394732,0x371c19]
 const pages=new M({map:canvas(256,256,(c,w,h)=>{for(let i=0;i<h;i++){c.fillStyle='hsl(39 41% '+(69+Math.random()*18)+'%)';c.fillRect(0,i,w,1)}}),roughness:.9})
 const bar=new T.Group();scene.add(bar);bar.position.set(-2.475,0,-1.20);bar.rotation.y=half
 // Warm brass picture rail above the shelf.
 slab(bar,brass,0,1.663,.186,2.16,.024,.048)
 slab(bar,new B({color:0xffe6bc}),0,1.649,.186,2.09,.005,.028)
 for(let [i,id] of ids.entries()){
  const map=covers[i],h=Math.min(.397,.207*map.image.height/map.image.width),w=.207,d=.041+(i%3)*.005
  const group=new T.Group(),binding=new M({color:palette[i],roughness:.59})
  bar.add(group);group.position.set((i-4)*.24,1.105+h/2,.094);group.rotation.x=-.125
  slab(group,binding,0,0,-d/2,w,h,.006);slab(group,pages,.002,0,0,w-.011,h-.01,d-.005)
  slab(group,binding,0,0,d/2,w,h,.006)
  mesh(new T.CylinderGeometry(d/2+.003,d/2+.003,h+.001,14,1,false,pi,pi),binding,group,-w/2,0,0)
  const front=mesh(new T.PlaneGeometry(w,h),new M({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.31,roughness:.62}),group,0,0,d/2+.0035,false)
  front.receiveShadow=true
  const edge=canvas(256,8,c=>{
   const g=c.createLinearGradient(0,0,256,0)
   for(let [x,a] of [[0,.5],[.025,0],[.055,.33],[.069,.05],[.15,0],[.97,0],[1,.3]])g.addColorStop(x,'rgba(23,9,2,'+a+')')
   c.fillStyle=g;c.fillRect(0,0,256,8)
  })
  mesh(new T.PlaneGeometry(w,h),new B({map:edge,transparent:true,depthWrite:false}),group,0,0,d/2+.004,false)
  group.userData={id,w,h,d};books.push(group)
 }
 scene.add(new T.HemisphereLight(0xfff1da,0xe0ad88,1.65))
 const sun=new T.DirectionalLight(0xffe0aa,3.2);sun.position.set(3,5,-8)
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-4,right:4,bottom:-3.9,top:3.9,near:.5,far:16});sun.shadow.normalBias=.009;sun.shadow.bias=-.00015;sun.shadow.radius=2;sun.shadow.camera.updateProjectionMatrix()
 scene.add(sun)
 function point(x,y,z,color,intensity,r){
  const l=new T.PointLight(color,intensity,r,2);l.position.set(x,y,z);scene.add(l)
 }
 point(.16,2.18,-2.49,0xfff5e1,4.2,5.5)
 point(-1.43,1.92,-1.05,0xffd69a,1.4,2.5)
 point(0,2.53,1.31,0xffdb9c,4,5.2)
 const clock=ornaments(scene,bar,canvas,wood,brass,dark);clock()
 // The bright window and dark bookshelves reflected in polished fittings.
 if(!soft){
  const env=canvas(512,256,(c,w,h)=>{
   c.fillStyle='#594232';c.fillRect(0,0,w,h)
   c.fillStyle='#af9071';c.fillRect(0,0,w,64)
   c.drawImage(garden.image,66,74,124,84)
   c.fillStyle='#301d0f'
   for(let x=0;x<=6;x++)c.fillRect(66+x*20.6,74,2,84)
   for(let y=0;y<=4;y++)c.fillRect(66,74+y*21,124,2)
   c.fillStyle='#ead4a1';c.fillRect(338,91,5,51);c.fillRect(433,91,5,51)
  })
  env.mapping=T.EquirectangularReflectionMapping
  scene.traverse(m=>{
   if(m.material?.isMeshStandardMaterial&&(m.material.metalness>.2||m.material.roughness<.36)){
    m.material.envMap=env;m.material.envMapIntensity=.85
   }
  })
 }
 return {stacks,books,desk,bar,orb,floor,rug,clock}
}

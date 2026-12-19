import {entries,records,data,get,lift,ledger} from './collection.js'
import {installRegister} from './register.js'
import * as T from './three.module.js'
import {furnish,dx,dz,ids} from './room.js'
import {installReader} from './reader.js'
const clamp=T.MathUtils.clamp, pi=Math.PI, tan=Math.tan, sin=Math.sin, cos=Math.cos,
      world=document.getElementById('world'), veil=document.getElementById('veil'),
      reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
function fail(e){
 console.error(e);veil.style.opacity=1;veil.querySelector('div').textContent='The reading room could not load. Please reload.'
}
init().catch(fail)
async function init(){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(58,1,.022,30)
 scene.background=new T.Color(0xe4ddbb)
 scene.add(camera)
 const stage=document.createElement('canvas')
 stage.id='stage';world.append(stage)
 const gl=stage.getContext('webgl2',{antialias:true,alpha:false})||stage.getContext('webgl',{antialias:true,alpha:false})
 let renderer
 if(gl){
  renderer=new T.WebGLRenderer({canvas:stage,context:gl,antialias:true})
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true
 }else renderer=(await import('./software.js')).software(stage,scene,camera)
 const {stacks,books,desk,bar,orb,floor,rug,clock}=await furnish(scene,!gl)
 let W,H,dirty=true,portrait,walking=0,flight=null,pointer=null,selected=null,pick=null,reading=false,
    inspect=false,heldSize=0,hover=null,seated=false,saved=null,last=0,wasMoving=false,globeSpeed=0
 const keys=new Set(),ray=new T.Raycaster(),ndc=new T.Vector2(),pos=new T.Vector3(),rot=new T.Quaternion(),tmp=new T.Vector3()
 const reader=installReader(data,leaveDesk)
 const directory=ledger(scene,dx,dz),available=new Map(books.map(b=>[b.userData.id,{b}]))
 for(const stack of stacks) for(const v of stack.userData.volumes){
  if(available.has(v.id)||!records.has(v.id))throw Error('Unexpected binding '+v.id)
  available.set(v.id,{v,stack})
 }
 if(available.size!==entries.length)throw Error('Catalogue and shelves differ')
 function select(id){
  const {b,v,stack}=available.get(id)
  if(b)return take(b)
  if(selected?.userData.id===id)return openDesk()
  putBack()
  const replica=lift(v,stack)
  scene.add(replica)
  take(replica)
 }
 const register=installRegister(entries,select)
 function catalogue(){
  pointer=flight=hover=null;keys.clear();putBack();dirty=true
  register.open()
 }
 function hideLedger(hide){
  directory.visible=!hide
  if(gl)renderer.shadowMap.needsUpdate=true
 }
 setInterval(()=>{clock();dirty=true},30000)
 function resize(){
  W=world.clientWidth;H=world.clientHeight;portrait=W/H<.86
  camera.aspect=W/H;camera.fov=clamp(T.MathUtils.radToDeg(2*Math.atan(.92/Math.pow(W/H,.8))),48,90)
  camera.updateProjectionMatrix()
  if(gl)renderer.setPixelRatio(Math.min(2,devicePixelRatio,Math.sqrt(2350000/(W*H))))
  renderer.setSize(W,H);dirty=true
 }
 resize()
 addEventListener('resize',resize)
 const home=()=>portrait?{x:.51,y:1.41,z:2.23,yaw:.50,pitch:-.105}:{x:-.49,y:1.42,z:1.02,yaw:.335,pitch:-.135}
 const eye=home()
 function angle(a){return Math.atan2(sin(a),cos(a))}
 function go(dest,duration,done){
  keys.clear();walking=0
  flight={start:performance.now(),duration:reduced?1:duration,from:{...eye},dest:{...dest,yaw:eye.yaw+angle(dest.yaw-eye.yaw)},done}
  dirty=true
 }
 function approach(x,z,yaw,pitch=-.105,y=1.44){
  seated=false;go({x,z,y,yaw,pitch},clamp(Math.hypot(eye.x-x,eye.z-z)*525,410,1780))
 }
 function browse(){
  putBack()
  const dist=clamp(1.13/(camera.aspect*tan(camera.fov*pi/360)),.81,2.77)
  const x=-2.31+dist,z=Math.abs(x-dx)<.50?dz+1.12:-1.2
  approach(x,z,Math.atan2(dist,z+1.20),-.028,1.33)
 }
 function visit(stack,point){
  putBack()
  const local=stack.worldToLocal(point.clone()),dir=stack.rotation.y
  const reach=clamp(.65/(camera.aspect*tan(camera.fov*pi/360)),.87,1.56)
  const focus=stack.localToWorld(new T.Vector3(clamp(local.x,-.55,.55),local.y,.173))
  const dst=bound(focus.x+Math.sin(dir)*reach,focus.z+Math.cos(dir)*reach)
  const y=clamp(focus.y,1.14,1.72)
  const dist=Math.hypot(dst.x-focus.x,dst.z-focus.z)
  approach(dst.x,dst.z,Math.atan2(dst.x-focus.x,dst.z-focus.z),Math.atan2(focus.y-y,dist),y)
 }
 function putBack(){
  if(!selected)return
  const b=selected
  if(b.userData.release){
   if(data[b.userData.id])data[b.userData.id][1]=''
   b.userData.release()
  }else{
   b.traverse(m=>{if(m.isMesh)m.castShadow=!!m.userData.shadow})
   bar.add(b);b.position.copy(b.home);b.quaternion.copy(b.base);b.scale.setScalar(1)
  }
  selected=pick=null;inspect=false;heldSize=0
  renderer.shadowMap&&(renderer.shadowMap.needsUpdate=true)
  dirty=true
 }
 for(const b of books){b.home=b.position.clone();b.base=b.quaternion.clone();b.traverse(m=>{if(m.isMesh)m.userData.shadow=m.castShadow})}
 function take(b){
  if(selected===b){openDesk();return}
  putBack();flight=null;keys.clear();hover=null;walking=0
  selected=b;inspect=true
  get(b.userData.id)
  if(!b.userData.release){b.position.copy(b.home);scene.attach(b)}
  b.traverse(m=>{if(m.isMesh)m.castShadow=false})
  pick={start:performance.now(),from:b.position.clone(),q:b.quaternion.clone()};heldSize=1
  renderer.shadowMap&&(renderer.shadowMap.needsUpdate=true)
  dirty=true
 }
 function held(){
  if(!selected)return
  const b=selected,{w,h}=b.userData
  const k=heldSize,depth=.142,top=tan(camera.fov*pi/360)*depth,side=top*camera.aspect
  const scale=Math.min((.47+.84*k)*top/h,(.48+.85*k)*side/w)
  pos.set(side*.61*(1-k),-top*.68*(1-k),-depth).applyQuaternion(camera.quaternion).add(camera.position)
  rot.setFromEuler(new T.Euler(-.21+.19*k,-.28+.18*k,-.11+.075*k,'YXZ')).premultiply(camera.quaternion)
  let t=1
  if(pick){
   t=clamp((performance.now()-pick.start)/(reduced?1:565),0,1)
   t=t*t*(3-2*t)
   if(t>=1)pick=null
  }
  if(pick){
   b.position.lerpVectors(pick.from,pos,t);b.position.y+=sin(pi*t)*.065
   b.quaternion.slerpQuaternions(pick.q,rot,t)
  }else{b.position.copy(pos);b.quaternion.copy(rot)}
  b.scale.setScalar(1+(scale-1)*t)
  // Place the carried volume onto the blotter before the boards open.
  if(reading){
   const f=flight?clamp(((performance.now()-flight.start)/flight.duration-.52)/.48,0,1):1
   const easing=f*f*(3-2*f)
   b.position.lerp(tmp.set(dx,.791+b.userData.d*.5,dz+.045),easing)
   b.quaternion.slerp(rot.setFromEuler(new T.Euler(-pi/2,0,0)),easing)
   b.scale.lerp(tmp.setScalar(1),easing)
  }
 }
 async function startReading(){
  if(!selected)return
  const id=selected.userData.id
  const success=await get(id)
  if(!success&&reading&&selected?.userData.id===id){
   leaveDesk()
   const title=veil.firstElementChild
   title.textContent='Could not load the text. Please try again.'
   veil.style.opacity=1
   setTimeout(()=>{veil.style.opacity=0},2100)
   return
  }
  if(!reading||selected?.userData.id!==id)return
  if(selected.userData.cover)data[id][1]=selected.userData.cover.toDataURL('image/jpeg',.9)
  selected.visible=false;dirty=true
  await reader.open(id)
 }
 function openDesk(){
  if(reading)return
  if(!selected){
   if(seated){leaveDesk();return}
   saved={...eye};seated=true
   go({x:dx,y:1.32,z:dz+.69,yaw:0,pitch:-.21},1150)
   return
  }
  if(!seated)saved={...eye}
  reading=true;inspect=false;hideLedger(true)
  const stop={x:dx,y:1.34,z:dz+.32,yaw:0,pitch:-1.105}
  go(stop,seated?880:1690,()=>startReading().catch(fail))
 }
 function leaveDesk(){
  reading=false;seated=false;hideLedger(false)
  if(selected)selected.visible=true
  putBack();go(saved||home(),890);saved=null
 }
 function aim(x,y){
  ndc.set(2*x/W-1,1-2*y/H);ray.setFromCamera(ndc,camera)
  const targets=[...books,desk,orb,...stacks,floor,rug,directory,...bar.children.filter(o=>o.isMesh)]
  if(selected?.userData.release)targets.push(selected)
  const hit=ray.intersectObjects(targets,true)[0]
  if(!hit)return {}
  let obj=hit.object;while(obj.parent&&obj.parent!==scene&&obj.parent!==bar)obj=obj.parent
  return {obj,point:hit.point,v:hit.object.userData.volumeAt?.(hit.faceIndex)}
 }
 function tap(x,y){
  if(reader.active||reading)return
  let {obj,point,v}=aim(x,y)
  if(inspect&&selected&&obj!==selected&&obj!==desk){inspect=false;dirty=true;return}
  if(obj&&obj===selected)return openDesk()
  if(obj===directory||obj?.parent===bar&&obj.isMesh)return catalogue()
  if(v)return select(v.id)
  if(books.includes(obj))return take(obj)
  if(obj===desk)return openDesk()
  if(obj===orb){globeSpeed=1.7;dirty=true;return}
  if(stacks.includes(obj)){visit(obj,point);return}
  if(seated)return leaveDesk()
  if(obj===floor||obj===rug){
   let target=bound(point.x,point.z)
   const theta=Math.atan2(eye.x-target.x,eye.z-target.z)
   approach(target.x,target.z,eye.yaw+clamp(angle(theta-eye.yaw),-.34,.34),clamp(eye.pitch,-.2,.06));return
  }
  if(!point&&eye.pitch>-.5)approach(dx,-.95,0,-.04)
 }
 function bound(x,z){
  x=clamp(x,-1.96,1.96);z=clamp(z,-2.46,2.36)
  if(z<dz+.72&&x>dx-1.27&&x<dx+1.27){
   if(eye.z>=dz+.72-.001||Math.abs(eye.x-dx)<1.269)z=dz+.72
   else x=dx+Math.sign(eye.x-dx)*1.27
  }
  if(z<dz+1.10&&Math.abs(x-dx)<.50)z=dz+1.10
  const len=Math.hypot(x-1.63,z-1.86)
  if(len<.57){let a=Math.atan2(z-1.86,x-1.63);x=clamp(1.63+.57*cos(a),-1.96,1.96);z=Math.min(2.36,1.86+.57*sin(a))}
  return {x,z}
 }
 function move(fwd,right){
  if(seated){seated=false;saved=null;eye.z=dz+1.11}
  const dest=bound(eye.x-sin(eye.yaw)*fwd+cos(eye.yaw)*right,eye.z-cos(eye.yaw)*fwd-sin(eye.yaw)*right)
  const dist=Math.hypot(eye.x-dest.x,eye.z-dest.z)
  walking+=dist*5.7;eye.x=dest.x;eye.z=dest.z;eye.y+=(1.46-eye.y)*.15
  dirty=true
 }
 stage.addEventListener('contextmenu',e=>e.preventDefault())
 stage.onpointerdown=e=>{
  if(!e.isPrimary||reading||e.button!==0)return
  stage.setPointerCapture(e.pointerId)
  pointer={x:e.clientX,y:e.clientY,yaw:eye.yaw,pitch:eye.pitch,start:performance.now(),drag:false}
 }
 stage.onpointermove=e=>{
  if(reading||!e.isPrimary)return
  let x=e.clientX,y=e.clientY
  if(!pointer){
   if(e.pointerType==='mouse'){
    const {obj}=aim(x,y)
    let next=books.includes(obj)&&obj!==selected?obj:null
    if(hover!==next){hover=next;dirty=true}
    stage.style.cursor=hover||obj===desk||obj===directory||obj?.parent===bar||obj===orb||obj===selected||stacks.includes(obj)?'pointer':'grab'
   }return
  }
  let u=x-pointer.x,v=y-pointer.y
  if(!pointer.drag&&Math.hypot(u,v)<6)return
  pointer.drag=true;inspect=false;hover=null;flight=null
  eye.yaw=pointer.yaw+u*2.35/Math.min(W,H*1.35)
  eye.pitch=clamp(pointer.pitch+v*1.86/H,-1.34,1.29)
  stage.style.cursor='grabbing';dirty=true
 }
 stage.onpointerup=e=>{
  if(!e.isPrimary||!pointer)return
  const p=pointer;pointer=null;stage.style.cursor='grab'
  if(!p.drag&&!p.walk)tap(e.clientX,e.clientY)
 }
 stage.onpointercancel=()=>{pointer=null}
 stage.onwheel=e=>{
  e.preventDefault();if(reading)return
  flight=null;inspect=false;move(clamp(-e.deltaY*.0025,-.35,.35),clamp(e.deltaX*.0025,-.35,.35))
 }
 addEventListener('blur',()=>{keys.clear();pointer=null;dirty=true})
 addEventListener('keyup',e=>{keys.delete(e.code);dirty=true})
 addEventListener('keydown',e=>{
  if(reader.active||register.active||e.metaKey||e.ctrlKey)return
  if(e.code==='Escape'){
   if(reading||seated){flight=null;leaveDesk()}
   else if(selected)putBack()
   else go(home(),850)
   return
  }
  if(reading)return
  if(['KeyW','KeyS','KeyA','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)){
   e.preventDefault();keys.add(e.code);flight=null;inspect=false;return
  }
  if(e.repeat)return
  if(e.key==='Enter'||e.code==='Space'){e.preventDefault();if(selected)openDesk();else browse()}
  if(e.key==='/'||e.code==='KeyC'){e.preventDefault();catalogue();return}
  if(e.code==='KeyB')browse()
  if(e.code==='Home'){putBack();seated=false;go(home(),900)}
  if(/^[1-9]$/.test(e.key))take(books[Number(e.key)-1])
 })
 function tick(ms){
  requestAnimationFrame(tick)
  let dt=clamp((ms-last)/1000,0,.098);last=ms
  if(reader.active&&!dirty)return
  if(pointer&&!pointer.drag&&!reading&&ms-pointer.start>445){
   pointer.walk=true;flight=null;inspect=false;move(dt*1.43,0)
  }
  if(keys.size){
   const key=s=>Number(keys.has(s))
   let f=key('KeyW')-key('KeyS')+key('ArrowUp')-key('ArrowDown'),r=key('KeyD')-key('KeyA')
   eye.yaw+=dt*1.65*(key('ArrowLeft')-key('ArrowRight'))
   const len=Math.max(1,Math.hypot(f,r));move(f*1.6*dt/len,r*1.6*dt/len)
  }
  if(flight){
   const {from,dest,start,duration,done}=flight
   let t=clamp((ms-start)/duration,0,1);t=t*t*(3-2*t)
   for(let k in dest){
    let u=t
    if(reading&&k==='pitch'){
     // Arrive looking across the desk before lowering our gaze.
     const down=clamp((t-.52)/.48,0,1);u=down*down*(3-2*down)
    }
    eye[k]=from[k]+u*(dest[k]-from[k])
   }
   if(t===1){flight=null;done?.()}
   dirty=true
  }
  if(globeSpeed){orb.rotation.y+=globeSpeed*dt;globeSpeed=Math.max(0,globeSpeed-dt*.72);dirty=true}
  if(selected&&Math.abs(heldSize-Number(inspect))>.001){
   heldSize+=clamp(Number(inspect)-heldSize,-dt*3.4,dt*3.4);dirty=true
  }
  let moving=!!(flight||pointer?.drag||pointer?.walk||keys.size||pick||globeSpeed||Math.abs(heldSize-Number(inspect))>.001)
  if(!dirty&&!moving&&!wasMoving)return
  const bob=(!reduced&&(keys.size||pointer?.walk)) ? .017*sin(walking*2) : 0
  camera.position.set(eye.x,eye.y+bob,eye.z);camera.rotation.set(eye.pitch,eye.yaw,0,'YXZ')
  for(const b of books)if(b!==selected)b.position.z=b.home.z+(hover===b ? .036 : 0)
  held()
  if(gl)renderer.render(scene,camera)
  else renderer.render(scene,camera,moving)
  wasMoving=moving;dirty=false
 }
 tick(performance.now())
 veil.style.opacity=0
}

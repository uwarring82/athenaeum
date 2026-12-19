import * as T from './three.module.js'
export function ornaments(scene,bar,canvas,wood,brass,dark){
 const pi=Math.PI
 const place=(parent,geo,mat,x,y,z)=>{
  const m=new T.Mesh(geo,mat)
  m.position.set(x,y,z);parent.add(m);m.receiveShadow=true;return m
 }
 const sign=canvas(2048,156,(c,w,h)=>{
  c.fillStyle='#192320';c.fillRect(0,0,w,h)
  const gold=c.createLinearGradient(0,0,0,156)
  for(const [t,col] of [[0,'#b0783b'],[.37,'#ffecb4'],[.72,'#e5bf7c'],[1,'#c5985e']])gold.addColorStop(t,col)
  c.strokeStyle=c.fillStyle=gold;c.lineWidth=3
  for(let n of [6,14])c.strokeRect(n,n,w-n*2,h-n*2)
  c.textAlign='center';c.textBaseline='middle'
  c.font='70px Georgia, serif';c.fillText('T H E    A T H E N Æ U M',w/2,83)
  for(const dir of [-1,1]){
   c.save();c.translate(w/2,h/2);c.scale(dir,1)
   c.beginPath();c.moveTo(500,0);c.lineTo(950,0);c.stroke()
   for(let i=0;i<6;i++)for(let s of [-1,1]){
    c.beginPath();c.ellipse(664+i*23,s*13,15,4,s*.66,0,2*pi);c.fill()
   }
   for(let x of [490,963]){
    c.beginPath();c.moveTo(x-15,0);c.lineTo(x,-11);c.lineTo(x+15,0);c.lineTo(x,11);c.fill()
   }
   c.restore()
  }
 })
 place(bar,new T.BoxGeometry(1.59,.131,.025),dark,0,1.566,-.153)
 place(bar,new T.PlaneGeometry(1.56,.119),new T.MeshStandardMaterial({map:sign,emissiveMap:sign,emissive:0xffffff,emissiveIntensity:.3}),0,1.566,-.139)
 // Working wall clock, shown in the visitor’s local time.
 const frame=new T.Group();scene.add(frame);frame.position.set(-2.294,1.997,-3.094);frame.scale.setScalar(.79)
 const dial=canvas(768,768,(c,w,h)=>{
  c.translate(w/2,h/2)
  const shade=c.createRadialGradient(0,0,0,0,0,w/2)
  shade.addColorStop(0,'#fff2cb');shade.addColorStop(.83,'#e9d8ae');shade.addColorStop(1,'#917142')
  c.fillStyle=shade;c.fillRect(-384,-384,w,h)
  c.fillStyle=c.strokeStyle='#352715';c.lineWidth=3;c.textAlign='center'
  for(let r of [363,314,230,221,24]){c.beginPath();c.arc(0,0,r,0,2*pi);c.stroke()}
  const hours=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI']
  c.font='62px Georgia,serif'
  for(let i=0;i<60;i++){
   c.fillRect(-2,-352,i%5?3:7,i%5?19:33)
   if(i%5===0)c.fillText(hours[i/5],0,-253)
   c.rotate(pi/30)
  }
  c.font='26px Georgia,serif';c.fillText('L O N D O N',0,-119)
  c.font='21px Georgia,serif';c.fillText('M D C C C L I',0,123)
 })
 const ring=(r,thick,z,m)=>place(frame,new T.TorusGeometry(r,thick,10,64),m,0,0,z)
 const body=place(frame,new T.CylinderGeometry(.231,.231,.067,64),wood,0,0,.035)
 body.rotation.x=pi/2
 ring(.219,.015,.066,dark);ring(.196,.013,.073,brass)
 place(frame,new T.CircleGeometry(.19,72),new T.MeshStandardMaterial({map:dial}),0,0,.076)
 const ink=new T.MeshStandardMaterial({color:0x201e18})
 const hands=[.11,.162].map((len,i)=>{
  const g=new T.Group();frame.add(g);place(g,new T.BoxGeometry(.008,len+.027,.004),ink,0,(len-.027)/2,.083+i*.004)
  place(g,new T.CircleGeometry(.013,20),ink,0,.54*len,.085+i*.004)
  return g
 })
 place(frame,new T.SphereGeometry(.012,12,8),brass,0,0,.094)
 return ()=>{
  const now=new Date(),mn=now.getMinutes()
  hands[0].rotation.z=-pi/6*(now.getHours()+mn/60)
  hands[1].rotation.z=-pi/30*mn
 }
}

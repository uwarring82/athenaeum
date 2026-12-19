import * as T from './three.module.js'
import {cover} from './shelves.js'

// The register, hit targets and reader use one catalogue. A missing text is an error.
export const entries=await fetch('catalogue.json').then(r=>r.json())
export const records=new Map(entries.map(v=>[v.id,v]))
export const rows=Array.from({length:6},()=>Array.from({length:5},()=>[]))
for(const item of entries) if(item.file)rows[item.shelf-1][item.row-1].push(item)
export const data={}
const files=new Map()
async function load(entry){
 if(!entry.file){
  const r=await fetch(entry.id+'.json')
  if(!r.ok)throw Error('Missing source '+entry.id)
  return Uint8Array.from(atob(await r.json()),x=>x.charCodeAt(0))
 }
 const {file,offset,bytes}=entry
 if(!files.has(file)){
  const request=fetch(file).then(r=>{if(!r.ok)throw Error('Missing '+file);return r.arrayBuffer()})
  files.set(file,request)
  if(files.size>4)files.delete(files.keys().next().value)
 }
 const pack=await files.get(file)
 return new Uint8Array(pack.slice(offset,offset+bytes))
}
const pending=new Map()
export async function get(id){
 const entry=records.get(id)
 if(!pending.has(id)){
  const request=load(entry).then(bytes=>{
   if(bytes[0]!==31||bytes[1]!==139)throw Error('Not a gzip stream')
   data[id]=[bytes,entry.file?'':id===200?'':id+'.jpg'];return true
  }).catch(err=>{
   console.warn(err);files.delete(entry.file);pending.delete(id);return false
  })
  pending.set(id,request)
  if(pending.size>6){const key=pending.keys().next().value;pending.delete(key);delete data[key]}
 }
 return pending.get(id)
}
// Only a volume in hand needs a separate high-resolution binding.
export function lift(v,stack){
 const entry=records.get(v.id)
 const canvas=cover(entry),texture=new T.CanvasTexture(canvas)
 texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
 const h=v.height,w=v.faceOut?v.width:h*2/3,d=v.faceOut?v.depth:Math.min(.066,v.width*.89)
 const group=new T.Group()
 const board=new T.MeshStandardMaterial({color:v.color,roughness:.65})
 const paper=new T.MeshStandardMaterial({color:0xe9d5a3,roughness:.95})
 const art=new T.MeshStandardMaterial({map:texture,emissiveMap:texture,emissive:0xffffff,emissiveIntensity:.31,roughness:.6})
 const add=(geom,m,x,z)=>{
  const o=new T.Mesh(geom,m);o.position.set(x,0,z);group.add(o)
 }
 add(new T.BoxGeometry(w-.006,h-.012,d-.003),paper,.001,0)
 add(new T.BoxGeometry(w,h,.005),board,0,-d/2)
 add(new T.BoxGeometry(w,h,.005),board,0,d/2)
 add(new T.CylinderGeometry(d/2+.002,d/2+.002,h,15,1,false,Math.PI,Math.PI),board,-w/2,0)
 add(new T.PlaneGeometry(w,h),art,0,d/2+.0029)
 group.home=v.center.clone();group.quaternion.copy(stack.quaternion)
 if(!v.faceOut) group.rotateY(Math.PI/2)
 group.position.copy(stack.localToWorld(v.center.clone()))
 // In local coordinates a spine facing +Z has its front board towards +X.
 if(!v.faceOut)group.position.add(new T.Vector3(0,0,(w-v.depth)*-.5).applyQuaternion(stack.quaternion))
 group.userData={id:v.id,h,w,d,cover:canvas,release(){
  group.removeFromParent()
  group.traverse(o=>o.geometry?.dispose())
  for(const item of [texture,board,paper,art])item.dispose()
  v.show()
 }}
 v.hide()
 return group
}

export function ledger(scene,dx,dz){
 const c=document.createElement('canvas');c.width=640;c.height=860
 const ctx=c.getContext('2d')
 ctx.fillStyle='#522419';ctx.fillRect(0,0,c.width,c.height)
 ctx.strokeStyle=ctx.fillStyle='#f6d799';ctx.textAlign='center'
 for(const n of [29,37,77]){ctx.lineWidth=n===37?3:6;ctx.strokeRect(n,n,640-n*2,860-n*2)}
 ctx.font='48px Georgia, serif';ctx.fillText('THE  ATHENÆUM',320,243)
 ctx.font='76px Georgia, serif';ctx.fillText('Catalogue',320,413)
 ctx.font='114px Georgia, serif';ctx.fillText('❧',320,586)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const g=new T.Group();scene.add(g)
 g.position.set(dx-.28,.81,dz+.05);g.rotation.y=.17
 const board=new T.MeshStandardMaterial({color:0x50201a})
 function plane(m,w,h,d,y){
  const a=new T.Mesh(new T.BoxGeometry(w,h,d),m);a.position.y=y;a.castShadow=a.receiveShadow=true;g.add(a)
 }
 plane(board,.31,.006,.42,-.017)
 plane(new T.MeshStandardMaterial({color:0xd9bf83}),.302,.031,.41,0)
 plane(board,.31,.005,.42,.017)
 const top=new T.Mesh(new T.PlaneGeometry(.31,.42),new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.16}))
 top.rotation.x=-Math.PI/2;top.position.y=.020;top.receiveShadow=true;g.add(top)
 return g
}

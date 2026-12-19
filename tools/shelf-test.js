// Run inside the browser test. The mesh lookup must work before and after each return.
async () => {
 const T=await import('./three.module.js'),{makeCase}=await import('./shelves.js')
 const {entries,rows}=await import('./collection.js')
 const wood=new T.MeshStandardMaterial(),seen=new Set()
 for(let n=0;n<6;n++){
  const group=makeCase(wood,15+n,n===0,rows[n])
  group.updateMatrixWorld(true)
  for(const v of group.userData.volumes){
   if(seen.has(v.id))throw Error('Repeated '+v.id)
   const start=v.center.clone();start.z=1.5
   const ray=new T.Raycaster(start,new T.Vector3(0,0,-1))
   function target(){
    const hit=ray.intersectObject(group,true)[0]
    return hit?.object.userData.volumeAt?.(hit.faceIndex)
   }
   if(target()!==v)throw Error('Wrong initial click '+v.id)
   v.hide()
   if(target()===v)throw Error('Binding still present '+v.id)
   v.show()
   if(target()!==v)throw Error('Wrong restored click '+v.id)
   seen.add(v.id)
  }
  group.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.map?.dispose();o.material.dispose()}})
 }
 if(!entries.every(e=>e.file?seen.has(e.id):!seen.has(e.id)))throw Error('Mismatched bindings')
 return seen.size
}

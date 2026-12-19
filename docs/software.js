import * as T from './three.module.js';

// CPU fallback for contexts without WebGL. Rasterize the same room and camera
// using perspective-correct interpolants and reciprocal depth. Rendering is
// event-driven; stop once a high-resolution resting frame has been painted.
export function software(canvas,scene,camera) {
  const ctx=canvas.getContext('2d',{alpha:false});
  const textureCache=new WeakMap(),meshCache=new WeakMap();
  const vp=new T.Matrix4(),frustum=new T.Frustum(),inverse=new T.Matrix4();
  const lightDir=new T.Vector3(3,5,-8).normalize();
  let ww=1,hh=1,w,h,frame,z,pix,points,sky,ground,amb;
  let project=new Float32Array(0),flags=new Uint8Array(0);
  const SZ=1024, WS=SZ/3.44, HS=SZ/2.32;
  let sunDepth=null;
  function setSize(width,height){ww=width;hh=height;}
  function resize(motion){
    const scale=Math.min(motion?1:1.55,Math.sqrt((motion?225000:2050000)/(ww*hh)));
    const W=Math.max(1,Math.round(ww*scale)),H=Math.max(1,Math.round(hh*scale));
    if(W===w && H===h)return;
    w=canvas.width=W; h=canvas.height=H;
    frame=ctx.createImageData(w,h);
    z=new Float32Array(w*h);pix=new Uint32Array(frame.data.buffer);
  }
  function texture(m){
    if(!m || !m.image?.width || !m.image?.height)return;
    let old=textureCache.get(m.image);
    if(old && old.version===m.version)return old;
    const c=document.createElement('canvas'), levels=[];
    c.width=m.image.width;c.height=m.image.height;
    const g=c.getContext('2d',{willReadFrequently:true});
    if(ArrayBuffer.isView(m.image.data)){
      const a=g.createImageData(c.width,c.height);
      a.data.set(m.image.data);g.putImageData(a,0,0);
    }else g.drawImage(m.image,0,0);
    for(let W=c.width,H=c.height;;){
      const layer=g.getImageData(0,0,W,H);
      levels.push({W,H,rgba:new Uint32Array(layer.data.buffer)});
      if(W<=8 || H<=8)break;
      const nw=W>>1,nh=H>>1;
      g.globalCompositeOperation='copy';g.drawImage(c,0,0,W,H,0,0,nw,nh);
      W=nw;H=nh;
    }
    const result={levels,version:m.version};
    textureCache.set(m.image,result);
    return result;
  }

  // Precompute world-space vertex data and diffuse bounce on static geometry.
  // Cache by object, not shared geometry (each bookcase has its own transform).
  function bake(o,m){
    const geo=o.geometry, a=geo.attributes, count=a.position.count;
    const map=m.map||m.emissiveMap;
    let cache=meshCache.get(o);
    if(cache?.mat===m && cache.matWorld.equals(o.matrixWorld) && cache.map===map &&
        cache.version===a.position.version && cache.matVersion===m.version &&
        cache.tint===m.color?.r && cache.light===m.emissiveIntensity)return cache.verts;
    const verts=cache?.verts.length===count*9?cache.verts:new Float32Array(count*9);
    const matWorld=o.matrixWorld.clone(),nm=new T.Matrix3().getNormalMatrix(matWorld);
    const p=new T.Vector3(),n=new T.Vector3(),u=new T.Vector2();
    const isEnamel=m.emissiveMap && !m.map,base=isEnamel?m.emissive:(m.color||new T.Color());
    const shine=m.emissiveIntensity||0,ec=m.emissive;
    const er=ec&&!isEnamel?shine*ec.r:0,eg=ec&&!isEnamel?shine*ec.g:0,eb=ec&&!isEnamel?shine*ec.b:0;
    const flat=m.isMeshBasicMaterial || isEnamel;
    if(map?.matrixAutoUpdate)map.updateMatrix();
    for(let i=0,k=0;i<count;i++,k+=9){
      p.fromBufferAttribute(a.position,i).applyMatrix4(matWorld);
      n.set(0,1,0);if(a.normal)n.fromBufferAttribute(a.normal,i).applyNormalMatrix(nm);
      if(m.side===T.BackSide)n.negate();
      if(a.uv)u.fromBufferAttribute(a.uv,i);else u.set(0,0);
      if(map)u.applyMatrix3(map.matrix);
      verts[k]=p.x;verts[k+1]=p.y;verts[k+2]=p.z;
      verts[k+3]=u.x;verts[k+4]=map?.flipY?1-u.y:u.y;
      let r=1,g=1,b=1;
      if(!flat){
        const f=.5+.5*n.y;
        r=amb.r+ground.r*(1-f)+sky.r*f;
        g=amb.g+ground.g*(1-f)+sky.g*f;
        b=amb.b+ground.b*(1-f)+sky.b*f;
        for(let l=0;l<points.length;l++){
          const L=points[l],dx=L.x-p.x,dy=L.y-p.y,dz=L.z-p.z,dist2=dx*dx+dy*dy+dz*dz;
          if(dist2>=L.max2)continue;
          const lambert=(n.x*dx+n.y*dy+n.z*dz)/Math.max(.09,Math.sqrt(dist2));
          if(lambert<=0)continue;
          const cutoff=1-(dist2/L.max2)**2;
          const factor=lambert*cutoff*cutoff*L.power/(dist2+.16);
          r+=factor*L.r;g+=factor*L.g;b+=factor*L.b;
        }
        // Warm bounced daylight, reduced in recesses close to the floor.
        const bounce=.78+.22*Math.min(1,Math.max(0,p.y));
        r=(r+.19)*bounce;g=(g+.145)*bounce;b=(b+.10)*bounce;
        if(m.side===T.DoubleSide && m.roughness>.85 && !m.map){
          const drape=.38+.37*Math.abs(n.z)+.49*Math.abs(n.z*.72+n.x*.7)**6;
          r*=drape;g*=drape;b*=drape;
        }
        if(m.metalness>.25){
          // Brass picks up a bright line from the tall window.
          const spec=Math.max(0,n.y*.44+n.z*.85-n.x*.29)**18;
          const reflection=.24+1.10*Math.max(0,n.y*.72+n.z*.55-n.x*.42)**6+spec*.56;
          const metal=.38+.42*Math.abs(.26*n.x-.64*n.y-.69*n.z);
          r*=metal;g*=metal;b*=metal;
          r+=reflection;g+=reflection;b+=reflection;
        }
      }
      r=r*base.r+er;g=g*base.g+eg;b=b*base.b+eb;
      if(m.vertexColors && a.color){
        r*=a.color.getX(i);g*=a.color.getY(i);b*=a.color.getZ(i);
      }
      verts[k+5]=Math.sqrt(Math.max(0,r));verts[k+6]=Math.sqrt(Math.max(0,g));verts[k+7]=Math.sqrt(Math.max(0,b));
      verts[k+8]=flat?0:Math.max(0,n.dot(lightDir));
    }
    meshCache.set(o,{mat:m,matWorld,map,verts,version:a.position.version,matVersion:m.version,tint:m.color?.r,light:m.emissiveIntensity});
    return verts;
  }
  function sunlightTriangle(v,a,b,c){
    // Orthographic shadow map parameterized by the actual window opening.
    const az=v[a+2],bz=v[b+2],cz=v[c+2];
    const ax=(v[a]+.375*(az+3.1)+1.52)*WS,ay=(v[a+1]+.625*(az+3.1)-.66)*HS;
    const bx=(v[b]+.375*(bz+3.1)+1.52)*WS,by=(v[b+1]+.625*(bz+3.1)-.66)*HS;
    const cx=(v[c]+.375*(cz+3.1)+1.52)*WS,cy=(v[c+1]+.625*(cz+3.1)-.66)*HS;
    const lx=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),hx=Math.min(SZ-1,Math.floor(Math.max(ax,bx,cx)));
    const ly=Math.max(0,Math.ceil(Math.min(ay,by,cy))),hy=Math.min(SZ-1,Math.floor(Math.max(ay,by,cy)));
    if(lx>hx||ly>hy)return;
    const det=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);
    if(Math.abs(det)<.01)return;
    const dx1=(cy-ay)/det,dy1=(ax-cx)/det,dx2=(ay-by)/det,dy2=(bx-ax)/det;
    for(let y=ly;y<=hy;y++){
      let i=dx1*(lx-ax)+dy1*(y-ay),j=dx2*(lx-ax)+dy2*(y-ay);
      for(let x=lx,k=y*SZ+lx;x<=hx;x++,k++,i+=dx1,j+=dx2){
        if(i<0||j<0||i+j>1)continue;
        const depth=az+(bz-az)*i+(cz-az)*j;
        if(depth<sunDepth[k])sunDepth[k]=depth;
      }
    }
  }
  function shadows(s){
    sunDepth=new Float32Array(SZ*SZ);sunDepth.fill(999);
    s.traverseVisible(o=>{
      if(!o.isMesh||!o.castShadow||Array.isArray(o.material)||o.material.transparent||o.material.isMeshBasicMaterial)return;
      const v=bake(o,o.material),ix=o.geometry.index?.array;
      if(ix)for(let i=0;i<ix.length;i+=3)sunlightTriangle(v,ix[i]*9,ix[i+1]*9,ix[i+2]*9);
      else for(let i=0;i<v.length;i+=27)sunlightTriangle(v,i,i+9,i+18);
    });
  }
  // Paired samples cancel linear depth gradients along a planar surface.
  // Limit the influence of foreground silhouettes on distant surfaces.
  function recess(k,offset,d,scale){
    const a=z[k-offset]-d,b=z[k+offset]-d;
    if(a+b<=.002*d)return 0;
    const rise=(a+b)*scale;
    return rise>12?0:rise<1?rise:1-(rise-1)/11;
  }
  function shadeEdges(cam){
    const pixels=.025*h*cam.projectionMatrix.elements[5];
    for(let y=2;y<h-2;y++){
      for(let x=2,k=y*w+2;x<w-2;x++,k++){
        const d=z[k];
        if(d<=.12)continue;
        const radius=Math.min(34,x,w-1-x,y,h-1-y,Math.max(2,Math.round(pixels*d)));
        const diag=Math.ceil(radius*.53),scale=17/(d*d);
        const value=recess(k,radius,d,scale)+recess(k,w*radius,d,scale)
          +recess(k,diag*(w+1),d,scale)+recess(k,diag*(w-1),d,scale)
          +recess(k,2,d,scale*2)+recess(k,2*w,d,scale*2);
        if(!value)continue;
        const q=1-.085*value,rgb=pix[k];
        pix[k]=0xff000000|((rgb&255)*q|0)|(((rgb>>>8)&255)*q<<8)|(((rgb>>>16)&255)*q<<16);
      }
    }
  }
  function shine(cam){
    // Reconstruct world positions just once for visible pixels.
    const e=inverse.copy(vp).invert().elements;
    const nx=2/w,ny=-2/h;
    const ndcZ=-cam.projectionMatrix.elements[10],zw=cam.projectionMatrix.elements[14];
    for(let y=0,k=0;y<h;y++){
      const row=1+(y+.5)*ny;
      const rowX=e[4]*row+e[8]*ndcZ+e[12],rowY=e[5]*row+e[9]*ndcZ+e[13],rowZ=e[6]*row+e[10]*ndcZ+e[14];
      for(let x=0;x<w;x++,k++){
        const rgb=pix[k],illum=rgb>>>24;
        pix[k]=rgb|0xff000000;
        if(!illum||!z[k])continue;
        const col=(x+.5)*nx-1, depth=1/z[k];
        const wx=(col*e[0]+rowX)*depth+e[8]*zw;
        const wy=(col*e[1]+rowY)*depth+e[9]*zw;
        const wz=(col*e[2]+rowZ)*depth+e[10]*zw;
        const u=(wx+.375*(wz+3.1)+1.52)*WS,v=(wy+.625*(wz+3.1)-.66)*HS;
        if(u<1||v<1||u>SZ-2||v>SZ-2||wz< -3.1)continue;
        const at=(u|0)+SZ*(v|0),test=wz-.011;
        const vis=(test<sunDepth[at])+(test<sunDepth[at+1])+(test<sunDepth[at+SZ])+(test<sunDepth[at+1+SZ]);
        if(!vis)continue;
        const f=vis*illum*(1/1020);
        const r=Math.min(255,(rgb&255)*(1+.9*f));
        const g=Math.min(255,((rgb>>>8)&255)*(1+.76*f));
        const b=Math.min(255,((rgb>>>16)&255)*(1+.53*f));
        pix[k]=0xff000000|(r|0)|(g<<8)|(b<<16);
      }
    }
  }
  // Perspective interpolants shared by all triangles in one draw.
  let tex,mirrorU,mirrorV,repeatU,repeatV,transparent,opacity,alphaTest,side,writeDepth;
  function triangle(q,a,b,c) {
    let ax=q[a],ay=q[a+1],bx=q[b],by=q[b+1],cx=q[c],cy=q[c+1];
    let det=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);
    if((side===T.FrontSide&&det>0)||(side===T.BackSide&&det<0)||Math.abs(det)<.001)return;
    if(ay>by){const t=a;a=b;b=t;}
    if(q[a+1]>q[c+1]){const t=a;a=c;c=t;}
    if(q[b+1]>q[c+1]){const t=b;b=c;c=t;}
    ax=q[a];ay=q[a+1];bx=q[b];by=q[b+1];cx=q[c];cy=q[c+1];
    const y0=Math.max(0,Math.ceil(ay-.5)),y1=Math.min(h,Math.ceil(cy-.5));
    if(y0>=y1)return;
    const abx=bx-ax,acx=cx-ax,aby=by-ay,acy=cy-ay;
    det=abx*acy-acx*aby;
    const px=acy/det,py=-acx/det,rx=-aby/det,ry=abx/det;
    const iz=q[a+2],u=q[a+3],v=q[a+4],r=q[a+5],g=q[a+6],bl=q[a+7],lum=q[a+8];
    const iz1=q[b+2]-iz,iz2=q[c+2]-iz;
    const u1=q[b+3]-u,u2=q[c+3]-u,v1=q[b+4]-v,v2=q[c+4]-v;
    const r1=q[b+5]-r,r2=q[c+5]-r,g1=q[b+6]-g,g2=q[c+6]-g;
    const b1=q[b+7]-bl,b2=q[c+7]-bl,l1=q[b+8]-lum,l2=q[c+8]-lum;
    const dz=px*iz1+rx*iz2,du=px*u1+rx*u2,dv=px*v1+rx*v2;
    const dr=px*r1+rx*r2,dg=px*g1+rx*g2,db=px*b1+rx*b2,dl=px*l1+rx*l2;
    let tw=1,th=1,colors=null;
    if(tex){
      const U=tex[0].W,V=tex[0].H;
      // Area-based level of detail, with a bias to preserve gilt lettering.
      const ua=u/iz,va=v/iz,ub=q[b+3]/q[b+2],vb=q[b+4]/q[b+2],uc=q[c+3]/q[c+2],vc=q[c+4]/q[c+2];
      const footprint=Math.abs(((ub-ua)*(vc-va)-(uc-ua)*(vb-va))*U*V/det);
      const level=Math.min(tex.length-1,Math.max(0,Math.floor(Math.log2(Math.max(1,footprint))*.5+.32)));
      const tile=tex[level];tw=tile.W;th=tile.H;colors=tile.rgba;
    }
    const slope=acx/acy, upper=aby?abx/aby:0, lower=by!==cy?(cx-bx)/(cy-by):0;
    for(let y=y0;y<y1;y++){
      const fy=y+.5-ay;
      const e0=ax+slope*fy,e1=fy<aby?ax+upper*fy:bx+lower*(fy-aby);
      const x0=Math.max(0,Math.ceil(Math.min(e0,e1)-.5)),x1=Math.min(w,Math.ceil(Math.max(e0,e1)-.5));
      if(x0>=x1)continue;
      const fx=x0+.5-ax,p=px*fx+py*fy,t=rx*fx+ry*fy;
      let z0=iz+p*iz1+t*iz2;
      const u0=u+p*u1+t*u2,v0=v+p*v1+t*v2;
      const r0=r+p*r1+t*r2,g0=g+p*g1+t*g2,b0=bl+p*b1+t*b2,l0=lum+p*l1+t*l2;
      for(let x=x0,i=y*w+x0;x<x1;x++,i++,z0+=dz){
        if(z0<=z[i])continue;
        const d=1/z0,dx=x-x0;
        let rgb=0xffffffff;
        if(colors){
          let tx=(u0+du*dx)*d,ty=(v0+dv*dx)*d;
          if(mirrorU)tx=1-Math.abs(1-(tx-2*Math.floor(tx*.5)));
          if(mirrorV)ty=1-Math.abs(1-(ty-2*Math.floor(ty*.5)));
          tx=repeatU?tx-Math.floor(tx):Math.min(.99999999,Math.max(0,tx));
          ty=repeatV?ty-Math.floor(ty):Math.min(.99999999,Math.max(0,ty));
          rgb=colors[(tx*tw|0)+(ty*th|0)*tw];
        }
        let rr=Math.min(255,(rgb&255)*(r0+dr*dx)*d);
        let gg=Math.min(255,((rgb>>>8)&255)*(g0+dg*dx)*d);
        let bb=Math.min(255,((rgb>>>16)&255)*(b0+db*dx)*d);
        if(transparent||alphaTest){
          const alpha=opacity*(rgb>>>24)/255;
          if(alpha<=alphaTest)continue;
          if(transparent){
            const old=pix[i],bg=1-alpha;
            rr=rr*alpha+(old&255)*bg;
            gg=gg*alpha+((old>>>8)&255)*bg;
            bb=bb*alpha+((old>>>16)&255)*bg;
          }
        }
        if(writeDepth)z[i]=z0;
        pix[i]=(rr|0)|(gg<<8)|(bb<<16)|((transparent?255:Math.min(255,(l0+dl*dx)*d*255))<<24);
      }
    }
  }

  const clip=new Float64Array(4*9);
  function nearClip(v,a,b,c,near) {
    // Clip only against the eye plane. Scanline spans clip the other edges.
    const e=vp.elements;
    let count=0;
    for(let j=0;j<3;j++){
      const i=j===0?a:j===1?b:c, next=j===0?b:j===1?c:a;
      const zi=project[i+2],zj=project[next+2];
      if(zi>0){
        const off=count++*9;
        for(let l=0;l<9;l++)clip[off+l]=project[i+l];
      }
      if((zi>0)===(zj>0))continue;
      const wi=zi>0?1/zi:zi+near,wj=zj>0?1/zj:zj+near;
      const t=(near-wi)/(wj-wi),off=count++*9;
      const x=v[i]+(v[next]-v[i])*t,y=v[i+1]+(v[next+1]-v[i+1])*t,z=v[i+2]+(v[next+2]-v[i+2])*t;
      clip[off]=(1+(x*e[0]+y*e[4]+z*e[8]+e[12])/near)*w*.5;
      clip[off+1]=(1-(x*e[1]+y*e[5]+z*e[9]+e[13])/near)*h*.5;
      clip[off+2]=1/near;
      for(let l=3;l<9;l++)clip[off+l]=(v[i+l]+(v[next+l]-v[i+l])*t)/near;
    }
    if(count>=3)triangle(clip,0,9,18);
    if(count===4)triangle(clip,0,18,27);
  }
  function draw(o,m,start,end,near){
    if(!m || !m.visible || m.opacity<=0)return;
    const v=bake(o,m),ix=o.geometry.index?.array,e=vp.elements;
    const map=m.map||m.emissiveMap;
    tex=texture(map)?.levels;
     mirrorU=map?.wrapS===T.MirroredRepeatWrapping;mirrorV=map?.wrapT===T.MirroredRepeatWrapping;
    repeatU=map?.wrapS===T.RepeatWrapping;repeatV=map?.wrapT===T.RepeatWrapping;
    transparent=m.transparent;opacity=m.opacity;alphaTest=m.alphaTest||0;
    side=m.side;writeDepth=m.depthWrite;
    if(project.length<v.length){
      project=new Float32Array(v.length);
      flags=new Uint8Array(v.length/9);
    }
    const q=project;
    for(let k=0,i=0;k<v.length;k+=9,i++){
      const x=v[k],y=v[k+1],z=v[k+2];
      const d=e[3]*x+e[7]*y+e[11]*z+e[15];
      if(d<near){q[k+2]=d-near;flags[i]=16;continue;}
      const iz=1/d,xx=(e[0]*x+e[4]*y+e[8]*z+e[12])*iz,yy=(e[1]*x+e[5]*y+e[9]*z+e[13])*iz;
      flags[i]=(xx< -1?1:xx>1?2:0)|(yy< -1?4:yy>1?8:0);
      q[k]=(1+xx)*w*.5;q[k+1]=(1-yy)*h*.5;q[k+2]=iz;
      q[k+3]=v[k+3]*iz;q[k+4]=v[k+4]*iz;
      q[k+5]=v[k+5]*iz;q[k+6]=v[k+6]*iz;q[k+7]=v[k+7]*iz;q[k+8]=v[k+8]*iz;
    }
    for(let i=start;i<end;i+=3){
      const a=ix?ix[i]:i,b=ix?ix[i+1]:i+1,c=ix?ix[i+2]:i+2;
      const fa=flags[a],fb=flags[b],fc=flags[c];
      if(fa&fb&fc)continue;
      if((fa|fb|fc)&16)nearClip(v,a*9,b*9,c*9,near);
      else triangle(q,a*9,b*9,c*9);
    }
  }
  function lights(s){
    points=[];sky=new T.Color(0);ground=new T.Color(0);amb=new T.Color(0);
    s.traverseVisible(o=>{
      if(!o.isLight)return;
      const power=o.intensity/Math.PI;
      if(o.isHemisphereLight){
        sky.add(o.color.clone().multiplyScalar(power));ground.add(o.groundColor.clone().multiplyScalar(power));
      }else if(o.isAmbientLight)amb.add(o.color.clone().multiplyScalar(power));
      else if(o.isPointLight || o.isSpotLight){
        const p=new T.Vector3().setFromMatrixPosition(o.matrixWorld);
        points.push({x:p.x,y:p.y,z:p.z,r:o.color.r,g:o.color.g,b:o.color.b,max2:o.distance?o.distance**2:Infinity,power});
      }
    });
  }
  function render(s=scene,cam=camera,moving=false) {
    resize(moving);
    s.updateMatrixWorld();cam.updateMatrixWorld();
    vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
    frustum.setFromProjectionMatrix(vp);
    if(!sunDepth){lights(s);shadows(s);}
    pix.fill(0x00080d16);z.fill(0);
    const solid=[],alpha=[];
    s.traverseVisible(o=>{
      if(!o.isMesh || !o.layers.test(cam.layers) || (o.frustumCulled && !frustum.intersectsObject(o)))return;
      const geo=o.geometry;
      const queue=(m,i,n)=>{
        if(!m)return;
        const start=Math.max(i,geo.drawRange.start),end=Math.min(i+n,geo.drawRange.start+geo.drawRange.count);
        const dist=geo.boundingSphere?new T.Vector3().copy(geo.boundingSphere.center).applyMatrix4(o.matrixWorld).distanceToSquared(cam.position):0;
        (m.transparent?alpha:solid).push({o,m,start,end,dist});
      };
      if(Array.isArray(o.material)){
        for(const group of geo.groups)queue(o.material[group.materialIndex],group.start,group.count);
      }else queue(o.material,0,geo.index?.count||geo.attributes.position.count);
    });
    solid.sort((a,b)=>a.dist-b.dist);alpha.sort((a,b)=>a.o.renderOrder-b.o.renderOrder||b.dist-a.dist);
    for(const d of solid)draw(d.o,d.m,d.start,d.end,cam.near);
    shine(cam);
    if(!moving)shadeEdges(cam);
    for(const d of alpha)draw(d.o,d.m,d.start,d.end,cam.near);
    ctx.putImageData(frame,0,0);
  }
  return {setSize,render,domElement:canvas,setPixelRatio(){},dispose(){}};
}

(function(){
  'use strict';
  const T=StreetKit,pi=Math.PI;
  function create(canvas){
    const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    let old;
    return trial=>{old?.dispose();old=assemble(trial,renderer,canvas);return old};
  }
  function assemble(trial,renderer,canvas){
    const {level,parts,count,plan}=trial,port=level===2;
    const scene=new T.Scene(),cam=new T.PerspectiveCamera(34,1,.1,185);
    scene.background=new T.Color(0xb9e2ef);scene.fog=new T.Fog(0xbddfee,46,92);
    scene.add(new T.HemisphereLight(0xfff9e7,0xc0c3cf,1.88));
    const sun=new T.DirectionalLight(0xffedcb,2.17);
    sun.position.set(-15,31,16);sun.castShadow=true;
    sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.019;sun.shadow.bias=-.00023;
    Object.assign(sun.shadow.camera,{left:-25,right:25,top:25,bottom:-25,near:1,far:85});scene.add(sun);
    const cube=new T.BoxGeometry(),tube=new T.CylinderGeometry(.5,.5,1,16),
      sphere=new T.SphereGeometry(.5,16,12),leaf=new T.IcosahedronGeometry(.5,0);
    const opaque=new T.MeshStandardMaterial({roughness:.82});
    const glass=new T.MeshStandardMaterial({roughness:.64,transparent:true,opacity:.38,depthWrite:false});
    const ghost=opaque.clone();ghost.transparent=true;ghost.opacity=.17;ghost.depthWrite=false;
    const batches=new Map(),anchor=new T.Object3D(),parents=[];
    let owner=null,distant=null;
    function body(){
      owner=new T.Group();scene.add(owner);parents.push(owner);
    }
    function box(x,y,z,w,h,d,color,geo=cube,rz=0,clear=false){
      anchor.position.set(x,y,z);anchor.scale.set(w,h,d);anchor.rotation.set(0,0,rz);anchor.updateMatrix();
      const type=distant?'far':!owner?'fixed':parents.length<=count?'tower':clear?'glass':'moving';
      const key=type+geo.id;
      if(!batches.has(key))batches.set(key,{geo,type,items:[]});
      batches.get(key).items.push({owner,distant,matrix:anchor.matrix.clone(),color});
    }
    function sign(s,x,y,z,w,h,bg,fg){
      const c=document.createElement('canvas');c.width=512;c.height=Math.ceil(512*h/w);
      const ctx=c.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,c.height);
      ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font='900 '+Math.round(c.height*.69)+'px "Microsoft YaHei",sans-serif';
      ctx.fillText(s,c.width/2,c.height*.52,c.width*.91);
      const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
      const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
      mesh.position.set(x,y,z);(owner||scene).add(mesh);
    }
    const art={box,sign,cube,tube,leaf,sphere,backdrop:p=>{distant=p}};
    YardArt.drawLot(art,trial);
    parts.forEach(p=>{body();YardArt.drawPart(art,p)});
    plan.devices.forEach((d,i)=>{body();YardArt.machine(art,d,i)});
    if(port){body();YardArt.ship(art)}
    if(level===1){body();YardArt.house(art)}
    const tmp=new T.Matrix4();
    for(const batch of batches.values()){
      const {geo,items,type}=batch,mesh=new T.InstancedMesh(geo,type==='glass'?glass:opaque,items.length);
      mesh.castShadow=type!=='glass'&&type!=='far';mesh.receiveShadow=true;mesh.frustumCulled=false;
      items.forEach((p,i)=>{mesh.setMatrixAt(i,p.matrix);mesh.setColorAt(i,new T.Color(p.color))});
      batch.mesh=mesh;scene.add(mesh);
    }
    // Path dots are calculated from device keyframes only, never from a simulated outcome.
    const dots=[];
    for(const [i,d] of plan.devices.entries()){
      for(let j=1;j<d.path.length;j++){
        const [t,x,y,z]=d.path[j-1],[u,X,Y,Z]=d.path[j];
        const n=Math.ceil(Math.hypot(X-x,Y-y,Z-z)/.62);
        for(let k=0;k<n;k++)dots.push({p:[x+(X-x)*k/n,y+(Y-y)*k/n,z+(Z-z)*k/n],t:t+(u-t)*k/n,i});
      }
    }
    const path=new T.InstancedMesh(sphere,new T.MeshBasicMaterial({transparent:true,depthTest:false,opacity:.82,depthWrite:false}),Math.max(1,dots.length));
    path.frustumCulled=false;path.renderOrder=6;path.count=dots.length;scene.add(path);
    const rings=[];
    for(let i=0;i<3;i++){
      const group=new T.Group(),mat=new T.MeshBasicMaterial({color:0xffdb4d,transparent:true,depthWrite:false});
      for(let k=0;k<36;k++){
        const a=k*pi/18,m=new T.Mesh(cube,mat);
        m.position.set(Math.sin(a),0,Math.cos(a));m.scale.set(.143,.046,.023);m.rotation.y=a;group.add(m);
      }
      rings.push({group,mat});scene.add(group);
    }
    // A crane can also stop on a machine or a displaced part of a shop.
    const pieces=level===1?parts.concat(plan.devices.map(({size:[w,h,d]})=>({w,h,d}))):parts.slice(0,count);
    const blocker=document.getElementById('blocker'),pin=new T.Vector3();
    const flags=pieces.map(p=>{
      const m=new T.Mesh(cube,new T.MeshBasicMaterial({color:level===1?0xe81c09:0x12efab,
        transparent:true,opacity:level===1?.91:.42,depthTest:level!==1,depthWrite:false}));
      m.scale.set(p.w+.07,p.h+.07,p.d+.07);m.renderOrder=4;scene.add(m);return m;
    });
    let yaw,elevation,zoom,mode,prevYaw;
    function camera(next){
      mode=next;zoom=1;
      yaw=next==='top'?.001:next==='side'?1.29:next==='front'?0:port?-.39:.49;
      elevation=next==='top'?1.53:next==='front'?.17:next==='side'?.32:port?.50:.47;
    }
    camera('orbit');
    function render(poses,t,state,result,highlight=false){
      const rehearsal=state==='rehearse',live=state==='run',dry=!live;
      parents.forEach((p,i)=>{
        const f=poses[i];
        p.position.fromArray(f);p.quaternion.fromArray(f,3);
        p.visible=!(level===1&&i===parents.length-1&&(dry||t<7));
        p.updateMatrix();
        if(i<count)for(const child of p.children)child.visible=!rehearsal;
      });
      const blocked=live&&result.obstruction!=null&&Math.round(t*Yard.hz)>=result.event;
      flags.forEach((m,i)=>{
        m.visible=live&&((blocked&&result.obstruction===i)||
          (highlight&&level!==1&&result.accepted.includes(i)));
        if(m.visible){
          m.position.fromArray(poses[i]);m.quaternion.fromArray(poses[i],3);
        }
      });
      for(const {items,mesh,type} of batches.values()){
        if(type==='tower'){mesh.material=rehearsal?ghost:opaque;mesh.castShadow=!rehearsal}
        if(type==='far'&&yaw!==prevYaw){
          let n=0;
          for(const {distant:{x,z},color,matrix} of items){
            if(x*Math.sin(yaw)+z*Math.cos(yaw)>12)continue;
            mesh.setMatrixAt(n,matrix);mesh.setColorAt(n++,new T.Color(color));
          }
          mesh.count=n;mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
        }else if(items[0].owner){
          items.forEach(({owner:p,matrix},i)=>mesh.setMatrixAt(i,p.visible?tmp.multiplyMatrices(p.matrix,matrix):tmp.makeScale(0,0,0)));
          mesh.instanceMatrix.needsUpdate=true;
        }
      }
      prevYaw=yaw;
      path.visible=rehearsal;
      if(rehearsal&&dots.length){
        dots.forEach(({p,t:at,i},k)=>{
          const r=Math.abs(t-at)<.16?.35:.15;
          tmp.makeScale(r,r,r);tmp.setPosition(...p);path.setMatrixAt(k,tmp);
          path.setColorAt(k,new T.Color(t>at?0x28637b:YardArt.colors[plan.devices[i].kind]));
        });
        path.instanceColor.needsUpdate=true;path.instanceMatrix.needsUpdate=true;
      }
      rings.forEach(({group,mat},i)=>{
        const pulse=plan.pulse,age=t-(pulse?.at??Infinity);
        group.visible=state!=='static'&&i<(pulse?.level??0)&&age>=-1&&age<.48;
        if(!group.visible)return;
        const radius=age<0?4.35+.4*i+.6*-age:4.35+.4*i+age*(3+5*pulse.level);
        group.scale.set(radius,4,radius);
        group.position.set(0,age<0?.2+i*.83+(1+age)*3:3.2+i*.83+age*4,trial.lot.z);
        mat.opacity=age<0?.54+Math.abs(Math.cos(age*11))*.4:1-age/.48;
      });
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(w<=0||h<=0)return;
      if(cam.aspect!==w/h||canvas.width!==Math.floor(w*renderer.getPixelRatio())){
        renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();
      }
      const follow=live&&port&&mode==='orbit'?Yard.clamp((t-8)/4):0;
      const crane=live&&level===1&&mode==='orbit'?Yard.clamp((t-6.4)/1.6)*Yard.clamp((12.2-t)/3):0;
      const fx=(port?1:0)*(1-follow)+follow*poses.at(-1)[0]*.93;
      const fy=(mode==='top'?0:port?1.8:3.3)-follow*3.1+crane*5.3;
      const fz=port?follow*4.6:level===0?2:0;
      const radius=(mode==='top'?45:(port?41:level===0?40:37)+crane*6-follow*12)*zoom*Math.max(1,1.43/cam.aspect);
      cam.position.set(fx+Math.sin(yaw)*Math.cos(elevation)*radius,fy+Math.sin(elevation)*radius,
        fz+Math.cos(yaw)*Math.cos(elevation)*radius);
      cam.lookAt(fx,fy,fz);renderer.render(scene,cam);
      blocker.hidden=!blocked;
      if(blocked){
        pin.fromArray(poses[result.obstruction]).project(cam);
        blocker.hidden=pin.z>1||Math.abs(pin.x)>1||Math.abs(pin.y)>1;
        blocker.style.left=(1+pin.x)*50+'%';blocker.style.top=(1-pin.y)*50+'%';
        blocker.textContent='卡在这里 · 差 '+result.gap+' 格';
      }
    }
    function dispose(){
      const resources=new Set([opaque,ghost,glass,cube,tube,sphere,leaf]);
      scene.traverse(m=>{
        if(m.isInstancedMesh)resources.add(m);
        if(m.geometry)resources.add(m.geometry);
        if(m.material)resources.add(m.material);
        if(m.material?.map)resources.add(m.material.map);
      });
      for(const r of resources)r.dispose();
      sun.shadow.dispose();
    }
    return {camera,render,dispose,rotate:(x,y)=>{
      mode='manual';yaw-=x*.007;elevation=Math.max(.05,Math.min(1.55,elevation+.006*y));
    },zoom:n=>{zoom=Math.max(.48,Math.min(2.2,zoom*Math.exp(.001*n)))}};
  }
  Yard.createView=create;
})();

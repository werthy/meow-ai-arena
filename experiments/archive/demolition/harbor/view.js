(function(){
  'use strict';
  const T=StreetKit,{clamp,depart,hz}=Port;
  const ease=x=>{const k=clamp(x);return k*k*(3-2*k)};
  function create(canvas,pin,compact=false){
    const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
    renderer.setPixelRatio(Math.min(devicePixelRatio,compact?1.25:1.65));
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
    let current;
    return site=>{current?.dispose();current=build(canvas,pin,site,renderer,compact);return current};
  }
  function build(canvas,pin,site,renderer,compact){
    const scene=new T.Scene(),cam=new T.PerspectiveCamera(36,1,.16,195);
    scene.background=new T.Color(0xbee4f0);scene.fog=new T.Fog(0xc4e4ef,50,103);
    scene.add(new T.HemisphereLight(0xfffbf0,0xe2d6d1,1.76));
    const sun=new T.DirectionalLight(0xffeac8,2.33);
    sun.position.set(-15,36,19);sun.castShadow=true;
    const res=compact?1024:2048;
    sun.shadow.mapSize.set(res,res);sun.shadow.normalBias=.018;sun.shadow.bias=-.0002;
    Object.assign(sun.shadow.camera,{left:-28,right:28,top:33,bottom:-30,near:1,far:99});
    scene.add(sun);
    const cube=new T.BoxGeometry(),tube=new T.CylinderGeometry(.5,.5,1,16),
      sphere=new T.SphereGeometry(.5,14,10),leaf=new T.IcosahedronGeometry(.5,0);
    const opaque=new T.MeshStandardMaterial({roughness:.85});
    const glass=new T.MeshStandardMaterial({transparent:true,opacity:.55,depthWrite:false});
    const ghost=new T.MeshStandardMaterial({transparent:true,opacity:.14,depthWrite:false});
    const anchor=new T.Object3D(),tmp=new T.Matrix4(),batches=new Map();
    function node(parent){
      const p=new T.Group();(parent||scene).add(p);return p;
    }
    function box(parent,x,y,z,w,h,d,color,geo=cube,rz=0,style=''){
      const tag=style||parent.userData.tag||'move';
      const key=geo.id+tag;
      if(!batches.has(key))batches.set(key,{geo,tag,items:[]});
      anchor.position.set(x,y,z);anchor.rotation.set(0,0,rz);anchor.scale.set(w,h,d);
      anchor.updateMatrix();
      batches.get(key).items.push({parent,color,local:anchor.matrix.clone()});
    }
    function sign(parent,text,x,y,z,w,h,bg,fg){
      const c=document.createElement('canvas');c.width=384;c.height=Math.ceil(384*h/w);
      const g=c.getContext('2d');
      g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);g.textAlign='center';g.textBaseline='middle';
      g.font='900 '+Math.round(c.height*.69)+'px "Microsoft YaHei", sans-serif';
      g.fillStyle=fg;g.fillText(text,c.width/2,c.height*.53,c.width*.94);
      const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
      const p=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
      p.position.set(x,y,z);parent.add(p);
    }
    const a={T,scene,node,cube,tube,sphere,leaf,sign,box,compact};
    const {s,count}=site;
    const district=Port.neighborhood(a,site),sea=Port.ocean(a,site);
    const blocks=site.parts.map((part,i)=>{
      const p=node();if(i<count)p.userData.tag='old';
      Port.part(a,p,part);return p;
    });
    const equipment=site.actors.map(()=>node());
    const updateGear=Port.machines(a,site,equipment);
    const ships=s.boats.map((boat,i)=>{
      const p=node();Port.barge(a,p,boat,i,s.boats.length>1);return p;
    });
    // Show the scheduled handoff, not a predicted landing of any cargo.
    const cross=site.delivery?node(ships[0]):null;
    if(cross){
      cross.position.set(0,Port.hull.deck+.045,site.delivery-Port.berth);
      for(let i=0;i<20;i++){
        const theta=2*Math.PI*i/20,r=node(cross);
        r.rotation.y=theta;
        box(r,0,0,1.34,.32,.06,.19,0xde3a18);
      }
      box(cross,0,0,0,1.44,.05,.18,0xb92d13);
      box(cross,0,0,0,.18,.05,1.44,0xb92d13);
    }
    const all=blocks.concat(equipment,ships);
    const effect=Port.effects(a,site);
    const highlighter=new T.InstancedMesh(cube,new T.MeshBasicMaterial({
      transparent:true,opacity:.64,depthTest:true,depthWrite:false}),site.parts.length+equipment.length);
    highlighter.frustumCulled=false;highlighter.renderOrder=6;scene.add(highlighter);
    for(const batch of batches.values()){
      const {geo,items,tag}=batch,mesh=new T.InstancedMesh(geo,tag==='glass'?glass:opaque,items.length);
      mesh.castShadow=tag!=='glass';mesh.receiveShadow=true;mesh.frustumCulled=false;
      items.forEach(({color},i)=>mesh.setColorAt(i,new T.Color(color)));
      batch.mesh=mesh;scene.add(mesh);
    }
    const mid=s.boats.reduce((n,b)=>n+b.x,0)/s.boats.length;
    let yaw,pitch,zoom,mode,focus;
    function camera(name){
      mode=name;zoom=1;focus=null;
      yaw=mode==='map'?0:mode==='front'?0:mode==='side'?1.25:mid<0?.46:-.46;
      pitch=mode==='map'?1.555:mode==='front'?.20:mode==='side'?.37:.54;
    }
    camera('auto');
    const location=new T.Vector3();
    function render(poses,t,phase,highlight=null,losses=[]){
      const dry=phase==='dry',isLive=phase==='run';
      if(cross)cross.scale.setScalar(isLive?0:1);
      all.forEach((p,i)=>{
        p.position.fromArray(poses[i]);p.quaternion.fromArray(poses[i],3);
        if(i<count)for(const child of p.children)child.visible=!dry;
      });
      updateGear(t);
      sea(t,poses.slice(site.firstBoat));
      const shake=effect(poses,t,phase,losses);
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(w<=0||h<=0)return;
      if(cam.aspect!==w/h||canvas.width!==Math.floor(w*renderer.getPixelRatio())||
          canvas.height!==Math.floor(h*renderer.getPixelRatio())){
        renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();
      }
      const follow=isLive?ease((t-9.75)/3.86):0;
      const rise=Math.max(0,s.floors-4)*2.2;
      const base=[mid*.44,1.94+rise*.45,(s.z+5)*.5];
      const zShip=ships.reduce((n,b)=>n+b.position.z,0)/ships.length;
      const boatTarget=[mid,-1.42,zShip-.32];
      let target=base.map((n,i)=>n+(boatTarget[i]-n)*follow);
      const lift=site.tools.some(d=>d.kind==='grab');
      let radius=(38.7+Math.max(0,-s.z-3)*.94+(compact||lift?2:0))*(1-follow)+(s.boats.length>1?34:28)*follow;
      let v=yaw,e=pitch;
      const loss=highlight?.loss;
      const sunk=loss?.wet&&t>=loss.wet/hz;
      if(mode==='auto'){
        v+=follow*(mid<0?.23:-.23);e+=follow*.218;
      }else if(mode==='site'){
        const high=isLive?1-ease((t-7.5)/1.5):1;
        target=[0,1.8+(2.52+rise*.68)*high,s.z];radius=27.5+rise*1.25*high;
      }else if(mode==='shop'){
        target=[-7.5,2.4,Math.min(-5,s.z)+.65];radius=22.5;v=-.31;e=.49;
      }else if(mode==='ship'){
        target=boatTarget;radius=s.boats.length>1?33.5:26;
      }else if(mode==='stern'){
        const i=loss?.ship??0,b=ships[i].position;
        const side=b.x<0?-1:1;
        v=side*2.16;e=.65;
        target=loss?[b.x,-1.35,b.z-3.9]:[mid,-1.45,zShip-1.45];
        radius=loss?21.5:s.boats.length>1?34:26;
      }else if(mode==='map'){
        target=[mid*.43,0,(s.z+zShip)*.5];radius=(zShip-s.z+22)*1.52;
      }else if(mode==='manual'&&focus){
        target=focus.target;radius=focus.radius;
      }
      focus={target,radius,yaw:v,pitch:e};
      const r=radius*zoom*Math.max(1,1.49/cam.aspect),[x,y,z]=target;
      cam.position.set(x+Math.sin(v)*Math.cos(e)*r,y+Math.sin(e)*r+shake,z+Math.cos(v)*Math.cos(e)*r);
      cam.lookAt(x,y+shake*.41,z);
      district(v);
      scene.updateMatrixWorld(true);
      for(const {items,mesh,tag} of batches.values()){
        if(tag==='old'){mesh.material=dry?ghost:opaque;mesh.castShadow=!dry}
        items.forEach(({parent,local},i)=>mesh.setMatrixAt(i,tmp.multiplyMatrices(parent.matrixWorld,local)));
        mesh.instanceMatrix.needsUpdate=true;
      }
      const ids=sunk?[]:highlight?.ids??[];
      highlighter.count=ids.length;
      highlighter.visible=ids.length>0;
      if(ids.length){
        highlighter.material.color.set(highlight.good?0x04eb9d:0xff381c);
        highlighter.material.opacity=highlight.good?.52:loss?.37:.79;
        highlighter.material.depthTest=!!highlight.good||!!loss;
        ids.forEach((i,k)=>{
          const p=site.parts[i],size=p?[p.w,p.h,p.d]:site.actors[i-site.parts.length].size;
          anchor.position.fromArray(poses[i]);anchor.quaternion.fromArray(poses[i],3);
          anchor.scale.set(...size.map(n=>n+.074));anchor.updateMatrix();
          highlighter.setMatrixAt(k,anchor.matrix);
        });
        highlighter.instanceMatrix.needsUpdate=true;
      }
      renderer.render(scene,cam);
      pin.hidden=!highlight?.label||(sunk?t>loss.wet/hz+.83:!ids.length);
      if(!pin.hidden){
        if(sunk){
          const [x,,z]=loss.point;
          location.set(x,Port.surface(s,t,x,z),z);
        }else location.fromArray(poses[ids[0]]);
        location.project(cam);
        pin.hidden=location.z>1||Math.abs(location.x)>.9||Math.abs(location.y)>1;
        pin.style.left=(1+location.x)*50+'%';pin.style.top=(1-location.y)*50+'%';
        pin.textContent=sunk?loss.name+'落水':loss?.out&&t>=loss.out/hz?loss.name+'离舱':highlight.label;
      }
    }
    function dispose(){
      const resources=new Set([opaque,glass,ghost,cube,tube,leaf,sphere]);
      scene.traverse(m=>{
        if(m.isInstancedMesh)resources.add(m);
        if(m.geometry)resources.add(m.geometry);
        if(m.material)resources.add(m.material);
        if(m.material?.map)resources.add(m.material.map);
      });
      for(const r of resources)r.dispose();
      sun.shadow.dispose();
    }
    return {camera,render,dispose,rotate:(dx,dy)=>{
      if(mode!=='manual'&&focus){yaw=focus.yaw;pitch=focus.pitch}
      mode='manual';yaw-=dx*.0068;pitch=clamp(pitch+dy*.0062,.09,1.557);
    },zoom:n=>{zoom=clamp(zoom*Math.exp(.001*n),.46,2.2)}};
  }
  Port.createView=create;
})();

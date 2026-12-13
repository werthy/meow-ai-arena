// A small city block, viewed through a perspective camera. All moving mesh
// transforms come from the rigid-body trace (apart from ropes, dust and light).
function createView(canvas,layout=Town.layout()) {
  const festival=layout.some(p=>p.group);
  const T=StreetKit, pi=Math.PI;
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene();
  scene.background=new T.Color(0xb4def0);
  scene.fog=new T.Fog(0xc4e4ee,40,85);
  const cam=new T.PerspectiveCamera(35,1,.1,140);
  scene.add(new T.HemisphereLight(0xfff8ec,0xadc5dd,1.88));
  const sun=new T.DirectionalLight(0xffedcc,2.15);
  sun.position.set(-16,30,13);sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-22,right:22,bottom:-22,top:22,near:1,far:80});
  sun.shadow.normalBias=.024;sun.shadow.bias=-.00022;
  scene.add(sun);
  const cube=new T.BoxGeometry(),tube=new T.CylinderGeometry(.5,.5,1,12);
  const leaf=new T.IcosahedronGeometry(.5,0);
  const matte=new T.MeshStandardMaterial({roughness:.85});
  const charcoal=0x23394a,cream=0xffefcd,teal=0x007e83,orange=0xee673d,
    blue=0x2f607c, gold=0xffb023,stone=0xbcb7a9,white=0xfffbeb;
  const batches=new Map(), anchor=new T.Object3D();
  const exhibit=new T.Scene();
  exhibit.add(new T.HemisphereLight(0xfff8ec,0xadc5dd,2.9));
  let xray=false;
  let parent=null, backdrop=null;
  function part(x,y,z,w,h,d,color,geo=cube,rz=0) {
    anchor.position.set(x,y,z);anchor.scale.set(w,h,d);anchor.rotation.set(0,0,rz);
    anchor.updateMatrix();
    const key=(backdrop?'backdrop':parent?.exhibit?'exhibit':parent?'moving':'city')+geo.id;
    if(!batches.has(key))batches.set(key,{geo,items:[]});
    batches.get(key).items.push({parent,backdrop,matrix:anchor.matrix.clone(),color});
  }
  function plaque(group,str,x,y,z,w,h,bg,fg) {
    const c=document.createElement('canvas');c.width=768;c.height=160;
    const brush=c.getContext('2d');
    brush.fillStyle=bg;brush.fillRect(0,0,c.width,c.height);
    brush.fillStyle=fg;brush.textAlign='center';brush.textBaseline='middle';
    brush.font='900 110px "Microsoft YaHei", sans-serif';brush.fillText(str,384,86,726);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));
    mesh.position.set(x,y,z);group.add(mesh);
  }
  // Roads, gutters, markings and neighbouring streets.
  part(0,-.35,0,180,.5,180,0x8eaf97);
  part(0,-.10,0,34,.18,18,0xd7cfb5);
  part(0,-.044,0,16,.08,16,0xc7b9a0);
  for(const s of [-1,1]){
    part(0,-.06,12*s,130,.10,6,0x62707b);
    part(20*s,-.06,0,6,.10,120,0x62707b);
    for(let i=-11;i<=11;i++){
      part(i*4,0,12*s,2,.02,.10,cream);
      part(20*s,0,i*4,.10,.02,2,cream);
    }
    for(let i=0;i<8;i++) {
      part(14*s,.003,s*(9.6+i*.68),2.3,.018,.34,white);
      part(s*(17.6+i*.68),.003,6, .34,.018,2.3,white);
    }
    part(s*7.96,.018,0,.105,.03,16,0x008761);
    part(0,.018,7.96*s,16,.03,.105,0x008761);
    for(let i=-7;i<=7;i++){
      part(i,.02,s*7.7,.58,.025,.1,cream);
      part(s*7.7,.02,i,.1,.025,.58,cream);
    }
    for(const z of [-8,8]){
      part(8*s,.13,z,.57,.23,.57,charcoal);
      part(8*s,.44,z,.28,.55,.28,orange,tube);
      part(8*s,.52,z,.29,.12,.29,white,tube);
    }
  }
  function tree(x,z,height) {
    part(x,1,z,.28,2,.28,0x835e46,tube);
    part(x,height*.65,z,2.3,height*.8,2.35,0x438669,leaf);
    part(x+.25,height*.8,z+.16,1.96,height*.63,2,0x7eac55,leaf);
  }
  for(let i=0;i<15;i++){
    const x=(i-7)*5.6;
    for(const s of [-1,1]){
      tree(x,16.6*s,3+(i*29%9)*.16);
      if(i%4)tree(s*24,x,3.9);
    }
  }
  for(let i=-6;i<=6;i++)for(let j=-5;j<=5;j++) {
    if(Math.abs(i)<4 && Math.abs(j)<3)continue;
    const n=Math.abs(i*31+j*17),h=3+(n%9)*1.45;
    const x=i*7.5,z=j*8;
    backdrop={x,z};
    part(x,h/2,z,6,h,6.3,[0xa3bac2,0xdfcda6,0x89a9b8,0xd09e82][n%4]);
    part(x,h,z,6.25,.39,6.6,0xe6dec5);
    part(x-1,h+.56,z,2,.9,2,0xaeb8b8);
    for(let k=1;k<h-.5;k+=1.85) {
      part(x,k,z+Math.sign(-j)*3.16,5.2,.74,.06,0x67859a);
      part(x+Math.sign(-i)*3.01,k,z,.06,.75,5.2,0x67859a);
    }
  }
  backdrop=null;
  const signals=[], extras=[], boxes=[];
  for(const [i,[x]] of Town.shops.entries()){
    if(festival){
      tree(x+Math.sign(x)*4,1,4.6);tree(x,-5,4.1);
      continue;
    }
    const trim=i?0xeb6862:teal;
    part(x,1.78,0,5.6,3.56,5.2,cream);
    part(x,3.53,0,5.75,.25,5.4,trim);
    part(x,3.67,0,5.28,.08,4.9,stone);
    part(x,3,2.63,5.5,.75,.1,trim);
    plaque(scene,i?'CAKE   蛋糕店':'MART   便利店',x,3,2.695,4.7,.72,i?'#e45250':'#00787a','#fff6d6');
    for(let j=-2;j<=2;j++){
      part(x+j,1.17,2.62,.95,2.23,.08,charcoal);
      part(x+j,1.20,2.68,.82,1.96,.06,blue);
      part(x+j,1.69,2.72,.8,.78,.03,0x70bfcc);
      if(j)part(x+j,.65,2.75,.77,.33,.18,i?0xff9e98:gold);
      part(x-2.84,1.6,j,.1,1.65,.77,blue);
      part(x+2.84,1.6,j,.1,1.65,.77,blue);
    }
    for(let j=0;j<12;j++){
      part(x-2.53+.46*j,2.48,2.92,.46,.19,.86,j%2?trim:white);
      part(x-2.53+.46*j,2.32,3.29,.46,.24,.12,j%2?trim:white);
    }
    if(i) {
      part(x,4.05,0,2.73,.72,2.73,0xff9f96,tube);
      part(x,4.36,0,2.81,.24,2.81,white,tube);
      for(let j=0;j<6;j++)part(x+Math.cos(j*pi/3),4.59,Math.sin(j*pi/3),.39,.49,.39,0xd34649,leaf);
    } else {
      part(x,4.2,0,1.7,1.12,1.3,teal);
      part(x,4.8,0,2.1,.25,1.54,gold);
      part(x,5.14,0,1,.5,.24,orange);
    }
    tree(x+Math.sign(x)*4,1,4.6);tree(x,-5,4.1);
    for(let j=0;j<3;j++)part(x+3.55*Math.sign(x),.51,4.6+j*1.06,1.4,1.3,1.32,0x438a69,leaf);
    const halo=new T.Mesh(cube,new T.MeshBasicMaterial({color:0xff3918,transparent:true,opacity:.42}));
    halo.position.set(x,1.8,0);halo.scale.set(5.83,3.72,5.51);scene.add(halo);signals.push(halo);
    if(globalThis.Contract){
      Contract.fixtures(i).forEach(([cx,cy,cz,w,h,d],part)=>{
        if(!part)return;
        const m=new T.Mesh(cube,halo.material);
        m.position.set(cx,cy,cz);m.scale.set(w+.11,h+.11,d+.11);
        scene.add(m);extras.push({m,part,shop:i});
        if(part===3){
          for(const [y,H,color] of [[.29,.58,0xb75c36],[.76,.4,0x518948]]){
            const f=new T.Mesh(cube,new T.MeshStandardMaterial({color}));
            f.position.set(cx,y,cz);f.scale.set(w,H,d);f.castShadow=true;scene.add(f);boxes.push(f);
          }
        }
      });
    }
  }
  // Tiny delivery vans and a paved loading area.
  for(const [x,z,col] of [[-11,6,gold],[12,-6,0xd55c4c],[-15,-10,white]]){
    part(x,.78,z,2.96,1.1,1.43,col);
    part(x-.99,1.36,z,.95,.66,1.34,blue);
    part(x+.5,1.34,z,1.93,.87,1.43,col);
    for(const d of [-1,1])for(const side of [-1,1])part(x+d,.33,z+.66*side,.59,.59,.25,charcoal);
  }

  const sphere=festival?new T.SphereGeometry(.5,16,12):null;
  if(festival){
    for(const x of [-8,8])for(const z of [-8,8]){
      part(x,1.5,z,.055,3,.055,charcoal);
      part(x,3,z,.21,.21,.21,gold);
      for(let j=0;j<3;j++)part(x,.5+j,z,.08,.3,.08,gold);
    }
    for(let j=0;j<20;j++)for(const d of [-1,1]){
      part(j*.8-7.6,3,d*8,.47,.046,.046,gold);
      part(d*8,3,j*.8-7.6,.046,.046,.47,gold);
    }
  }
  const groups=layout.map(p=>{
    parent=new T.Group();scene.add(parent);
    parent.exhibit=p.kind==='cat';
    if(festival&&globalThis.FairArt.draw({p,part,plaque,parent,cube,tube,sphere,leaf}))return parent;
    if(p.kind==='deck'){
      part(0,0,0,p.w,p.h,p.d,p.keep?0x3b918e:p.w>6?teal:0xe7d9b9);
      if(p.w>6)for(const side of [-1,1])part(0,0,side*p.d/2,p.w,.14,.04,gold);
      part(0,-.05,0,p.w+.04,.07,p.d+.03,0x9b8671);
    } else if(p.kind==='loft'){
      part(0,0,0,3,1.7,2.6,orange);
      part(0,.98,0,4.2,.26,3,cream);
      part(0,1.15,0,3.9,.1,2.7,teal);
      for(let i=-1;i<=1;i++)part(1.51,.08,i*.68,.08,1.03,.45,blue);
      plaque(parent,'MEOW',0,.04,1.31,2.9,1.14,'#ec5831','#fff9dc');
      part(0,.02,-1.32,2.5,1.2,.08,blue);
    } else {
      const wide=p.kind==='bay',w=wide?p.w:p.d;
      const band=(p.f===1||p.f===4);
      const face=(x,y,z,a,b,d,c)=>wide?
        part(x,y,z*p.face,a,b,d,c):part(z*p.face,y,x,d,b,a,c);
      face(0,0,0,w,2,.19,p.keep?0x5fc5ba:band?0xe87343:cream);
      face(0,.07,.099,w-.36,1.48,.03,charcoal);
      face(0,.09,.124,w-.49,1.32,.025,p.keep?0x195d60:p.f%2?0x376b88:0x447c98);
      face(-.21,.27,.151,.32,.86,.017,0x7cadbc);
      face(.15,.1,.16,.052,1.36,.053,cream);
      face(0,-.68,.15,w-.24,.14,.26,white);
      if(wide && (p.x===0 || p.f%2===1)){
        face(0,-.86,.22,w,.15,.55,cream);
        face(0,-.55,.46,w-.07,.46,.08,0x147478);
        face(0,-.3,.46,w,.065,.1,charcoal);
      } else if(!wide && p.z<0){
        face(.28,-.46,.26,.71,.48,.29,0xddd5b9);
        for(let i=0;i<4;i++)face(.28,-.58+.075*i,.41,.52,.037,.03,0x787875);
      }
    }
    return parent;
  });
  const jawGroups=[-1,1].map(dir=>{
    parent=new T.Group();scene.add(parent);
    part(0,0,0,.26,2.06,2,gold);
    part(-dir*.36,-.93,0,.65,.2,2,charcoal);
    part(0,1.15,0,.42,.38,2.15,charcoal);
    part(0,1.44,0,.48,.54,1.3,gold);
    for(const end of [-1,1])part(0,.16,end*.91,.34,1.63,.19,orange);
    return parent;
  });
  const blade=new T.Group();parent=blade;scene.add(blade);
  part(0,0,0,5.2,3.62,.5,gold);
  part(0,-1.65,.12,5.38,.37,.47,charcoal);
  for(let i=-2;i<=2;i++){
    part(i,0,-.3,.16,3.63,.21,orange);
    part(i,1.28,.256,.43,.81,.03,charcoal,cube,-.4);
  }
  const sweep=new T.Group();parent=sweep;scene.add(sweep);
  part(0,0,0,14.3,2.3,.32,teal);
  part(0,-1,0,14.35,.24,.41,charcoal);
  for(let i=-6;i<=6;i+=2)part(i,0,0,.18,2.32,.48,gold);
  parent=null;
  const gantry=new T.Group();scene.add(gantry);
  const beamMat=new T.MeshStandardMaterial({color:gold});
  const steel=new T.MeshStandardMaterial({color:charcoal});
  function link(group,mat) {
    const m=new T.Mesh(cube,mat);group.add(m);m.castShadow=true;return m;
  }
  const beam=link(gantry,beamMat), cables=[link(gantry,steel),link(gantry,steel)];
  const rods=[link(scene,steel),link(scene,steel)];
  // One draw call per shape and motion class for all repeated details.
  for(const batch of batches.values()) {
    const {geo,items}=batch;
    const mesh=new T.InstancedMesh(geo,matte,items.length);
    mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;
    items.forEach(({matrix,color},i)=>{
      mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new T.Color(color));
    });
    scene.add(mesh);batch.mesh=mesh;
    if(items[0].parent?.exhibit){
      const copy=new T.InstancedMesh(geo,matte,items.length);
      copy.instanceColor=mesh.instanceColor;copy.instanceMatrix=mesh.instanceMatrix;
      copy.frustumCulled=false;exhibit.add(copy);
    }
  }
  const tmp=new T.Matrix4();
  const flags=layout.map(({w,h,d})=>{
    const material=new T.MeshBasicMaterial({transparent:true,opacity:.55,depthTest:false,depthWrite:false});
    const m=new T.Mesh(cube,material);
    m.scale.set(w+.02,h+.02,d+.02);m.renderOrder=5;scene.add(m);
    return m;
  });
  const dust=Array.from({length:62},()=>{
    const m=new T.Mesh(leaf,new T.MeshBasicMaterial({color:0xf8e0b8,transparent:true,depthWrite:false}));
    scene.add(m);return m;
  });
  const flash=new T.Mesh(tube,new T.MeshBasicMaterial({color:0xffe095,transparent:true,depthWrite:false}));
  scene.add(flash);
  let yaw=.53, elevation=.34, dist=32, focus=5.25, focusX=0, previousYaw;
  function camera(view,mode) {
    focusX=view==='cake'?9:view==='mart'?-9:0;
    if(focusX){yaw=focusX>0?-.46:.46;elevation=.27;dist=20;focus=3;return}
    yaw=view==='front'?0:view==='top'?.01:mode==='press'?1.04:.53;
    elevation=view==='top'?1.43:view==='front'?.13:.34;
    dist=view==='top'?(mode==='press'?52:39):mode==='claw'?37:32;
    focus=view==='top'?1:mode==='claw'?7.2:5.25;
    if(festival&&view!=='top'){dist=35;focus=4.65}
  }
  function render(r,k,fx=true) {
    const poses=r.frames[k],time=k/Town.Hz,contract=r.mode==='contract';
    const current=r.actions.find(a=>a.start<=time&&time<a.end);
    const action=contract?current?.type:r.mode;
    const index=kind=>r.tools.findIndex(t=>t.kind===kind);
    const claw=r.tour?index('jaw')>=0:action==='claw';
    const press=r.tour?index('blade')>=0:action==='press'||action==='glide';
    const toolIndex=r.tools.findIndex(t=>!contract||t.action===current);
    const toolStart=toolIndex+groups.length;
    // Keep only city blocks behind the camera's subject. The shops stay visible.
    if(previousYaw!==yaw) {
      previousYaw=yaw;
      for(const {items,mesh} of batches.values())if(items[0].backdrop) {
        let n=0;
        for(const {matrix,color,backdrop:{x,z}} of items) {
          if(x*Math.sin(yaw)+z*Math.cos(yaw)>12)continue;
          mesh.setMatrixAt(n,matrix);mesh.setColorAt(n++,new T.Color(color));
        }
        mesh.count=n;mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
      }
    }
    function place(g,p) {
      g.visible=!!p;
      if(p){g.position.fromArray(p);g.quaternion.fromArray(p,3);g.updateMatrix()}
    }
    groups.forEach((g,i)=>place(g,poses[i]));
    const end=contract&&k===r.frames.length-1?(festival?r.result:Contract.measure(r.pieces,poses)):null;
    flags.forEach((g,i)=>{
      const outside=end?.outside.includes(i);
      place(g,outside||end?.above.includes(i)?poses[i]:null);
      if(g.visible)g.material.color.set(outside?0xff1f31:0xffba00);
    });
    const start=kind=>r.tour?groups.length+index(kind):toolStart;
    jawGroups.forEach((g,i)=>place(g,claw?poses[start('jaw')+i]:null));
    place(blade,press?poses[start('blade')]:null);
    place(sweep,(r.tour?index('sweep')>=0:action==='sweep')?poses[start('sweep')]:null);
    gantry.visible=claw;
    if(claw) {
      const [a,b]=jawGroups.map(g=>g.position);
      beam.position.set((a.x+b.x)/2,a.y+1.87,a.z);beam.scale.set(Math.max(7,b.x-a.x+.55),.32,.76);
      cables.forEach((m,i)=>{m.position.set(beam.position.x+(i?2:-2),beam.position.y+14,a.z);m.scale.set(.105,28,.105)});
    }
    rods.forEach((m,i)=>{
      m.visible=press;
      if(press) {
        const p=blade.position;
        m.position.set(p.x+(i?1.7:-1.7),p.y,(p.z-23)/2);m.scale.set(.38,.38,23+p.z);
      }
    });
    for(const {items,mesh} of batches.values())if(items[0].parent){
      items.forEach(({parent:g,matrix},i)=>mesh.setMatrixAt(i,g.visible?tmp.multiplyMatrices(g.matrix,matrix):tmp.makeScale(0,0,0)));
      mesh.instanceMatrix.needsUpdate=true;
    }
    const touched=(i,part)=>r.contacts.some(c=>c.shop===i&&c.part===part&&c.tick<=k);
    signals.forEach((m,i)=>m.visible=touched(i,0));
    boxes.forEach(m=>m.visible=contract);
    extras.forEach(({m,shop,part})=>m.visible=contract&&touched(shop,part));
    const localTime=time-(current?.start??0);
    const age=r.tour?time-(r.actions.find(a=>a.type==='pulse')?.start??Infinity):localTime-1;
    flash.visible=fx && (r.tour||action==='pulse') && age>=0 && age<.32;
    if(flash.visible) {
      const s=5+age*32;
      flash.scale.set(s,.24,s);flash.position.y=.19+age*6;
      flash.material.opacity=.86*(1-age/.32);
    }
    dust.forEach((m,i)=>{
      const u=(localTime-(action==='glide'?2.6:press?1.31:1.14)-(i%9)*.13)/1.91;
      m.visible=fx && !r.tour && (press||action==='pulse') && u>0 && u<1;
      if(!m.visible)return;
      const a=i*2.39996,d=1.9+u*(3+i%5);
      m.position.set(Math.cos(a)*d,.3+u*(1.8+i%4),Math.sin(a)*d+(press?u*4:0));
      m.scale.setScalar((1.2+i%4*.53)*Math.sin(u*pi*.78));
      m.material.opacity=.46*Math.sin(pi*u)*(1-u*.68);
    });
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(cam.aspect!==w/h || canvas.width!==Math.floor(w*renderer.getPixelRatio())){
      renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();
    }
    const radius=dist*Math.max(1,1.36/cam.aspect);
    cam.position.set(focusX+Math.sin(yaw)*Math.cos(elevation)*radius,focus+Math.sin(elevation)*radius,
      Math.cos(yaw)*Math.cos(elevation)*radius);
    cam.lookAt(focusX,focus,0);renderer.render(scene,cam);
    if(xray){
      renderer.autoClear=false;renderer.clearDepth();renderer.render(exhibit,cam);renderer.autoClear=true;
    }
  }
  function dispose(){
    const resources=new Set();
    scene.traverse(obj=>{
      if(obj.isInstancedMesh)resources.add(obj);
      if(obj.geometry)resources.add(obj.geometry);
      if(obj.material)resources.add(obj.material);
      if(obj.material?.map)resources.add(obj.material.map);
    });
    exhibit.traverse(obj=>{if(obj.isInstancedMesh)resources.add(obj)});
    for(const resource of resources)resource.dispose();
    sun.shadow.dispose();renderer.dispose();
  }
  return {camera,render,dispose,showExhibit:on=>{xray=on},rotate:(x,y)=>{
    yaw-=x*.007;elevation=Math.min(1.51,Math.max(.04,elevation+y*.006));
  },zoom:n=>{dist=Math.max(17,Math.min(55,dist*Math.exp(n*.001)))}};
}

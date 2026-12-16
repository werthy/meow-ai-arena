(function () {
  'use strict';
  const T=StreetKit,I=Workshop,pi=Math.PI;
  const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
  function prism(side) {
    const g=new T.BoxGeometry().toNonIndexed(),p=g.attributes.position;
    for (let i=0;i<p.count;i++) if (p.getX(i)*side<0) p.setY(i,-0.5);
    g.computeVertexNormals();
    return g;
  }
  function cushion() {
    const g=new T.SphereGeometry(0.5,28,20),p=g.attributes.position;
    const corner=v=>Math.sign(v)*0.5*Math.pow(Math.abs(2*v),0.48);
    for (let i=0;i<p.count;i++) p.setXYZ(i,corner(p.getX(i)),corner(p.getY(i)),corner(p.getZ(i)));
    g.computeVertexNormals();return g;
  }
  function view(canvas,overlay,lane=0,changed=()=>{},presentation={}) {
    const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
    const ratio=()=>Math.min(1.65,devicePixelRatio||1);
    renderer.setPixelRatio(ratio());
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(26,1,0.1,210);
    scene.fog=new T.Fog(0xc7edf4,22,57);
    scene.add(new T.HemisphereLight(0xfff9f0,0xffdeb2,1.86));
    const sun=new T.DirectionalLight(0xfff0d6,2.23);
    sun.position.set(-5.5,14.8,7.2);sun.target.position.set(4,0,0);
    sun.castShadow=true;
    sun.shadow.mapSize.set(1024,1024);
    sun.shadow.normalBias=0.012;sun.shadow.bias=-0.00029;
    Object.assign(sun.shadow.camera,{left:-14,right:16,bottom:-11,top:12,near:0.18,far:43});
    scene.add(sun,sun.target);
    const cube=new T.BoxGeometry(),cyl=new T.CylinderGeometry(0.5,0.5,1,20);
    const poly=new T.IcosahedronGeometry(0.5,1),ball=new T.SphereGeometry(0.5,20,14);
    const cone=new T.CylinderGeometry(0.008,0.5,1,9);
    const bell=new T.CylinderGeometry(0.34,0.5,1,16),tri={1:prism(1),'-1':prism(-1)};
    const alpha=opacity=>new T.MeshBasicMaterial({opacity,transparent:true,depthWrite:false});
    const finish={
      solid:new T.MeshStandardMaterial({roughness:0.76}),
      flat:new T.MeshBasicMaterial(),mist:new T.MeshBasicMaterial(),back:new T.MeshBasicMaterial(),
      water:alpha(0.45),wet:alpha(0.135),ghost:alpha(0.14),pane:alpha(0.37),glow:alpha(0.91),
      ray:alpha(0.16),foam:alpha(0.69)
    };
    const temp=new T.Object3D(),product=new T.Matrix4(),groups=new Map(),ctx=overlay.getContext('2d');
    let run,poses,ship,set,sites,width=0,height=0,tick=0,inspect=false,mode='wide',scale=1,yaw=0,pitch=0;
    let focus=0,finishBell,knots=[],targets=[],grab=null;
    const col=new T.Color();
    function put(p,geometry,color,x,y,z,w,h,d,rz=0,rx=0,ry=0,style='solid') {
      const key=[geometry.id,style,+!p].join('/');
      if (!groups.has(key)) groups.set(key,{geometry,style,fixed:!p,entries:[]});
      temp.position.set(x,y,z);
      temp.scale.set(w,h,d);
      temp.rotation.set(rx,ry,rz);
      temp.updateMatrix();
      groups.get(key).entries.push({p,matrix:temp.matrix.clone(),color});
    }
    const box=(p,...args)=>put(p,cube,...args);
    const disc=(p,c,x,y,z,w,d)=>put(p,cyl,c,x,y,z,w,d,w,0,pi/2);
    const kit={put,box,disc,cyl,poly,ball,cone,bell,tri,pillow:cushion()};
    function clear() {
      for (const {mesh} of groups.values()) if (mesh) {
        scene.remove(mesh);mesh.dispose();
      }
      groups.clear();
      run=poses=ship=set=sites=grab=null;
      knots=[];targets=[];finishBell=null;
    }
    function load(next,reset=true) {
      clear();
      run=next;
      sites=run.scene||I.sites[run.course];
      if (reset) orient('wide');
      poses=run.shapes.map(()=>new T.Object3D());
      focus=run.shapes.find(o=>o.style!=='stack'&&['package','orb','glass','courier'].includes(o.kind))?.id??0;
      if (run.course==='relay'&&run.design) focus=run.shapes.filter(o=>o.kind==='beam')
        .reduce((best,o)=>o.at[0]>best.at[0]?o:best).id;
      ship=I.vessel(kit,run,poses,lane);
      presentation.decorate?.(kit,run,poses);
      if (run.track?.goal==='chime') finishBell=run.shapes.find(o=>o.kind==='chime'&&o.style==='finish');
      set=run.thumbnail?()=>{}:run.preview?I.worktop.floor(kit):I.scenery(kit,run,poses);
      for (const g of groups.values()) {
        const mesh=g.mesh=new T.InstancedMesh(g.geometry,finish[g.style],g.entries.length);
        mesh.frustumCulled=false;
        mesh.castShadow=mesh.receiveShadow=g.style==='solid';
        if (finish[g.style].transparent) mesh.renderOrder={ray:1,ghost:2,pane:3,water:4,wet:5,foam:6,glow:7}[g.style];
        g.entries.forEach(({matrix,color},i)=>{
          mesh.setColorAt(i,col.set(color));
          if (g.fixed) mesh.setMatrixAt(i,matrix);
        });
        scene.add(mesh);
      }
      tick=0;
    }
    function pose(t) {
      let index=run.stride*t;
      for (const p of poses) {
        p.position.fromArray(run.frames,index);p.quaternion.fromArray(run.frames,index+3);
        index+=7;
      }
      ship.pose(t);
      set(t);
      for (const p of poses) p.updateMatrix();
      const updated=new Set(poses);
      for (const g of groups.values()) if (!g.fixed) {
        g.entries.forEach(({p,matrix},i)=>{
          if (!updated.has(p)) {p.updateMatrix();updated.add(p)}
          g.mesh.setMatrixAt(i,product.multiplyMatrices(p.matrix,matrix));
        });
        g.mesh.instanceMatrix.needsUpdate=true;
      }
    }
    function orient(view) {
      mode=view;scale=1;
      if (run.preview) {yaw=0.57;pitch=0.43;return}
      yaw=view==='top'||view==='side'?0:run.course==='rings'?-0.5:sites.region==='sky'?0.29:0.145;
      pitch=view==='top'?pi/2-0.004:view==='side'?0.027:sites.angle??(run.water?0.166:0.247);
    }
    const follow=new T.Vector3(),point=new T.Vector3();
    function aim() {
      const [cx,cy,span]=sites.view;
      let x=cx,y=cy,z=sites.focusZ||0,w=span,h=span*0.48;
      if (sites.height) h=sites.height;
      if (run.preview) {
        const [dx,dy,dz]=run.preview.readings.span;
        const a=Math.abs(Math.sin(yaw)),b=Math.abs(Math.cos(yaw));
        const depth=dx*a+dz*b;
        w=Math.max(3.4,dx*b+dz*a+0.92+depth*0.24);
        h=Math.max(2.45,dy*Math.cos(pitch)+depth*Math.abs(Math.sin(pitch))+0.92+depth*0.21);
        // Lift the machine off the inspection mat when looking up at it.
        for (const g of groups.values()) if (g.fixed) g.mesh.visible=pitch>=0;
      }
      if (['hover','well','lift','marble','tide','bounce','float','strain','slide','dive'].includes(run.course)) {
        h=({hover:9.7,well:7.4,lift:8.1,marble:10.7,tide:8.7,bounce:5.5,float:8.6,strain:3.7,slide:4.1,dive:12.1})[run.course];
      }
      if (run.course==='slide') {x=7.65;w=19;h=5.6}
      if (run.course==='raft'&&run.level===1) {x=6;w=20}
      if (run.course==='turn') h=13.7;
      if (run.course==='strait') h=10.4;
      if (mode==='follow') {
        const count=Math.min(9,tick+1);
        follow.setScalar(0);
        for (let i=0;i<count;i++) follow.add(point.fromArray(run.frames,(tick-i)*run.stride+focus*7));
        follow.divideScalar(count);
        x=follow.x+0.95;y=follow.y+0.64;z=follow.z;
        w=9.75;h=5.9;
      } else if (mode==='top') {
        h=run.course==='turn'?13.6:run.course==='strait'?12.1:9.3;
        y=1;
      }
      const distance=Math.max(w/camera.aspect,h)*scale/(2*Math.tan(camera.fov*pi/360));
      camera.position.set(x+Math.sin(yaw)*Math.cos(pitch)*distance,y+Math.sin(pitch)*distance,
        z+Math.cos(yaw)*Math.cos(pitch)*distance);
      camera.lookAt(x,y,z);
      camera.updateMatrixWorld();
      scene.fog.near=distance+4;
      scene.fog.far=distance+37;
    }
    function project(v) {
      const p=point.copy(v).project(camera);
      return [(p.x+1)*width/2,(1-p.y)*height/2];
    }
    const target=(x,y,z)=>project(new T.Vector3(x,y,z));
    function resize() {
      const rect=canvas.getBoundingClientRect(),w=Math.round(rect.width),h=Math.round(rect.height);
      if (!w||!h) return false;
      if (width!==w||height!==h||renderer.getPixelRatio()!==ratio()) {
        width=w;height=h;camera.aspect=w/h;camera.updateProjectionMatrix();
        renderer.setPixelRatio(ratio());renderer.setSize(w,h,false);
        overlay.width=Math.round(w*ratio());overlay.height=Math.round(h*ratio());
        ctx.setTransform(ratio(),0,0,ratio(),0,0);
      }
      return true;
    }
    const teal='#00655d',cream='#fffaf0',ink='#173447';
    function line(a,b,color,size=2,dash=[]) {
      ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);
      ctx.lineWidth=size;ctx.strokeStyle=color;ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([]);
    }
    function circle(x,y,r,fill,border=ink,size=1.75) {
      ctx.beginPath();ctx.arc(x,y,r,0,2*pi);ctx.fillStyle=fill;ctx.fill();
      if (size) {ctx.lineWidth=size;ctx.strokeStyle=border;ctx.stroke()}
    }
    function arrow(p,q,color,w=2) {
      const theta=Math.atan2(q[1]-p[1],q[0]-p[0]);
      line(p,q,color,w);
      for (const s of [-1,1]) line(q,[q[0]-8*Math.cos(theta+s*0.56),q[1]-8*Math.sin(theta+s*0.56)],color,w);
    }
    function tag(x,y,text,color=teal,fg=cream) {
      ctx.font='bold 12px "Microsoft Yahei", sans-serif';
      const w=ctx.measureText(text).width+17;
      ctx.fillStyle=color;
      ctx.beginPath();ctx.roundRect(x-w/2,y-11,w,22,7);ctx.fill();
      ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,x,y+0.6);
    }
    function poles() {
      const n=run.poles.length;
      if (!n) return;
      const marks=run.poles.map((id,i)=>{
        const o=run.shapes[id],k=(tick*n+i)*4;
        const centre=poses[id].position.clone();
        if (o.part&&I.shapeOf(o.part)!=='box') {
          const shift=new T.Vector3(...I.sub(I.desk.centre(o.part),o.at));
          centre.add(shift.applyQuaternion(poses[id].quaternion));
        }
        const actual=run.fields[k];
        return {o,id,centre,p:project(centre),actual,force:new T.Vector3().fromArray(run.fields,k+1)};
      });
      if (inspect) {
        for (const [i,a] of marks.entries()) for (const b of marks.slice(i+1)) {
          if ((a.o.fixed&&b.o.fixed)||a.centre.distanceTo(b.centre)>=I.fields.radius) continue;
          const value=I.fields.magnetic(a.actual,b.actual,a.o.metal,b.o.metal);
          if (value) line(a.p,b.p,value>0?'#075865aa':'#ae3518aa',1.6,[5,4]);
        }
        for (const {p,o,centre,force} of marks) {
          if (o.fixed||force.length()<0.025) continue;
          const to=project(centre.add(force.setLength(0.46+Math.min(2.1,force.length()*0.11))));
          if (Math.hypot(p[0]-to[0],p[1]-to[1])<6) continue;
          arrow(p,to,ink,5.3);arrow(p,to,'#ffed73',2.7);
        }
      }
      for (const {p,o,id,actual} of marks) {
        if (o.fixed&&o.style!=='base'&&!inspect) continue;
        const sign=actual||o.part?.coil?.pole||0;
        const color=sign>0?'#bd351b':sign<0?'#2454b7':'#495c69';
        const x=p[0]+(id===0&&o.own?19:0),y=p[1]+(o.style==='base'?9:0);
        const r=width<470||o.fixed?7:8.5;
        circle(x,y,r,actual||!sign?color:cream,actual?cream:color,1.7);
        ctx.fillStyle=actual||!sign?cream:color;
        ctx.font='bold '+(sign?15:11)+'px Arial,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.fillText(sign>0?'+':sign<0?'−':'铁',x,y+0.6);
      }
    }
    function hud() {
      ctx.clearRect(0,0,width,height);
      if (run.thumbnail) {targets=[];return}
      ctx.lineJoin='round';ctx.lineCap='round';
      if (run.preview) {
        targets=I.worktop.paint(run,ship,{ctx,width,height,target,project,tag,circle,line,arrow});
        return;
      }
      const {course,water,meters}=run;
      if (run.wind) {
        const speed=run.wind[0],t=(tick*0.025*speed)%7;
        for (let j=0;j<8;j++) {
          const x=(j%4-1)*7+t,y=3.4+Math.floor(j/4)*2.1+0.65*Math.cos(5*j);
          arrow(target(x,y,-2.2),target(x+Math.sign(speed)*1.2,y,-2.2),'#ffffffa8');
        }
        if(presentation.windLabel!==false)
          tag(63,height>290?73:53,'风 '+Math.abs(speed)+' 格/秒 '+(speed>0?'→':'←'),'#29618a');
      }
      if (inspect&&tick>0) for (const [i,id] of run.rigs.entries()) {
        const offset=(tick*run.rigs.length+i)*3;
        const impulse=new T.Vector3().fromArray(run.pressure,offset);
        if (impulse.length()<0.015) continue;
        const p=poses[id].position,q=p.clone().add(impulse.setLength(0.64+Math.min(1.65,impulse.length()*0.11)));
        const from=project(p),to=project(q);
        arrow(from,to,ink,5);arrow(from,to,'#f5ee7c',2.8);
      }
      if (water&&(water.current||water.drift)) {
        for (let i=0;i<5;i++) {
          const t=(tick/103+i*2.51)%4.6;
          const x=-2+3.37*i+water.current*t,y=meters[tick].sea+0.043,z=-4+water.drift*t;
          arrow(target(x,y,z),target(x+water.current*1.4,y,z+water.drift*1.4),'#ffffffbc',2.5);
        }
      }
      for (const m of run.markers) {
        const [x,y,z]=m.at,[w,h,d]=m.size;
        if (m.kind==='eye') {
          const [px,py]=target(x,y,z),lit=meters[tick].lamps?.[m.name];
          const c=lit?'#12ffe3':'#ffe16a';
          circle(px,py,12,lit?'#00d8b857':'#ffc63138',ink,4);
          circle(px,py,12,'transparent',c,2.2);
          for (const s of [-1,1]) {
            line([px+s*8,py],[px+s*15,py],ink,2);
            line([px,py+s*8],[px,py+s*15],ink,2);
          }
          circle(px,py,lit?5.5:3.5,c,ink);
        }
        if (m.kind==='signal'&&!(mode==='top'&&course==='pulse')) {
          const [px,py]=target(x,y,z),lit=meters[tick].lamps?.[m.name];
          const lost=(course==='home'&&meters[tick].miss);
          tag(px,py-6,lost&&m.name==='outbound'?'冲过头':m.text+(lit?' ✓':''),lost?'#9c3d24':lit?teal:ink);
        }
        if (m.kind==='gust') {
          for (let i=0;i<3;i++) {
            const u=x+w*(i-1)*0.26,v=Math.sign(m.force),s=(tick/45+i*1.28)%4-2;
            arrow(target(u,0.7,s*v),target(u,0.7,(s+1.4)*v),'#007490c4',2.5);
          }
        }
        if (m.kind==='ropeLine'&&mode!=='top') {
          const a=target(x-w/2,y,0),b=target(x+w/2,y,0);
          line(a,b,ink,3.7,[7,5]);line(a,b,cream,2.2,[7,5]);
          tag(a[0]+31,a[1]+18,'0.5 格',ink);
        }
        if (m.kind==='segment'&&['bell','ring','sluice'].includes(m.type)&&mode!=='top') {
          const value=run.track.sections[m.id].value,lit=meters[tick].lit.includes(m.id);
          const h=m.type==='sluice'?-value-0.6:m.type==='ring'?value+1.76:value+0.65;
          const [px,py]=target(x,h,0);
          tag(px,py,lit?'已通过':m.type==='bell'?'碰铃':m.type==='ring'?'穿环':'潜过',lit?teal:'#97502a');
        }
        if (m.kind==='curve') {
          for (let i=1;i<10;i++) {
            const q=a=>target(w+(x-w)*Math.sin(a*pi/20),y,z-z*Math.cos(a*pi/20));
            line(q(i-1),q(i-0.44),'#fef9d9',3);
          }
        }
        if (m.kind==='volume') {
          const [px,py]=target(x,y+h/2,z);
          const text=course==='pillow'?'箱心 1 至 2.5 格':'高度 '+Number(y.toFixed(2));
          tag(px+(['balance','pillow'].includes(course)?Math.min(89,width*0.21):0),py-18,text,teal);
        }
        if (m.kind==='zone'&&course==='dive'&&mode!=='top') {
          const [px,py]=target(x,0,0);
          tag(px,py-30,'上浮区',teal);
        }
        if (m.kind==='rail') {
          const [px,py]=target(m.to,0,z*1.95);
          tag(px,py,z>0?'红 → '+m.to:'蓝 ← '+m.to,z>0?'#b93e21':'#2454b7');
        }
        if (m.kind==='zone'&&course==='haul') {
          const [px,py]=target(x,y,z);
          tag(px,py+24,'仓心 '+x+' 格');
        }
        if (m.kind==='zone'&&course==='brake') {
          const [px,py]=target(x,y,z+d*0.5);
          tag(px,py+21,'停车区 ±0.85 格');
        }
        if (m.kind==='zone'&&course==='tide'&&mode!=='top') {
          line(target(x-w/2,y,0),target(x+w/2,y,0),'#fff094',3,[5,4]);
        }
        if (m.kind==='buoys'&&mode!=='top') {
          const [px,py]=target(x,y+0.9,z);
          tag(px,py-14,course==='raft'||course==='sail'?x+' 格':'邮门');
        }
      }
      if (course==='dive'&&mode!=='top') {
        const bottom=-(1.5+0.5*run.level),a=target(2.5,bottom,0),b=target(6.4,bottom,0);
        line(a,b,'#fefaea',2,[5,5]);
        tag(a[0]-22,a[1],Math.abs(bottom)+' 格','#1c526e');
      }
      if (course==='float'&&mode!=='top') {
        const a=target(-3.2,meters[tick].sea,0),b=target(3.2,meters[tick].sea,0);
        line(a,b,'#e9fbff',1.5,[4,4]);
      }
      if (course==='slide') for (let x=0;x<=16;x+=width<330?8:4) {
        const [px,py]=target(x,0,0);
        line([px,py+2],[px,py+10],ink,1.6);
        tag(px,py+21,x+'',ink);
      }
      if (course==='plate'||run.track&&run.shapes.some(o=>o.kind==='plate')) {
        const [px,py]=target(-2.55,0.4,0);
        tag(px,py-37,meters[tick].down?'已压住':'压板',meters[tick].down?teal:'#af4c20');
      }
      if (finishBell&&mode!=='top') {
        const [x,y]=project(poses[finishBell.id].position);
        const lit=run.result?.ok&&tick*run.rate>=run.result.step*run.fps;
        tag(x,y-34,lit?'已响':'终铃',lit?teal:'#b03c25');
      }
      if (course==='ferry') {
        const index=run.shapes.find(o=>o.kind==='bridge').id;
        const [px,py]=project(poses[index].position);
        if (mode!=='top') tag(px,py+47,'升降桥','#355369');
      }
      if (course==='turn') {
        const mark=run.markers.find(m=>m.kind==='curve');
        if (mark) {const [px,py]=target(mark.at[0],0,mark.at[2]);tag(px,py+21,'红门','#b93825')}
      }
      if (inspect&&run.design) {
        const trace=[];
        for (let i=Math.max(0,tick-180);i<tick;i+=3) {
          const idx=i*run.stride+focus*7;
          trace.push(target(...run.frames.subarray(idx,idx+3)));
        }
        for (let i=1;i<trace.length;i++) line(trace[i-1],trace[i],'#fffeeecc',2.4,[2,5]);
      }
      knots=[];
      for (const j of ship.links) {
        const [x,y]=project(j.left),[u,v]=project(j.right);
        const color=j.load<0?'#d63f1e':j.load>0.8?'#ef7d25':j.load>0.5?'#f4ae20':'#007a68';
        if (inspect) {
          if (j.load>=0) line([x,y],[u,v],color,2,[4,5]);
          const [mx,my]=I.ui.spread(knots,width,height,x,y);
          if (mx!==x||my!==y) line([x,y],[mx,my],color,1.3);
          knots.push({x:mx,y:my,id:j.id,color});
          if (j.load<0) circle(u,v,3.5,cream,color,1.6);
        }
      }
      for (const {x,y,id,color} of knots) {
        circle(x,y,9.5,color,cream,1.4);
        ctx.font='bold 12px Arial';ctx.fillStyle=cream;ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.fillText(id+1,x,y+0.5);
      }
      if (inspect||tick===0) for (const f of ship.fans) {
        if (!f.power) continue;
        const a=project(f.at),b=project(f.at.clone().addScaledVector(f.dir,0.72+f.power*0.043));
        arrow(a,b,'#18394b',4.5);
        arrow(a,b,f.active?'#94ffee':'#ffdd5e',2.6);
      }
      poles();
      for (const event of run.events) {
        const age=tick-event.tick;
        if (inspect&&event.type!=='win') continue;
        if (age<0||age>31||!['break','release','win'].includes(event.type)) continue;
        // A detached part can ring the bell with the star still far behind.
        const i=event.tick*run.stride+(finishBell?.id??focus)*7;
        const [x,y]=event.type==='win'?target(...run.frames.subarray(i,i+3)):project(ship.links[event.link].left);
        for (let j=0;j<13;j++) {
          const a=j*2*pi/13,r=11+age*(j%2?1.1:1.72),p=x+Math.cos(a)*r,q=y+Math.sin(a)*r+age*age*0.016;
          line([p,q],[p+Math.cos(a)*6,q+Math.sin(a)*6],['#ff7e36','#ffe76f','#fff9d8'][j%3],3*(1-age/32));
        }
      }
      if (run.design&&!sites.sample) {
        const [x,y]=project(poses[0].position);
        const r=inspect?8:width>720?11:9;
        circle(x,y,r,'#ffd653',ink,1.8);
        ctx.beginPath();
        for (let i=0;i<10;i++) {
          const a=(i*0.1-0.25)*2*pi,b=(i%2?0.34:0.75)*r;
          ctx.lineTo(x+b*Math.cos(a),y+b*Math.sin(a));
        }
        ctx.fillStyle=ink;ctx.closePath();ctx.fill();
      }
    }
    function draw(at=tick,show=inspect) {
      if (!run||!resize()) return;
      inspect=show;
      tick=clamp(Math.round(at),0,run.ticks);
      pose(tick);
      aim();
      renderer.render(scene,camera);
      hud();
    }
    canvas.addEventListener('pointerdown',e=>{
      if (!run||e.button!==0) return;
      canvas.setPointerCapture(e.pointerId);
      grab={x:e.clientX,y:e.clientY,pitch,yaw,id:e.pointerId};
    });
    canvas.addEventListener('pointermove',e=>{
      if (!grab||e.pointerId!==grab.id) return;
      const angle=grab.yaw-(e.clientX-grab.x)*0.0065;
      yaw=run.preview?angle:clamp(angle,-1.38,1.38);
      pitch=clamp(grab.pitch+(e.clientY-grab.y)*0.0065,run.preview?-pi/2+0.003:0.02,pi/2-0.003);
      if (mode!=='follow') mode='wide';
      changed(mode);draw();
    });
    canvas.addEventListener('pointerup',e=>{
      if (run?.preview&&grab&&Math.hypot(e.clientX-grab.x,e.clientY-grab.y)<5) {
        const rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
        const badge=targets.findLast(mark=>Math.hypot(x-mark.x,y-mark.y)<=12);
        const ray=new T.Vector3(2*x/width-1,1-2*y/height,0).unproject(camera).sub(camera.position).normalize();
        const hit=badge||I.fixture.pick(run.shapes,camera.position.toArray(),ray.toArray());
        grab=null;
        if (hit) changed('pick',hit);
        return;
      }
      if (grab&&Math.hypot(e.clientX-grab.x,e.clientY-grab.y)<5&&inspect) {
        const rect=canvas.getBoundingClientRect();
        const dist=k=>Math.hypot(e.clientX-rect.left-k.x,e.clientY-rect.top-k.y);
        const hit=knots.filter(k=>dist(k)<14).sort((a,b)=>dist(a)-dist(b))[0];
        if (hit) changed(mode,hit.id);
      }
      grab=null;
    });
    canvas.addEventListener('lostpointercapture',()=>{grab=null});
    canvas.addEventListener('wheel',e=>{
      if (!run) return;
      e.preventDefault();scale=clamp(scale*Math.exp(e.deltaY*0.001),0.41,run.preview?3:1.75);changed(mode);draw();
    },{passive:false});
    new ResizeObserver(()=>draw()).observe(canvas);
    return {load,draw,orient,clear,mode:()=>mode,get tick(){return tick},
      camera:()=>({mode,yaw,pitch,scale}),
      sync:(state,at=tick)=>{({mode,yaw,pitch,scale}=state);draw(at)},
      stats:()=>({calls:renderer.info.render.calls,triangles:renderer.info.render.triangles})};
  }
  I.view=view;
})();

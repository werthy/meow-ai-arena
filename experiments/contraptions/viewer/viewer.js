(function(){
  'use strict';
  const T=StreetKit,I=Workshop,M=Bay.map,pi=Math.PI;
  const clamp=(a,b,c)=>Math.max(b,Math.min(a,c));
  function prism(s){
    const g=new T.BoxGeometry().toNonIndexed(),p=g.attributes.position;
    for(let i=0;i<p.count;i++)if(p.getX(i)*s<0)p.setY(i,-0.5);
    g.computeVertexNormals();return g;
  }
  function kit(){
    const cube=new T.BoxGeometry(),cyl=new T.CylinderGeometry(0.5,0.5,1,14);
    const cone=new T.CylinderGeometry(0.01,0.5,1,8),tower=new T.CylinderGeometry(0.055,0.5,1,4);
    const poly=new T.IcosahedronGeometry(0.5,0),ball=new T.SphereGeometry(0.5,12,9);
    const tri={1:prism(1),'-1':prism(-1)},pillow=ball.clone();
    const p=pillow.attributes.position;
    const puff=v=>Math.sign(v)*0.5*Math.pow(Math.abs(v)*2,0.48);
    for(let i=0;i<p.count;i++)p.setXYZ(i,puff(p.getX(i)),puff(p.getY(i)),puff(p.getZ(i)));
    pillow.computeVertexNormals();
    const materials={
      solid:new T.MeshStandardMaterial({roughness:0.86,flatShading:true}),
      mist:new T.MeshBasicMaterial(),flat:new T.MeshBasicMaterial(),
      glow:new T.MeshBasicMaterial({transparent:true,opacity:0.83,depthWrite:false})
    };
    function batch(scene){
      const entries=new Map(),scratch=new T.Object3D(),product=new T.Matrix4();
      function put(p,geo,color,x,y,z,w,h,d,rz=0,rx=0,ry=0,style='solid'){
        const key=geo.id+'/'+style+'/'+Number(!!p);
        if(!entries.has(key))entries.set(key,{geo,style,items:[],mobile:!!p});
        scratch.position.set(x,y,z);scratch.rotation.set(rx,ry,rz);scratch.scale.set(w,h,d);
        scratch.updateMatrix();
        entries.get(key).items.push({p,matrix:scratch.matrix.clone(),color});
      }
      const box=(p,...a)=>put(p,cube,...a);
      const disc=(p,c,x,y,z,w,d)=>put(p,cyl,c,x,y,z,w,d,w,0,pi/2);
      const api={box,disc,cyl,cone,poly,put,ball,tower,tri,pillow};
      function mount(){
        const c=new T.Color();
        for(const g of entries.values()){
          const mesh=g.mesh=new T.InstancedMesh(g.geo,materials[g.style],g.items.length);
          mesh.castShadow=mesh.receiveShadow=g.style==='solid';mesh.frustumCulled=false;
          g.items.forEach(({matrix,color},i)=>{
            if(!g.mobile)mesh.setMatrixAt(i,matrix);
            mesh.setColorAt(i,c.set(color));
          });
          scene.add(mesh);
        }
      }
      function refresh(poses){
        const updated=new Set(poses);
        for(const g of entries.values())if(g.mobile){
          g.items.forEach(({p,matrix},i)=>{
            if(!updated.has(p)){p.updateMatrix();updated.add(p)}
            g.mesh.setMatrixAt(i,product.multiplyMatrices(p.matrix,matrix));
          });
          g.mesh.instanceMatrix.needsUpdate=true;
        }
      }
      function clear(){
        for(const {mesh} of entries.values()){scene.remove(mesh);mesh.dispose()}
        entries.clear();
      }
      return {api,mount,refresh,clear};
    }
    return batch;
  }
  function trim({box},run,poses,lane,accent){
    const part=run.design.parts[0],[w,h,d]=part.size;
    const c=accent??(lane?0xe55a21:0x009aa9),p=poses[0],ink=0x20394d;
    if(part.rig==='sail'&&I.shapeOf(part)==='box'&&h<d&&d<w&&w>=3){
      // The covering has two similar faces. Paint a chevron above and
      // mark the underside and wheel rims so rolls and spin are legible.
      box(p,ink,0,h/2+0.035,0,d*0.69,0.018,d*0.77);
      box(p,c,0,h/2+0.052,0,d*0.61,0.02,d*0.69);
      for(const s of [-1,1]){
        box(p,0xfff9c7,0,h/2+0.073,d*0.089*s,d*0.33,0.025,d*0.104,0,0,0.73*s);
        box(p,0x754423,0,-h/2-0.05,d*0.28*s,w,0.034,0.09);
        box(p,ink,s*(w/2-0.03),0,0,0.085,h+0.086,d+0.08);
      }
      for(const axle of run.design.axles)if(axle.on===part.id){
        box(p,ink,axle.at[0]-part.at[0],-h/2-0.071,0,0.13,0.03,d);
      }
      for(const o of run.shapes)if(o.own&&o.kind==='wheel'){
        const s=Math.sign(o.at[2]-part.at[2]),dia=o.size[0];
        box(poses[o.id],0xffcb42,dia*0.291,0,s*(o.size[2]/2+0.055),dia*0.13,dia*0.062,0.02);
      }
      return;
    }
    if(w!==2.6||d!==2.1||h!==0.6||part.rig||I.shapeOf(part)!=='box')return;
    box(p,c,0,0,0,2.54,0.635,2.115);
    box(p,ink,0,0.33,0,1.62,0.044,1.3);
    box(p,0xffb624,0,0.36,0,1.45,0.034,1.15);
    for(const s of [-1,1]){
      box(p,ink,1.296,0,0.71*s,0.06,0.39,0.44);
      box(p,0xffef99,1.335,0.02,0.71*s,0.051,0.22,0.34);
      box(p,ink,-1.301,0,0.69*s,0.046,0.43,0.43);
      box(p,0xff4f2c,-1.328,0.035,0.69*s,0.013,0.22,0.24);
      box(p,0xfffadb,0.07,0.386,0.156*s,0.52,0.015,0.154,0,0,0.76*s);
      box(p,0xffedcc,-0.06,0.324,0.86*s,2.16,0.018,0.123);
    }
    for(let i=-3;i<=3;i++)box(p,ink,-1.331,0,0.11*i,0.037,0.21,0.055);
  }
  function point(run,t,i=0){
    const a=run.frames,k=clamp(Math.round(t),0,run.ticks)*run.stride+i*7;
    return [a[k],a[k+1],a[k+2]];
  }
  // A low-pass travel direction is precomputed from the recorded positions.
  // Looking back at a frame produces the same view even after scrubbing.
  function course(run){
    const list=[],v=new T.Vector3(),q=new T.Quaternion().fromArray(run.frames,3);
    v.set(1,0,0).applyQuaternion(q);
    let yaw=Math.atan2(-v.x,-v.z);
    for(let n=0;n<=run.ticks;n++){
      const [x,,z]=point(run,n-12),[u,,a]=point(run,n+30);
      if(Math.hypot(u-x,a-z)>1.1){
        q.fromArray(run.frames,n*run.stride+3);
        v.set(1,0,0).applyQuaternion(q);
        // Stay on the same side of the car during a reversal.
        const sign=(u-x)*v.x+(a-z)*v.z<0?-1:1;
        const e=Math.atan2((x-u)*sign,(z-a)*sign)-yaw;
        yaw+=Math.sin(e)*0.066;
      }
      list.push(yaw);
    }
    return list;
  }
  // A long glide needs a horizon. Choose the side from the recorded motion,
  // then watch the landing from inside the town instead of chasing a spin.
  function crossing(run){
    const {longest:air,entered}=run.result;
    if(!air||air.steps<270||air.span<12)return null;
    const a=air.start/3,b=(air.start+air.steps)/3;
    const [x,,z]=point(run,a),[u,,v]=point(run,b);
    const across=Math.atan2(z-v,u-x);
    const town=entered&&entered/3>=a&&entered/3<=b+20?entered/3:null;
    return {a,b,across,town};
  }
  function smooth(t){
    const u=clamp(t,0,1);
    return u*u*(3-2*u);
  }
  function blend(a,b,t){return a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t}
  // Cut to the front of the sails just before contact. Fit the car and moving
  // mill together, even if the roof goes flying. Keep this a function of the
  // recorded poses so the framing also works when scrubbing backwards.
  function square(run){
    if(run.result.touch==null)return null;
    const hit=Math.ceil(run.result.touch*run.fps/run.rate);
    if(run.task==='bell'){
      // A side-on camera puts the nearer pillar right in front of the bell.
      // Hold an oblique close-up, and stay on the machine until it is near.
      const tall=run.design.parts.some(p=>p.at[1]+p.size[1]/2>3)&&run.design.axles.length>0;
      return (tick,aspect)=>{
        const [u,,v]=point(run,tick);
        if(tick<hit&&Math.hypot(u-16,v)>7)return null;
        if(tall)return {x:16+clamp((u-16)*0.48,-3,3),y:4.75,z:0,yaw:0.51,tilt:0.17,distance:Math.max(22,24/aspect)};
        return {x:16,y:7.35,z:0,yaw:0.63,tilt:0.16,distance:Math.max(14,15/aspect)};
      };
    }
    const approach=Math.max(0,hit-Math.round(run.fps*0.78));
    const [u,,v]=point(run,approach),mill=M.places.mill;
    const side=Math.sign(u-mill.x)||1,along=Math.abs(v-mill.z)>Math.abs(u-mill.x);
    const start=along?Math.max(0,hit-Math.round(run.fps*2.2)):approach;
    const turns=run.shapes.map(o=>({id:o.id,own:o.own,
      half:new T.Vector3(...o.size).multiplyScalar(0.5)}));
    const q=new T.Quaternion(),p=new T.Vector3(),local=new T.Vector3(),frames=new Map();
    function extent(n){
      if(frames.has(n))return frames.get(n);
      const time=(n-hit)/run.fps,late=smooth((time-2.2)/3.4);
      const yaw=side*(along?-0.62+1.24*smooth((time+0.15)/2.8)-0.78*late:0.16-0.47*late);
      const tilt=0.34+0.3*late;
      const a=Math.sin(yaw),b=Math.cos(yaw),c=Math.sin(tilt),d=Math.cos(tilt);
      const axes=[new T.Vector3(b,0,-a),new T.Vector3(-a*c,d,-b*c),new T.Vector3(a*d,c,b*d)];
      const lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x);
      for(const {id,own,half} of turns){
        const i=n*run.stride+7*id;
        p.fromArray(run.frames,i);
        if(id&&own&&Math.hypot(p.x-mill.x,p.z-mill.z)>13)continue;
        q.fromArray(run.frames,i+3).invert();
        axes.forEach((axis,j)=>{
          const center=p.dot(axis);
          local.copy(axis).applyQuaternion(q).multiply(half);
          const radius=Math.abs(local.x)+Math.abs(local.y)+Math.abs(local.z);
          lo[j]=Math.min(lo[j],center-radius);hi[j]=Math.max(hi[j],center+radius);
        });
      }
      const target=new T.Vector3();
      axes.forEach((axis,i)=>target.addScaledVector(axis,(lo[i]+hi[i])/2));
      const shot=[...target.toArray(),yaw,tilt,...hi.map((x,i)=>x-lo[i])];
      frames.set(n,shot);
      return shot;
    }
    return (tick,aspect)=>{
      if(tick<start)return null;
      const avg=Array(8).fill(0);
      for(let t=-10;t<=10;t+=2){
        const shot=extent(clamp(tick+t,0,run.ticks));
        for(let i=0;i<8;i++)avg[i]+=shot[i]/11;
      }
      const [x,y,z,yaw,tilt,w,h,depth]=avg;
      const distance=Math.max(13.8,Math.max(h,w/aspect)*2.08+depth*0.31+1.4*smooth((depth-8)/4));
      return {x,y,z,yaw,tilt,distance};
    };
  }
  function viewer(canvas){
    const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
    renderer.setPixelRatio(Math.min(1.6,devicePixelRatio||1));
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(31,1,0.14,980);
    scene.background=new T.Color(0xbbe5f1);scene.fog=new T.Fog(0xcde8e4,80,210);
    scene.add(new T.HemisphereLight(0xfff5e5,0xffe3bc,1.76));
    const sun=new T.DirectionalLight(0xfff6de,2.22);
    sun.position.set(-60,115,48);sun.castShadow=true;
    Object.assign(sun.shadow.camera,{left:-123,right:123,bottom:-110,top:110,near:1,far:290});
    sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=0.045;sun.shadow.bias=-0.00022;
    scene.add(sun,sun.target);
    const overview=Bay.landscape(scene),batch=kit();
    const land=batch(scene);Bay.town(land.api);land.mount();
    const target=new T.Vector3(),tmp=new T.Vector3();
    let sizeX=0,sizeY=0,run,poses,ship,entry,directions,flight,closeup,tick=0;
    let mode='overview',zoom=1,heading=0.25,pitch=0.87,pan=[0,0],locked=false;
    function load(r,lane=0,accent,decorate){
      if(entry)entry.clear();
      run=r;entry=batch(scene);directions=course(run);flight=crossing(run);
      closeup=square(run);
      if(run.task==='timber')flight=null;
      poses=run.shapes.map(()=>new T.Object3D());
      ship=I.vessel(entry.api,run,poses,lane);
      if(decorate)decorate(entry.api,run,poses);
      else for(const o of run.shapes)if(!o.own)I.paintMill(entry.api,o,poses[o.id]);
      if(run.design)trim(entry.api,run,poses,lane,accent);
      entry.mount();tick=0;
    }
    function pose(){
      let i=run.stride*tick;
      for(const p of poses){
        p.position.fromArray(run.frames,i);p.quaternion.fromArray(run.frames,i+3);i+=7;
        p.updateMatrix();
      }
      ship.pose(tick);entry.refresh(poses);
    }
    function orient(next){
      mode=next;zoom=1;locked=false;pan=[0,0];
      if(mode==='overview'){heading=0.25;pitch=0.87}
      if(mode==='plan'){heading=0;pitch=pi/2-0.001}
      if(mode==='follow'){heading=0.7;pitch=0.52}
      if(mode==='high'){heading=0;pitch=1.29}
    }
    function side(a,b){
      const [x,,z]=point(run,a),[u,,v]=point(run,b);
      orient('side');
      const yaw=Math.atan2(z-v,u-x);
      // Look across the local slope. Avoid a post or a nearby hill on the
      // camera side of the wheels. Both views use just the recorded poses.
      let best=Infinity;
      for(const offset of [0,pi,-0.23,0.23,pi-0.23,pi+0.23]){
        const angle=yaw+offset,s=Math.sin(angle),c=Math.cos(angle);
        let rise=-0.36,cost=0;
        for(let n=a-23;n<=b+23;n+=5){
          const [xx,yy,zz]=point(run,n);
          for(let t=1;t<=11;t++){
            const px=xx+s*t,pz=zz+c*t;
            rise=Math.max(rise,(M.ground(px,pz)+0.45-yy)/t);
            for(const o of M.blocks)if(M.contains(o,px,pz,0.7))cost+=0.14;
          }
        }
        const score=rise+cost+Math.abs(Math.sin(offset))*0.45;
        if(score<best){heading=angle;pitch=Math.atan(rise)+0.055;best=score}
      }
    }
    function aim(){
      const aspect=camera.aspect;
      const plan=mode==='plan',wide=mode==='overview'||plan,follow=mode==='follow';
      let x=0,y=3,z=0,d;
      if(wide){
        x=pan[0];z=pan[1];
        d=Math.min(778,(plan?Math.max(178,226/aspect):Math.max(116,199/aspect))*zoom/0.555);
        if(!plan){x-=3;z+=2}
      }else{
        [x,y,z]=point(run,tick);
        // Stay in the scene even if an entry leaves the island.
        x=clamp(x,M.west,M.east);y=clamp(y,M.sea,110);z=clamp(z,M.north,M.south);
        let ahead=0,arch=0,expand=1;
        if(!locked&&follow){
          const near=run.task==='timber'?0:clamp((22-Math.hypot(x-16,z))/14,0,1);
          // Favour the open side of the island when passing the curtain wall.
          const side=(z*Math.sin(-directions[tick])+(x-19)*Math.cos(directions[tick]))/17;
          const raw=directions[tick]+0.72*clamp(side,-1,1);
          const a=0.24-raw;
          heading=raw+Math.atan2(Math.sin(a),Math.cos(a))*near;
          pitch=0.51-0.13*near;
          // Look down into the grove before the canopy crosses the sight line.
          let density=0;
          for(const b of M.blocks)if(b.kind==='tree'){
            const t=clamp((13-Math.hypot(x-b.x,z-b.z))/11,0,1);
            density=Math.max(density,t*t*(3-2*t));
          }
          pitch+=density*0.58;
          // Look through a low arch instead of burying the camera in the roof.
          const k=clamp((20-Math.hypot(x-44,z*2.75))/9,0,1);
          arch=k*k*(3-2*k);
          const da=pi/2-heading;
          heading+=Math.atan2(Math.sin(da),Math.cos(da))*arch;
          pitch+=(0.145-pitch)*arch;
          ahead=2.08*(1-near);
          x-=Math.sin(directions[tick])*ahead;
          z-=Math.cos(directions[tick])*ahead;
          x+=(16-x)*near*0.45;z-=z*near*0.48;y+=(2.22-y)*near*0.65;
          if(run.task==='timber'){
            const start=1-smooth((Math.hypot(x-24,z+56)-10)/15);
            heading=blend(heading,-1.87,start);
            pitch+=(0.48-pitch)*start;
            expand-=0.30*start;
            x+=Math.sin(directions[tick])*start*0.87;
            z+=Math.cos(directions[tick])*start*0.87;
            const dock=smooth((x-62)/14)*smooth((13-Math.abs(z))/9);
            heading=blend(heading,-0.65,dock);
            pitch+=(0.76-pitch)*dock;
            const [mx,my,mz]=point(run,tick);
            let roof=0;
            for(const b of M.blocks)if(b.kind==='house'&&b.y+b.h+1.5>my){
              roof=Math.max(roof,smooth((13-Math.hypot(mx-b.x,mz-b.z))/7));
            }
            pitch+=(1.13-pitch)*roof*(1-start);
            const flightHeight=smooth((my-10)/10);
            heading=blend(heading,1.44,flightHeight);
            pitch+=(0.94-pitch)*flightHeight;
            expand+=0.38*flightHeight;
          }
          if(run.task==='bell'){
            const tiny=Math.max(...run.design.parts[0].size)<1&&run.design.parts.length===1;
            if(tiny)expand=0.58;
            const arrival=smooth((33-x)/10);
            heading=blend(heading,0.63,arrival);
            pitch+=(0.28-pitch)*arrival;
            const main=point(run,tick);
            y=main[1]+(7.35-main[1])*arrival*0.34;
            if(run.design.axles.length&&run.design.parts.some(p=>p.at[1]+p.size[1]/2>3)){
              y+=1.42-0.5*arrival;expand*=1.12;
            }
          }
          if(flight&&run.task!=='bell'){
            const {a,b,across,town}=flight;
            const [u,h,v]=point(run,tick);
            if(town&&tick>=town){
              const end=smooth((12-Math.hypot(u-16,v))/9);
              const street=smooth((u-9)/12)*smooth((v-2)/9);
              heading=1.92+1.56*street-0.88*end;
              pitch=0.7-0.2*end-0.09*street;
              expand=1.17-0.15*end;
              x=u+(16-u)*end*0.4;z=v*(1-0.4*end);y=h+(2-h)*end*0.6;
            }else{
              const fade=smooth((tick-a+48)/88)*(1-smooth((tick-b+20)/65));
              const phase=smooth((tick-a)/Math.max(1,b-a));
              heading=blend(heading,across-0.45+0.39*phase,fade);
              pitch+=(0.22+0.15*phase-pitch)*fade;
              expand+=0.62*fade;
              x+=(u+Math.cos(across)*2-x)*fade;
              y+=(h-2.65-y)*fade;
              z+=(v-Math.sin(across)*2-z)*fade;
            }
          }
        }
        d=(mode==='side'?Math.max(10,10.4/aspect):follow?Math.max(19,24/aspect)*(1-0.25*arch):Math.max(49,60/aspect))*zoom*expand;
        if(mode!=='side')y+=0.72;
        if(mode==='target'){
          const port=run.task==='timber',bell=run.task==='bell';
          x=port?84:16;y=port?0.9:bell?6.4:2.8;z=0;
          if(!locked){
            heading=port?-0.59:bell?0.47:0.24;
            pitch=port?0.82:bell?0.18:0.38;
          }
          d=Math.max(port?34:bell?20:17,(port?43:23)/aspect)*zoom;
        }
        const shot=follow&&!locked&&closeup?.(tick,aspect);
        if(shot){
          ({x,y,z,yaw:heading,tilt:pitch}=shot);
          d=shot.distance*zoom;
        }
      }
      const h=Math.cos(pitch)*d;
      target.set(x,y,z);
      camera.position.set(x+Math.sin(heading)*h,y+Math.sin(pitch)*d,z+Math.cos(heading)*h);
      camera.lookAt(target);camera.updateMatrixWorld();
      scene.fog.near=d+(wide?49:18);scene.fog.far=d+(wide?186:104);
    }
    function draw(at=tick,shot=null){
      if(!run)return;
      const w=Math.round(canvas.clientWidth),h=Math.round(canvas.clientHeight);
      if(!w||!h)return;
      if(w!==sizeX||h!==sizeY){
        sizeX=w;sizeY=h;renderer.setSize(w,h,false);
        camera.aspect=w/h;camera.updateProjectionMatrix();
      }
      tick=clamp(Math.round(at),0,run.ticks);
      pose();
      if(shot){
        // A comparison can supply a continuous camera path shared by both
        // replays. Only the camera moves, the recorded poses are immutable.
        const {x,y,z,distance:d,yaw,tilt}=shot,h=Math.cos(tilt)*d;
        target.set(x,y,z);
        camera.position.set(x+Math.sin(yaw)*h,y+Math.sin(tilt)*d,z+Math.cos(yaw)*h);
        camera.lookAt(target);camera.updateMatrixWorld();
        scene.fog.near=d+30;scene.fog.far=d+150;
      }else aim();
      renderer.render(scene,camera);
    }
    function project(x,y,z){
      tmp.set(x,y,z).project(camera);
      return [(tmp.x+1)*sizeX/2,(1-tmp.y)*sizeY/2,tmp.z];
    }
    function ground(x,y){
      const p=camera.position,ray=tmp.set(x*2/sizeX-1,1-y*2/sizeY,0.5).unproject(camera).sub(p).normalize();
      if(ray.y>=-0.02)return null;
      let a=0,b=(p.y+15)/-ray.y;
      for(let i=0;i<22;i++){
        const k=(a+b)/2,h=M.ground(p.x+ray.x*k,p.z+ray.z*k);
        if(p.y+ray.y*k>h)a=k;else b=k;
      }
      return [p.x+ray.x*a,p.z+ray.z*a];
    }
    function orbit(dx,dy){
      if(mode==='plan')return;
      locked=true;heading-=dx*0.006;pitch=clamp(pitch+dy*0.006,0.12,pi/2-0.002);
    }
    function move(dx,dz){
      pan=[clamp(pan[0]+dx,-100,100),clamp(pan[1]+dz,-75,75)];
    }
    function scale(delta){
      zoom=clamp(zoom*Math.exp(delta*0.001),mode==='overview'||mode==='plan'?0.09:0.35,mode==='plan'?1.3:2.9);
    }
    return {load,draw,project,ground,orbit,move,scale,orient,side,overview,
      get mode(){return mode},get angle(){return heading},get zoom(){return zoom},
      get unitsPerPixel(){return 2*camera.position.distanceTo(target)*Math.tan(camera.fov*pi/360)/sizeY},
      stats:()=>({...renderer.info.render})};
  }
  Object.assign(Bay,{viewer,point});
})();

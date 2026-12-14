(function () {
  'use strict';
  const T=StreetKit,W=Workshop,tau=Math.PI*2,clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  const v=new T.Vector3(),u=new T.Vector3(),axis=new T.Vector3(1,0,0);
  function cameraTarget(run,tick,mode) {
    const {course,result,frames,stride,shapes}=run;
    const focus=shapes.find(p=>p.kind==='mail'||p.kind==='lantern')?.id||0;
    let x=0,y=0,z=0;
    // A small trailing average keeps the lens steady on uneven ground.
    for (let j=0;j<13;j++) {
      const k=stride*Math.max(0,tick-j)+focus*7;
      x+=frames[k]/13; y+=frames[k+1]/13; z+=frames[k+2]/13;
    }
    if (mode==='follow') return [x,Math.max(0.9,y),z,7.8,4.9];
    if (course==='lantern') {
      const h=Math.max(4.75,result.line+2.1);
      return [-0.27,h*0.425,0,8.96,h];
    }
    if (course==='mail') {
      const p=clamp(x/10,0,1);
      return [5.42+4.69*p,1.26+0.37*p,0,16.55-5.64*p,5.22];
    }
    if (course==='stairs') {
      const p=clamp(x/10.5,0,1);
      return [3.62+6.1*p,1.67+1.18*p,0,13.66-3.64*p,5.76];
    }
    // The star can ride on a separate block right at the nose. Frame the
    // whole starting grid first, then track actual travel from that origin.
    if (course==='bell'&&shapes.some(o=>o.own&&o.at[0]-o.size[0]/2< -2.6)) {
      const start=run.design.parts[0].at[0],p=clamp((x-start)/(10.2-start),0,1);
      return [3.35+5.75*p,2.01-0.39*p,0,16.6-5.75*p,6.11-0.76*p];
    }
    const p=clamp(x/10.2,0,1);
    return [3.78+5.37*p,2.01-0.39*p,0,14.04-4.15*p,6.11-0.76*p];
  }

  function createView(canvas,overlay,lane) {
    const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
    const ratio=Math.min(1.65,window.devicePixelRatio||1);
    renderer.setPixelRatio(ratio);
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(25,1,0.1,210);
    scene.background=new T.Color(0xbfe9fa);
    scene.fog=new T.Fog(0xe1f5ef,18,45);
    scene.add(new T.HemisphereLight(0xfff8ef,0xf9dab3,1.67));
    const sun=new T.DirectionalLight(0xfff2d9,2.19);
    sun.position.set(-5.8,15.4,7.4);
    sun.target.position.set(3.2,0,0);
    sun.castShadow=true;
    sun.shadow.mapSize.set(1024,1024);
    sun.shadow.normalBias=0.012;
    sun.shadow.bias=-0.00031;
    Object.assign(sun.shadow.camera,{left:-13,right:15,bottom:-10,top:10,near:0.2,far:42});
    scene.add(sun,sun.target);
    const cube=new T.BoxGeometry(),cyl=new T.CylinderGeometry(0.5,0.5,1,24);
    const ball=new T.SphereGeometry(0.5,16,12),cone=new T.CylinderGeometry(0.018,0.5,1,8);
    const bell=new T.CylinderGeometry(0.31,0.49,1,18),poly=new T.IcosahedronGeometry(0.5,1);
    const mat=new T.MeshStandardMaterial({roughness:0.78});
    const flat=new T.MeshBasicMaterial();
    const temp=new T.Object3D(),product=new T.Matrix4(),groups=new Map();
    const ctx=overlay.getContext('2d');
    let run,poses,anchors,width,height,coords=[];
    function put(p,geometry,color,x,y,z,w,h,d,rz=0,rx=0) {
      const key=geometry.id+'/'+(p===null);
      if (!groups.has(key)) groups.set(key,{geometry,fixed:p===null,entries:[]});
      temp.position.set(x,y,z);
      temp.scale.set(w,h,d);
      temp.rotation.set(rx,0,rz);
      temp.updateMatrix();
      groups.get(key).entries.push({p,matrix:temp.matrix.clone(),color});
    }
    const box=(p,...args)=>put(p,cube,...args);
    const disc=(p,color,x,y,z,diameter,depth)=>put(p,cyl,color,x,y,z,diameter,depth,diameter,0,Math.PI/2);
    const kit={box,disc,put,ball,poly,cone,bell,shade:cyl};
    function load(next) {
      for (const g of groups.values()) {
        scene.remove(g.mesh);
        g.mesh.dispose();
      }
      groups.clear();
      run=next;
      poses=run.shapes.map(()=>new T.Object3D());
      W.country(kit,run);
      W.fixtures(kit,run,poses);
      anchors=W.models(kit,run,poses,lane);
      for (const g of groups.values()) {
        const cloud=g.geometry===ball&&g.fixed;
        const mesh=g.mesh=new T.InstancedMesh(g.geometry,cloud?flat:mat,g.entries.length);
        mesh.frustumCulled=false;
        mesh.castShadow=mesh.receiveShadow=!cloud;
        g.entries.forEach(({matrix,color},i)=>{
          mesh.setColorAt(i,new T.Color(color));
          if (g.fixed) mesh.setMatrixAt(i,matrix);
        });
        scene.add(mesh);
      }
    }
    function project(pt) {
      const q=pt.clone().project(camera);
      return [(q.x+1)*width/2,(1-q.y)*height/2];
    }
    function icon(x,y,d,fill,stroke='#233649') {
      ctx.beginPath();
      ctx.arc(x,y,d,0,tau);
      ctx.fillStyle=fill;
      ctx.fill();
      ctx.lineWidth=1.5;
      ctx.strokeStyle=stroke;
      ctx.stroke();
    }
    function star(x,y) {
      icon(x,y,9.5,'#ffca42');
      ctx.fillStyle='#26364b';
      ctx.beginPath();
      for (let i=0;i<10;i++) {
        const a=(i*0.1-0.25)*tau,r=i%2?3:6.7;
        ctx.lineTo(x+r*Math.cos(a),y+r*Math.sin(a));
      }
      ctx.closePath();
      ctx.fill();
    }
    function wheelContour(o) {
      const p=poses[o.id],r=o.size[0]/2;
      ctx.save();
      ctx.beginPath();
      for (let j=0;j<=48;j++) {
        const a=j*tau/48;
        v.set(r*Math.cos(a),r*Math.sin(a),0).applyQuaternion(p.quaternion).add(p.position);
        ctx.lineTo(...project(v));
      }
      ctx.closePath();
      ctx.fillStyle='#233a5516';ctx.fill();
      ctx.strokeStyle='#12283dc9';ctx.lineWidth=2;ctx.setLineDash([7,4]);ctx.stroke();
      ctx.restore();
      icon(...project(p.position),4,'#fae7bd');
    }
    function markers(tick,inspect) {
      ctx.clearRect(0,0,width,height);
      if (inspect) for (const o of run.shapes) {
        if (o.kind==='wheel'&&poses[o.id].scale.x<1) wheelContour(o);
      }
      if (run.course==='lantern') {
        const y=run.result.line;
        const a=project(new T.Vector3(-5.1,y,0)),b=project(new T.Vector3(4.5,y,0));
        const lit=run.progress[tick]>0;
        if (lit) {
          const centre=poses[run.shapes.find(o=>o.kind==='lantern').id].position;
          const [x,y]=project(centre);
          const radius=height*0.138;
          const glow=ctx.createRadialGradient(x,y,0,x,y,radius);
          glow.addColorStop(0,'#fff4a7b0');
          glow.addColorStop(0.43,'#ffd95a6b');
          glow.addColorStop(1,'#ffd64d00');
          ctx.fillStyle=glow;
          ctx.fillRect(x-radius,y-radius,2*radius,2*radius);
        }
        ctx.beginPath();
        ctx.moveTo(...a);
        ctx.lineTo(...b);
        ctx.setLineDash([6,5]);
        ctx.lineWidth=2;
        ctx.strokeStyle=lit?'#067958':'#355564';
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle=lit?'#00664d':'#233649';
        ctx.font='bold 12px sans-serif';
        ctx.fillText(lit?'托住 '+(run.progress[tick]/run.rate).toFixed(2)+' s':'灯心目标线',
          11,Math.max(19,Math.min(height-10,a[1]-8)));
      }
      if (run.course==='bell'||run.course==='stairs') star(...project(poses[0].position));
      coords=[];
      for (const a of anchors) {
        const l=run.loads[tick*anchors.length+a.id];
        const step=run.result.breaks[a.id];
        const age=step===null?Infinity:tick/run.fps-step/run.rate;
        if (age>=0&&age<0.36) {
          const [x,y]=project(a.fracture);
          const t=age/0.36;
          ctx.globalAlpha=1-t;
          ctx.strokeStyle='#ce3514';
          ctx.lineWidth=3;
          ctx.beginPath();
          for (let j=0;j<8;j++) {
            const r=j*tau/8;
            ctx.moveTo(x+Math.cos(r)*(7+t*14),y+Math.sin(r)*(7+t*14));
            ctx.lineTo(x+Math.cos(r)*(17+t*20),y+Math.sin(r)*(17+t*20));
          }
          ctx.stroke();
          ctx.globalAlpha=1;
        }
        if (a.transform&&l>=0&&!inspect) {
          // Show the load path through the wood. The thin crossbar can be
          // almost completely occluded by the posts on a small screen.
          const [x1,y1]=project(a.endA),[x2,y2]=project(a.endB);
          ctx.beginPath();
          ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);
          ctx.strokeStyle='#152d43';
          ctx.lineWidth=5;ctx.stroke();
          ctx.strokeStyle=a.kind==='spring'?'#ffb817':'#fff0c1';
          if (a.kind==='spring') ctx.setLineDash([3,2]);
          ctx.lineWidth=2.5;ctx.stroke();
          ctx.setLineDash([]);
          icon(x1,y1,3.5,'#ffc643');icon(x2,y2,3.5,'#ffc643');
        }
        if (!inspect) continue;
        const [x,y]=project(a.at);
        coords.push({index:a.id,x,y});
        const tone=l<0?'#bb2e17':l>0.85?'#e94823':l>0.55?'#ef990a':'#13836d';
        if (a.transform&&l>=0) {
          const [x1,y1]=project(a.endA),[x2,y2]=project(a.endB);
          ctx.lineWidth=3;
          ctx.strokeStyle=tone;
          ctx.beginPath();
          ctx.moveTo(x1,y1);
          ctx.lineTo(x2,y2);
          ctx.stroke();
        }
        const pin=a.kind==='pin';
        icon(x,y,9,l<0?tone:pin?'#c7e1fc':'#fffbee');
        if (!pin&&l>0) {
          ctx.beginPath();
          ctx.arc(x,y,10.4,-Math.PI/2,tau*clamp(l,0,1)-Math.PI/2);
          ctx.lineWidth=3.5;
          ctx.strokeStyle=tone;
          ctx.stroke();
        }
        ctx.font='bold 11px Arial';
        ctx.textAlign='center';
        ctx.fillStyle=l<0?'white':'#142439';
        ctx.fillText(l<0?'×':String(a.id+1),x,y+3.9);
        ctx.textAlign='start';
      }
    }
    function finishRuler(scale) {
      const delta=poses[0].position.x-10;
      const fill=delta<0?'#a93515':'#006e56';
      const w=Math.min(width-22,240),left=width-w-10,mid=left+w/2,y=height<230?6:12;
      const half=w/2-14;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(left,y,w,54,9);
      ctx.fillStyle='#fffef9f5';ctx.fill();
      ctx.lineWidth=1.4;ctx.strokeStyle='#24384c';ctx.stroke();
      ctx.fillStyle=fill;ctx.font='bold 14px "Microsoft YaHei UI", sans-serif';ctx.textAlign='center';
      ctx.fillText((delta<0?'还差 ':'已过 ')+Math.abs(delta).toFixed(5)+' 格',mid,y+20);
      ctx.fillStyle='#c8d0d3';ctx.fillRect(mid-half,y+34,2*half,2);
      ctx.fillStyle='#203244';
      for (let j=-5;j<=5;j++) ctx.fillRect(mid+j*half/5-0.5,y+31,1,8);
      ctx.fillRect(mid-1,y+25,2,21);
      const marker=mid+clamp(delta/scale,-1,1)*half;
      ctx.fillStyle=fill;
      ctx.beginPath();ctx.moveTo(marker,y+34);ctx.lineTo(marker-5,y+46);
      ctx.lineTo(marker+5,y+46);ctx.closePath();ctx.fill();
      ctx.restore();
    }
    function draw(tick,orbit,scale=0) {
      if (!run) return;
      if (!canvas.clientWidth||!canvas.clientHeight) return;
      if (width!==canvas.clientWidth||height!==canvas.clientHeight) {
        width=canvas.clientWidth;
        height=canvas.clientHeight;
        renderer.setSize(width,height,false);
        overlay.width=width*ratio;
        overlay.height=height*ratio;
        ctx.setTransform(ratio,0,0,ratio,0,0);
        camera.aspect=width/height;
        camera.updateProjectionMatrix();
      }
      const {frames,stride,loads}=run;
      poses.forEach((p,i)=>{
        const k=tick*stride+i*7;
        p.position.fromArray(frames,k);
        p.quaternion.fromArray(frames,k+3);
        p.scale.setScalar(1);
        p.updateMatrix();
      });
      if (orbit.inspect) {
        // Axles are recorded in pairs. Remove only the near wheel from
        // the solid pass and keep its true, spinning rim as a dashed line.
        for (let j=run.design.parts.length;j<run.design.parts.length+run.design.axles.length*2;j+=2) {
          const a=poses[j],b=poses[j+1];
          v.set(Math.sin(orbit.yaw)*Math.cos(orbit.pitch),Math.sin(orbit.pitch),
            Math.cos(orbit.yaw)*Math.cos(orbit.pitch));
          const near=v.dot(a.position)>v.dot(b.position)?a:b;
          near.scale.setScalar(0.00001);
          near.updateMatrix();
        }
      }
      for (const a of anchors) {
        a.endA=v.copy(a.start).applyMatrix4(poses[a.a].matrix).clone();
        a.endB=u.copy(a.end).applyMatrix4(poses[a.b].matrix).clone();
        const dead=loads[tick*anchors.length+a.id]<0;
        a.at=dead?v.clone():v.clone().lerp(u,0.5);
        if (a.transform) {
          a.transform.position.copy(a.at);
          u.sub(v);
          const len=u.length();
          a.transform.scale.set(dead?0:len,dead?0:1,dead?0:1);
          if (len>0.0001) a.transform.quaternion.setFromUnitVectors(axis,u.normalize());
          a.transform.updateMatrix();
        }
        const t=run.result.breaks[a.id];
        if (t!==null&&!a.fracture) {
          const k=Math.ceil(t*run.fps/run.rate)*stride+7*a.a;
          a.fracture=a.start.clone().applyQuaternion(new T.Quaternion().fromArray(frames,k+3))
            .add(v.fromArray(frames,k));
        }
      }
      for (const g of groups.values()) if (!g.fixed) {
        g.entries.forEach(({p,matrix},i)=>g.mesh.setMatrixAt(i,product.multiplyMatrices(p.matrix,matrix)));
        g.mesh.instanceMatrix.needsUpdate=true;
      }
      const [x,y,z,wide,tall]=cameraTarget(run,tick,orbit.mode);
      const dist=Math.max(tall,wide/camera.aspect)/(2*Math.tan(12.5*Math.PI/180))/orbit.zoom;
      const {yaw,pitch}=orbit;
      scene.fog.near=dist+1.7;
      scene.fog.far=dist+23;
      camera.position.set(x+dist*Math.cos(pitch)*Math.sin(yaw),y+dist*Math.sin(pitch),
        z+dist*Math.cos(pitch)*Math.cos(yaw));
      camera.lookAt(x,y,z);
      renderer.render(scene,camera);
      markers(tick,orbit.inspect);
      if (scale) finishRuler(scale);
    }
    function nearest(x,y) {
      return coords.find(d=>Math.hypot(d.x-x,d.y-y)<14)?.index;
    }
    return {load,draw,nearest};
  }
  W.createView=createView;
})();

// Local +X points down the course. Only the collider poses drive the toys.
(function () {
  'use strict';
  const T = StreetKit, tau = Math.PI*2;
  const colors = [
    { paint:0x008eae, edge:0x135271, trim:0x4fdfde },
    { paint:0xfb5a2c, edge:0x9f321f, trim:0xffb742 }
  ];
  const ink = 0x203145, rubber = 0x303844, cream = 0xfff4d5;
  const clamp = (n,a,b) => Math.min(b,Math.max(a,n));

  function createView(canvas,side) {
    const {paint,edge,trim} = colors[side];
    const renderer = new T.WebGLRenderer({canvas,antialias:true,alpha:false});
    renderer.setPixelRatio(Math.min(1.6,window.devicePixelRatio));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(26,1,0.1,150);
    scene.background = new T.Color(0xbfe6f9);
    scene.fog = new T.Fog(0xd7f1f9,19,44);
    scene.add(new T.HemisphereLight(0xfff8e9,0xf6d5c0,1.8));
    const sun = new T.DirectionalLight(0xffefcf,2.05);
    sun.position.set(-6,18,9);
    sun.target.position.set(4,0,0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024,1024);
    sun.shadow.normalBias = 0.012;
    sun.shadow.bias = -0.00025;
    Object.assign(sun.shadow.camera,{left:-14,right:14,top:12,bottom:-12,near:0.5,far:48});
    scene.add(sun,sun.target);
    const cube = new T.BoxGeometry(), wheel = new T.CylinderGeometry(0.5,0.5,1,32);
    const sphere = new T.SphereGeometry(0.5,32,20), hill = new T.IcosahedronGeometry(0.5,1);
    const cone = new T.CylinderGeometry(0.02,0.5,1,8);
    const matte = new T.MeshStandardMaterial({ roughness:0.78 });
    const gloss = new T.MeshStandardMaterial({ roughness:0.24, metalness:0.18 });
    const light = new T.MeshBasicMaterial();
    const tmp = new T.Object3D(), mat = new T.Matrix4(), batches = new Map();
    let poses, run, width, height, postIndex, lintelIndex;
    // Batch by shape, material and mobility. The landscape never changes during playback.
    function item(parent,geo,color,x,y,z,w,h,d,rz=0,rx=0,material=matte) {
      const key = [parent===null,geo.id,material.id].join('/');
      if (!batches.has(key)) batches.set(key, { geo, material, items:[], fixed:parent===null });
      tmp.position.set(x,y,z);
      tmp.scale.set(w,h,d);
      tmp.rotation.set(rx,0,rz);
      tmp.updateMatrix();
      batches.get(key).items.push({parent,local:tmp.matrix.clone(),color});
    }
    const box = (p,...args) => item(p,cube,...args);
    const disc = (p,c,x,y,z,diameter,depth,material) =>
      item(p,wheel,c,x,y,z,diameter,depth,diameter,0,Math.PI/2,material);
    function buildVillage() {
      box(null,0xaccf7b,3,-0.11,0,100,0.16,100);
      box(null,0xf0e2bc,4,-0.055,0,55,0.11,5.6);
      for (const z of [-2.65,2.65]) {
        box(null,0xfff8da,4,0.009,z,54,0.018,0.16);
        for (let j=-12;j<23;j++) {
          box(null,0xcab899,j,0.008,z*0.898,0.028,0.017,j%5 ? 0.22 : 0.4);
        }
      }
      for (let x=-9;x<24;x++) {
        box(null,0xe4d5b2,x,0.002,0,0.016,0.005,4.45);
      }
      for (let j=0;j<12;j++) {
        const x=-29+6*j;
        item(null,hill,j%2 ? 0x85c491 : 0x6cb29a,x,0,-21-(j%3)*4,14,7+(j*7%8),12);
        item(null,hill,0x9ac883,x+4,-0.6,-13,10,4+j%4,7);
        for (const dx of [0,2.3]) {
          const z = -7-(j%4)*1.2-dx;
          const h = 1.4+((j*13+dx)%3)*0.48;
          box(null,0x956345,x+dx,0.42,z,0.21,0.92,0.21);
          item(null,cone,0x438b6c,x+dx,h*0.58,z,h*0.63,h*0.84,h*0.63);
          item(null,cone,0x5caa76,x+dx,h*0.82,z,h*0.45,h*0.65,h*0.45);
        }
      }
      for (let i=-9;i<=18;i++) {
        box(null,0xffefd0,i*1.5,0.28,-4.8,0.13,0.67,0.14);
        box(null,0xeecb96,i*1.5+0.75,0.36,-4.8,1.5,0.115,0.09);
        for (const z of [-3.4,3.6]) {
          if (i%3===0) continue;
          for (let k=0;k<3;k++) {
            item(null,hill, k===2?0xffdd61:0x75ad66,i*1.43+k*0.17,0.04,z+0.11*k,0.22,0.2,0.18);
          }
        }
      }
      // A distant stationary mill and cottages are outside the play area.
      for (const x of [-12,2.5,15,26]) {
        const z = -14;
        box(null,cream,x,1.8,z,2,3.6,2);
        item(null,cone,0xcb5949,x,4.3,z,3.6,1.7,3.6);
        for (let i=0;i<4;i++) {
          const a = 0.62+tau*i/4;
          box(null,0xb8804a,x+1.17*Math.cos(a),3.3+1.17*Math.sin(a),z+1.2,2.4,0.14,0.15,a);
          box(null,cream,x+1.58*Math.cos(a),3.3+1.58*Math.sin(a),z+1.23,1.51,0.42,0.1,a);
        }
        disc(null,0x9b5a3d,x,3.3,z+1.28,0.5,0.23);
        box(null,0x7ca0ac,x,1.45,z+1.005,0.5,0.75,0.04);
      }
      for (let i=0;i<10;i++) {
        box(null,i%2 ? cream:ink,2.57,0.012,-2.25+i*0.5,0.14,0.018,0.5);
      }
    }
    function towerBlock(p,[w,h,d],i) {
      box(p,0xa65f35,0,0,0,w*0.986,h*0.98,d*0.974);
      box(p,i%2 ? 0xe39a58 : 0xf4af5d,0,0,0,w,h*0.924,d);
      for (const s of [-1,1]) {
        for (const y of [-0.32,0.32]) {
          box(p,0xffc979,0,y,s*(d/2),w*0.95,0.056,0.013);
        }
        box(p,0xc48145,0,0,s*(d/2+0.006),w*0.92,0.08,0.016,Math.atan2(0.47,w*0.9));
        for (const x of [-1,1]) {
          disc(p,0x9e653c,x*w*0.36,0,s*(d/2+0.014),0.085,0.026);
        }
      }
    }
    function part({index,kind,size,at},layer) {
      const p=poses[index], [w,h,d]=size, [x,y,z]=at;
      if (kind==='floor') return;
      if (kind==='tower') return towerBlock(p,size,layer);
      if (kind==='stone') {
        box(p,0x657589,0,0,0,w,h,d);
        box(p,0x94a5ad,0,0,0,w+0.005,h*0.95,d+0.005);
        for (const s of [-1,1]) {
          box(p,0x748596,0,0,d/2*s,w*0.73,h*0.70,0.03);
          for (const dy of [-0.22,0.22]) disc(p,ink,0,dy,(d/2+0.02)*s,0.09,0.03);
        }
        return;
      }
      if (kind==='post' || kind==='lintel') {
        if (kind==='post') postIndex=index;
        else lintelIndex=index;
        box(p,ink,0,0,0,w,h,d);
        if (kind==='post') {
          box(p,0xffbf1b,0,0,0,w+0.01,h*0.76,d+0.01);
          for (const y of [-0.39,0,0.39]) box(p,ink,0,y,0,w+0.016,0.12,d+0.016);
        } else {
          for (const s of [-1,1]) {
            for (let i=-5;i<=5;i++) {
              box(p,0xffc229,s*w/2,0,i*0.43,0.024,h*0.92,0.22,0,-0.39);
            }
            box(p,0xffc229,0,0,s*d/2,w*0.84,h*0.72,0.025);
            box(p,ink,0,0,s*(d/2+0.02),w*0.61,0.075,0.027);
          }
        }
        return;
      }
      if (kind==='arm') {
        box(p,paint,x,y,z,w,h,d);
        box(p,edge,x,y,z,w*0.91,h*0.48,d+0.01);
        box(p,cream,x-w/2+0.14,0,0,0.12,h+0.007,d+0.016);
        for (let j=1;j<w-0.4;j+=0.5) box(p,cream,-j,0,0,0.04,h*0.6,d+0.021);
        for (const s of [-1,1]) {
          disc(p,ink,0,0,0.27*s,0.47,0.14);
          disc(p,trim,0,0,0.35*s,0.35,0.06);
          disc(p,ink,0,0,0.39*s,0.16,0.04);
        }
        return;
      }
      if (kind==='gold') {
        item(p,sphere,0xffc600,0,0,0,w,h,d,0,0,gloss);
        for (let i=0;i<3;i++) {
          const r=i*tau/3;
          item(p,wheel,0xffe360,0,0,0,w+0.006,0.044,d+0.006,r,0,gloss);
        }
        return;
      }
      if (kind==='wheel') {
        disc(p,rubber,0,0,0,w,d);
        for (let j=0;j<12;j++) {
          const a=j*tau/12;
          box(p,ink,0.376*Math.cos(a),0.376*Math.sin(a),0,0.046,0.078,d+0.006,a);
        }
        for (const s of [-1,1]) {
          disc(p,cream,0,0,s*0.145,0.57,0.03);
          disc(p,edge,0,0,s*0.161,0.45,0.03);
          disc(p,trim,0,0,s*0.177,0.29,0.04,gloss);
          disc(p,cream,0.182,0,s*0.184,0.073,0.02);
        }
        return;
      }
      const lip = w<0.16 && h<0.4;
      box(p,lip ? ink : paint,x,y,z,w,h,d);
      if (lip) {
        for (const s of [-1,1]) disc(p,cream,x,y,z+s*(d/2+0.01),0.07,0.025);
        return;
      }
      if (kind==='base') {
        if (run.design.arm) for (const s of [-1,1]) {
          box(p,edge,run.design.arm.pivot,0.345,s*0.31,0.33,0.32,0.13);
        }
        box(p,edge,0,-0.16,0,w+0.012,0.14,d+0.014);
        for (const s of [-1,1]) {
          box(p,cream,1.305,0.053,0.38*s,0.026,0.125,0.22,0,0,light);
          box(p,ink,0,0,s*0.606,0.74,0.32,0.029);
          for (let j=-1;j<=1;j++) box(p,trim,j*0.2,0,s*0.624,0.109,0.21,0.02,-0.28);
        }
      } else {
        const upright = h>w;
        for (const s of [-1,1]) {
          const f=z+s*(d/2+0.006);
          box(p,edge,x,y,f,w*0.82,h*0.88,0.012);
          box(p,paint,x,y,f+s*0.006,w*0.70,h*0.80,0.013);
          for (const e of [-1,1]) {
            const px=x+e*(upright?0:w*0.33), py=y+e*(upright?h*0.43:0);
            disc(p,cream,px,py,f+s*0.013,Math.min(w,h,0.42)*0.34,0.027);
          }
        }
      }
    }
    function load(next) {
      run=next;
      postIndex=lintelIndex=-1;
      for (const b of batches.values()) { scene.remove(b.mesh); b.mesh.dispose(); }
      batches.clear();
      poses=Array.from({length:run.stride/7},()=>new T.Object3D());
      buildVillage();
      let layer=0;
      for (const shape of run.shapes) part(shape,shape.kind==='tower'?layer++:0);
      for (const b of batches.values()) {
        const mesh = b.mesh = new T.InstancedMesh(b.geo,b.material,b.items.length);
        mesh.castShadow = mesh.receiveShadow = b.material!==light;
        mesh.frustumCulled = false;
        b.items.forEach(({local,color},i)=>{
          mesh.setColorAt(i,new T.Color(color));
          if (b.fixed) mesh.setMatrixAt(i,local);
        });
        scene.add(mesh);
      }
    }
    function draw(tick,orbit,tailSpace) {
      if (!run) return;
      if (width!==canvas.clientWidth || height!==canvas.clientHeight) {
        width=canvas.clientWidth; height=canvas.clientHeight;
        if (!width || !height) return;
        renderer.setSize(width,height,false);
        camera.aspect=width/height;
        camera.updateProjectionMatrix();
      }
      const {frames,stride,ball}=run;
      poses.forEach((p,i)=>{
        const offset=tick*stride+7*i;
        p.position.fromArray(frames,offset);
        p.quaternion.fromArray(frames,offset+3);
        if (i===postIndex) p.scale.setScalar(orbit.cut?0:1);
        if (i===lintelIndex) {
          // Cut the foreground half away in the close-up, leaving the real underside height.
          p.scale.z=orbit.cut?0.54:1;
          if (orbit.cut) p.position.z-=1.15;
        }
        p.updateMatrix();
      });
      for (const b of batches.values()) if (!b.fixed) {
        b.items.forEach(({parent,local},i)=>b.mesh.setMatrixAt(i,mat.multiplyMatrices(parent.matrix,local)));
        b.mesh.instanceMatrix.needsUpdate=true;
      }
      const g=poses[ball].position;
      const site=Mill.courses[run.course];
      const gate=site.gate && !orbit.follow;
      const car=poses[run.base].position;
      const travel=gate ? clamp(car.x/7.8,0,1) : 0;
      const tail = !orbit.follow && !gate ? tailSpace : 0;
      const mid=gate ? 3.32+travel*3.25 : site.x/2-tail/2;
      const span=gate ? 15.7-5*travel : 10.7+tail;
      const cx = orbit.cut ? site.gate : orbit.follow ? g.x : clamp(mid,g.x-span*0.4,g.x+span*0.4);
      const cy = orbit.cut ? 1.86 : orbit.follow ? Math.max(g.y,1.4) : 2.54;
      const cz = orbit.follow ? g.z : clamp(0,g.z-1.9,g.z+1.9);
      const {yaw,pitch,zoom} = orbit;
      const dist = Math.max(7.45,(orbit.cut?9:span)/camera.aspect) / (2*Math.tan(13*Math.PI/180)) / zoom;
      scene.fog.near = dist+2.5;
      scene.fog.far = dist+27;
      camera.position.set(cx+dist*Math.sin(yaw)*Math.cos(pitch),cy+dist*Math.sin(pitch),
        cz+dist*Math.cos(yaw)*Math.cos(pitch));
      camera.lookAt(cx,cy,cz);
      renderer.render(scene,camera);
    }
    return {load,draw};
  }
  Mill.createView=createView;
})();

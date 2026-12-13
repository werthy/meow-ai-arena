// One continuous water mesh. The surface and the physical floats read the same wave.
(function(){
  'use strict';
  const {clamp,swell,berth,finish,hull}=Port;
  const sea=-3.04;
  const ripple=(t,x,z)=>.044*Math.sin(.84*x+.58*z+1.7*t)+.035*Math.cos(1.44*z-2.7*t+.5*x);
  const surface=(s,t,x,z)=>sea+swell(s,t,x,z)+ripple(t,x,z);
  function ocean(a,site){
    const {T,scene,node,box,tube,sign}=a,{s}=site;
    const geom=new T.PlaneGeometry(120,78,a.compact?142:192,a.compact?96:120);
    geom.rotateX(-Math.PI/2);geom.translate(0,0,39);
    const xyz=geom.attributes.position,color=xyz.clone();
    geom.setAttribute('color',color);
    const mesh=new T.Mesh(geom,new T.MeshStandardMaterial({vertexColors:true,roughness:.5}));
    mesh.receiveShadow=true;mesh.frustumCulled=false;scene.add(mesh);
    const water=(t,x,z)=>surface(s,t,x,z);
    const floats=[],glints=[];
    function buoy(x,z,big){
      const p=node();
      box(p,0,.07,0,big?.96:.49,big?.74:.48,big?.96:.49,0xe85536,tube);
      box(p,0,.16,0,big?.98:.5,.12,big?.98:.5,0xfff9df,tube);
      if(big){
        box(p,0,1.89,0,.13,3.78,.13,0x204159,tube);
        box(p,0,3.29,0,3.26,1,.15,0x20364a);
        sign(p,'FINISH',0,3.29,.09,3,1,'#183648','#fffaec');
        for(let i=-1;i<=1;i+=2)for(let j=0;j<2;j++)for(let k=0;k<3;k++){
          box(p,i*(1.63+.16+j*.33),2.96+.33*k,0,.33,.33,.15,(j+k)%2?0x1b364d:0xfff5d5);
        }
        box(p,0,3.96,0,.28,.3,.28,0xffb824,tube);
      }
      floats.push({p,x,z});
    }
    const lo=Math.min(...s.boats.map(b=>b.x-b.w/2)),hi=Math.max(...s.boats.map(b=>b.x+b.w/2));
    for(const x of [lo-1.7,hi+1.7]){
      buoy(x,finish,true);
      for(let z=3;z<=30;z+=3.5)if(Math.abs(z-finish)>2)buoy(x,z,false);
    }
    const span=hi-lo+3.4,n=Math.ceil(span/.69);
    for(let i=0;i<n;i++)for(let j=0;j<2;j++){
      const x=lo-1.7+(i+.5)*span/n,z=finish+(j-.5)*.62;
      const p=node();
      box(p,0,0,0,span/n+.035,.05,.67,(i+j)%2?0x25435c:0xfff5d0);
      floats.push({p,x,z,checkered:true});
    }
    for(let i=0;i<195;i++){
      const p=node();
      box(p,0,0,0,.35+(i%6)*.22,.018,.058,i%3?0x7cded8:0xbbe8dd);
      glints.push({p,x:34*Math.sin(i*657.23),z:.6+(i*2.341)%35});
    }
    let prev=-10;
    function draw(t,boats){
      if(t===prev)return;
      prev=t;
      const docked=boats.map((p,i)=>{
        const r=Port.axes(p);
        return {x:p[0],z:p[2],y:p[1],a:r[0][1],b:r[1][1],c:r[2][1],w:s.boats[i].w};
      });
      for(let i=0;i<xyz.count;i++){
        const x=xyz.getX(i),z=xyz.getZ(i),amp=z<40&&Math.abs(x)<34?swell(s,t,x,z):0;
        const small=ripple(t,x,z);
        let y=sea+amp+small;
        // Displace surface vertices inside the open hull, otherwise a crest
        // would be rendered through the solid hold and hide cargo.
        for(const b of docked){
          const dx=x-b.x,dz=z-b.z;
          const edge=Math.max(Math.abs(dx)-b.w/2,Math.abs(dz)-hull.d/2);
          if(edge>.8||b.b<=.25)continue;
          const floor=b.y-(b.a*dx+b.c*dz)/b.b;
          y-=clamp((.8-edge)/.9)*Math.max(0,y-floor+.16);
        }
        xyz.setY(i,y);
        const foam=clamp((amp-1.02)*.39+small*2),shallow=clamp((18-z)/18),w=.91+small;
        color.setXYZ(i,(.022+.048*shallow)*w+.42*foam,(.373+.16*shallow)*w+.33*foam,(.49+.06*shallow)*w+.33*foam);
      }
      xyz.needsUpdate=true;color.needsUpdate=true;geom.computeVertexNormals();
      for(const {p,x,z,checkered} of floats){
        p.position.set(x,water(t,x,z)+(checkered?.085:0),z);
        if(checkered){
          p.rotation.x=Math.atan(water(t,x,z-.5)-water(t,x,z+.5));
          p.rotation.z=Math.atan(water(t,x+.5,z)-water(t,x-.5,z));
        }
      }
      for(const {p,x,z} of glints)p.position.set(x+Math.sin(t+z)*.43,water(t,x,z)+.037,z);
    }
    return draw;
  }
  Object.assign(Port,{ocean,surface});
})();

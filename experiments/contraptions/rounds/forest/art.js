// Replay geometry follows collider poses. Decorations do not change the physics.
(function(){
  'use strict';
  const S=Bay.forestLab,M=Bay.map,pi=Math.PI;
  const ink=0x163744,teal=0x137976,cream=0xffefc8,gold=0xffad2c,red=0xd04b23;
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
  function pines(k){
    for(const {x,y,z,h,style} of S.trees){
      k.put(null,k.cyl,0x653921,x,y+h*.5,z,.66,h,.66);
      for(let j=0;j<3;j++){
        const d=2.45-.52*j+style*.19;
        k.put(null,k.cone,[0x17533f,0x227659,0x488957][j],x,y+h*(.63+j*.16),z,d,h*.55,d,0,0,j*.7);
      }
      for(let j=0;j<5;j++){
        const a=j*pi*.4;
        k.box(null,0x704328,x+Math.sin(a)*.37,y+.135,z+Math.cos(a)*.37,.16,.25,.69,0,.38,a);
      }
    }
  }
  function barge(k,o,p){
    const {box,disc,put,cyl}=k,[w,h,d]=o.size;
    if(o.style==='deck'){
      box(p,ink,0,-.07,0,w,h-.14,d);
      box(p,teal,0,1.08,0,w+.035,.34,d+.035);
      box(p,cream,0,1.28,0,w+.04,.08,d+.04);
      for(let i=0;i<20;i++)box(p,[0xb97f42,0xc78c4f,0xcf9958][i%3],(i-9.5)*.49,1.43,0,.48,.14,6.8);
      for(const s of [-1,1]){
        box(p,cream,0,1.504,3.1*s,w,.012,.14);
        for(let j=-4;j<=4;j+=2){
          const z=s*3.5;
          disc(p,ink,j,.96,z,.82,.26);
          disc(p,0x52605b,j,.96,z+.13*s,.54,.04);
          disc(p,ink,j,.96,z+.16*s,.36,.04);
          box(p,cream,j,1.31,z,.062,.44,.06);
        }
      }
      for(let j=0;j<8;j++)box(p,j%2?gold:ink,-4.78,1.505,(j-3.5)*.8,.22,.014,.8);
    }else if(o.style==='rail'){
      const s=Math.sign(o.at[2]);
      box(p,teal,0,0,0,w,h,d);
      box(p,cream,0,.32,0,w,.08,d+.04);
      for(let j=-4;j<=4;j+=2){
        box(p,ink,j,0,s*.09,.15,.7,.09);
        put(p,cyl,ink,j,.37,0,.19,.1,.19);
      }
      for(const x of [-2,2]){
        disc(p,red,x,0,s*.16,.58,.1);
        disc(p,cream,x,0,s*.215,.4,.023);
        disc(p,teal,x,0,s*.233,.26,.024);
      }
    }else{
      box(p,ink,0,0,0,w,h,d);
      box(p,cream,0,1.14,0,w+.06,.12,d);
      // Wheelhouse trim is beyond the solid end wall, outside the cargo hold.
      box(p,teal,1.03,.08,0,1.86,1.88,5.9);
      box(p,cream,1.04,1.62,0,1.67,1.4,3.3);
      box(p,ink,1.04,1.81,0,1.69,.59,3.34);
      for(const z of [-1.58,-.56,.56,1.58])box(p,cream,.19,1.8,z,.08,.68,.09);
      box(p,red,1.04,2.35,0,2.07,.15,3.8);
      put(p,cyl,ink,1.05,3.06,0,.09,1.44,.09);
      box(p,gold,1.05,3.55,.41,.05,.36,.8);
      for(const s of [-1,1]){
        put(p,cyl,ink,1.17,1.63,2.37*s,.39,1.8,.39);
        put(p,cyl,red,1.17,2.45,2.37*s,.44,.23,.44);
      }
    }
  }
  function markings(k,c){
    for(let i=0;i<64;i++){
      const a=i*pi/32,x=c.startX+Math.sin(a)*5,z=c.startZ+Math.cos(a)*5;
      k.box(null,i%4?cream:teal,x,M.ground(x,z)+.025,z,.36,.027,.116,0,0,a);
    }
    for(let j=-2;j<=2;j++)k.box(null,cream,c.startX+j*.38,M.ground(c.startX+j*.38,c.startZ)+.02,c.startZ,.24,.02,.28);
    for(const side of [-1,1]){
      for(let j=0;j<21;j++){
        k.box(null,j%2?cream:teal,74+j,.049,2.83*side,.95,.022,.19);
      }
      for(let j=0;j<2;j++)k.box(null,cream,73+j*.45,.046,1.4*side,.16,.024,2.8);
    }
  }
  function decorate(k,r,poses){
    const c=r.scenario;
    Workshop.paintObjectives(k,r,poses);
    pines(k);markings(k,c);
    const crown=new StreetKit.Object3D(),base=Bay.map.ground(c.treeX,c.treeZ);
    const log=r.shapes.find(o=>o.kind==='log');
    for(const o of r.shapes){
      const p=poses[o.id];
      if(o.kind==='root'){
        k.box(p,0x6e3824,0,0,0,...o.size);
        for(const y of [-.17,.1])k.box(p,y>0?0xff752e:cream,0,y,0,.492,.105,.492);
      }
      if(o.kind==='barge')barge(k,o,p);
      if(o.part&&o.part.id===r.entry?.saw){
        const [w,h,d]=o.size;
        k.box(p,ink,w/2,0,0,.032,h,d);
        const n=Math.ceil(d/.14);
        for(let i=0;i<n;i++)k.box(p,i%2?gold:cream,w/2+.024,0,(i-(n-1)/2)*d/n,.04,h*1.04,d/n*.6);
      }
    }
    for(let j=0;j<3;j++){
      const d=2.26-.47*j;
      k.put(crown,k.cone,[0x15533a,0x268055,0x499344][j],0,1.06+j*.68,0,d,2.18,d,0,0,j*.7);
    }
    k.disc(poses[log.id],0xff6612,0,0,-.49,.634,.3);
    k.disc(poses[log.id],cream,0,0,-.32,.636,.05);
    for(const s of [-1,1]){
      k.box(crown,0xf7681b,s*.48,0,0,.55,.08,.18,s*-.21);
      k.box(crown,cream,s*.58,0,0,.1,.092,.193,s*-.21);
    }
    const fell=r.result.marks?.[0]??Infinity;
    return tick=>{
      const [x,y,z]=Bay.point(r,tick,log.id),q=tick*r.stride+log.id*7+3;
      const [ax,ay,az]=Bay.forest.axis({x:r.frames[q],y:r.frames[q+1],z:r.frames[q+2],w:r.frames[q+3]});
      const size=1-smooth((tick*3-fell)/85);
      crown.position.set(x+ax*.83,Math.max(base,y+ay*.83),z+az*.83);
      crown.scale.setScalar(Math.max(.0001,size));
    };
  }
  // Camera is a deterministic function of replay time. Keep the shore on the
  // same side of the screen through reversals, even when playing backwards.
  function camera(r,tick,aspect,mode,orbit){
    const c=r.scenario;
    if(mode==='dock')return {x:99.2,y:.55,z:c.berth,distance:Math.max(17,29/aspect)*orbit.zoom,
      yaw:-.52+orbit.yaw,tilt:clamp(.72+orbit.tilt,.1,1.566)};
    let x=0,y=0,z=0,span=0;
    for(let t=-12;t<=12;t+=3){
      const n=clamp(tick+t,0,r.ticks),m=r.meters[n];
      const [a,b,d]=r.design?Bay.point(r,n):[c.startX,M.ground(c.startX,c.startZ)+.43,c.startZ];
      const u=m.logX??c.treeX,v=m.logY??M.ground(c.treeX,c.treeZ)+1.7,w=m.logZ??c.treeZ;
      const distance=Math.hypot(u-a,w-d),center=mode==='log'?1:.46*(1-smooth((distance-8)/10));
      const weight=(13-Math.abs(t))/57;
      x+=(a+(u-a)*center)*weight;
      y+=(mode==='log'?v+.12:b+.22+clamp(v-b,-1,1.9)*center)*weight;
      z+=(d+(w-d)*center)*weight;
      span+=weight*distance*(mode==='log'?0:center/.46);
    }
    const ship=smooth((x-82)/13),wood=1-smooth((x-27)/11);
    const grove=1-smooth((tick/r.fps-(r.result.marks?.[0]??Infinity)/180)/3);
    const top=mode==='top',log=mode==='log';
    const dist=log?9+ship*7:Math.max(11,Math.max(4.6,span+4)*1.98/aspect,9+.78*span)+ship*3+wood*(1.5+1.2*grove);
    return {x,y:y+wood*(.37+.46*grove),z,distance:dist*orbit.zoom*(top?1.58:1),
      yaw:(top?0:-.46+ship*.14+wood*(.61+.47*grove))+orbit.yaw,
      tilt:clamp((top?1.52:.89+wood*(.08-.43*grove)-ship*.2)+orbit.tilt,.1,1.566)};
  }
  Bay.forestArt={decorate,camera};
})();

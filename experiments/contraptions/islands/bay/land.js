// A settlement map. Coordinates are [east, south]. Roads are paint on the
// same mesh as the pasture. This module has no starts, drivers or finish test.
(function(){
  'use strict';
  const node=typeof module!=='undefined';
  const west=-112,east=112,north=-88,south=88,sea=-2.4;
  const clamp=(t,a=0,b=1)=>Math.min(b,Math.max(a,t));
  const ease=(a,b,x)=>{const k=clamp((x-a)/(b-a));return k*k*(3-2*k)};
  const places={
    pasture:{name:'高山牧场',x:-76,z:-8,r:10},
    village:{name:'白石村',x:-30,z:44,r:10},
    wood:{name:'北坡林场',x:24,z:-56,r:10},
    quay:{name:'东港',x:68,z:0,r:10},
    mill:{name:'风车广场',x:16,z:0,r:9}
  };
  const roads=[
    {width:7.8,line:[[-101,-9],[-76,-8],[-68,2],[-62,18],[-56,27],[-47,35],[-30,44],
      [-12,45],[6,42],[19,39],[39,39],[53,32],[60,22],[62,10],[62,0],[77,0]]},
    {width:8,line:[[1,0],[62,0]]},
    {width:6,line:[[16,-18],[16,18]]},
    {width:5.8,line:[[62,0],[61,-17],[56,-29],[49,-39],[35,-44],[24,-56],[6,-61],[-13,-59]]},
    {width:4.5,line:[[-76,-8],[-71,-22],[-58,-33],[-49,-39]]},
    {width:4,line:[[-30,44],[-30,57],[-39,64]]}
  ];
  const fields=[
    [-84,17,16,16],[-42,50,11,13],[-10,55,19,9],[12,51,16,11],[33,51,18,10],
    [-35,-19,17,14],[-19,14,11,16],[-57,-9,13,20],
    [1,-40,15,11],[16,-37,10,9],[-68,39,14,15]
  ];
  function norm(x,z,cx,cz,rx,rz){return Math.hypot((x-cx)/rx,(z-cz)/rz)}
  function hill(x,z,cx,cz,rx,rz){return Math.exp(-(norm(x,z,cx,cz,rx,rz)**2))}
  function upland(x,z){
    const p=hill(x,z,-93,-16,50,55)*14+hill(x,z,-23,-64,36,22)*19+
      hill(x,z,-50,6,12,21)*7+hill(x,z,36,-71,24,18)*11+hill(x,z,-70,43,23,14)*8;
    const folds=2.6*Math.sin(x*0.095+z*0.081)*Math.cos(z*0.126)+
      1.4*Math.sin(0.197*x-0.077*z)+0.62*Math.sin(x*0.39+0.19*z)*Math.cos(z*0.23);
    return p+(folds+2.7)*(1-ease(-34,14,x)*ease(-59,-20,z));
  }
  function surface(x,z){
    let h=upland(x,z);
    for(const p of Object.values(places)){
      const d=Math.hypot(x-p.x,z-p.z);
      if(d<p.r+9)h+=(upland(p.x,p.z)-h)*(1-ease(p.r,p.r+9,d));
    }
    // Old town and harbour occupy a single low terrace. The coast continues
    // underwater. There are no invisible barriers along the shoreline.
    const edge=Math.hypot(Math.max(-10-x,0,x-72),Math.max(0,Math.abs(z)-28));
    h*=ease(0,14,edge);
    const land=Math.min(77+5*Math.sin(z/17)+4*Math.sin(z/7)-x,
      67+5*Math.sin(x/13)+3*Math.sin(x/8)-z,
      x+102+3*Math.sin(z/10),z+79+3*Math.cos(x/11));
    return h*ease(-5,7,land)-8*(1-ease(-8,2,land));
  }
  const step=2,cols=(east-west)/step+1,rows=(south-north)/step+1;
  const points=new Float32Array(rows*cols*3),faces=new Uint32Array(6*(cols-1)*(rows-1));
  for(let j=0,t=0;j<rows;j++)for(let i=0;i<cols;i++){
    const x=west+i*step,z=north+j*step,k=j*cols+i;
    points.set([x,surface(x,z),z],3*k);
    if(i+1<cols&&j+1<rows){
      faces.set([k,k+cols,k+1,k+1,k+cols,k+1+cols],t);
      t+=6;
    }
  }
  // Sample the actual triangles, including in the cartographer and the renderer.
  function ground(x,z){
    const u=clamp((x-west)/step,0,cols-1),v=clamp((z-north)/step,0,rows-1);
    const a=Math.min(cols-2,Math.floor(u)),b=Math.min(rows-2,Math.floor(v)),i=a+cols*b;
    const s=u-a,t=v-b,y=k=>points[3*k+1];
    return s+t<=1?(1-s-t)*y(i)+s*y(i+1)+t*y(i+cols):
      (s+t-1)*y(i+1+cols)+(1-s)*y(i+cols)+(1-t)*y(i+1);
  }
  const pieces=roads.flatMap(({line,width})=>line.slice(1).map(([x,z],i)=>{
    const [a,b]=line[i],u=x-a,v=z-b;
    return {a,b,u,v,n:u*u+v*v,r:width/2};
  }));
  function toRoad(x,z){
    let nearest=Infinity;
    for(const {a,b,u,v,n,r} of pieces){
      const s=x-a,t=z-b,p=clamp((s*u+t*v)/n);
      nearest=Math.min(nearest,Math.sqrt((s-p*u)**2+(t-p*v)**2)-r);
    }
    return nearest;
  }
  const blocks=[];
  function block(kind,x,z,w,h,d,style=0,y=ground(x,z)){
    blocks.push({kind,x,y,z,w,h,d,style});
  }
  // Port of trade: the gate opens onto the docks. The square and two streets
  // are kept clear. Heights below refer to the solid silhouettes.
  for(const z of [-23,23])block('wall',19,z,50,5.5,2);
  block('wall',-6,0,2,5.5,46);
  for(const s of [-1,1]){
    block('wall',44,s*14.5,2,5.5,17);
    block('watch',44,s*7.25,4,9,3.5,1);
    for(const x of [-6,44])block('watch',x,s*23,5,10,5);
    for(const x of [5,28,36])block('house',x,15*s,6,5+(x%3)*0.6,7,x===28?2:s>0?0:1);
    block('stall',25,s*7.9,4,2.8,2.8,s>0?0:1);
    block('stall',32,s*7.9,4,2.8,2.8,s>0?2:0);
  }
  block('gate',44,0,3.3,2.3,11,0,6);
  block('keep',-0.5,-10,5,12,6);
  for(const [x,z,w,d,c] of [
    [-86,-17,6,7,2],[-86,1,6,5,0],[-66,-15,5,6,1],
    [-31,33,7,5,0],[-19,36,6,6,2],[-20,55,6,6,1],[-40,47,5,5,1],
    [21,-66,7,5,2],[34,-60,6,6,1],[16,-49,7,4,2],
    [69,-9,5,6,0],[53,-12,6,7,2],[53,14,6,8,1],[70,12,6,6,2]
  ])block('house',x,z,w,5+c*0.6,d,c);
  // Level the footprints before planting trees. Lane slopes stay natural.
  for(const b of blocks.filter(o=>o.kind==='house')){
    if(b.x>64)b.y=0;
    for(let i=0;i<points.length;i+=3){
      const k=Math.max(Math.abs(points[i]-b.x)-b.w/2,Math.abs(points[i+2]-b.z)-b.d/2);
      if(k<4)points[i+1]+=(b.y-points[i+1])*(1-ease(1.5,4,k));
    }
  }
  // Every green has a flat central apron separate from the house foundations.
  for(const {x,z} of Object.values(places)){
    const y=ground(x,z);
    for(let i=0;i<points.length;i+=3){
      const r=Math.max(Math.abs(points[i]-x),Math.abs(points[i+2]-z));
      if(r<=4)points[i+1]=y;
    }
  }
  for(const [x,z,w,d] of [[84,0,22,6],[87,13,20,5],[84,20,16,4]]){
    block('pier',x,z,w,0.65,d,0,-0.62);
  }
  // Repeatable groves. Trunks are solid. Leave the existing clearings open.
  let seed=3029;
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const contains=(b,x,z,p=0)=>Math.abs(b.x-x)<b.w/2+p&&Math.abs(b.z-z)<b.d/2+p;
  function meadow(x,z,p=0){
    return fields.find(([a,b,w,d])=>Math.abs(x-a)<w/2+p&&Math.abs(z-b)<d/2+p);
  }
  function trees(){
    const groves=[[-88,-49],[-23,-42],[49,-53],[-65,52],[-16,28],[-39,11],[60,44],[-3,-66],[59,-12]];
    for(let j=0;j<270;j++){
      const [a,b]=groves[j%groves.length],x=a+(rng()+rng()-1)*30,z=b+(rng()+rng()-1)*29;
      const h=3.6+rng()*3.8,c=Math.floor(3*rng());
      if(ground(x,z)<0||x>74||x<-94||z>63||z<-74||x>=-11&&x<50&&Math.abs(z)<28||
        toRoad(x,z)<2.7||blocks.some(o=>contains(o,x,z,2.5))||meadow(x,z,1)||
        Object.values(places).some(o=>Math.hypot(o.x-x,o.z-z)<o.r))continue;
      block('tree',x,z,0.74,h,0.74,c);
    }
  }
  trees();
  const map={west,east,north,south,sea,places,roads,fields,step,cols,rows,points,faces,
    ground,blocks,contains,meadow,toRoad};
  if(node)module.exports=map;
  else globalThis.Bay={map};
})();

// North woods to East Quay. The marked trunk is the cargo, from frame zero to handover.
(function(){
  'use strict';
  const node=typeof module!=='undefined',M=node?require('../../worlds/bay/land.js'):Bay.map;
  // [nominal, min, max, public sampling increment]. A pilot only sees observations.
  const fields=Object.freeze({
    startX:[22,21,23,.1],startZ:[-56,-56.7,-55.3,.1],heading:[0,-8,8,.5],
    treeX:[28,27.5,29,.1],treeZ:[-56.8,-57.2,-56.4,.1],mass:[.38,.32,.54,.01],
    berth:[0,-.9,.9,.1]
  });
  for(const row of Object.values(fields))Object.freeze(row);
  function conditions(changes={}){
    if(!changes||typeof changes!=='object'||Array.isArray(changes))throw Error('工况须为 JSON 对象');
    for(const key of Object.keys(changes))if(!Object.hasOwn(fields,key))throw Error('未知工况 '+key);
    return Object.fromEntries(Object.entries(fields).map(([key,[base,min,max]])=>{
      const n=Object.hasOwn(changes,key)?changes[key]:base;
      if(!Number.isFinite(n)||n<min||n>max)throw Error(key+' 范围 '+min+' 至 '+max);
      return [key,n];
    }));
  }
  function sample(seed){
    if(!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff)throw Error('种子取 0 至 4294967295 的整数');
    let v=seed;
    const random=()=>{
      v=(v+0x6d2b79f5)>>>0;
      let x=v;
      x=Math.imul(x^(x>>>15),x|1);
      x^=x+Math.imul(x^(x>>>7),x|61);
      return ((x^(x>>>14))>>>0)/4294967296;
    };
    return conditions(Object.fromEntries(Object.entries(fields).map(([key,[,min,max,step]])=>{
      const n=Math.round((max-min)/step)+1;
      return [key,+(min+Math.floor(random()*n)*step).toFixed(3)];
    })));
  }
  const phases=Object.freeze(['出发','伐倒标记树','原木上车','带货抵港','木留船上','空车回林场']);
  const span=a=>Math.abs(a)+.3*Math.sqrt(Math.max(0,1-a*a));
  const axis=q=>[2*(q.x*q.z+q.w*q.y),2*(q.y*q.z-q.w*q.x),1-2*(q.x*q.x+q.y*q.y)];
  const norm=v=>Math.hypot(v.x,v.y,v.z);
  const port={x:73,z:0};
  const trees=[[15.8,-60.2],[18.8,-61.1],[23.8,-61.3],[27,-60.8],[30.1,-60.2],
    [18.5,-52.9],[21,-51.3],[24,-50.3],[24.4,-46.8],[20.4,-47.6]].map(([x,z],i)=>
    ({x,z,y:M.ground(x,z),w:.66,h:4.5+i%4*.58,d:.66,kind:'tree',style:i%3}));
  function inHold(p,q,z){
    const [a,,b]=axis(q);
    return Math.abs(p.x-100)+span(a)<=4.91&&Math.abs(p.z-z)+span(b)<=3.21;
  }
  function ship(e,z){
    const block=(style,at,size)=>e.item('barge',at,size,{fixed:true,style,friction:.83});
    const deck=block('deck',[100,-1.65,z],[9.8,3,6.8]);
    block('bow',[105,-.45,z],[.2,2.4,6.8]);
    for(const s of [-1,1])block('rail',[100,.2,z+s*3.3],[9.8,.7,.2]);
    return deck;
  }
  function build(e,c,saw){
    const {treeX:x,treeZ:z,berth}=c;
    const floor=M.ground(x,z);
    const foot=e.item('root',[x,floor+.36,z],[.48,.72,.48],{fixed:true});
    const timber=e.item('log',[x,floor+1.72,z],[.6,.6,2],{mass:c.mass,friction:.68,
      kinematic:true,angle:-Math.PI/2,axis:[1,0,0]});
    const log=timber.b,main=e.main?.b,own=e.all.filter(o=>o.own);
    const deck=ship(e,berth),blade=e.parts.get(saw);
    let sawn=0,gap=0,method=null;
    // A chain fits the forward face of one box. Only actual, supported root contact cuts.
    function cutting(){
      if(!blade||!e.connectedTo(blade)||!e.contact(foot,blade))return false;
      const hit=blade.c.contactCollider(foot.c,.02);
      if(!hit)return false;
      const q=blade.b.rotation(),n=hit.normal1;
      return n.x*(1-2*(q.y*q.y+q.z*q.z))+2*n.y*(q.x*q.y+q.w*q.z)+2*n.z*(q.x*q.z-q.w*q.y)>.7;
    }
    const nearby=new Map(),approaches=new Map(),marks=[];
    let phase=0,held=false,aboard=false,lift=0,last=-1000,carry=0,rest=0,home=0;
    let closest=Math.hypot(x-port.x,z),maxHit=0,firstLand=null;
    const rate=e.rate;
    const homeDist=b=>{const u=b.translation();return Math.hypot(u.x-c.startX,u.z-c.startZ)};
    function complete(step){
      phase=step;marks[step-1]=e.index;
      if(step===5)e.win(phases[step]);
      else e.event(['','fell','load','port','deliver'][step],
        step===1?(method==='saw'?'锯断树根':'撞断树根'):phases[step]);
    }
    function speedAt(o,{point1,normal1:n}){
      const v=o.b.velocityAtPoint(point1);
      return v.x*n.x+v.y*n.y+v.z*n.z;
    }
    function before(){
      if(phase)return;
      nearby.clear();
      for(const o of own){
        const p=o.b.translation(),dx=x-p.x,dz=z-p.z;
        if(Math.hypot(dx,dz)>1+Math.hypot(...o.size)/2)continue;
        const v=o.b.velocityAtPoint({x,y:Math.min(floor+2.72,Math.max(floor+.02,p.y)),z});
        const closing=(dx*v.x+dz*v.z)/Math.max(.01,Math.hypot(dx,dz));
        // The solver can remove speed just before the first <=1 mm contact.
        // Remember only this body's immediately preceding approach, for four steps.
        const samples=approaches.get(o)??[];
        while(samples.length&&samples[0].step<=e.index-4)samples.shift();
        samples.push({step:e.index,speed:closing});
        approaches.set(o,samples);
        // A speculative contact can also brake, then briefly separate the two
        // shapes. Require same-step loss along the actual near-contact normal.
        const pair=closing>=1.5&&(o.c.contactCollider(foot.c,.002)||o.c.contactCollider(timber.c,.002));
        nearby.set(o,{hit:Math.max(...samples.map(s=>s.speed)),pair,speed:pair?speedAt(o,pair):0});
      }
    }
    function check(){
      if(e.won!==null)return;
      if(!phase){
        if(cutting()){
          if(!sawn)e.event('saw','锯条咬入树根');
          sawn++;gap=0;
        }else if(++gap>rate/20)sawn=0;
        for(const [o,{hit,pair,speed}] of nearby){
          if(!e.contact(foot,o)&&!e.contact(timber,o)&&
             !(pair&&speed>=1.5&&speed-speedAt(o,pair)>=.5))continue;
          maxHit=Math.max(maxHit,hit);
          if(hit<1.5&&(o!==blade||sawn<rate))continue;
          method=hit>=1.5?'impact':'saw';
          // Release exactly one 2 m timber. A south-facing notch biases its fall.
          // Rapier dynamic body type = 0. Do not teleport the log or attach it to a machine.
          foot.c.setEnabled(false);
          foot.b.setTranslation({x,y:floor-.32,z},true);
          log.setBodyType(0,true);
          log.setLinvel({x:1.05,y:0,z:1.7},true);
          log.setAngvel({x:2.9,y:0,z:0},true);
          log.enableCcd(true);
          complete(1);break;
        }
        return;
      }
      const p=log.translation(),q=log.rotation(),a=main.translation();
      const world=e.contacts(timber,o=>!o.own);
      if(world&&!firstLand&&e.contacts(timber,o=>o.kind==='ground')){firstLand=e.index;e.event('land','原木首次落地')}
      log.setLinearDamping(world?1.9:.04);
      log.setAngularDamping(world?1.6:.04);
      const loaded=firstLand&&own.some(o=>{
        if(!e.connectedTo(o)||!e.contact(o,timber))return false;
        const hit=o.c.contactCollider(timber.c,.035);
        return hit&&hit.normal1.y>.25;
      });
      if(loaded)last=e.index;
      const clearance=p.y-span(axis(q)[1])-M.ground(p.x,p.z);
      const near=Math.hypot(p.x-a.x,p.z-a.z)<=5;
      // Wheel chatter and very short hops should not reset a carried load.
      held=!world&&near&&clearance>=.10&&e.index-last<=.18*rate;
      lift=held?lift+1:0;
      if(phase===1&&lift>=rate*.5&&Math.hypot(p.x-x,p.z-z)<=10)complete(2);
      const d=Math.hypot(p.x-port.x,p.z);
      if(phase===2&&held&&d<closest)carry+=closest-d;
      closest=Math.min(closest,d);
      if(phase===2&&held&&carry>=50&&a.x>=72&&a.x<=95&&Math.abs(a.z)<=4)complete(3);
      if(phase<3)return;
      aboard=inHold(p,q,berth)&&e.contact(timber,deck)&&!e.touched(timber)&&norm(log.linvel())<=.6&&norm(log.angvel())<=1.2;
      rest=aboard?rest+1:0;
      if(phase===3&&rest>=rate*1.5)complete(4);
      if(phase!==4)return;
      const r=main.rotation();
      const arrived=rest>=rate*1.5&&homeDist(main)<=5&&norm(main.linvel())<=.8&&
        a.y>=M.ground(a.x,a.z)-.05&&a.y<=M.ground(a.x,a.z)+5&&1-2*(r.x*r.x+r.z*r.z)>=.65&&
        e.connected.size===e.parts.size&&own.every(o=>homeDist(o.b)<=9);
      home=arrived?home+1:0;
      if(home>=rate)complete(5);
    }
    function sense(){
      const p=log.translation(),v=log.linvel();
      const [logAX,logAY,logAZ]=axis(log.rotation());
      return {phase,cut:sawn/rate,landed:+!!firstLand,logAX,logAY,logAZ,baseX:c.startX,baseZ:c.startZ,treeX:x,treeZ:z,shipX:100,shipZ:berth,
        logX:p.x,logY:p.y,logZ:p.z,logVX:v.x,logVY:v.y,logVZ:v.z,
        held:+held,aboard:+aboard,carry,groundY:M.ground(p.x,p.z)};
    }
    return {check,before,sense,meter:()=>({...sense(),rest:rest/rate,home:home/rate,lift:lift/rate}),
      result:()=>({phase,method,marks,carry:+carry.toFixed(3),maxHit:+maxHit.toFixed(3),firstLand,aboard,held})};
  }
  const api={fields,conditions,sample,phases,build,axis,inHold,trees};
  if(node)module.exports=api;else Bay.forest=api;
})();

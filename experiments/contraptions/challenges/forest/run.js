// Source-only simulator shared by the player kit, the replay and the official referee.
(function(){
  'use strict';
  const node=typeof module!=='undefined',B=node?require('../mill/control.js'):Bay;
  const F=node?require('./site.js'):B.forest,I=node?B.I:Workshop,M=B.map;
  const P=node?require('../../core/prices.js'):I.prices;
  const cap=10000,seconds=120,hz=20,sawPrice=800;
  const extra='phase cut landed logAX logAY logAZ baseX baseZ treeX treeZ shipX shipZ logX logY logZ logVX logVY logVZ held aboard carry groundY'.split(' ');
  // The original compiler snapshots the vocabulary synchronously. Restore the base
  // vocabulary even for malformed programs so other missions remain unchanged.
  function compile(script,d){
    const n=B.sensors.length;
    try{B.sensors.push(...extra);return B.compile(script,d)}
    finally{B.sensors.length=n}
  }
  function parse(raw){
    let input=raw;
    if(typeof raw==='string')input=JSON.parse(raw.replace(/^\uFEFF/,''));
    if(!input||typeof input!=='object'||Array.isArray(input)||
      Object.keys(input).some(k=>!['design','script','route','plan','saw'].includes(k)))
      throw Error('投稿只接受 design、script、route、saw 和 plan，开局请另传');
    if(new TextEncoder().encode(typeof raw==='string'?raw:JSON.stringify(raw)).length>120000)
      throw Error('单稿超过 120000 字节');
    const design=I.parse(JSON.stringify(input.design));
    const {route}=B.validate({route:input.route});
    const plan=typeof input.plan==='string'?[...input.plan].slice(0,160).join(''):'';
    const script=input.script;
    compile(script,design);
    const entry={design,script,plan,route};
    const bill=P.quote(design);
    if(input.saw!==undefined){
      const p=design.parts.find(o=>o.id===input.saw);
      if(!p||I.shapeOf(p)!=='box')throw Error('saw 填一块方梁的 id，锯条安装在前端');
      entry.saw=input.saw;
      bill.cents+=sawPrice;
      bill.lines.push({key:'saw',label:'采伐锯条',unit:'套',rate:sawPrice,quantity:1,cents:sawPrice});
    }
    if(bill.cents>cap)throw Error('整机报价 '+P.money(bill.cents)+' 超过 '+P.money(cap)+' 币');
    return {entry,bill};
  }
  const clamp=n=>Math.max(-1,Math.min(n,1));
  function site(entry,c,limit){
    const drive=compile(entry.script,entry.design),channels=B.controls(entry.design);
    const targets=entry.route.concat([[c.startX,c.startZ]]);
    const names={left:'left',right:'right',links:'joint',fans:'fan',coil:'coil'};
    return {id:'forest',seconds:limit,build(e){
      const t=c.heading*Math.PI/180,cos=Math.cos(t),sin=Math.sin(t);
      const ground=M.ground(c.startX,c.startZ);
      const own=e.all.slice();
      for(const o of own){
        const [x,y,z]=o.at;
        o.b.setTranslation({x:c.startX+cos*x-sin*z,y:y+ground,z:c.startZ+sin*x+cos*z},true);
        o.b.setRotation({x:0,y:-Math.sin(t/2),z:0,w:Math.cos(t/2)},true);
      }
      e.terrain({...M,blocks:[...M.blocks,...F.trees]});
      const task=F.build(e,c,entry.saw),main=e.main.b;
      let point=0,output={};
      e.command=(type,index)=>output[names[type]+index]??output[names[type]]??1;
      function snapshot(){
        const {x,y,z}=main.translation(),q=main.rotation(),v=main.linvel(),w=main.angvel();
        const fx=1-2*(q.y*q.y+q.z*q.z),fz=2*(q.x*q.z-q.w*q.y);
        const [tx,tz]=targets[point],dx=tx-x,dz=tz-z;
        return {x,y,z,vx:v.x,vy:v.y,vz:v.z,speed:Math.hypot(v.x,v.z),heading:Math.atan2(fz,fx),
          turnRate:-w.y,up:1-2*(q.x*q.x+q.z*q.z),pitchRate:w.z*fx-w.x*fz,
          pitch:Math.asin(clamp(2*(q.x*q.y+q.w*q.z))),t:Math.max(0,e.index-1)/e.rate,dt:1/hz,
          onGround:+own.some(o=>e.connectedTo(o)&&e.contacts(o,b=>b.fixed)),
          detached:e.parts.size-e.connected.size,tx,tz,dx,dz,dist:Math.hypot(dx,dz),
          goalX:c.startX,goalZ:c.startZ,point,last:targets.length-1,...task.sense()};
      }
      return {check:task.check,result:task.result,before(){
        if(e.won!==null)return;
        task.before();
        if((e.index-1)%(e.rate/hz)!==0)return;
        const values=drive(snapshot());
        if(!Number.isInteger(values.point)||values.point<0||values.point>=targets.length)
          throw Error('路点编号超出范围');
        point=values.point;output={};
        for(const key of channels)if(Object.hasOwn(values,key)){
          if(!Number.isFinite(values[key]))throw Error('电机指令不是有效数字');
          output[key]=clamp(values[key]);
        }
      },meter(){
        const p=main.translation(),v=main.linvel(),q=main.rotation();
        return {...task.meter(),speed:Math.hypot(v.x,v.z),up:1-2*(q.x*q.x+q.z*q.z),point,
          heading:Math.atan2(2*(q.x*q.z-q.w*q.y),1-2*(q.y*q.y+q.z*q.z)),
          left:output.left0??output.left??1,right:output.right0??output.right??1,
          homeDistance:Math.hypot(p.x-c.startX,p.z-c.startZ)};
      }};
    }};
  }
  async function run(raw,changes={},options={}){
    const {entry,bill}=parse(raw),c=F.conditions(changes);
    const {limit=seconds,record=false,progress}=options;
    if(!Number.isInteger(limit)||limit<1||limit>seconds)throw Error('试车时长为 1 至 '+seconds+' 的整数秒');
    const r=await I.run(entry.design,site(entry,c,limit),{record,progress});
    const points=r.result.phase,step=r.result.marks.at(-1)??null;
    return {...r,entry,bill,scenario:c,task:'forest',practice:limit!==seconds,
      score:{points,cents:bill.cents,step}};
  }
  // Inspect a real field without including an organizer design in the player kit.
  async function preview(changes={}){
    const scenario=F.conditions(changes);
    const r=await I.run(null,{id:'forest',seconds:1,build(e){
      e.terrain({...M,blocks:[...M.blocks,...F.trees]});
      F.build(e,scenario);
      return {check(){}};
    }});
    return {...r,task:'forest',scenario,practice:true};
  }
  const api={run,preview,parse,seconds,cap,hz,extra,sawPrice,trees:F.trees,fields:F.fields,conditions:F.conditions,sample:F.sample,phases:F.phases};
  if(node)module.exports=api;else Bay.forestry=api;
})();

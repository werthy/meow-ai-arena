// The referee owns the scene and the clock. The optional driver sees numbers,
// and can only request bounded fractions of a drawing's own motor speeds.
(function(){
  'use strict';
  const node=typeof module!=='undefined',I=node?require('../../core/engine.js'):Workshop;
  const B=node?{map:require('../../worlds/bay/land.js')}:Bay,M=B.map,{mill}=M.places;
  const places=['pasture','village','wood','quay'],hz=20,seconds=45;
  const channels={left:'left',right:'right',links:'joint',fans:'fan',coil:'coil'};
  const upright=q=>1-2*(q.x*q.x+q.z*q.z);
  const clamp=(n,lo=-1,hi=1)=>Math.max(lo,Math.min(hi,n));
  function validate({from='pasture',route=[],heading=0}={}){
    if(!places.includes(from))throw Error('请选择地图上的出发地');
    if(!Number.isFinite(heading)||Math.abs(heading)>360)throw Error('出发方向应在 ±360 度以内');
    if(!Array.isArray(route)||route.length>40||route.some(p=>!Array.isArray(p)||p.length!==2||
      !p.every(Number.isFinite)||p[0]<M.west||p[0]>M.east||p[1]<M.north||p[1]>M.south))
      throw Error('最多 40 个路点，请在地图内标出坐标');
    return {from,route:route.map(p=>p.slice()),heading};
  }
  const controls=(d)=>['left','right',...(d?.axles||[]).flatMap((a,i)=>['left'+i,'right'+i]),
    ...(d?.fans||[]).map((a,i)=>'fan'+i),...(d?.links||[]).flatMap((a,i)=>a.speed?['joint'+i]:[]),
    ...(d?.parts||[]).flatMap((a,i)=>a.coil?['coil'+i]:[])];
  const height=4.2,hold=0.5;
  function raiseMill(e,millX,mill){
    function piece(kind,at,size,opts={}){
      const o=e.item(kind,at,size,{density:0.42,friction:0.58,...opts});
      mill.push(o);return o;
    }
    // Three loose courses. The roof and the freely turning sails belong to
    // the red upper storey. The two triangular roof halves have real hulls.
    for(let i=0;i<3;i++){
      const width=2-i*0.15;
      piece('storey',[millX,0.6+1.2*i,0],[width,1.2,width],{style:['door','window','loft'][i]});
    }
    const top=piece('millhouse',[millX,height,0],[1.6,1.2,1.6]);
    for(const s of [-1,1]){
      const roof=piece('ramp',[millX+s*0.5,5.2,0],[1,0.8,2],
        {style:s<0?'rise':'fall',density:0.23});
      e.clamp(top,roof,[millX+0.5*s,4.8,0]).setContactsEnabled(false);
    }
    const axis=[millX,height,1.18];
    const blades=[[4.8,0.38,0.18],[0.38,4.8,0.18]].map((size,i)=>
      piece('sails',axis,size,{style:i?'vertical':'horizontal',density:0.24}));
    e.clamp(...blades,axis).setContactsEnabled(false);
    e.pin(top,blades[0],axis);
    for(const blade of blades)blade.b.setAngvel({x:0,y:0,z:-0.75},true);
    return top;
  }
  function prepare(options={},design,mission){
    const {from,heading,route}=validate(options),spawn=M.places[from];
    const {pilot,limit=seconds}=options;
    if(!Number.isInteger(limit)||limit<1||limit>seconds)throw Error('模拟时长超出范围');
    if(pilot!=null&&typeof pilot!=='function')throw Error('控制脚本格式错误');
    const goal=mission?.goal??mill;
    const path=route.concat([[goal.x,goal.z]]),keys=controls(design);
    return {id:mission?.id??'bay',seconds:limit,build(e){
      const own=e.all.slice(),body=e.main?.b,theta=heading*Math.PI/180;
      const startY=M.ground(spawn.x,spawn.z),c=Math.cos(theta),s=Math.sin(theta);
      for(const o of own){
        const [x,y,z]=o.at;
        o.b.setTranslation({x:spawn.x+c*x-s*z,y:startY+y,z:spawn.z+s*x+c*z},true);
        o.b.setRotation({x:0,y:-Math.sin(theta/2),z:0,w:Math.cos(theta/2)},true);
      }
      e.terrain(M);
      const objective=mission?.build(e,{spawn,startY,c,s});
      const millParts=[],top=objective?null:raiseMill(e,mill.x,millParts);
      let fell=0,touch=null,entered=null,minDistance=Infinity,length=0,progress=0;
      let last=body?.translation(),index=0,outputs={},floor=(last?.y??startY)-startY,loose=0,hi=0;
      if(body)progress=Math.hypot(last.x-goal.x,last.z-goal.z);
      const grounded=()=>own.some(a=>e.connectedTo(a)&&e.contacts(a,b=>!b.own));
      let contact=false,off=null,longest=null;
      function observe(p){
        const was=contact;
        contact=grounded();
        if(was&&!contact)off={step:e.index,x:p.x,z:p.z};
        if(off&&contact){
          const steps=e.index-off.step;
          // A jump can begin outdoors and land inside the walls.
          if((entered===null||off.step<entered)&&steps>(longest?.steps||0))
            longest={start:off.step,steps,span:I.round(Math.hypot(p.x-off.x,p.z-off.z))};
          off=null;
        }
      }
      function sense(){
        const p=body.translation(),q=body.rotation(),vel=body.linvel(),omega=body.angvel();
        const [tx,tz]=path[index];
        const dx=tx-p.x,dz=tz-p.z,fx=1-2*(q.y*q.y+q.z*q.z),fz=2*(q.x*q.z-q.w*q.y);
        return {
          x:p.x,y:p.y,z:p.z,vx:vel.x,vy:vel.y,vz:vel.z,speed:Math.hypot(vel.x,vel.z),
          heading:Math.atan2(fz,fx),turnRate:-omega.y,up:upright(q),
          pitch:Math.asin(clamp(2*(q.x*q.y+q.w*q.z))),pitchRate:omega.z*fx-omega.x*fz,
          t:(e.index-1)/e.rate,dt:1/hz,onGround:+contact,detached:e.parts.size-e.connected.size,
          tx,tz,dx,dz,dist:Math.hypot(dx,dz),goalX:goal.x,goalZ:goal.z,
          point:index,last:path.length-1
        };
      }
      function drive(){
        const snapshot=Object.freeze(sense());
        const wanted=pilot(snapshot);
        if(!wanted||typeof wanted!=='object')throw Error('脚本需要返回电机指令');
        outputs={};
        for(const key of keys)if(Object.hasOwn(wanted,key)){
          if(!Number.isFinite(wanted[key]))throw Error(key+' 的指令不是有效数字');
          outputs[key]=clamp(wanted[key]);
        }
        if(wanted.point!==undefined){
          if(!Number.isInteger(wanted.point)||wanted.point<0||wanted.point>=path.length)
            throw Error('路点编号超出范围');
          index=wanted.point;
        }
      }
      if(body&&pilot)e.command=(type,i)=>{
        const key=channels[type];
        return outputs[key+i]??outputs[key]??1;
      };
      const meter=()=>({distance:I.round(length),near:I.round(progress),point:index,airSteps:off?e.index-off.step+1:0,
        up:body?I.round(upright(body.rotation())):1,
        left:e.index?outputs.left0??outputs.left??1:0,right:e.index?outputs.right0??outputs.right??1:0,
        speed:body?I.round(Math.hypot(body.linvel().x,body.linvel().z)):0,
        floor,loose,inside:entered!==null,...(objective?objective.meter():{hit:touch!==null,down:fell>=hold*e.rate})});
      return {
        before(){
          if(e.command&&(e.index-1)%(e.rate/hz)===0)drive();
        },
        check(){
          if(objective)objective.check();
          else if(top.b.translation().y<=height/2)fell++;else fell=0;
          if(!body)return;
          const p=body.translation();
          observe(p);
          progress=Math.hypot(p.x-goal.x,p.z-goal.z);
          minDistance=Math.min(progress,minDistance);
          length+=Math.hypot(p.x-last.x,p.z-last.z);
          last=p;
          if(e.index%(e.rate/60)===0){
            floor=I.round(p.y-M.ground(p.x,p.z));
            loose=e.parts.size-e.connected.size;
            hi=Math.max(hi,floor);
          }
          if(entered===null&&p.x>-5&&p.x<43&&Math.abs(p.z)<22){
            entered=e.index;e.event('enter','进入城内');
          }
          if(objective)return;
          if(touch===null&&millParts.some(b=>e.touched(b))){
            touch=e.index;e.event('touch','碰到风车');
          }
          if(touch!==null&&fell>=hold*e.rate)e.win('旧风车倒下');
        },
        meter,
        result:()=>({entered,touch,longest,nearest:body?I.round(minDistance):null,travel:I.round(length),
          highAboveGround:hi,...(objective?objective.result():{down:fell>=hold*e.rate})})
      };
    }};
  }
  const run=(design,trial,options,mission)=>I.run(design,prepare(trial,design,mission),options);
  Object.assign(B,{places,hz,seconds,controls,validate,run,raiseMill});
  if(node)module.exports=Object.assign(B,{I,prepare});
})();

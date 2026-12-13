(function(){
  'use strict';
  const {depart,clamp}=Port,rad=Math.PI/180;
  const limits={ram:2,belt:2,guide:3,grab:1,flip:1};
  const names={ram:'推臂',belt:'传送带',guide:'导板',grab:'抓斗',flip:'翻转爆破'};
  const error=msg=>{throw Error(msg)};
  function number(n,key,lo,hi){
    if(!Number.isFinite(n)||n<lo||n>hi)error(key+' 应在 '+lo+' 到 '+hi+' 之间');
    return n;
  }
  function list(v,n,key){
    if(!Array.isArray(v)||v.length!==n)error(key+' 需要 '+n+' 个数');
    return v;
  }
  function heading(deg){
    const a=number(deg,'朝向',-180,180)*rad;
    return {a,dx:Math.sin(a),dz:Math.cos(a)};
  }
  function yaw(a){return [0,Math.sin(a/2),0,Math.cos(a/2)]}
  // Ramp the motor speed near path nodes to avoid instantly shearing a load
  // off the scoops. Waypoint times are unchanged, and straight legs stay straight.
  function cranePath(path,t,ease){
    let j=1;
    while(j<path.length&&path[j][0]<t)j++;
    if(j===path.length)return path.at(-1).slice(1);
    const a=path[j-1],b=path[j],u=clamp((t-a[0])/(b[0]-a[0]));
    const e=.21;
    const f=!ease?u:u<e?u*u/(2*e*(1-e)):u>1-e?1-(1-u)*(1-u)/(2*e*(1-e)):(u-.5*e)/(1-e);
    return a.slice(1).map((n,i)=>n+f*(b[i+1]-n));
  }
  function compile(s,plan){
    if(!Array.isArray(plan)||plan.length>8)error('每张图提交一个数组，最多 8 件工具');
    const tally={},actors=[],tools=[];
    let cost=0;
    plan.forEach((d,index)=>{
      if(!d||!Object.hasOwn(limits,d.kind)||typeof d.kind!=='string')error('未知工具');
      const kind=d.kind;
      tally[kind]=(tally[kind]||0)+1;
      if(tally[kind]>limits[kind])error(names[kind]+' 最多 '+limits[kind]+' 件');
      const tool={...d,index,ids:[],cost:0,bars:[]};
      tools.push(tool);
      function add(size,pose,mount={}){
        tool.ids.push(actors.length);
        actors.push({index,kind,size,pose,...mount});
      }
      if(kind==='ram'){
        const {a,dx,dz}=heading(d.angle??0);
        const offset=number(d.offset??0,'横向偏移',-3,3);
        const w=number(d.width??6.4,'面宽',1,7.4),h=number(d.height??3,'面高',.6,4.8);
        const y=number(d.y??(h/2+.05),'推臂中心高度',h/2+.02,2.2*s.floors+1);
        const stroke=number(d.stroke??4.8,'行程',.5,5.4);
        const start=number(d.at??1,'开始',0,8.5),duration=number(d.duration??1.4,'前进用时',.25,4);
        const wait=number(d.hold??.18,'停顿',0,3);
        const back=start+duration+wait,ret=stroke/6;
        if(back+ret>depart+1e-6||stroke/duration>9)error('推臂须在离港前归位，前进限速 9');
        const reach=3.04*Math.abs(dx)+2.27*Math.abs(dz)+.46;
        const x=offset*dz-reach*dx,z=s.z-offset*dx-reach*dz;
        const head=yaw(a),amount=t=>stroke*(clamp((t-start)/duration)-clamp((t-back)/ret));
        add([w,h,.36],t=>[x+dx*amount(t),y,z+dz*amount(t),...head],{dx,dz,stroke,amount});
        tool.cost=Math.ceil(23+1.25*w*h+4*stroke+3*stroke/duration);
        tool.bars=[[start,start+duration],[back,back+ret]];
      }else if(kind==='guide'){
        const {a,dx,dz}=heading(d.angle??0);
        const x=number(d.x,'横坐标',-17,17),z=number(d.z,'纵坐标',-22,0);
        const w=number(d.width,'板长',1,11),h=number(d.height??2,'板高',.4,3.5);
        if(z+Math.abs(dx)*w/2+.12*Math.abs(dz)>.05)error('导板不能伸过岸边');
        add([w,h,.24],()=>[x,h/2,z,...yaw(a)]);
        tool.cost=Math.ceil(12+w*h*.95);tool.bars=[[0,depart]];
      }else if(kind==='belt'){
        const [ax,az]=list(d.from,2,'带头'),[bx,bz]=list(d.to,2,'带尾');
        for(const x of [ax,bx])number(x,'横坐标',-18,18);
        for(const z of [az,bz])number(z,'纵坐标',-22,0);
        const len=number(Math.hypot(bx-ax,bz-az),'带长',1.25,16);
        const w=number(d.width??6.5,'带宽',1.4,8);
        const dx=(bx-ax)/len,dz=(bz-az)/len;
        if(Math.max(az,bz)+w/2*Math.abs(dx)>.7)error('带面不能伸进船内');
        const speed=number(d.speed??5.4,'带速',.5,8);
        const start=number(d.at??0,'开始',0,depart),stop=number(d.until??depart,'停止',start+.1,depart);
        const head=yaw(Math.atan2(dx,dz));
        add([w,.16,len],()=>[(ax+bx)/2,.01,(az+bz)/2,...head],
          {dx,dz,speed,start,stop});
        tool.cost=Math.ceil(30+w*len*.8+speed*(stop-start)*.45);tool.bars=[[start,stop]];
      }else if(kind==='grab'){
        const {a,dx,dz}=heading(d.angle??0),head=yaw(a);
        if(d.smooth!==undefined&&typeof d.smooth!=='boolean')error('smooth 须为布尔值');
        const depth=number(d.depth??5.6,'斗深',2,7);
        const path=d.path;
        if(!Array.isArray(path)||path.length<2||path.length>22)error('抓斗至少 2 个、最多 22 个路径点');
        let travel=0;
        path.forEach((v,i)=>{
          const [t,x,y,z,gap]=list(v,5,'抓斗路径点');
          number(t,'时刻',0,depart);number(x,'x',-19,19);number(z,'z',-22,11);
          number(y,'斗底高度',.01,17);number(gap,'开口',.05,9);
          if((i===0||i===path.length-1)&&y<7)error('抓斗起点、终点高度至少 7 格');
          if(i){
            const [u,b,c,e,g]=path[i-1],dt=t-u;
            const step=Math.hypot(x-b,y-c,z-e);
            if(dt<=0||step>10*dt+1e-6||Math.abs(gap-g)>9*dt+1e-6)
              error('抓斗时间严格递增，移动限速 10，开合限速 9');
            if(Math.min(y,c)<2.5&&Math.hypot(x-b,z-e)>.0001)
              error('斗底不足 2.5 格时只能升降和开合');
            travel+=step;
          }
        });
        // Gap is the clear opening between the two inward-facing bottom scoops.
        for(const sign of [-1,1]){
          const pose=t=>{
            const [x,y,z,gap]=cranePath(path,t,d.smooth!==false);
            const shift=sign*(gap/2+1.78);
            return [x+dz*shift,y+1.55,z-dx*shift,...head];
          };
          add([.24,3.1,depth],pose,{sign});
        }
        tool.cost=Math.ceil(55+6*depth+1.2*travel);tool.bars=[[path[0][0],path.at(-1)[0]]];
      }else{
        const t=number(d.at,'翻转时刻',1,depart);
        if(![1,2,3].includes(d.level))error('翻转档位必须为 1、2 或 3');
        tool.cost=60+26*d.level;tool.bars=[[t-1,t]];
      }
      cost+=tool.cost;
    });
    checkGears(actors);
    return {actors,tools,cost,flip:tools.find(t=>t.kind==='flip')};
  }
  // Draw and simulate the exact same compound shapes.
  function shapes(a){
    const [w,h,d]=a.size;
    const blocks=[{size:[w,h,d],offset:[0,0,0]}];
    if(a.kind==='grab'){
      const s=a.sign;
      blocks.push({size:[1.72,.14,d],offset:[-.92*s,-1.48,0]});
      for(const k of [-1,1])blocks.push({size:[1.62,1.36,.16],offset:[-.91*s,-.85,k*(d/2-.08)]});
    }
    return blocks;
  }
  // The motors are kinematic. Reject crossings explicitly because the physics
  // engine cannot push two kinematic bodies apart. Belts are inlaid in the quay.
  function checkGears(actors){
    const rigs=actors.map(a=>({a,blocks:shapes(a)})),pairs=[];
    for(let i=0;i<actors.length;i++)for(let j=0;j<i;j++){
      const a=actors[i],b=actors[j];
      if(a.index===b.index||(a.kind==='belt')!==(b.kind==='belt'))continue;
      pairs.push([rigs[i],rigs[j]]);
    }
    if(!pairs.length)return;
    function rectangles(rig,t){
      const [x,y,z,,q,,w]=rig.a.pose(t),s=2*w*q,c=1-2*q*q;
      return rig.blocks.map(({size:[a,b,d],offset:[u,v,l]})=>(
        {x:x+c*u+s*l,y:y+v,z:z-s*u+c*l,w:a/2,h:b/2,d:d/2,c,s}));
    }
    const overlap=(a,b,tol)=>{
      if(Math.abs(a.y-b.y)>=a.h+b.h-.018)return false;
      const dx=b.x-a.x,dz=b.z-a.z;
      const c=Math.abs(a.c*b.c+a.s*b.s),s=Math.abs(a.c*b.s-b.c*a.s);
      return Math.abs(dx*a.c-dz*a.s)<a.w+b.w*c+b.d*s-tol&&
        Math.abs(dx*a.s+dz*a.c)<a.d+b.w*s+b.d*c-tol&&
        Math.abs(dx*b.c-dz*b.s)<b.w+a.w*c+a.d*s-tol&&
        Math.abs(dx*b.s+dz*b.c)<b.d+a.w*s+a.d*c-tol;
    };
    const moves=r=>r.a.kind==='grab'||r.a.kind==='ram';
    for(const [a,b] of pairs){
      const last=moves(a)||moves(b)?depart*Port.hz:0;
      const tol=a.a.kind==='belt'?.12:.02;
      for(let k=0;k<=last;k++){
        const as=rectangles(a,k/Port.hz),bs=rectangles(b,k/Port.hz);
        for(const u of as)for(const v of bs)if(overlap(u,v,tol))
          error('设备 '+(b.a.index+1)+' 和 '+(a.a.index+1)+' 在 '+(k/Port.hz).toFixed(2)+' 秒重叠');
      }
    }
  }
  function preview(s,plan){
    const site=Port.describe(s),rig=compile(s,plan);
    const staticParts=site.parts.map(p=>[p.x,p.y,p.z,0,0,0,1]);
    const boats=s.boats.map(b=>[b.x,Port.hull.y,Port.berth,0,0,0,1]);
    return {...site,...rig,plan,firstBoat:site.parts.length+rig.actors.length,
      frame:t=>staticParts.concat(rig.actors.map(a=>a.pose(Math.min(t,depart))),boats)};
  }
  Object.assign(Port,{compile,shapes,preview,names});
})();

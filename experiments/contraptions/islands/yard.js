// A data-only course grammar: one launch area, connected modular spans, one
// objective. The file deliberately has no executable hooks or machine slot.
(function () {
  'use strict';
  if (typeof module!=='undefined') require('./water.js');
  const I=typeof module!=='undefined'?require('./air.js'):Workshop;
  if (typeof module!=='undefined') require('./courier.js');
  const {centre,speed,upright,tilt,range,skin,meter,hold,entered}=I.field;
  const format='islands-track-1';
  const field=(title,where,label,min,max,initial,tip)=>
    ({title,where,label,min,max,initial,tip});
  const modules={
    path:field('直道','both','','','','','留出起步或缓冲的距离。水面模式下是平静的水道。'),
    step:field('枕木','road','高度',0.1,1.5,0.28,'一根横穿道路的实心障碍。'),
    ramp:field('双面坡','road','坡顶高度',0.15,2,0.45,'两片斜面在路段中央相接。缩短路段或升高坡顶都会让坡面变陡。'),
    gap:field('断崖','road','','','','','这段没有地板。过不去时试试缩短缺口。'),
    seesaw:field('跷板','road','板密度',0.2,5,0.65,'中间有自由转轴。左端吃重，右端会抬起。'),
    lift:field('升降桥','road','周期（秒）',1.5,9,4.5,'桥面在上下各 1.25 格之间往复，开局处在低点。'),
    stack:field('纸箱墙','road','每箱密度',0.1,4,0.55,'纸箱可以推开，也可以被机器压在底下。'),
    gate:field('压板闸门','road','最大净高',0.6,4.5,2.5,'开关位于起点后方，所有压板闸门共用这一处信号。'),
    beam:field('限高门','both','门下净高',0.3,4,1.25,'从门下穿过也可以从上面飞过。'),
    swing:field('单摆门','both','门板质量',0.5,15,2,'门板上缘铰接，受推会摆起来，也会落下来。'),
    buoy:field('偏置窄门','both','门心 Z',-3.4,3.4,-1.8,'绕开门柱即可。正数偏近侧，负数偏远侧。'),
    wind:field('侧风','both','侧向风力',-5,5,1.4,'段内自由物体按侧面积受力，正数吹向近侧。'),
    magnet:field('磁柱','both','磁极档位',-24,24,-20,'段首向右 0.5 格摆一对磁柱。正数是红极，负数是蓝极，0 关磁。两色都吸铸铁。'),
    bell:field('必碰铃','both','铃心高度',0.45,6,1.5,'任何自造零件都能碰响它。所有黄铃都要点亮。'),
    ring:field('必穿环','both','圆心高度',1.5,7,3.5,'星标要从左到右穿过。环内半径 1.35 格。'),
    sluice:field('水闸','water','入水深度',0.5,3.4,1.5,'星标要从水下穿过这一段，绕路和飞跃无效。'),
    pier:field('浮桥','water','板密度',0.12,0.98,0.48,'整块栈板没有锚，能被推走，也会被压沉。')
  };
  const goals={
    reach:['星标过线','星标越过终点线'],
    park:['停稳','让星标在终点区里停稳 0.7 秒'],
    ship:['运货','托着货箱越过终点线'],
    unload:['卸货','让货箱离车，在终点平台上停稳 0.5 秒'],
    chime:['点亮终铃','让任一自造零件碰到终点的红铃，断掉的也算'],
    hitch:['搭车到站','星标搭上邮车，车板要接触相连部分，星标在车板上方'],
    push:['送车到站','把起点前方的无动力邮车送到终点']
  };
  const postal=goal=>goal==='hitch'||goal==='push';
  const defaults={
    road:()=>newTrack('陆地工场','road','reach'),
    water:()=>newTrack('海上工场','water','reach')
  };
  function tile(type='path',length=4,value=modules[type].initial) {
    return {type,length,...modules[type].label&&{value}};
  }
  function newTrack(name,surface,goal,sections=[],options={}) {
    return {format,name,surface,goal,sections,seconds:10,bell:2.4,current:0,drift:0,breeze:0,cruise:3.5,
      hold:false,kit:I.kit(),...options};
  }
  const fail=msg=>{throw Error(msg)};
  function fields(object,names) {
    if (!object||typeof object!=='object'||Array.isArray(object)) fail('需要 JSON 对象');
    for (const key of Object.keys(object)) if (!names.includes(key)) fail('不能识别的场地字段 '+key.slice(0,30));
  }
  const valid=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max;
  const key=(s,dict)=>typeof s==='string'&&Object.hasOwn(dict,s);
  function normalize(spec) {
    fields(spec,['format','name','surface','goal','sections','seconds','bell','current','drift','breeze','cruise','hold','kit']);
    if (spec.format!==format) fail('需要奇械群岛关卡文件');
    if (typeof spec.name!=='string'||!spec.name.trim()||spec.name.length>20) fail('关卡名为 1 到 20 字');
    if (!key(spec.surface,defaults)||!key(spec.goal,goals)) fail('不认识的地形或任务');
    if (spec.surface!=='road'&&postal(spec.goal)) fail('邮车任务需要陆地');
    const cruise=spec.cruise===undefined?3.5:spec.cruise;
    if (!valid(cruise,1,6)) fail('邮车目标轮速限于 1 至 6 格/秒');
    if (!Number.isInteger(spec.seconds)||!valid(spec.seconds,4,20)) fail('时长应为 4 到 20 的整数');
    if (typeof spec.hold!=='boolean') fail('压板模式错误');
    if (!valid(spec.bell,0.45,7)) fail('终铃高度应为 0.45 至 7 格');
    if (!valid(spec.current,-2,2)||!valid(spec.drift,-2,2)) fail('水流限于 -2 至 2');
    const breeze=spec.breeze===undefined?0:spec.breeze;
    if (!valid(breeze,-9,9)) fail('场地风速限于 -9 至 9');
    if (!Array.isArray(spec.sections)||spec.sections.length>6) fail('中间最多拼接六段');
    const sections=spec.sections.map((s,i)=>{
      fields(s,['type','length','value']);
      if (!key(s.type,modules)) fail('不认识第 '+(i+1)+' 段');
      const m=modules[s.type];
      const name='第 '+(i+1)+' 段'+m.title;
      if (m.where!=='both'&&m.where!==spec.surface) fail(name+' 不适用于当前地形');
      if (!valid(s.length,2,6)) fail(name+' 长度应在 2 至 6 格内');
      if (m.label&&!valid(s.value,m.min,m.max)) fail(name+' '+m.label+'范围 '+m.min+' 至 '+m.max);
      if (!m.label&&s.value!==undefined) fail(name+' 不需要参数');
      return tile(s.type,s.length,s.value);
    });
    fields(spec.kit,['allow','materials','limits']);
    if (!Array.isArray(spec.kit.allow)||!Array.isArray(spec.kit.materials)||!spec.kit.limits||
      spec.kit.allow.length>I.toolKeys.length||spec.kit.materials.length>I.materialKeys.length) fail('零件表不完整');
    return {...spec,breeze,cruise,sections,kit:I.kit(spec.kit),name:spec.name.trim()};
  }
  function parse(raw) {
    if (typeof raw!=='string'||raw.length>24000) fail('关卡文件上限为 24000 个字符');
    return normalize(JSON.parse(raw));
  }
  function describe(spec) {
    const guest=postal(spec.goal),hitch=spec.goal==='hitch';
    const vanAt=hitch?-7.4:4.6,start=spec.goal==='push'?6.2:3.2;
    let x=start;
    const segments=spec.sections.map((s,i)=>{
      const start=x;
      x=I.round(x+s.length);
      return {...s,id:i,start,end:x,at:(x+start)/2};
    });
    const line=I.round(x+2.1),water=spec.surface==='water',gated=segments.some(s=>s.type==='gate');
    const conditions=segments.filter(s=>['bell','ring','sluice'].includes(s.type));
    const tasks=[];
    if (guest) {
      if (hitch) tasks.push('邮车从后方开来，目标轮速 '+spec.cruise+' 格/秒');
      tasks.push('邮车车心过线，直立且有车轮落在终点平台上');
    }
    if (segments.some(s=>s.type==='magnet'&&s.value)) tasks.push('磁柱同色相斥、异色相吸，铸铁会被吸引');
    if (conditions.length) tasks.push(conditions.map(s=>
      (s.type==='bell'?'碰响':s.type==='ring'?'穿过':'潜过')+'第 '+(s.id+1)+' 段的'+
      ({bell:'黄铃',ring:'圆环',sluice:'水闸'})[s.type]).join('、'));
    if (gated) tasks.push(spec.hold?'达标时仍要压住起点地砖':'压一次起点地砖，闸门就会保持开启');
    if (spec.breeze) tasks.push('场地风向'+(spec.breeze>0?'右':'左')+'，风速 '+Math.abs(spec.breeze)+' 格/秒，只对风帆和气囊生效');
    const note=goals[spec.goal][1]+(spec.goal==='chime'?'（高 '+spec.bell+' 格）':'')+'。'+
      (tasks.length?tasks.join('。')+'。':'')+'终点在 '+line+' 格，限时 '+spec.seconds+' 秒。';
    return {segments,line,end:x,water,gated,conditions,note,start,guest,hitch,vanAt};
  }
  function build(e,spec,layout) {
    const {segments,line,end,gated,conditions,water,guest,hitch,vanAt}=layout;
    const {goal}=spec;
    if (spec.breeze) e.wind=[spec.breeze,0,0];
    const once=entered(e),completed=new Set(),touches=[],gates=[],bridges=[],fans=[],obstacles=[];
    const cargo=['ship','unload'].includes(goal)?e.load(0,1.2):null;
    let switchPad=null,pressed=false,latched=false,slide=0,prev=centre(e.main);
    if (water) I.basin(e,-10,line+18,0,spec.current,spec.drift,-5,16);
    else if (gated) {
      e.floor(-9,-3.5);
      switchPad=e.floor(-3.5,-1.65,0,0,12,'plate');
      e.floor(-1.65,layout.start);
    } else e.floor(-9,layout.start);
    const van=guest?I.courier(e,vanAt,hitch?{drive:spec.cruise}:{drag:0.04}):null;
    let aboard=false;
    for (const {type,start,end:to,length:L,value:m,id,at:x} of segments) {
      if (!water&&!['seesaw','lift','gap'].includes(type)) e.floor(start,to);
      e.mark('segment',[x,0,0],[L,0,0],{id,type});
      const board=(kind,z,y,w,h,d,opts)=>{
        const item=e.item(kind,[x,y,z],[w,h,d],opts);
        if (['gate','bar','swing','raft','step','bridge'].includes(kind)) {
          obstacles.push({id,item,title:modules[type].title});
        }
        return item;
      };
      switch (type) {
        case 'ramp':
          for (const s of [-1,1]) {
            const item=e.item('ramp',[x+s*L/4,m/2,0],[L/2,m,10],{fixed:true,style:s<0?'rise':'fall'});
            obstacles.push({id,item,title:modules[type].title});
          }
          break;
        case 'magnet':
          for (const z of [-2.12,2.12]) {
            e.item('magnet',[start+0.5,0.125,z],[1,0.5,1],{fixed:true,pole:m});
          }
          break;
        case 'step':board('step',0,m/2,0.55,m,12,{fixed:true});break;
        case 'beam':board('bar',0,m+0.27,0.59,0.54,12,{fixed:true});break;
        case 'gate':{
          gates.push({item:board('gate',0,2.35,0.46,4.7,12,{kinematic:true}),height:m,x});
          break;
        }
        case 'seesaw':{
          const support=board('pivot',0,-0.57,0.38,0.78,6.9,{fixed:true});
          const bridge=board('bridge',0,-0.145,L-0.16,0.29,7,{density:m,style:'seesaw'});
          e.pin(support,bridge,[x,-0.15,0],[-0.47,0.47]).setContactsEnabled(false);
          break;
        }
        case 'lift':{
          bridges.push({item:board('bridge',0,-1.5,L-0.14,0.5,8,{kinematic:true}),period:m,x});
          break;
        }
        case 'swing':{
          const support=board('bar',0,3.95,0.32,0.34,6.25,{fixed:true});
          const door=board('swing',0,2.1,0.28,3.6,5.8,{mass:m});
          e.pin(support,door,[x,3.87,0],[-1.48,1.48]).setContactsEnabled(false);
          break;
        }
        case 'stack':
          for (let j=0;j<3;j++) for (let side=-1;side<=1;side++) {
            board('package',side*1.12,0.44+j*0.875,0.84,0.86,1.08,{density:m,style:'stack'});
          }
          break;
        case 'buoy':
          for (const z of [m-1.65,m+1.65]) board(water?'buoy':'post',z,water?-0.35:1.05,0.32,2.1,0.32,{fixed:true,style:'red'});
          break;
        case 'wind':
          fans.push({start,end:to,m});
          e.mark('gust',[x,0,0],[L,0,0],{force:m});
          break;
        case 'bell':{
          const bell=board('chime',0,m,0.54,0.54,2,{fixed:true});
          touches.push({id,bell});
          break;
        }
        case 'ring':I.rim(e,x,m,1.35);break;
        case 'sluice':board('gate',0,(4-m)/2,0.6,4+m,14,{fixed:true,style:'sea'});break;
        case 'pier':board('raft',0,0.47,L-0.18,0.54,5.3,{density:m});break;
      }
    }
    const yard=water&&goal!=='unload'?null:e.floor(end,line+12,0,0,10,'pad');
    let finalBell=null;
    if (goal==='chime') finalBell=e.item('chime',[line,spec.bell,0],[0.59,0.59,2.7],{fixed:true,style:'finish'});
    else if (goal==='park'||goal==='unload') e.mark('zone',[line,0.02,0],[4.2,0.04,8]);
    else if (water) e.mark('line',[line,0.05,0],[0.25,0.03,8]);
    else e.mark('finish',[line,0,0],[0.27,2,8]);
    const values=e.all.filter(o=>!o.fixed&&!o.kinematic);
    const holdClock=hold(e,goal==='park'?0.7:0.5,goal==='park'?'稳稳停住':'卸货完成');
    function checkpoint(id,hit,title) {
      if (hit&&!completed.has(id)) {
        completed.add(id);
        e.event('point','第 '+(id+1)+' 段 · '+title,{section:id});
      }
    }
    function air() {
      for (const o of values) {
        const p=centre(o);
        if (p.y>7||p.y<-1) continue;
        const region=fans.find(s=>p.x>=s.start&&p.x<s.end);
        if (!region) continue;
        const impulse=region.m*o.size[0]*o.size[1]*e.dt;
        o.b.applyImpulse({x:0,y:0,z:impulse},true);
      }
    }
    let ready=false;
    return {
      before(){
        for (const {item,period,x} of bridges) {
          const y=-0.25-1.25*Math.cos(e.time*2*Math.PI/period);
          item.b.setNextKinematicTranslation({x,y,z:0});
        }
        if (gated) {
          slide=Math.max(0,Math.min(1,slide+((spec.hold?pressed:latched)?1.38:-1.9)*e.dt));
          for (const {item,height,x} of gates) item.b.setNextKinematicTranslation({x,y:2.35+slide*height,z:0});
        }
        if (fans.length) air();
      },
      check(){
        if (!e.main) return;
        if (gated) {
          pressed=e.touched(switchPad);
          if (pressed) latched=true;
          once('on',latched,'起点开关点亮');
          once('off',spec.hold&&latched&&!pressed,'起点开关熄灭');
        }
        const p=centre(e.main);
        for (const {id,item,title} of obstacles) {
          once('touch'+id,e.touched(item),'第 '+(id+1)+' 段 · 接触'+title);
        }
        for (const {id,bell} of touches) checkpoint(id,e.touched(bell),'黄铃响起');
        for (const s of conditions) if (s.type!=='bell'&&prev.x<s.at&&p.x>=s.at) {
          const q=(s.at-prev.x)/(p.x-prev.x);
          const y=prev.y+(p.y-prev.y)*q,z=prev.z+(p.z-prev.z)*q;
          if (s.type==='ring') checkpoint(s.id,Math.hypot(y-s.value,z)<1.35,'星标穿环');
          else checkpoint(s.id,y<-s.value&&Math.abs(z)<7,'从闸底通过');
          once('miss'+s.id,!completed.has(s.id),'错过第 '+(s.id+1)+' 段','miss');
        }
        prev=p;
        ready=completed.size===conditions.length&&(!gated||(spec.hold?pressed:latched));
        const part=cargo||e.main;
        const {x,y,z}=centre(part);
        const over=range(x,end,line+2.1)&&Math.abs(z)<=4;
        if (van) {
          const position=centre(van.deck);
          once('meet',van.touched(),'第一次碰到邮车');
          aboard=hitch&&van.passenger();
          once('lost',e.won===null&&position.y<-1,'邮车掉下去了','miss');
          if (ready&&(!hitch||aboard)&&position.x>=line&&van.on(yard)&&van.straight()) {
            e.win(hitch?'星标乘车到站':'邮车到站');
          }
        } else if (goal==='reach'||goal==='ship') {
          const valid=goal==='ship'?y>=0.33&&e.touched(part):y>=(water?-0.5:0);
          if (x>=line&&Math.abs(z)<=4&&valid&&ready) e.win(goal==='ship'?'送达货箱':'星标到达');
        } else if (goal==='chime') {
          if (e.touched(finalBell)&&ready) e.win('终铃点亮');
        } else if (goal==='unload') {
          holdClock.test(ready&&over&&e.contact(cargo,yard)&&!e.touched(cargo)&&speed(cargo)<0.6);
        } else {
          const settled=water?range(y,-0.5,1)&&e.fleet().some(o=>o.wet>0.04):y>0&&e.touched(yard,true);
          holdClock.test(ready&&over&&settled&&speed(part)<0.85&&upright(part)>=tilt(30));
        }
      },
      meter(){
        const x=centre(van?.deck||cargo||e.main).x;
        const details=[conditions.length?'必经 '+completed.size+'/'+conditions.length:'',
          hitch?(aboard?'星标已上车':'星标不在车上'):'',
          gated?(spec.hold?pressed:latched)?'压板亮':'压板暗':''].filter(Boolean).join(' · ');
        const m=van?meter('邮车位置',skin(x)+' / '+line+' 格',(x-vanAt)/(line-vanAt),details):
          (goal==='park'||goal==='unload')&&x>=end?
          holdClock.meter('在区内停稳',details||'位置 '+skin(x)+' 格'):
          meter(cargo?'货箱位置':'星标位置',skin(x)+' / '+line+' 格',x/line,details);
        return {...m,down:spec.hold?pressed:latched,lit:[...completed]};
      },
      result:()=>({checked:[...completed],ready,...holdClock.result(),...van&&{vanX:I.round(centre(van.deck).x)}})
    };
  }
  function compile(raw) {
    const spec=normalize(raw),layout=describe(spec);
    const high=Math.max(spec.goal==='chime'?spec.bell:0,
      ...spec.sections.map(s=>s.type==='ring'?s.value+1.35:s.type==='bell'?s.value:0),4.5);
    const margin=layout.hitch?4.8:0,span=layout.line+7.7+margin;
    return {id:'studio',title:spec.name,kit:spec.kit,seconds:spec.seconds,practice:true,custom:true,spec,
      region:layout.water?'sea':layout.guest?'station':'mill',goal:layout.note,
      view:[(layout.line-margin)/2-0.48,layout.water?(high-5)/2:high*0.39,span],
      height:Math.max(layout.water?high+7:high+3.4,span*0.42),variants:['','自制',''],
      tip:'路段从 X = '+layout.start+' 开始。'+(layout.guest?'邮车的铁质车板可以被磁片吸引。':'')+
        '只有黄铃、圆环、水闸和压板是必做机关。其他障碍可以绕开、推走或越过。',
      build:e=>build(e,spec,layout)};
  }
  I.yard={format,modules,goals,postal,tile,newTrack,defaults,parse,normalize,describe,compile};
  if (typeof module!=='undefined') module.exports=I;
})();

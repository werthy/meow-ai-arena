// The islands have their own rules. Never mutate the frozen B01 validator,
// its material table or its course list, even when both games run in Node.
(function () {
  'use strict';
  const node=typeof module!=='undefined';
  const base=node?require('../workshop/assembly.js'):Workshop;
  const stock=node?require('../workshop/materials.js'):base.stock;
  const materials={
    ...base.materials,
    cork:{label:'软木',density:0.24,grip:0.38,friction:0.76},
    rubber:{label:'橡胶',density:1.18,grip:0.82,friction:1.65,rebound:0.70},
    wax:{label:'蜡板',density:0.88,grip:0.56,friction:0.035}
  };
  const tools={
    axle:'轮对',steer:'差速轮',bolt:'栓接',pin:'转轴',spring:'弹簧',strut:'撑杆',rope:'绳索',
    winch:'卷扬',slider:'伸缩轨',release:'脱扣',fan:'风扇',wedge:'斜面',timer:'定时器',switch:'触发器',rhythm:'节拍器',
    sail:'风帆',gas:'气囊',coil:'磁片',shock:'弹簧轨',belt:'传动带'
  };
  const limitLabels={boards:'梁板',wheels:'轮对',fans:'风扇',thrust:'总推力',mass:'总质量',motors:'动力件',
    height:'初始高度',cloth:'帆面积',lift:'气囊浮力',flux:'总磁力档位',energy:'初始弹性势能',belts:'传动带'};
  const materialKeys=Object.keys(materials),toolKeys=Object.keys(tools);
  const fanMass=0.12,eps=1e-6;
  const fail=s=>{throw Error(s)};
  const finite=(n,a,b)=>Number.isFinite(n)&&n>=a&&n<=b;
  const vec=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
  const v3=(a,b,fn)=>a.map((x,i)=>fn(x,b[i]));
  const sub=(a,b)=>v3(a,b,(x,y)=>x-y);
  const length=(a,b)=>Math.hypot(...sub(a,b));
  const shapeOf=p=>p.shape||'box';
  function solid(p,a) {
    if (!vec(p)||!a) return false;
    const [x,y,z]=sub(p,a.at).map((n,i)=>n/a.size[i]);
    if (Math.max(Math.abs(x),Math.abs(y),Math.abs(z))>0.5+eps) return false;
    return shapeOf(a)==='box'||y<=(a.shape==='rise'?x:-x)+eps;
  }
  const volume=p=>p.size[0]*p.size[1]*p.size[2]*(shapeOf(p)==='box'?1:0.5);
  const boardMass=p=>volume(p)*materials[p.material].density;
  const liftOf=p=>volume(p)*0.6;
  // Box sails use the largest face. A sloped sail uses its inclined face.
  function face(p) {
    const [x,y,z]=p.size;
    if (shapeOf(p)!=='box') {
      const length=Math.hypot(x,y),s=p.shape==='rise'?1:-1;
      return {area:length*z,n:[-s*y/length,x/length,0],u:[x,s*y,0],v:[0,0,z],name:'斜面'};
    }
    const i=p.size.indexOf(Math.min(x,y,z));
    const unit=(k,w)=>[0,1,2].map(j=>j===k?w:0);
    const a=(i+1)%3,b=(i+2)%3;
    return {area:p.size[a]*p.size[b],n:unit(i,1),u:unit(a,p.size[a]),v:unit(b,p.size[b]),
      name:['竖帆 · 吃左右风','平帆 · 托住下落','侧帆 · 吃前后风'][i]};
  }
  const linkKinds=['bolt','pin','spring','strut','rope','winch','slider','release','shock'];
  const stored=(l,extension=0)=>l.stiffness*Math.max(0,l.travel-extension)**2/2;
  const ties=['strut','spring','rope','winch'];
  function fields(o,keys) {
    if (!o||typeof o!=='object'||Array.isArray(o)) fail('需要对象格式');
    for (const k of Object.keys(o)) if (!keys.includes(k)) fail('未知字段 '+k.slice(0,40));
  }

  // Project onto the classic shapes for their full overlap, hub, mounting
  // and graph checks, then apply the extra rules for the expansion.
  function inspect(d) {
    fields(d,['name','parts','links','axles','fans']);
    const {parts,links,axles,fans=[]}=d;
    if (!Array.isArray(parts)||!Array.isArray(links)||!Array.isArray(axles)||!Array.isArray(fans)||
        parts.length>24||links.length>42||axles.length>6||fans.length>6) fail('上限为 24 块梁、42 个接头、6 对轮、6 台风扇');
    const byId=new Map(),used=new Set(),stock=new Set();
    let motors=0,thrust=0,cloth=0,lift=0,flux=0,energy=0,belts=0;
    function trigger(c) {
      if (c===undefined) return;
      fields(c,['type','sensor','delay','duration','pattern','beat']);
      if (!['start','touch','water','loose'].includes(c.type)||!finite(c.delay,0,12)||!finite(c.duration,0,12)) {
        fail('触发条件不正确，延时和运行时长须在 0 至 12 秒');
      }
      if (c.type!=='start') {
        used.add('switch');
        if (!byId.has(c.sensor)) fail('触发器需指定一块梁');
      } else if (c.sensor!==undefined) fail('启动定时器无需感应梁');
      if (c.type==='start'||c.delay||c.duration) used.add('timer');
      if (c.pattern!==undefined||c.beat!==undefined) {
        if (!['turn','cycle','pulse'].includes(c.pattern)||!finite(c.beat,0.2,12)) {
          fail('节拍器需指定换向、往复或间歇，每拍 0.2 至 12 秒');
        }
        used.add('rhythm');
      }
    }

    const projection=parts.map(a=>{
      fields(a,['id','at','size','material','shape','rig','coil']);
      if (typeof a.material!=='string'||!Object.hasOwn(materials,a.material)) fail('请选择工坊提供的材料');
      if (a.shape!==undefined&&!['box','rise','fall'].includes(a.shape)) fail('梁形只能是方梁、右高坡或左高坡');
      if (shapeOf(a)!=='box') used.add('wedge');
      if (a.rig!==undefined) {
        if (!['sail','gas'].includes(a.rig)) fail('梁板附件只支持风帆或气囊');
        if (a.rig==='gas'&&shapeOf(a)!=='box') fail('气囊需要方梁');
        used.add(a.rig);
      }
      stock.add(a.material);
      byId.set(a.id,a);
      return {id:a.id,at:a.at,size:a.size,material:'pine'};
    });
    const ax=axles.map(a=>{
      fields(a,['on','at','radius','speed','far','control']);
      used.add('axle');
      if (a.far!==undefined) {
        if (!finite(a.far,-24,24)) fail('远轮转速超出范围');
        used.add('steer');
      }
      if (a.speed||a.far) motors++;
      trigger(a.control);
      const {on,at,radius,speed}=a;
      return {on,at,radius,speed};
    });
    const joints=links.map(l=>{
      if (!l||!linkKinds.includes(l.kind)) fail('接头类型不支持');
      const {a,b,kind,p,q,speed,limits}=l;
      used.add(kind);
      const extra={
        bolt:[],release:['control'],pin:['speed','limits','control','belt'],
        slider:['speed','travel','control'],shock:['travel','stiffness','damping'],spring:['q'],strut:['q'],
        rope:['q','slack'],winch:['q','slack','speed','travel','control']
      };
      fields(l,['a','b','kind','p',...extra[kind]]);
      trigger(l.control);
      if (kind==='release'&&(!l.control||l.control.duration!==0||l.control.pattern)) {
        fail('脱扣要设置一次性触发，时长填 0，不用节拍器');
      }
      if (kind==='slider'&&(!finite(speed,0,6)||!finite(l.travel,0.05,4))) fail('伸缩轨行程 0.05 至 4 格，速度 0 至 6');
      if (kind==='shock') {
        if (!finite(l.travel,0.05,3)||!finite(l.stiffness,1,180)||!finite(l.damping,0,40)) {
          fail('弹簧轨行程 0.05 至 3 格，刚度 1 至 180，阻尼 0 至 40');
        }
        energy+=stored(l);
      }
      if (kind==='rope'||kind==='winch') {
        if (!finite(l.slack,0,4)||!vec(p)||!vec(q)) fail('绳子两端需要挂点，余量 0 至 4 格');
        if (kind==='winch'&&(!finite(speed,0.05,6)||!finite(l.travel,0.05,length(p,q)+l.slack-0.08))) {
          fail('卷扬速度 0.05 至 6，收绳后至少留 0.08 格');
        }
      }
      if (speed) motors++;
      if (kind==='pin') return {a,b,p,kind,speed,limits};
      return ties.includes(kind)?{a,b,p,q,kind:'strut'}:{a,b,p,kind:'bolt'};
    });
    base.validate({name:d.name,parts:projection,links:joints,axles:ax});
    for (const a of parts) {
      if (a.coil!==undefined) {
        fields(a.coil,['pole','control']);
        const {pole,control}=a.coil;
        if (!finite(pole,-24,24)||Math.abs(pole)<0.1) fail('磁片档位绝对值为 0.1 至 24');
        trigger(control);
        used.add('coil');motors++;
        flux+=Math.abs(pole);
      }
      if (a.rig==='sail') cloth+=face(a).area;
      if (a.rig==='gas') lift+=liftOf(a);
    }
    for (const l of links) {
      if (!solid(l.p,byId.get(l.a))||!solid(l.q||l.p,byId.get(l.b))) fail('连接点不能落在斜面的空缺处');
      if (l.belt!==undefined) {
        fields(l.belt,['from','ratio','torque']);
        const {from,ratio,torque}=l.belt;
        if (l.speed!==0||l.control) fail('传动带的从动轴不能再装电机或开关');
        if (!finite(ratio,-4,4)||Math.abs(ratio)<0.25||!finite(torque,0.05,32)) {
          fail('传动比绝对值为 0.25 至 4，扭矩上限为 0.05 至 32');
        }
        const source=links.find(o=>o.kind==='pin'&&o.a===l.a&&o.b===from);
        if (!source||source===l) fail('传动带需要同一底座上的另一个转轴');
        if (Math.hypot(source.p[0]-l.p[0],source.p[1]-l.p[1])<0.25-eps) fail('传动带两轴侧视间距至少 0.25 格');
        used.add('belt');belts++;
      }
    }
    for (const a of axles) {
      const p=byId.get(a.on);
      if (!solid([...a.at,p.at[2]],p)) fail('轮轴必须落在实体上');
    }
    for (const f of fans) {
      fields(f,['on','p','power','angle','yaw','control']);
      const a=byId.get(f.on);
      if (!solid(f.p,a)||!finite(f.power,0,32)||!finite(f.angle,-180,180)||
          (f.yaw!==undefined&&!finite(f.yaw,-180,180))) fail('风扇安装在梁上，推力 0 至 32，角度 ±180°');
      trigger(f.control);
      used.add('fan');
      if (f.power) motors++;
      thrust+=f.power;
    }
    const mass=parts.reduce((n,p)=>n+boardMass(p),0)+
      axles.reduce((n,a)=>n+2*base.wheelMass(a.radius),0)+fans.length*fanMass;
    const height=Math.max(...parts.map(p=>p.at[1]+p.size[1]/2),...axles.map(a=>a.at[1]+a.radius));
    return {used:[...used],stock:[...stock],boards:parts.length,wheels:axles.length,
      fans:fans.length,mass,motors,thrust,height,cloth,lift,flux,energy,belts};
  }

  function kit({allow=toolKeys,materials:stock=materialKeys,limits={}}={}) {
    for (const [a,dict] of [[allow,tools],[stock,materials]]) {
      if (!Array.isArray(a)||a.some(k=>typeof k!=='string'||!Object.hasOwn(dict,k))) fail('零件清单包含未知条目');
    }
    if (!stock.length) fail('请保留至少一种材料');
    fields(limits,Object.keys(limitLabels));
    for (const v of Object.values(limits)) if (!finite(v,0,2000)) fail('配额须介于 0 和 2000 之间');
    return {allow:[...new Set(allow)],materials:[...new Set(stock)],limits:{...limits}};
  }
  function violations(info,rule) {
    const result=[];
    const {allow,materials:stock,limits}=kit(rule);
    for (const k of info.stock) if (!stock.includes(k)) result.push('本关没有'+materials[k].label);
    for (const k of info.used) if (!allow.includes(k)) result.push('本关没有'+tools[k]);
    for (const [k,v] of Object.entries(limits)) {
      if (info[k]>v+eps) result.push(limitLabels[k]+' '+Number(info[k].toFixed(3))+' 超过 '+v);
    }
    return result;
  }
  function validate(d,rule) {
    const info=inspect(d);
    if (rule) {
      const errors=violations(info,rule);
      if (errors.length) fail(errors.join('，'));
    }
    return info.mass;
  }
  function parse(raw,rule) {
    if (typeof raw!=='string'||raw.length>32000) fail('图纸上限为 32000 字');
    const d=JSON.parse(raw);
    validate(d,rule);
    return d;
  }
  const api={...base,classic:base,stock,materials,tools,toolKeys,materialKeys,limitLabels,
    fanMass,solid,volume,boardMass,liftOf,face,sub,length,shapeOf,linkKinds,ties,stored,inspect,kit,violations,validate,parse};
  if (node) module.exports=api;
  else globalThis.Workshop=api;
})();

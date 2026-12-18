(function () {
  'use strict';
  const W=typeof module !== 'undefined'?require('./joints.js'):Workshop;
  const fail=s=>{throw Error(s)};
  const eps=1e-6;
  const inRange=(x,min,max)=>Number.isFinite(x)&&x>=min-eps&&x<=max+eps;
  const vec=(v,n=3)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
  const inside=(p,a)=>vec(p)&&p.every((x,i)=>Math.abs(x-a.at[i])<=a.size[i]/2+eps);
  const volume=a=>a.size[0]*a.size[1]*a.size[2];
  function fields(o,keys) {
    if (!o||typeof o!=='object'||Array.isArray(o)) fail('图纸字段应为对象');
    for (const k of Object.keys(o)) if (!keys.includes(k)) fail('不认识的字段 '+k);
  }
  function identify(name) {
    return typeof name==='string' && name.length<=18 && name.trim().length>0;
  }
  function seam(a,b) {
    const p=[],lengths=[];
    for (let i=0;i<3;i++) {
      const lo=Math.max(a.at[i]-a.size[i]/2,b.at[i]-b.size[i]/2);
      const hi=Math.min(a.at[i]+a.size[i]/2,b.at[i]+b.size[i]/2);
      p.push((lo+hi)/2);
      lengths.push(hi-lo);
    }
    return {p,touch:Math.min(...lengths)>=-eps&&lengths.filter(x=>x>eps).length===2,
      overlap:Math.min(...lengths)>eps};
  }
  const wheelWidth=0.23;
  function hubs(a,axle) {
    const [x,y]=axle.at;
    const spread=a.size[2]/2+wheelWidth/2+0.045;
    return [-1,1].map(s=>[x,y,a.at[2]+s*spread]);
  }
  const wheelMass=r=>Math.PI*r*r*wheelWidth*0.94;
  function validate(d) {
    fields(d,['name','parts','axles','links']);
    const {name,parts,axles,links}=d;
    if (!identify(name)) fail('给作品起个名字，最多 18 字');
    if (!Array.isArray(parts)||!parts.length||parts.length>24) fail('需要 1 到 24 块梁板');
    if (!Array.isArray(axles)||axles.length>6) fail('最多 6 对轮');
    if (!Array.isArray(links)||links.length>42) fail('最多 42 个连接');
    const byId=new Map(),graph=new Map();
    let mass=0;
    for (const a of parts) {
      fields(a,['id','at','size','material']);
      if (!identify(a.id)||byId.has(a.id)) fail('零件名需非空、唯一且不超过 18 字');
      if (!vec(a.at)||!vec(a.size)||!a.size.every(v=>v>=0.14)||
          typeof a.material!=='string'||!Object.hasOwn(W.materials,a.material)) fail(a.id+' 的坐标、尺寸或材质不合法');
      if (!a.at.every((x,i)=>x-a.size[i]/2>=[-4,0,-1.75][i]-eps&&
          x+a.size[i]/2<=[2.8,5.5,1.75][i]+eps)) fail(a.id+' 超出装配区或陷入了地面');
      for (const b of byId.values()) if (seam(a,b).overlap) fail(a.id+' 和 '+b.id+' 重叠');
      byId.set(a.id,a);
      graph.set(a.id,[]);
      mass+=volume(a)*W.materials[a.material].density;
    }
    const wheels=[];
    for (const axle of axles) {
      fields(axle,['on','at','radius','speed']);
      const a=byId.get(axle.on);
      const r=axle.radius;
      if (!a||!vec(axle.at,2)||!inside([...axle.at,a.at[2]],a)||
          !inRange(r,0.22,1.25)||!inRange(axle.speed,-24,24)) fail('检查轮轴的支座、轮径与档位');
      const [x,y]=axle.at;
      if (x+r>2.8+eps||x-r< -4-eps||y-r< -eps||y+r>5.5+eps) fail('轮子越过装配区');
      for (const [,,z] of hubs(a,axle)) {
        if (Math.abs(z)+wheelWidth/2>1.9+eps) fail('轮距太大');
        for (const b of parts) {
          if (Math.abs(b.at[2]-z)>=(b.size[2]+wheelWidth)/2-eps) continue;
          const dx=Math.max(0,Math.abs(x-b.at[0])-b.size[0]/2);
          const dy=Math.max(0,Math.abs(y-b.at[1])-b.size[1]/2);
          if (Math.hypot(dx,dy)<r-eps) fail('轮子和 '+b.id+' 重叠');
        }
        for (const c of wheels) if (Math.abs(c.z-z)<wheelWidth-eps&&
            Math.hypot(x-c.x,y-c.y)<r+c.r-eps) fail('轮子挤在一起了');
        wheels.push({x,y,z,r});
        mass+=wheelMass(r);
      }
    }
    const pairs=new Set();
    for (const l of links) {
      const pin=l.kind==='pin', bolt=l.kind==='bolt';
      const tie=l.kind==='strut'||l.kind==='spring';
      if (!pin&&!bolt&&!tie) fail('不支持的接法');
      fields(l,['a','b','p','kind',...(pin?['speed','limits']:tie?['q']:[])]);
      const a=byId.get(l.a),b=byId.get(l.b);
      if (!a||!b||a===b) fail('每个连接要指向两块不同的梁板');
      const key=JSON.stringify([l.a,l.b].sort());
      if (!inside(l.p,a)||!inside(tie?l.q:l.p,b)) fail(l.a+' 和 '+l.b+' 的连接点不在梁板上');
      if (!tie) {
        if (pairs.has(key)) fail('相同两块板只能装一个主接头');
        if (!seam(a,b).touch) fail(l.a+' 和 '+l.b+' 必须有接触面才能装接头');
        pairs.add(key);
      } else if (Math.hypot(...l.p.map((x,i)=>l.q[i]-x))<0.15) fail('斜撑或弹簧太短');
      if (pin&&(!inRange(l.speed,-6,6)||(l.limits!==null&&(!vec(l.limits,2)||
          !inRange(l.limits[0],-3.12,0)||!inRange(l.limits[1],0,3.12)||l.limits[0]>=l.limits[1])))) {
        fail('转轴角度或转速无效');
      }
      graph.get(l.a).push(l.b);
      graph.get(l.b).push(l.a);
    }
    const reached=new Set([parts[0].id]);
    for (const id of reached) for (const j of graph.get(id)) reached.add(j);
    if (reached.size<parts.length) fail('未接到主梁的零件有 '+parts.filter(a=>!reached.has(a.id)).map(a=>a.id).join('、'));
    return mass;
  }
  function parse(source) {
    if (typeof source!=='string'||source.length>32000) fail('图纸应为 32000 字以内的 JSON');
    const d=JSON.parse(source);
    validate(d);
    return d;
  }
  Object.assign(W,{seam,validate,parse,wheelMass,wheelWidth,hubs});
  if (typeof module !== 'undefined') module.exports=W;
})();

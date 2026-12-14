// Paste assemblies as ordinary editable parts. There is no prefab or group
// in the simulation. Both inputs stay immutable, even for a rejected join.
(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./desk.js'):Workshop;
  const {clone,unique,attach}=I.desk;
  const round=x=>Math.round(x*1e9)/1e9;
  const faces=[[2,'上面'],[-2,'下面'],[1,'右端'],[-1,'左端'],[3,'近侧'],[-3,'远侧']];
  const axes=face=>[0,1,2].filter(k=>k!==Math.abs(face)-1);
  const controls=d=>[...d.links,...d.axles,...(d.fans||[]),...d.parts.map(p=>p.coil).filter(Boolean)];
  const mount=(d,root=0)=>Number.isInteger(root)?d.parts[root]:d.parts.find(p=>p.id===root);

  function clip(source,root=0,picks=null) {
    I.validate(source);
    const d=clone(source);
    const stem=mount(d,root);
    if (!stem) throw Error('请选择要接到原图上的梁');
    const ids=new Set(picks??d.parts.map(p=>p.id));
    if (!ids.has(stem.id)) throw Error('请保留要接到原图上的梁');
    d.parts=d.parts.filter(p=>ids.has(p.id));
    d.links=d.links.filter(l=>ids.has(l.a)&&ids.has(l.b));
    d.fans=(d.fans||[]).filter(f=>ids.has(f.on));
    d.axles=d.axles.filter(a=>ids.has(a.on));
    for (const o of controls(d)) {
      if (o.control?.sensor&&!ids.has(o.control.sensor)) throw Error('还要选中感应梁「'+o.control.sensor+'」');
      if (o.belt&&!ids.has(o.belt.from)) throw Error('还要选中传动带的来源「'+o.belt.from+'」');
    }
    I.desk.star(d,d.parts.indexOf(stem));
    I.validate(d);
    return d;
  }

  // Reflect the geometry, the direction of actuators and the limits on pins.
  // Wheel pairs are represented by a single axle, even when mirrored.
  function transform(d,origin,target,sx,sz) {
    const signs=[sx,1,sz];
    const move=v=>v.map((x,k)=>round(target[k]+(x-origin[k])*signs[k]));
    for (const p of d.parts) {
      p.at=move(p.at);
      if (sx<0&&I.shapeOf(p)!=='box') p.shape=p.shape==='rise'?'fall':'rise';
    }
    for (const l of d.links) {
      l.p=move(l.p);
      if (l.q) l.q=move(l.q);
      if (l.kind==='pin'&&sx<0) {
        l.speed=-l.speed;
        if (l.limits) l.limits=[-l.limits[1],-l.limits[0]];
      }
    }
    for (const f of d.fans||[]) {
      f.p=move(f.p);
      f.angle*=sx;
      if (f.yaw!==undefined) f.yaw*=sx*sz;
    }
    for (const a of d.axles) {
      a.at=move(a.at);
      a.speed*=sx;
      if (a.far!==undefined) {
        a.far*=sx;
        if (sz<0) [a.speed,a.far]=[a.far,a.speed];
      }
    }
  }
  const bottom=d=>Math.min(...d.parts.map(p=>p.at[1]-p.size[1]/2),...d.axles.map(a=>a.at[1]-a.radius));
  function settle(d) {
    const h=round(0.01-bottom(d));
    if (!h) return 0;
    const translate=v=>v.map((n,k)=>k===1?round(n+h):n);
    for (const o of [...d.parts,...d.axles]) o.at=translate(o.at);
    for (const o of [...d.links,...(d.fans||[])]) {
      o.p=translate(o.p);
      if (o.q) o.q=translate(o.q);
    }
    return h;
  }
  function combine(host,source,{anchor=0,root=0,face=2,kind='bolt',offset=[0,0],picks=null,
    flipX=false,flipZ=false,lift=true,rule=I.kit()}={}) {
    rule=I.kit(rule);
    I.validate(host);
    const d=clone(host),a=mount(d,anchor);
    if (!a||!faces.some(([v])=>face===v)) throw Error('请选择接收梁和安装面');
    if (!Array.isArray(offset)||offset.length!==2||!offset.every(v=>Number.isFinite(v)&&Math.abs(v)<=7)) {
      throw Error('沿面偏移最多 7 格');
    }
    const extra=clip(source,root,picks),stem=extra.parts[0];
    const axis=Math.abs(face)-1,at=a.at.slice();
    at[axis]+=Math.sign(face)*(a.size[axis]+stem.size[axis])/2;
    axes(face).forEach((k,i)=>{at[k]+=offset[i]});
    transform(extra,stem.at,at,flipX?-1:1,flipZ?-1:1);
    const index=d.parts.length,names=new Map();
    for (const p of extra.parts) {
      const id=I.assembly.block(d,p.id)?unique(d,p.id):p.id;
      names.set(p.id,id);
      p.id=id;
      d.parts.push(p);
    }
    for (const o of controls(extra)) {
      for (const key of ['a','b','on']) if (o[key]!==undefined) o[key]=names.get(o[key]);
      if (o.control?.sensor) o.control.sensor=names.get(o.control.sensor);
      if (o.belt) o.belt.from=names.get(o.belt.from);
    }
    d.links.push(attach(a,stem,kind,rule),...extra.links);
    d.axles.push(...extra.axles);
    (d.fans??=[]).push(...extra.fans);
    const raised=lift&&bottom(d)<-1e-6?settle(d):0;
    const info=I.inspect(d);
    return {d,index,raised,info,warnings:I.violations(info,rule),names};
  }
  I.combine={clip,combine,axes,faces,bottom,settle};
  if (typeof module!=='undefined') module.exports=I;
})();

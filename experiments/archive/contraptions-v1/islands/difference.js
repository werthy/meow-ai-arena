// Only compare saved observations. No trial earns a stamp from this panel.
(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./kit.js'):Workshop;
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const scene=(a,b)=>a.id===b.id&&a.level===b.level&&
    (a.id!=='studio'||same(a.track,b.track));
  const different=(a,b)=>a.off!==b.off||a.safe!==b.safe||!same(a.d,b.d);
  // Compare other machines on this exact terrain. Retain the current switches
  // when bringing a drawing from a different site. The shelf is read-only.
  function candidates(source,shelf=[]) {
    const items=[],id=source.id,custom=id==='studio';
    const reference=custom?(source.track.goal==='hitch'?'ride':null):id;
    if (reference) for (const [index,p] of I.presets[reference].entries()) {
      const level=custom?0:source.level;
      const d=I.example(reference,level,index),n=p.solutions[level+1];
      const i=custom?(I.presets.studio||I.yard.catalog()).findIndex(s=>s.from===reference&&s.index===index):index;
      if (i<0||same(d,source.d)) continue;
      items.push({label:(custom?'搭车图纸':'参考做法')+' · '+p.title,
        row:{...source,index:i,n,custom:false,d},reference:true});
    }
    for (const [i,item] of shelf.entries()) {
      try {
        I.validate(item.d);
        if (!same(item.d,source.d)) items.push({label:'图纸柜 '+(i+1)+' · '+item.d.name,
          row:{...source,custom:true,d:structuredClone(item.d)}});
      } catch {}
    }
    return items;
  }
  function data(a,b) {
    if (a.course!==b.course||a.level!==b.level||!same(a.track,b.track)||a.fps!==b.fps||a.ticks!==b.ticks) {
      throw Error('需在同一张地图、同一档条件下对照');
    }
    const objects=[{name:'星标',a:0,b:0}];
    const cargo=r=>r.shapes.find(o=>o.style!=='stack'&&['orb','package','glass'].includes(o.kind));
    const van=r=>r.shapes.find(o=>o.kind==='courier');
    if (van(a)&&van(b)) objects.push({name:'邮车',a:van(a).id,b:van(b).id});
    for (const sign of [1,-1]) {
      const car=r=>r.shapes.find(o=>o.kind==='cart'&&o.pole*sign>0);
      if (car(a)&&car(b)) objects.push({name:sign===1?'红车':'蓝车',a:car(a).id,b:car(b).id});
    }
    if (cargo(a)&&cargo(b)) objects.push({name:cargo(a).kind==='orb'?'金球':'货箱',a:cargo(a).id,b:cargo(b).id});
    a.design.parts.forEach((p,i)=>{
      const j=b.design.parts.findIndex(q=>q.id===p.id);
      if (j>=0&&(i||j)) objects.push({name:p.id,a:i,b:j});
    });
    const pos=(r,i,t,k=0)=>r.frames[r.stride*t+i*7+k];
    const tracks=[],delta=(o,t)=>Math.hypot(...[0,1,2].map(k=>pos(a,o.a,t,k)-pos(b,o.b,t,k)));
    let split=null;
    for (let t=0;t<=a.ticks&&!split;t++) {
      for (const o of objects) {
        if (delta(o,t)>=0.1) {split={tick:t,name:o.name,owner:o};break}
      }
    }
    const add=(name,unit,left,right,kind,owner,joints)=>tracks.push({name,unit,left,right,kind,owner,joints});
    for (const o of objects) {
      for (const [k,dim] of ['X 位置','Y 高度','Z 侧移'].entries()) {
        add(o.name+' · '+dim,' 格',t=>pos(a,o.a,t,k),t=>pos(b,o.b,t,k),'position',o);
      }
    }
    if (a.course==='range') {
      for (const [k,name,unit,m] of [['angle','倾斜角','°',1],['speed','速度',' 格/秒',1],['wet','浸水','%',100]]) {
        if (k==='wet'&&!a.water&&!b.water) continue;
        add('星标 · '+name,unit,t=>a.meters[t][k]*m,t=>b.meters[t][k]*m,'range');
      }
    }
    if (a.course==='brake'||a.course==='pillow') {
      add((a.course==='brake'?'邮车':'玻璃箱')+' · 冲击峰值','',t=>a.meters[t].shock,t=>b.meters[t].shock,'shock');
    }
    const load=(r,i)=>t=>{
      const v=r.loads[t*r.design.links.length+i];
      return v<0?null:v*100;
    };
    const name=l=>JSON.stringify([l.kind,l.a,l.b]);
    // Exact anchor matches survive reordering. Reserve them first so a moved
    // eye cannot steal a stationary neighbour. Pair any remaining parallel
    // connections by drawing order when their coordinates differ on both sides.
    const matches=new Map(),taken=new Set();
    for (const exact of [true,false]) for (const [i,l] of a.design.links.entries()) {
      if (matches.has(i)) continue;
      const j=b.design.links.findIndex((q,k)=>!taken.has(k)&&name(l)===name(q)&&
        (!exact||same(l.p,q.p)&&same(l.q,q.q)));
      if (j>=0) {matches.set(i,j);taken.add(j)}
    }
    for (const [i,l] of a.design.links.entries()) {
      const j=matches.get(i);
      if (j===undefined) continue;
      if (l.kind==='pin'||l.kind==='slider') {
        if (l.belt&&l.belt.from===b.design.links[j].belt?.from) {
          const read=(r,id,channel)=>t=>r.transfers[(t*r.belts.length+r.belts.indexOf(id))*4+channel];
          for (const [k,title] of ['黄轮转速','蓝轮转速','传递扭矩','正在打滑'].entries()) {
            add('带 '+(i+1)+' · '+title,k<2?' rad/s':'',read(a,i,k),read(b,j,k),'belt',null,[i,j]);
          }
        }
        continue;
      }
      if (l.kind==='shock') {
        const amount=(r,k)=>t=>Math.max(0,r.design.links[k].travel-r.lengths[t*r.design.links.length+k]);
        add('弹簧轨 '+(i+1)+' · 压缩量',' 格',amount(a,i),amount(b,j),'compression',null,[i,j]);
        const energy=(r,k)=>t=>I.stored(r.design.links[k],r.lengths[t*r.design.links.length+k]);
        add('弹簧轨 '+(i+1)+' · 剩余势能','',energy(a,i),energy(b,j),'energy');
      } else add('接头 '+(i+1)+' · '+l.a+' / '+l.b,'%',load(a,i),load(b,j),'load',null,[i,j]);
    }
    const count=(r,t)=>r.result.breaks.reduce((n,s)=>n+(s!==null&&s<=t*r.rate/r.fps?1:0),0);
    const force=(r,i,k)=>t=>r.fields[(t*r.poles.length+i)*4+k];
    for (const o of objects) {
      const i=a.poles.indexOf(o.a),j=b.poles.indexOf(o.b);
      if (i<0||j<0) continue;
      for (const [k,key] of ['磁极档位','磁力 X','磁力 Y','磁力 Z'].entries()) {
        add(o.name+' · '+key,'',force(a,i,k),force(b,j,k),'field');
      }
    }
    add('断开或脱扣',' 处',t=>count(a,t),t=>count(b,t),'count');
    function extrema(series,end=a.ticks) {
      let min=0,max=series.kind==='load'?100:series.kind==='shock'?2.4:1;
      for (let t=0;t<=end;t++) {
        for (const value of [series.left(t),series.right(t)]) if (value!==null) {
          min=Math.min(min,value);max=Math.max(max,value);
        }
      }
      return {min,max};
    }
    function strongest(owner) {
      if (!split) return tracks.find(t=>t.kind==='load')||tracks[0];
      return tracks.filter(t=>t.owner&&(!owner||t.owner===owner)).map(t=>{
        let diff=0;
        for (let i=0;i<=a.ticks;i++) diff=Math.max(diff,Math.abs(t.left(i)-t.right(i)));
        return {t,diff};
      }).sort((x,y)=>y.diff-x.diff)[0].t;
    }
    return {tracks,split,best:strongest(),early:strongest(split?.owner),extrema};
  }
  I.dual={data,scene,different,candidates};
  if (typeof module!=='undefined') module.exports=I;
})();

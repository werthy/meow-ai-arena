'use strict';
const I=require('../lab.cjs');
const {course}=require('./courses.cjs');
const fleet=require('./fleet.cjs');

// Observations do not set forces, change contacts or feed back into the judge.
// Register a private copy in this node process only. Check against I.run before
// using observations in the spectator edition, which always calls I.run directly.
async function observe(d,track,options={}){
  const site=I.yard.compile(track);
  const intervals=[],labels=[];
  let open=new Map();
  const special={...site,build(e){
    const judge=site.build(e),check=judge.check;
    for(const o of e.all){
      const name=o.own?o.part?.id||'车轮'+o.id:
        o.kind==='package'?(o.style==='stack'?'纸箱'+o.id:'货物'):
        o.kind==='wheel'?'邮车轮'+o.id:o.kind+o.id;
      labels.push(name);
    }
    const pairs=[];
    for(const a of e.all) for(const b of e.all){
      if(b.id<=a.id||a.fixed&&b.fixed||a.own&&b.own) continue;
      if(a.kind==='wheel'&&a.style==='guest'&&b.kind==='wheel'&&b.style==='guest')continue;
      if(a.style==='stack'&&b.style==='stack')continue;
      if(a.kind==='land'&&b.fixed||b.kind==='land'&&a.fixed)continue;
      pairs.push([a,b]);
    }
    judge.check=()=>{
      check();
      if(e.won!==null&&e.index>e.won)return;
      const now=new Map();
      for(const [a,b] of pairs){
        if(!e.contact(a,b))continue;
        const loose=a.own&&!e.connectedTo(a)||b.own&&!e.connectedTo(b);
        const key=2*(a.id*e.all.length+b.id)+Number(loose);
        let row=open.get(key);
        if(!row){
          row={a:a.id,b:b.id,loose,first:e.index,last:e.index};
          intervals.push(row);
        }
        row.last=e.index;
        now.set(key,row);
      }
      open=now;
    };
    return judge;
  }};
  const key='observation';
  if(Object.hasOwn(I.sites,key))throw Error('Overlapping observations');
  I.sites[key]=special;
  try{
    const r=await I.run(structuredClone(d),key,options);
    return {r,intervals,labels};
  }finally{delete I.sites[key]}
}
function controls(d,track){
  const list=[];
  for(const [i,s] of track.sections.entries()){
    if(['bell','ring','sluice','gate'].includes(s.type)) continue;
    const t=structuredClone(track);
    t.sections[i]=I.yard.tile('path',s.length);
    list.push({id:'clear'+(i+1),label:'撤掉'+I.yard.modules[s.type].title,d,track:t,options:{}});
  }
  if (d.links.some(l=>!['pin','slider'].includes(l.kind))) {
    list.push({id:'safe',label:'打开防断',d,track,options:{unbreakable:true}});
  }
  if(I.inspect(d).motors)list.push({id:'off',label:'关闭动力',d,track,options:{powered:false}});
  return list;
}
const entry=(task,id)=>({d:fleet.get(id).d,
  track:task.startsWith('C')?require('./shuffle.cjs').course(task):course(task)});
module.exports={observe,controls,entry};

// Watch contacts after the official judge samples each step. Scores use the frozen rules.
(function(){
  'use strict';
  const node=typeof module!=='undefined',B=node?require('../../challenges/mill/submission.js'):Bay;
  const J=node?require('./judge.js'):B.contracts;
  const S=node?require('../../challenges/precision/square.js'):B.precision;
  const U=node?require('../../challenges/unload/dock.js'):B.unload;
  async function replay(task,proposal,site={}){
    const {entry,bill}=J.parse(task,proposal);
    const base=task==='precision'?S.mission(site):U.mission(entry.logs,site);
    const first=new Map(),markers=[];
    const mission={...base,build(e,context){
      const judge=base.build(e,context);
      const mill=e.all.filter(o=>['storey','ramp','millhouse','sails'].includes(o.kind));
      const crates=e.all.filter(o=>o.kind==='cargo');
      const logs=e.all.filter(o=>o.kind==='log');
      const owner=o=>o.part?.id??(o.own?'轮子':o.kind);
      let clear=0,peak=0;
      const free=[0,0,0];
      function mark(key,data,step=e.index){
        if(!first.has(key)){
          first.set(key,step);
          markers.push({step,key,...data});
        }
      }
      return {...judge,meter:()=>({...judge.meter(),clear,peak}),check(){
        if(e.won!==null)return;
        judge.check();
        if(task==='precision'){
          if(!first.has('impact'))for(const m of mill)e.contacts(m,o=>{
            if(!o.own)return false;
            mark('impact',{part:owner(o),target:m.kind,attached:e.connectedTo(o)});
            return true;
          });
          for(const c of crates){
            const key='crate'+c.style;
            if(!first.has(key))e.contacts(c,o=>{
              if(o.fixed)return false;
              mark(key,{part:owner(o),own:o.own});return true;
            });
          }
        }else{
          const flags=judge.meter();
          clear=0;
          logs.forEach((log,i)=>{
            const p=log.b.translation();
            if(p.x>=79)mark('pass'+i,{height:+p.y.toFixed(3)});
            if(p.x>=79&&!first.has('land'+i)&&e.contacts(log,o=>o.kind==='pier'))mark('land'+i,{x:+p.x.toFixed(3)});
            const speed=v=>Math.hypot(v.x,v.y,v.z);
            const parked=(flags.mask&(1<<i))&&speed(log.b.linvel())<=.75&&speed(log.b.angvel())<=1.5;
            free[i]=parked&&!e.touched(log)?free[i]+1:0;
            if(free[i]>=e.rate)clear++;
          });
          if(clear>peak){peak=clear;mark('off'+clear,{clear})}
          if(flags.deliveryStep===e.index)mark('load'+flags.delivered,{onVehicle:logs.map(o=>e.touched(o))});
          const sill=e.all.find(o=>o.kind==='rail');
          if(!first.has('sill'))e.contacts(sill,o=>{
            if(!o.own)return false;
            mark('sill',{part:owner(o)});return true;
          });
        }
      }};
    }};
    const r=await B.attempt({...entry,from:'quay',heading:J.tasks[task].heading},{mission});
    const score=J.score(task,r.result,bill.cents);
    return {...r,score,task,entry,bill,markers};
  }
  if(node)module.exports={replay};
  else B.watchBids={replay};
})();

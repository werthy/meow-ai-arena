(function(){
  'use strict';
  const node=typeof module!=='undefined',B=node?require('../../challenges/mill/submission.js'):Bay;
  const I=node?B.I:Workshop,P=node?require('../../core/prices.js'):I.prices;
  const timber=node?require('../../challenges/timber/cargo.js'):B.timber;
  const dock=node?require('../../challenges/unload/dock.js'):B.unload;
  const square=node?require('../../challenges/precision/square.js'):B.precision;
  const limit=10000;
  const tasks={unload:{name:'港口卸货',heading:0},precision:{name:'定点拆迁',heading:180}};
  function parse(task,proposal){
    if(!Object.hasOwn(tasks,task))throw Error('未知合同');
    const keys=['plan','design','route','script',...(task==='unload'?['logs']:[])];
    if(!proposal||typeof proposal!=='object'||Array.isArray(proposal)||Object.keys(proposal).some(k=>!keys.includes(k)))
      throw Error('只接受 '+keys.join('、'));
    if(new TextEncoder().encode(JSON.stringify(proposal)).length>120000)throw Error('单稿超过 120000 字节');
    const plan=typeof proposal.plan==='string'?[...proposal.plan.trim()].slice(0,120).join(''):'';
    const data=B.validateEntry({...proposal,from:'quay',heading:tasks[task].heading});
    const bill=P.check(data.design,limit);
    if(task==='unload'){
      timber.validate(proposal.logs,data.design,I);
      if(proposal.logs.some(p=>p[1]<0.8))throw Error('装车时原木中心至少高 0.8 米');
    }
    const entry={plan,design:data.design,route:data.route,script:data.script};
    if(task==='unload')entry.logs=proposal.logs;
    return {entry,bill};
  }
  function score(task,result,cents){
    const points=task==='unload'?result.delivered+Number(result.ok):result.ok?1+result.standing:0;
    const step=result.step??(task==='unload'?result.deliveryStep:null);
    return {points,cents,step};
  }
  function compare(a,b){
    return b.points-a.points||(a.points?a.cents-b.cents||a.step-b.step:0);
  }
  async function run(task,proposal,site={}){
    const {entry,bill}=parse(task,proposal);
    const mission=task==='unload'?dock.mission(entry.logs,site):square.mission(site);
    const r=await B.attempt({...entry,from:'quay',heading:tasks[task].heading},{mission});
    return {...r,task,entry,bill,score:score(task,r.result,bill.cents)};
  }
  const api={limit,tasks,parse,score,compare,run};
  if(node)module.exports=api;
  else B.contracts=api;
})();

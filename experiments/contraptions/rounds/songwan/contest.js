(function(){
  'use strict';
  const node=typeof module!=='undefined';
  const B=node?require('../../challenges/mill/submission.js'):Bay;
  const I=node?B.I:Workshop;
  const bell=node?require('../../challenges/bell/target.js'):B.bell;
  const timber=node?require('../../challenges/timber/cargo.js'):B.timber;
  const tasks={
    timber:{name:'北坡运木',from:'wood',heading:45},
    bell:{name:'进城敲钟',from:'quay',heading:180},
    mill:{name:'拆风车',from:'pasture',heading:0}
  };

  function parse(task,raw){
    if(!Object.hasOwn(tasks,task))throw Error('未知赛题');
    if(typeof raw!=='string'||new TextEncoder().encode(raw).length>120000)throw Error('作品超过 120 KB');
    const data=JSON.parse(raw.replace(/^\uFEFF/,''));
    const keys=['plan','design','route','script','from','heading'];
    if(task==='timber')keys.push('logs');
    if(!data||typeof data!=='object'||Array.isArray(data)||Object.keys(data).some(k=>!keys.includes(k)))
      throw Error('只接受 '+keys.join('、'));
    if(typeof data.plan!=='string'||!data.plan.trim()||[...data.plan].length>120)
      throw Error('plan 请写 1 到 120 字的赛前设想');
    const {from,heading}=tasks[task];
    if((data.from!==undefined&&data.from!==from)||(data.heading!==undefined&&data.heading!==heading))
      throw Error('出发位置和朝向由题面指定，请省略 from、heading');
    const entry=B.validateEntry({...data,from,heading});
    if(task==='timber')timber.validate(data.logs,entry.design,I);
    return {...entry,plan:data.plan,...task==='timber'&&{logs:data.logs}};
  }

  async function run(task,raw){
    const entry=parse(task,raw);
    const mission=task==='timber'?timber.mission(entry.logs):task==='bell'?bell:undefined;
    const r=await B.attempt(entry,{mission});
    return {...r,entry,task,cost:B.estimate(entry)};
  }

  function score(task,r){
    return task==='timber'?{points:r.delivered,step:r.deliveryStep}:{points:Number(r.ok),step:r.step};
  }
  // Sort equal results by neither proximity, price, nor structural integrity.
  function compare(a,b){
    return b.points-a.points||(a.step??Infinity)-(b.step??Infinity)||0;
  }
  function feedback(r){
    const trace=[];
    const round=x=>+x.toFixed(2);
    // Keep the diagnostic track short, with no motion beyond a successful finish.
    const end=r.result.step===null?r.ticks:Math.ceil(r.result.step*r.fps/r.rate);
    for(let t=0;t<end+r.fps;t+=r.fps){
      const frame=Math.min(t,end);
      const n=frame*r.stride,m=r.meters[frame];
      const row=[round(frame/r.fps),...r.frames.subarray(n,n+3),m.speed,m.up,m.point].map(round);
      if(r.task==='timber')row.push(...r.shapes.filter(o=>o.kind==='log').map(o=>{
        const j=n+7*o.id;
        return round(Math.hypot(r.frames[j]-r.frames[n],r.frames[j+2]-r.frames[n+2]));
      }));
      trace.push(row);
      if(frame===end)break;
    }
    return {score:score(r.task,r.result),result:r.result,events:r.events.slice(0,30),
      cost:r.cost.total,trace};
  }
  const api={tasks,parse,run,score,compare,feedback};
  if(node)module.exports=api;
  else Bay.contest=api;
})();

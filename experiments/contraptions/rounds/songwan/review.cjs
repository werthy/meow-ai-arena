'use strict';
// Descriptive statistics and a separate starting-angle sensitivity check.
// No requests, additional designs, ranking changes or feedback to contestants.
const B=require('../../challenges/mill/submission.js');
const bell=require('../../challenges/bell/target.js');
const timber=require('../../challenges/timber/cargo.js');
const C=require('./contest.js');
const T=require('./trial.cjs');
const ledger=require('./ledger.cjs');
const n=(a,p)=>a.filter(p).length;
const successful=(task,a)=>a.score?.points===(task==='timber'?3:1);

function classify(message){
  if(/plan|JSON|回复不是|变体应为|顶层/.test(message))return '文字与格式';
  if(/脚本|电机赋值|路点编号/.test(message))return '驾驶脚本';
  return '装配';
}
function summarize(book){
  const result={};
  for(const task of Object.keys(T.briefs)){
    const groups=book.filter(g=>g.task===task);
    const rows=groups.flatMap(g=>g.attempts);
    const ok=a=>successful(task,a);
    const first=g=>ok(g.attempts[0]);
    const full=g=>g.attempts.some(ok);
    const invalid=rows.filter(a=>a.error);
    result[task]={seats:groups.length,first:n(groups,first),
      batch1:n(groups,g=>g.attempts.some(a=>a.batch===1&&ok(a))),solved:n(groups,full),
      batches:groups.reduce((s,g)=>s+g.prompts.length,0),attempts:rows.length,
      valid:rows.length-invalid.length,wins:n(rows,ok),partial:n(rows,a=>a.score?.points&&!ok(a)),
      invalid:Object.fromEntries(['文字与格式','装配','驾驶脚本'].map(k=>[k,n(invalid,a=>classify(a.error)===k)]))};
  }
  return result;
}

async function offset(group,delta){
  const {task}=group;
  const chosen=T.best(group.attempts);
  if(!chosen||!successful(task,chosen))return null;
  const original=C.parse(task,JSON.stringify(chosen.entry));
  // Perturb the spawn after ordinary official validation. The standard
  // contest parser intentionally rejects a contestant-supplied new heading.
  const mission=task==='timber'?timber.mission(original.logs):task==='bell'?bell:undefined;
  const trial=await B.attempt({...original,heading:original.heading+delta},{record:false,mission});
  return C.score(task,trial.result);
}
// Separate reaching the marked volume from slowing down and staying put.
// Reuse the referee's exact test for the rotating cylinder, ignoring velocity
// only for the spatial diagnostic. Never change the scored mission.
async function dock(a){
  const entry=C.parse('timber',JSON.stringify(a.entry));
  const mission=timber.mission(entry.logs),make=mission.build;
  const zero={x:0,y:0,z:0};
  let cargo=0,slow=0,streak=0,longest=0;
  mission.build=(e,spawn)=>{
    const judge=make(e,spawn);
    const logs=e.all.filter(o=>o.kind==='log').map(o=>o.b);
    if(logs.length!==3)throw Error('缺少原木');
    return {...judge,check(){
      judge.check();
      let inside=0,still=0;
      for(const b of logs){
        const p=b.translation(),q=b.rotation();
        if(!timber.settled(p,q,zero,zero))continue;
        inside++;
        if(timber.settled(p,q,b.linvel(),b.angvel()))still++;
      }
      cargo=Math.max(cargo,inside);
      slow=Math.max(slow,still);
      streak=still===3?streak+1:0;
      longest=Math.max(longest,streak);
    }};
  };
  const r=await B.attempt(entry,{record:false,mission});
  const s=C.score('timber',r.result);
  if(s.step!==a.score.step||s.points!==a.score.points||r.result.ok!==(longest>=180))
    throw Error('运木复算与存档不符');
  return {cargo,slow,longest};
}
// "reach" in the normal feedback is a center-of-mass measurement. For
// lifting arms also examine the top of the actual rotated rectangular boards.
// Sample the replay at 60 Hz. This diagnostic is never a contact test.
async function beamHeight(entry){
  const r=await C.run('bell',JSON.stringify(entry));
  const boxes=r.shapes.filter(o=>o.part&&(!o.part.shape||o.part.shape==='box'));
  let top=-Infinity;
  for(let tick=0;tick<=r.ticks;tick++)for(const b of boxes){
    const j=tick*r.stride+7*b.id;
    const [x,y,z,w]=r.frames.subarray(j+3,j+7);
    const [l,h,d]=b.size;
    const dy=Math.abs(x*y+w*z)*l+Math.abs(0.5-x*x-z*z)*h+Math.abs(y*z-w*x)*d;
    top=Math.max(top,r.frames[j+1]+dy);
  }
  const first=Math.min(...r.result.breaks.filter(Number.isFinite));
  return {highest:+top.toFixed(2),firstBreak:Number.isFinite(first)?first:null,touch:r.result.touch};
}
async function main(){
  const book=ledger.read();
  if(process.argv[2]==='--pace'){
    // Post-race sensitivity check. Change one numeric literal in each
    // controller. Keep the drawing, route and every other instruction.
    for(const [seat,batch,slot,needle,base] of [
      ['dsh',2,4,'-0.4,1.8',1.8],
      ['opus',3,1,'thr = 0.35',0.35]
    ]){
      const g=book.find(g=>g.seat===seat&&g.task==='bell');
      const a=g.attempts.find(a=>a.batch===batch&&a.slot===slot);
      const rows=[];
      for(let i=6;i<=17;i++){
        const setting=+(base*i/10).toFixed(3);
        const script=a.entry.script.replace(needle,needle.replace(String(base),String(setting)));
        if((i===10)!==(script===a.entry.script))throw Error('原稿参数不匹配');
        const {result:r}=await C.run('bell',JSON.stringify({...a.entry,script}));
        if(i===10&&(r.step!==a.score.step||r.nearest!==a.nearest))throw Error('原稿复算不符');
        rows.push({setting,touch:r.touch,step:r.step,nearest:r.nearest});
      }
      console.log(seat,n(rows,r=>r.step!==null),'/',rows.length,JSON.stringify(rows));
    }
    return;
  }
  if(process.argv[2]==='--dock'){
    for(const g of book.filter(g=>g.task==='timber'))for(const a of g.attempts){
      if(!a.error)console.log(JSON.stringify({seat:g.seat,batch:a.batch,slot:a.slot,
        points:a.score.points,...await dock(a)}));
    }
    return;
  }
  if(process.argv[2]==='--chassis'){
    // Post-race comparison for the five successful wheeled rams.
    // Preserve the chassis, all motors, route and controller.
    for(const g of book.filter(g=>g.task==='mill'&&['opus','neon'].includes(g.seat)))
    for(const a of g.attempts.filter(a=>successful('mill',a))){
      const {design:d}=a.entry;
      const base=d.parts[0].id;
      if(!d.axles.length||[...d.axles,...(d.fans||[])].some(m=>m.on!==base))throw Error('底盘配对不一致');
      const design={...d,parts:d.parts.slice(0,1),links:[]};
      const r=await C.run('mill',JSON.stringify({...a.entry,design}));
      console.log(g.seat,a.batch,a.slot,{original:a.score.step,bare:r.result.step,touch:r.result.touch,
        entered:r.result.entered,nearest:r.result.nearest});
    }
    return;
  }
  if(process.argv[2]==='--contacts'){
    for(const g of book.filter(g=>g.task==='mill'))for(const a of g.attempts){
      if(a.touch)console.log(g.seat,a.batch,a.slot,a.touch,await ledger.millContact(a));
    }
    return;
  }
  if(process.argv[2]==='--arms'){
    for(const g of book.filter(g=>g.task==='bell'))for(const a of g.attempts){
      if(!a.entry?.design.links.some(link=>link.kind==='pin'))continue;
      console.log(g.seat,a.batch,a.slot,await beamHeight(a.entry));
    }
    return;
  }
  if(process.argv[2]==='--offsets'){
    for(const g of book){
      const a=T.best(g.attempts);
      if(!a||!successful(g.task,a))continue;
      const minus=await offset(g,-2),plus=await offset(g,2);
      console.log(JSON.stringify({seat:g.seat,task:g.task,batch:a.batch,slot:a.slot,minus,original:a.score,plus}));
    }
    return;
  }
  const stats=summarize(book);
  console.table(Object.entries(stats).map(([task,{invalid,...counts}])=>({task,...counts,...invalid})));
  for(const g of book){
    const a=T.best(g.attempts),list=g.attempts;
    const codes=list.map(v=>v.error?'×':String(v.score.points));
    const trail=g.prompts.map((_,i)=>codes.filter((_,k)=>list[k].batch===i+1).join('')).join('/');
    const time=a?.score.step?(a.score.step/180).toFixed(2):'—';
    console.log(g.task,g.name,trail,time,a?.entry.design.name??'—',
      a?('第'+a.batch+'批第'+a.slot+'稿'):'');
  }
}
module.exports={summarize,successful,classify,offset};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});

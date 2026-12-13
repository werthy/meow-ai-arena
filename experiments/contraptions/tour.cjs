'use strict';
const { isMainThread } = require('node:worker_threads');
const { createHash } = require('node:crypto');
const { simulate, designs, folding, validate } = require('./catchers.js');
const { batch, report, work } = require('./survey.cjs');

// One card = one unchanging blueprint, wheel speed and arm setting.
function cards() {
  const rows=[];
  for (const speed of [14,28]) {
    for (const id of ['plain','low','hook','tall','cup','flat']) {
      rows.push({id:id+'-'+speed,design:designs[id],speed});
    }
    for (const length of [3,3.2,3.6,4,4.4,4.8]) for (const pivot of [0.4,1]) {
      for (const rate of [2,2.5,3,3.5,4]) {
        const id=[length,pivot,rate,speed].join('/');
        rows.push({id,design:folding(length,rate,pivot),speed});
      }
    }
  }
  return rows;
}

const sites=['thin','thick','gate'];
// An offset panel is paired across every design. Alter the gate only in gate runs.
const offsets=Array.from({length:20},(_,i)=>({
  shift:(i*2-19)*0.015, gateShift:((i*7)%20*2-19)*0.013,
  clearanceShift:((i*11)%20*2-19)*0.009
}));

async function measure({design,speed,course,variation}) {
  const {result:r} = await simulate({course,design,speed,...variation,record:false});
  if (!Number.isFinite(r.jointError) || r.jointError>0.06) throw Error('关节误差过大');
  return [r.hit,r.held];
}

function evaluate(candidates,maps) {
  return batch(candidates.flatMap(c=>maps.flatMap(variation=>
    sites.map(course=>({...c,course,variation})))),__filename);
}

function points(rows,catchFirst) {
  return rows.map(([hit,held],i)=>i===0 && catchFirst ?
    (held>=90 ? 900-held : null) : hit);
}

function choose(candidates,results,catchFirst) {
  const scored=candidates.map((c,i)=>{
    const pts=points(results.slice(i*3,i*3+3),catchFirst);
    return {id:c.id,pts,extra:validate(c.design),passes:pts.filter(n=>n!==null).length,
      time:pts.reduce((sum,t)=>sum+(t??0),0)};
  });
  const best=rows=>rows.sort((a,b)=>b.passes-a.passes || a.extra-b.extra || a.time-b.time)[0].id;
  const specialists=sites.map((_,i)=>best(scored.filter(r=>r.pts[i]!==null)
    .map(r=>({...r,passes:1,time:r.pts[i]}))));
  const clean=scored.filter(r=>r.passes===3);
  const top=best(scored);
  const quickest=clean.sort((a,b)=>a.time-b.time)[0]?.id??null;
  return {sweep:clean.length,top,quickest,specialists};
}

async function main() {
  const all=cards();
  const training=await evaluate(all,[{}]);
  const open=choose(all,training,false);
  const mixed=choose(all,training,true);
  const names=new Set(['3.2/1/3.5/14']);
  for (const s of [open,mixed]) for (const id of [s.top,s.quickest,...s.specialists]) if (id) names.add(id);
  const finalists=all.filter(c=>names.has(c.id));
  console.log('Public',open,mixed);
  const test=await evaluate(finalists,offsets);
  const runs=training.length+test.length;
  const sha256=createHash('sha256').update(JSON.stringify({training,test})).digest('hex');
  const table={},trials={};
  finalists.forEach((c,i)=>{
    const panel=offsets.map((_,k)=>{
      const j=(i*offsets.length+k)*3;
      return test.slice(j,j+3);
    });
    trials[c.id]=panel;
    const count=(i,catchFirst=false)=>panel.filter(row=>points(row,catchFirst)[i]!==null).length;
    table[c.id]={
      thin:count(0),thick:count(1),gate:count(2),catch:count(0,true),
      all:panel.filter(row=>points(row,false).every(t=>t!==null)).length,
      mixed:panel.filter(row=>points(row,true).every(t=>t!==null)).length
    };
  });
  for (const [s,catchFirst] of [[open,false],[mixed,true]]) {
    s.team=offsets.filter((_,k)=>s.specialists.every((id,j)=>
      points(trials[id][k],catchFirst)[j]!==null)).length;
  }
  console.table(table);
  const publicRows=Object.fromEntries(all.map((c,i)=>[c.id,training.slice(i*3,i*3+3).flat()]));
  report('tour.json',{runs,sha256,open,mixed,table,publicRows});
}

if (require.main===module) {
  if (isMainThread) main();
  else work(measure);
}
module.exports={cards,points,choose,offsets};

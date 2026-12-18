'use strict';
// Fixed replication on a new draw from the skiff family. The only two arms
// are the submitted solver and the +0.75 offset chosen before this draw.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {solve}=require('./judge.cjs'),{shift,table}=require('./trim.cjs'),{batch}=require('./bench.cjs');
const P=require('./node.cjs');
const delta=.75,seed=0x91bb5431;
function samples(){
  let n=seed;
  const random=(a,b)=>{
    n=(Math.imul(n,1664525)+1013904223)>>>0;
    return P.round(a+(b-a)*n/4294967296);
  };
  const samples=[];
  for(let k=1;k<=48;k++){
    const z=-random(4.8,6.25),x=random(-1.14,1.14),w=random(7.8,9.28);
    const wave=random(3.75,4.75),slant=random(.4,.74);
    for(const dir of [-1,1])samples.push({...P.maps[3],id:'u'+k+(dir>0?'p':'n'),z,boats:[{x,w}],wave,slant:dir*slant});
  }
  return samples;
}
function jobs(){
  const items=[];
  for(const s of samples()){
    const plan=solve('B',s);
    for(const d of [0,delta])items.push({group:'validation',key:[s.id,d],s,plan:shift(plan,d)});
  }
  return items;
}
function report(rows){
  const groups=[0,delta].map(d=>{
    const a=rows.filter(q=>q.key[1]===d);
    const mean=f=>P.round(a.reduce((n,q)=>n+q[f],0)/a.length);
    return {shift:d,n:a.length,pass:a.filter(q=>q.pass).length,score:mean('score'),before:mean('before'),
      after:mean('after'),worst:Math.min(...a.map(q=>q.after)),fee:mean('cost'),
      pairs:a.filter((q,i)=>i%2===1&&q.pass&&a[i-1].pass).length};
  });
  const comparison={won:0,tied:0,lost:0,rescued:0,broke:0};
  for(let i=0;i<rows.length;i+=2){
    const a=rows[i],b=rows[i+1];
    assert.equal(a.key[0],b.key[0]);
    comparison[b.score>a.score?'won':b.score===a.score?'tied':'lost']++;
    if(b.pass&&!a.pass)comparison.rescued++;
    if(a.pass&&!b.pass)comparison.broke++;
  }
  return {groups,comparison};
}
async function main(){
  const best=table(require('./trim.json')).sort((a,b)=>b.mean-a.mean)[0];
  assert.equal(best.shift,delta);
  const file=__dirname+'/validation.json',arg=process.argv[2];
  const rows=arg==='--write'||arg==='--verify'?await batch(jobs(),3):require(file).rows;
  if(arg==='--write')fs.writeFileSync(file,JSON.stringify({seed,delta,rows})+'\n',{flag:'wx'});
  if(arg==='--verify')assert.deepEqual({seed,delta,rows},require(file));
  assert.equal(rows.length,192);
  console.log(report(rows));
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
module.exports={seed,delta,samples,jobs,report};

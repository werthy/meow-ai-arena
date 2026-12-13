'use strict';
// Stress test only: the tournament itself always uses four floors.
// Preserve all 96 validation scenes, including both directions at each quay.
// Rerun B from the new geometry; for G move the same arm with the roofline.
const fs=require('node:fs'),assert=require('node:assert/strict');
const P=require('./node.cjs'),{solve}=require('./judge.cjs'),{batch}=require('./bench.cjs');
const {samples,delta}=require('./validation.cjs'),{shift}=require('./trim.cjs');
const {ground}=require('./ground.cjs'),{choice}=require('./fit.json');
const heights=[3,4,5],variants=['B','B+','G'];
function plans(s){
  const b=solve('B',s),g=ground(s,choice);
  assert.equal(g.length,1);assert.equal(g[0].kind,'ram');
  if(s.floors===4)assert.equal(g[0].y,7.8);
  g[0].y=P.round(2.2*s.floors-1);
  return [b,shift(b,delta),g];
}
function cases(){
  const jobs=[];
  for(const original of samples())for(const floors of heights){
    const s={...original,floors};
    const strategies=plans(s);
    for(const [i,plan] of strategies.entries())
      jobs.push({group:'height',key:[s.id,floors,variants[i]],s,plan});
  }
  return jobs;
}
function report(rows){
  const data=[];
  for(const height of heights){
    const group=rows.filter(j=>j.key[1]===height);
    for(const variant of variants){
      const scores=group.filter(j=>j.key[2]===variant);
      const mean=f=>P.round(scores.reduce((v,q)=>v+q[f],0)/scores.length);
      data.push({height,variant,pass:scores.filter(j=>j.pass).length,
        pairs:scores.filter((q,k)=>k%2===1&&q.pass&&scores[k-1].pass).length,
        mean:mean('score'),before:mean('before'),after:mean('after'),
        wins:scores.filter(r=>group.every(m=>r.key[0]!==m.key[0]||r===m||r.score>m.score)).length,
        below:scores.filter(r=>r.before<P.target).length,
        lost:scores.filter(r=>r.before>=P.target&&r.after<P.target).length,
        hurt:scores.filter(r=>r.damage>0).length});
    }
  }
  return data;
}
function verify(rows){
  const orig=require('./validation.json').rows;
  const maps=samples();
  assert.deepEqual(rows.map(q=>q.key),maps.flatMap(s=>heights.flatMap(h=>variants.map(t=>[s.id,h,t]))));
  for(const r of rows.filter(q=>q.key[1]===4&&q.key[2]!=='G')){
    const [id,,team]=r.key;
    const ref=orig.find(q=>q.key[0]===id&&q.key[1]===(team==='B'?0:delta));
    for(const f of ['score','pass','cost','before','after','peak','damage','blocked'])assert.equal(r[f],ref[f]);
  }
  const stride=heights.length*variants.length;
  for(const [i,q] of rows.entries()){
    assert.equal(q.group,'height');assert(!q.invalid);
    assert(Number.isFinite(q.score)&&q.score>=0&&q.score<=100);
    if(Math.floor(i/stride)%2===1){
      assert.equal(q.before,rows[i-stride].before);
      assert.equal(q.cost,rows[i-stride].cost);
    }
  }
}
async function main(){
  const file=__dirname+'/height.json',op=process.argv[2];
  const rows=op==='--write'||op==='--verify'?await batch(cases(),3):require(file);
  verify(rows);
  if(op==='--write')fs.writeFileSync(file,JSON.stringify(rows)+'\n',{flag:'wx'});
  if(op==='--verify')assert.deepEqual(rows,require(file));
  console.table(report(rows));
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
module.exports={heights,variants,plans,cases,report,verify};

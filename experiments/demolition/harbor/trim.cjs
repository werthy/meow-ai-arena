'use strict';
// A single post-race control: move the end of the loaded leg fore or aft.
// All timestamps, fees formula, other tools, headings and release heights stay intact.
// The leg's implied speed and the actual billed travel can consequently change.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {layouts,arrange}=require('./rematch.cjs'),{batch}=require('./bench.cjs');
const snapshot=require('./rematch.json');
const P=require('./node.cjs');
const steps=Array.from({length:17},(_,k)=>(k-8)/4);
function shift(plan,delta){
  const copy=structuredClone(plan);
  const grab=copy.find(t=>t.kind==='grab');
  for(const point of grab.path)if(point[3]>0)point[3]=P.round(point[3]+delta);
  return copy;
}
function cases(){
  const jobs=[];
  for(const s of layouts().filter(q=>q.id.startsWith('r4-'))){
    const original=arrange('B',s,snapshot.choice);
    for(const d of steps)jobs.push({group:'trim',key:[s.id,d],s,plan:shift(original,d)});
  }
  return jobs;
}
function table(rows){
  return steps.map(d=>{
    const data=rows.filter(q=>q.key[1]===d);
    const best=a=>P.round(a.reduce((n,q)=>n+q.score,0)/a.length);
    const hit=a=>a.filter(q=>q.pass).length;
    const [n,p,...others]=data;
    return {shift:d,left:n.after,right:p.after,cost:n.cost,pass:hit(data),
      mean:best(data),otherPass:hit(others),otherMean:best(others),worst:Math.min(...data.map(q=>q.after))};
  });
}
async function main(){
  const out=__dirname+'/trim.json',fresh=['--write','--verify'].includes(process.argv[2]);
  const rows=fresh?await batch(cases(),3):require(out);
  assert.equal(rows.length,204);
  for(const r of rows.filter(q=>q.key[1]===0)){
    const ref=snapshot.rows.find(q=>q.key[1]===r.key[0]&&q.key[2]==='B');
    for(const k of ['score','pass','before','after','peak','cost'])assert.equal(r[k],ref[k]);
  }
  if(process.argv[2]==='--write')fs.writeFileSync(out,JSON.stringify(rows)+'\n',{flag:'wx'});
  if(process.argv[2]==='--verify')assert.deepEqual(rows,require(out));
  console.table(table(rows));
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
module.exports={steps,shift,cases,table};

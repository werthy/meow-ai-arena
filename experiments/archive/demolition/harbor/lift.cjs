'use strict';
// Follow-up to height.cjs, chosen after seeing its results. Try moving the
// pickup and carrying leg up one floor. The release point and times stay fixed.
const fs=require('node:fs'),assert=require('node:assert/strict');
const P=require('./node.cjs'),{batch}=require('./bench.cjs');
const {samples}=require('./validation.cjs'),{plans}=require('./height.cjs');
function raise(plan){
  const raised=structuredClone(plan);
  const grab=raised[0];
  assert.equal(grab.kind,'grab');
  assert.equal(grab.path.length,8);
  assert.equal(grab.path[1][2],5.88);
  for(const i of [1,2,3,4])grab.path[i][2]=P.round(grab.path[i][2]+2.2);
  return raised;
}
function jobs(){
  return samples().map(original=>{
    const s={...original,floors:5};
    return {group:'lift',key:[s.id,5,'raised'],s,plan:raise(plans(s)[1])};
  });
}
function report(rows){
  const ref=require('./height.json').filter(j=>j.key[1]===5&&j.key[2]==='B+');
  assert.equal(rows.length,96);
  for(const [i,q] of rows.entries()){
    assert.equal(q.group,'lift');assert(!q.invalid);
    assert.deepEqual(q.key,[ref[i].key[0],5,'raised']);
    if(i%2===1)assert.equal(q.before,rows[i-1].before);
  }
  function table(key,items){
    const mean=f=>P.round(items.reduce((n,q)=>n+q[f],0)/items.length);
    return {key,pass:items.filter(q=>q.pass).length,pairs:items.filter((q,i)=>i%2&&q.pass&&items[i-1].pass).length,
      mean:mean('score'),before:mean('before'),after:mean('after'),fee:mean('cost'),
      below:items.filter(r=>r.before<P.target).length,lost:items.filter(r=>r.before>=P.target&&r.after<P.target).length,
      hurt:items.filter(r=>r.damage>0).length};
  }
  return {summary:[table('B+',ref),table('raised',rows)],
    rescued:rows.filter((q,i)=>!ref[i].pass&&q.pass).length,
    broke:rows.filter((q,i)=>ref[i].pass&&!q.pass).length};
}
async function main(){
  const file=__dirname+'/lift.json',op=process.argv[2];
  const rows=op==='--write'||op==='--verify'?await batch(jobs(),3):require(file);
  const out=report(rows);
  if(op==='--write')fs.writeFileSync(file,JSON.stringify(rows)+'\n',{flag:'wx'});
  if(op==='--verify')assert.deepEqual(rows,require(file));
  console.log(out);
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
module.exports={raise,jobs,report};

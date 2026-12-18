'use strict';
// Test a deliberately simple floor-only strategy outside the official race.
// Generate 6 new geometries per family, each in a matched pair of opposing seas.
const fs=require('node:fs'),assert=require('node:assert/strict');
const P=require('./node.cjs');
const {seats,manifest}=require('./pack.cjs');
const {solve}=require('./judge.cjs'),{batch}=require('./bench.cjs');
const {ground,candidates,type}=require('./ground.cjs');
const teams=[...seats,'G'],seed=0x1601720;
function layouts(){
  let state=seed;
  const draw=(lo,hi)=>{
    state=(Math.imul(1664525,state)+1013904223)>>>0;
    return P.round(lo+(hi-lo)*state/4294967296);
  };
  const maps=[];
  for(let i=0;i<5;i++)for(let k=0;k<6;k++){
    const sign=k%2===0?1:-1;
    const z=-draw([3.65,9.4,7.9,4.8,7.15][i],[4.84,12.4,9.8,6.25,9.25][i]);
    const boats=i===4?[{x:-draw(4.6,5.2),w:draw(7.6,8.6)},{x:draw(4.6,5.2),w:draw(7.6,8.6)}]:
      [{x:i===2?sign*draw(5.85,7.25):draw(-1.14,1.14),
        w:i===3?draw(7.8,9.28):draw(10.6,12.8)}];
    const wave=i===3?draw(3.75,4.75):draw(1.3,2.48),slant=draw(.4,.74);
    for(const direction of [-1,1]){
      const s={...P.maps[i],id:'r'+(i+1)+'-'+(k+1)+(direction>0?'p':'n'),z,boats,wave,slant:direction*slant};
      assert.equal(type(s),i);
      maps.push(s);
    }
  }
  return maps;
}
function training(){
  const tasks=[];
  for(const [i,s] of P.maps.entries())candidates(s).forEach((plan,k)=>
    tasks.push({group:'fit',key:[i,k],s,plan,scoreInvalid:true}));
  assert.equal(tasks.length,64);
  return tasks;
}
function select(rows){
  return P.maps.map((_,i)=>rows.filter(r=>r.key[0]===i)
    .sort((a,b)=>b.score-a.score||a.cost-b.cost||a.key[1]-b.key[1])[0].key[1]);
}
const arrange=(team,s,choice)=>team==='G'?ground(s,choice):solve(team,s);
function jobs(choice){
  const jobs=[];
  for(const s of layouts())for(const team of teams){
    const plan=arrange(team,s,choice);
    jobs.push({group:'rematch',key:[type(s),s.id,team],s,plan,scoreInvalid:true});
  }
  return jobs;
}
function report({choice,rows}){
  console.log('ground choices',choice);
  console.log('map / team / passed / avg score / outright wins / invalid / changed verdicts in paired seas');
  for(const i of [-1,0,1,2,3,4])for(const team of teams){
    const scores=rows.filter(r=>i<0||r.key[0]===i),group=scores.filter(r=>r.key[2]===team);
    const average=P.round(group.reduce((n,r)=>n+r.score,0)/group.length);
    const wins=group.filter(r=>scores.every(b=>b.key[1]!==r.key[1]||b===r||b.score<r.score)).length;
    const changes=group.filter((r,k)=>k%2===1&&r.pass!==group[k-1].pass).length;
    console.log(i<0?'all':P.maps[i].id,team,group.filter(r=>r.pass).length+'/'+group.length,average,wins,
      group.filter(r=>r.invalid).length,changes);
  }
}
async function main(){
  assert.deepEqual(manifest(require('./hidden.json')),require('./freeze.json'));
  const file=f=>__dirname+'/'+f+'.json',save=(f,obj)=>fs.writeFileSync(file(f),JSON.stringify(obj)+'\n',{flag:'wx'});
  const option=process.argv[2],verify=option==='--verify';
  if(option==='--fit'||verify){
    const rows=await batch(training(),3),choice=select(rows);
    console.log('fit',choice,choice.map((k,i)=>rows.find(r=>r.key[0]===i&&r.key[1]===k)));
    if(!verify)return save('fit',{choice,rows});
    assert.deepEqual({choice,rows},require(file('fit')));
  }
  if(option==='--evaluate'||verify){
    const {choice}=require(file('fit'));
    const rows=await batch(jobs(choice),3);
    if(verify)assert.deepEqual({seed,choice,rows},require(file('rematch')));
    else save('rematch',{seed,choice,rows});
  }
  report(require(file('rematch')));
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
module.exports={layouts,teams,arrange,training,select,jobs,seed};

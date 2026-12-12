'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {casesForSurvey,output}=require('./survey.cjs');
const file=path.join(__dirname,'survey.jsonl');
const expected=casesForSurvey();
const collect=process.argv.includes('--collect');
function read(name){return fs.readFileSync(name,'utf8').trim().split('\n').map(JSON.parse)}
const workers=collect?Number(process.argv[process.argv.indexOf('--collect')+1]):0;
const rows=collect?Array.from({length:workers},(_,i)=>read(output+'.0.'+i)).flat().sort((a,b)=>a.i-b.i):read(file);
assert.equal(rows.length,expected.length);
assert.equal(rows.length,3+3*(56+41+41)*5);
assert.equal(new Set(rows.map(x=>JSON.stringify(x.plan))).size,rows.length);
rows.forEach(({i,plan},j)=>{assert.equal(i,j);assert.deepEqual(plan,expected[i])});
const groups={};
function group(row){
  const p=row.plan;
  if(p.length<1 || (p.length===1&&p[0].startsWith('claw')))return 'control';
  if(p.length===1)return p[0].split(':')[0];
  if(!p[0].startsWith('claw'))return 'sweep';
  if(p.length>2)return 'claw+main+sweep';
  return 'claw+'+p[1].split(':')[0];
}
for(const row of rows)(groups[group(row)]??=[]).push(row);
groups.all=rows;
function rank(set,score){
  return set.map(({plan,result:r})=>({plan:plan.join(' '),cost:score(r,plan)}))
    .filter(x=>x.cost!=null).sort((a,b)=>a.cost-b.cost);
}
for(const [name,set] of Object.entries(groups)){
  console.log(name,set.length);
  for(const key of ['strict','mixed','economic']){
    const ranked=rank(set,r=>r[key]);
    console.log(key,ranked.length,ranked[0]??'-');
  }
}
// Reprice only. These counterfactuals never alter the sealed submissions.
for(const [height,claw,cleanup] of [[4,85,80],[4.3,85,80],[4.4,85,80],[4,118,80],[4,115,75]]){
  const ranked=rank(rows,(r,p)=>{
    const reject=!r.settled||r.height>height||r.damage.some(d=>d.part===0);
    return reject?null:r.tools+r.repair+r.cleanup+(p[0]?.startsWith('claw')?claw-85:0)
      +r.outside.length*(cleanup-80);
  });
  console.log({height,claw,cleanup,passed:ranked.length},ranked.slice(0,5));
}
const sweep=groups.sweep;
const base=new Map(rows.filter(x=>x.plan.length===1).map(x=>[x.plan[0],x.result.mixed]));
console.log('sweep rescued',sweep.filter(x=>x.result.mixed!=null&&base.get(x.plan[0])==null).length);
console.log('sweep invalidated',sweep.filter(x=>x.result.mixed==null&&base.get(x.plan[0])!=null).length);
for(let i=0;i<4;i++)console.log('touched part',i,rows.filter(x=>x.result.damage.some(d=>d.part===i)).length);
const lookup=new Map(rows.map(r=>[r.plan.join(' '),r.result]));
// Require the two adjacent integer settings to work as well. Do not extrapolate
// beyond the parameter range. Cost here is the worst actual bill of the three.
const robust=[];
for(const {plan,result} of rows){
  const ix=plan.findIndex(t=>t.includes(':'));
  if(ix<0||result.mixed===null)continue;
  const [type,n]=plan[ix].split(':');
  const costs=[-1,0,1].map(offset=>{
    const other=plan.slice();other[ix]=type+':'+(Number(n)+offset);
    return lookup.get(other.join(' '))?.mixed;
  });
  if(costs.every(Number.isFinite))robust.push({plan,costs,worst:Math.max(...costs)});
}
console.log('three adjacent settings',robust.length,robust.sort((a,b)=>a.worst-b.worst).slice(0,3));
for(const seat of require('./round1.json').entries){
  for(const attempt of seat.attempts)assert.deepEqual(lookup.get(attempt.plan.join(' ')),attempt.result);
  console.log(seat.model,seat.attempts.length,'trial scores matched');
}
if(collect)fs.writeFileSync(file,rows.map(r=>JSON.stringify(r)).join('\n')+'\n',{flag:'wx'});
if(process.argv.includes('--verify')){
  require('./kit.min');require('./world');require('./contract');
  (async()=>{
    for(const {plan,result} of rows)assert.deepEqual(Contract.judge(await Town.simulate('contract',plan,false)),result,plan.join(' '));
    console.log('replayed',rows.length);
  })();
}

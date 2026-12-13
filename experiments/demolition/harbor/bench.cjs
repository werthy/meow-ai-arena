// Reproducible controls for experiments 017–019, plus one-tool-out comparisons.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {fork}=require('node:child_process');
const P=require('./node.cjs');
require('./gallery.js');require('./cup.js');
const {players,hidden}=PortCup,all=P.maps.concat(hidden);
function cases(){
  const jobs=[];
  function add(group,key,s,plan){jobs.push({group,key,s,plan})}
  for(const [i,s] of P.maps.entries()){
    for(const duration of [.66,1,1.45,2,2.8])for(const y of [1.55,4.6,7.8]){
      const plan=[P.ram(duration,y)];
      add('ram',[i,duration,y],s,plan);
      if(i===3)for(const wave of [0,2.5])add('sea',[wave,duration,y],{...s,wave},plan);
    }
    for(const [name,plan] of P.gallery[i])add('gallery',[i,name],s,plan);
  }
  for(const {id,rounds} of players)for(const [i,{plan}] of rounds.entries()){
    const s=all[i];
    add('cup',[id,i,'full'],s,plan);
    add('cup',[id,i,'calm'],{...s,wave:0},plan);
    for(const kind of new Set(plan.map(d=>d.kind)))
      add('cup',[id,i,'without-'+kind],s,plan.filter(d=>d.kind!==kind));
    if(plan.some(d=>d.kind!=='ram'))add('cup',[id,i,'only-ram'],s,plan.filter(d=>d.kind==='ram'));
  }
  return jobs;
}
async function evaluate(job){
  const {s,plan,group,key}=job;
  let j;
  if(job.scoreInvalid){
    const invalid=e=>({group,key,pass:false,score:0,invalid:e.message});
    try{P.compile(s,plan)}catch(e){return invalid(e)}
    try{({result:j}=await P.play(s,plan))}catch(e){
      if(!e.message.includes('起点占用'))throw e;
      return invalid(e);
    }
  }else ({result:j}=await P.play(s,plan));
  if(group==='cup'&&key[2]==='full'){
    assert.deepEqual(j,players.find(p=>p.id===key[0]).rounds[key[1]].result);
  }
  return {group,key,pass:j.pass,score:j.score,cost:j.cost,before:j.before,after:j.after,
    peak:Math.max(...j.boats.map(b=>b.maxTilt)),damage:j.damage.length,blocked:j.blocked.length};
}
// Keep WebAssembly code in separate processes. In a long run on Windows,
// Node 24 aborted inside V8's UnregisterWasmAllocation with worker_threads.
const worker=require.main===module&&process.argv[2]==='--worker'&&process.send;
if(worker){
  const warn=console.warn.bind(console);
  console.warn=(...args)=>{if(!String(args[0]).includes('deprecated'))warn(...args)};
  process.on('message',async([i,job])=>process.send([i,await evaluate(job)]));
}
async function batch(jobs,parallel=2){
  let head=0;
  const rows=[],workers=[];
  assert(Number.isInteger(parallel)&&parallel>0);
  try{
    for(let i=0;i<Math.min(parallel,jobs.length);i++)
      workers.push(fork(__filename,['--worker'],{execArgv:[],serialization:'advanced'}));
    await Promise.all(workers.map(w=>new Promise((resolve,reject)=>{
      let pending;
      function enqueue(){
        if(head>=jobs.length){pending=null;w.disconnect();return}
        pending=head++;w.send([pending,jobs[pending]]);
      }
      w.once('error',reject);
      w.once('exit',(code,signal)=>{
        if(code===0&&pending===null)resolve();
        else reject(Error('Simulation worker exited ('+(signal??code)+') at job '+pending));
      });
      w.on('message',([i,r])=>{rows[i]=r;enqueue()});
      enqueue();
    })));
  }finally{for(const w of workers)if(w.exitCode===null&&w.signalCode===null)w.kill()}
  return rows;
}
function print(rows){
  function report(tag,items){
    const passed=items.filter(j=>j.pass).length;
    const mean=field=>P.round(items.reduce((sum,j)=>sum+j[field],0)/items.length);
    console.log(tag,passed+'/'+items.length,mean('score'),mean('before'),mean('after'));
  }
  console.log('case | delivered | avg score | departure | arrival');
  for(const [i,s] of P.maps.entries())report('ram '+s.id,rows.filter(r=>r.group==='ram'&&r.key[0]===i));
  for(const wave of [0,2.5])report('skiff sea '+wave,rows.filter(r=>r.group==='sea'&&r.key[0]===wave));
  for(const {id} of players){
    const data=rows.filter(r=>r.group==='cup'&&r.key[0]===id&&r.key[1]>=5);
    for(const variation of new Set(data.map(r=>r.key[2])))report(id+' '+variation,data.filter(r=>r.key[2]===variation));
  }
}
async function main(){
  const file=__dirname+'/bench.json',jobs=cases();
  const fresh=process.argv.includes('--write')||process.argv.includes('--verify');
  const rows=fresh?await batch(jobs,3):require(file);
  if(process.argv.includes('--write'))fs.writeFileSync(file,JSON.stringify(rows)+'\n');
  if(process.argv.includes('--verify'))assert.deepEqual(rows,require(file));
  assert.deepEqual(rows.map(({group,key})=>[group,key]),jobs.map(({group,key})=>[group,key]));
  print(rows);
}
if(!worker&&require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
module.exports={cases,batch};

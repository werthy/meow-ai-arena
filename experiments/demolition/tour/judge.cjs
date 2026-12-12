'use strict';
// Only run the reviewed submissions in entries/. Node permissions are defense
// in depth, not a sandbox for untrusted user programs.
const {spawnSync}=require('node:child_process');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {scenes}=require('./practice.cjs'),{manifest,hash}=require('./pack.cjs');
const freeze=require('./freeze.json');
const models=['GPT-6.3 Astra','GPT-6.2 Astra','GPT-5.6 Luna'];
const seats=['A','B','C'];
function solve(id,scene){
  const filename=path.join(__dirname,'entries',id+'.cjs');
  const code="const solve=require(process.argv[1]);process.stdout.write(JSON.stringify(solve(JSON.parse(require('node:fs').readFileSync(0,'utf8')))))";
  const r=spawnSync(process.execPath,['--permission','--allow-fs-read='+filename,'-e',code,filename],
    {encoding:'utf8',input:JSON.stringify(scene),timeout:1000,maxBuffer:16384,env:{}});
  if(r.status!==0)throw Error(id+' '+(r.error||r.stderr));
  const plan=JSON.parse(r.stdout);
  Tour.schedule(plan);
  return plan;
}
async function main(){
  const hidden=require('./hidden.json');
  assert.deepEqual(manifest(hidden),freeze);
  const all=[...scenes,...hidden], players=[],archive=require('./entries/trials.json');
  const controls=require('./controls.cjs'),bench=require('./controls.json');
  assert.equal(bench.length,all.length);
  for(const [k,id] of seats.entries()){
    const trials=archive[id];
    assert(trials.length<=72);
    for(const {i,plan} of trials){assert(scenes[i]);Tour.schedule(plan)}
    const rounds=[];
    for(const scene of all){
      const plan=solve(id,scene);
      assert.deepEqual(solve(id,scene),plan);
      const {result}=await Tour.simulate(scene,plan);
      rounds.push({plan,result});
    }
    // Choose one constant path using public results only, then reuse it verbatim.
    const costs=rounds.slice(0,scenes.length).map(r=>r.result.cost??Infinity);
    const fixed=costs.indexOf(Math.min(...costs)),reference=rounds[fixed].plan,transfer=[];
    for(const scene of hidden)transfer.push((await Tour.simulate(scene,reference)).result);
    const passed=rounds.slice(scenes.length).filter(r=>r.result.cost!==null);
    const sum=passed.reduce((n,r)=>n+r.result.cost,0);
    console.log(id,rounds.map(r=>r.result.cost??'×'),passed.length,sum,'fixed',fixed,transfer.map(r=>r.cost??'×'));
    const digest=hash(fs.readFileSync(path.join(__dirname,'entries',id+'.cjs'),'utf8'));
    players.push({id,model:models[k],trials:trials.length,digest,rounds,passed:passed.length,sum,fixed,transfer});
  }
  const data={scenes:all,publicCount:scenes.length,players,controls,bench};
  const out='globalThis.Match02='+JSON.stringify(data)+';\n';
  const file=path.join(__dirname,'results.js');
  if(process.argv.includes('--write'))fs.writeFileSync(file,out);
  else assert.equal(hash(fs.readFileSync(file,'utf8')),hash(out),'replay archive differs');
}
main().catch(e=>{console.error(e);process.exitCode=1});

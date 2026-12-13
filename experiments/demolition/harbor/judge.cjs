'use strict';
// Local trusted experiment only. Review the three entrants before execution.
// Node's permission flag is a guardrail, not a sandbox for public submissions.
const {spawnSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {manifest,hash,seats}=require('./pack.cjs');
const P=require('./node.cjs'),{quota}=require('./practice.cjs');
const file=name=>path.join(__dirname,name);
const raw=name=>fs.readFileSync(file(name),'utf8').replaceAll('\r\n','\n');
const models=['GPT-6.3 Astra','GPT-6.2 Astra','GPT-5.6 Luna'];
const sum=list=>P.round(list.reduce((n,m)=>n+m.result.score,0));
function solve(id,scene){
  assert(seats.includes(id));
  const filename=file('entries/'+id+'.cjs');
  const code="const solve=require(process.argv[1]);process.stdout.write(JSON.stringify(solve(JSON.parse(require('node:fs').readFileSync(0,'utf8')))))";
  const r=spawnSync(process.execPath,['--permission','--allow-fs-read='+filename,'-e',code,filename],
    {encoding:'utf8',input:JSON.stringify(scene),timeout:1000,maxBuffer:16384,env:{}});
  if(r.status!==0)throw Error(id+' '+(r.error||r.stderr));
  return JSON.parse(r.stdout);
}
function collect(hidden,stamp){
  const target=file('entries');
  fs.mkdirSync(target,{recursive:true});
  const trials={};
  for(const id of seats){
    const dir=file('../.local/round5/'+id);
    assert.deepEqual(manifest(hidden,dir),stamp,id+' pack modified');
    const read=name=>fs.readFileSync(path.join(dir,name),'utf8').replaceAll('\r\n','\n').trim();
    for(const [src,dst] of [['solve.cjs',id+'.cjs'],['notes.md',id+'.md']]){
      const txt=read(src).split('\n').map(line=>line.trimEnd()).join('\n')+'\n';
      fs.writeFileSync(path.join(target,dst),txt,{flag:'wx'});
    }
    trials[id]=read('trials.jsonl').split('\n').filter(Boolean).map(v=>JSON.parse(v));
    assert(trials[id].length<=quota);
  }
  fs.writeFileSync(file('entries/trials.json'),JSON.stringify(trials)+'\n',{flag:'wx'});
}
async function main(){
  const collectNow=process.argv.includes('--collect');
  const hidden=require(collectNow?'../.local/harbor/private.json':'./hidden.json');
  const stamp=require('./freeze.json');
  assert.deepEqual(manifest(hidden),stamp);
  if(collectNow){
    collect(hidden,stamp);
    fs.writeFileSync(file('hidden.json'),JSON.stringify(hidden,null,2)+'\n',{flag:'wx'});
    return;
  }
  const archive=require('./entries/trials.json'),all=P.maps.concat(hidden),players=[];
  for(const [index,id] of seats.entries()){
    const attempts=archive[id];
    assert(attempts.length<=quota);
    for(const {i,plan} of attempts){
      assert(Number.isInteger(i)&&P.maps[i]);
      P.compile(P.maps[i],plan);
    }
    const rounds=[];
    for(const s of all){
      let plan;
      try{
        plan=solve(id,s);
        assert.deepEqual(solve(id,s),plan);
        P.compile(s,plan);
        const {result}=await P.play(s,plan);
        assert(Number.isFinite(result.score)&&result.score>=0&&result.score<=100);
        rounds.push({plan,result});
      }catch(e){
        if(e instanceof assert.AssertionError)throw e;
        console.error(id,s.id,e.message);
        rounds.push({plan:plan??[],result:{pass:false,score:0,invalid:e.message.split('\n')[0]}});
      }
    }
    const total=sum(rounds.slice(P.maps.length)),practice=sum(rounds.slice(0,P.maps.length));
    console.log(id,attempts.length,rounds.map(q=>q.result.score).join(' '),practice,total);
    players.push({id,model:models[index],digest:hash(raw('entries/'+id+'.cjs')),attempts:attempts.length,
      rounds,practice,total});
  }
  const out='globalThis.PortCup='+JSON.stringify({hidden,players})+';\n';
  if(process.argv.includes('--write'))fs.writeFileSync(file('cup.js'),out);
  else assert.equal(hash(raw('cup.js')),hash(out),'recorded scores differ');
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
module.exports={solve,sum};

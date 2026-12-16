'use strict';
// Development probes. A sweep changes only three constants in the pilot.
const B=require('./entry.js'),C=require('./cloth.js');
const seconds=n=>n==null?null:+(n/180).toFixed(2);
function *settings(fine){
  if(fine){
    for(const steer of [0.30,0.35,0.40,0.45,0.50])
      for(let n=0;n<=90;n+=2)yield {steer,trim:n/1000,base:0.88};
  }else{
    for(let n=-4;n<=20;n+=2)
      for(const steer of [0.25,0.30,0.35,0.40,0.45,0.50,0.55,0.60])
        for(const base of [0.78,0.88,0.98])yield {steer,trim:n/100,base};
  }
}
async function probe(profile,limit){
  const {design,script,...rest}=C.make(profile);
  const {result:r}=await B.run(design,{...rest,limit,pilot:B.compile(script,design)},{record:false});
  return {...profile,entered:seconds(r.entered),touched:seconds(r.touch),won:seconds(r.step)};
}
async function sweep(fine){
  const limit=fine?18:B.seconds,rows=[];
  for(const profile of settings(fine)){
    rows.push(await probe(profile,limit));
    if(rows.length%40===0)console.log('已算',rows.length);
  }
  const count=key=>rows.filter(o=>o[key]!=null).length;
  console.log({limit,total:rows.length,entered:count('entered'),touched:count('touched'),won:count('won')});
  console.table(rows.filter(o=>o.won!=null).sort((a,b)=>a.won-b.won));
}
async function compare(){
  const rows=[];
  for(const name of Object.keys(C.profiles)){
    let original;
    for(const version of ['base','side','full','bare']){
      const e=C.entry(name,version==='bare'?'base':version);
      if(version==='bare')delete e.design.parts[0].rig;
      const r=await B.attempt(e);
      original??=r;
      const {longest,entered,touch,step}=r.result;
      const first=r.frames.findIndex((v,i)=>v!==original.frames[i]);
      rows.push({name,version,firstFrame:first<0?null:Math.floor(first/r.stride),
        air:seconds(longest?.steps),span:longest?.span,entered:seconds(entered),touched:seconds(touch),won:seconds(step)});
    }
  }
  console.table(rows);
}
async function main([cmd,name,version]){
  if(cmd==='example'){
    if(name&&!Object.hasOwn(C.profiles,name))throw Error('请选择 clothA 或 clothB');
    console.log(JSON.stringify(C.entry(name,version),null,2));
  }else if(cmd==='compare')await compare();
  else if(cmd==='grid'||cmd==='fine')await sweep(cmd==='fine');
  else throw Error('node cloth.cjs compare | grid | fine | example [clothA|clothB] [base|side|full]');
}
if(require.main===module)main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1});
module.exports={settings,probe};

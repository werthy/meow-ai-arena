'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {root,manifest}=require('./seats.cjs');
require('./kit.min');require('./world');require('./contract');
const models={A:'GPT-6.3 Astra',B:'GPT-6.2 Astra',C:'GPT-5.6 Luna'};
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const archive=path.join(__dirname,'round1.json');
function collect(){
  const folder=path.join(root,'round1');
  const pack=read(path.join(folder,'manifest.json'));
  const entries=Object.entries(models).map(([seat,model])=>{
    const dir=path.join(folder,seat);
    assert.deepEqual(manifest(dir),pack);
    const answer=read(path.join(dir,'answer.json'));
    const attempts=fs.readdirSync(path.join(dir,'runs')).map(f=>read(path.join(dir,'runs',f)))
      .sort((a,b)=>a.n-b.n);
    return {seat,model,answer,attempts,notes:fs.readFileSync(path.join(dir,'notes.md'),'utf8').trim()};
  });
  return {pack,entries};
}
async function main(){
  const local=process.argv.includes('--collect');
  const match=local?collect():read(archive);
  assert.deepEqual(manifest(__dirname),match.pack);
  assert.deepEqual(match.entries.map(e=>e.seat),Object.keys(models));
  const cache=new Map();
  for(const {seat,model,answer,attempts} of match.entries){
    assert.equal(model,models[seat]);
    assert.ok(attempts.length>0&&attempts.length<=40);
    for(const [index,{n,plan,result}] of attempts.entries()){
      assert.equal(n,index+1);
      const key=JSON.stringify(plan);
      if(!cache.has(key))cache.set(key,Contract.judge(await Town.simulate('contract',plan,false)));
      assert.deepEqual(cache.get(key),result,seat+' #'+n);
    }
    const found=attempts.find(t=>JSON.stringify(t.plan)===JSON.stringify(answer));
    assert.ok(found);
    const score=Contract.judge(await Town.simulate('contract',answer));
    assert.deepEqual(score,found.result);
    console.log(seat,model,answer,found.n,score.mixed,'best tried',
      Math.min(...attempts.map(a=>a.result.mixed??Infinity)));
  }
  console.log(cache.size,'unique trials verified');
  if(local)fs.writeFileSync(archive,JSON.stringify(match,null,2)+'\n',{flag:'wx'});
}
main().catch(e=>{console.error(e); process.exitCode=1});

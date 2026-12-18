'use strict';
// Export only validated entries and compact verdicts from the private log.
// Verification on a fresh checkout uses no accounts and reads no local logs.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const B=require('../../challenges/mill/submission.js');
const C=require('./contest.js');
const T=require('./trial.cjs');
const {seats}=require('./host.cjs');

const roster={
  astra63:['GPT-6.3 Astra','gpt-6.3-astra'],
  astra62:['GPT-6.2 Astra','gpt-6.2-astra'],
  terra61:['GPT-6.1 Terra','gpt-6.1-terra'],
  kimi:['Kimi K3.1 Pro',seats.kimi[1]],
  neon:['Gemini 4 Neon',seats.neon[1]],
  opus:['Claude Opus 5.5',seats.opus[1]],
  dsh:['DeepSeek Flash',seats.dsh[1]]
};
const file=path.join(__dirname,'records.js');
const header='globalThis.SongwanBook = ';
const stringify=v=>JSON.stringify(v).replaceAll('<','\\u003c');
const digest=({score,result,events,cost,trace})=>T.sha(JSON.stringify({score,result,events,cost,trace}));
// Observe the exact first contact after the regular judge has recorded it.
// A planned ram can be a long way behind the surviving vehicle by then.
async function millContact(a){
  const data=C.parse('mill',JSON.stringify(a.entry)),d=data.design;
  const site=B.prepare({...data,pilot:B.compile(data.script,d)},d);
  const make=site.build,contacts=[];
  site.build=e=>{
    const judge=make(e);
    return {...judge,check(){
      judge.check();
      if(e.index!==a.touch)return;
      for(const own of e.all.filter(o=>o.own)){
        for(const other of e.all.filter(o=>!o.own)){
          if(e.contact(own,other))contacts.push({
            part:own.part?.id??own.kind,target:other.kind,attached:e.connectedTo(own)
          });
        }
      }
    }};
  };
  const r=await B.I.run(d,site,{record:false});
  if(r.result.step!==a.score.step||r.result.touch!==a.touch)throw Error('风车复算与存档不符');
  assert.ok(contacts.length,'找不到首次接触部件');
  return contacts;
}
async function row(task,a,batch,slot){
  const label={batch,slot};
  if(a.error)return {...label,error:a.error};
  const {entry,score,result}=a;
  const contacts=task==='mill'&&result.touch?await millContact({entry,score,touch:result.touch}):undefined;
  return {...label,entry,score,touch:result.touch,contacts,nearest:result.nearest,
    broken:result.breaks.filter(Boolean).length,peak:result.peakAngle,digest:digest(a)};
}
function read(){
  const text=fs.readFileSync(file,'utf8').trim();
  assert.ok(text.startsWith(header)&&text.endsWith(';'));
  return JSON.parse(text.slice(header.length,-1));
}
function serialize(book){
  // A single data file works with file://, including in an offline HTML build.
  const groups=book.map(({attempts,...info})=>stringify(info).slice(0,-1)+',"attempts":[\n'+
    attempts.map(a=>'  '+stringify(a)).join(',\n')+'\n]}');
  return header+'[\n'+groups.join(',\n')+'\n];\n';
}
async function collect(preview=false){
  const book=[];
  for(const task of Object.keys(T.briefs)){
    for(const [seat,[name,model]] of Object.entries(roster)){
      const batches=T.read(seat,task);
      if(!T.done(batches)){
        if(preview)continue;
        throw Error('尚未完赛 '+seat+' '+task);
      }
      const attempts=[],notes=[],prompts=[];
      for(const [n,b] of batches.entries()){
        assert.equal(T.sha(T.prompt(task,batches.slice(0,n))),b.promptHash);
        prompts.push(b.promptHash);
        let list=b.attempts;
        // The first two Kimi replies predate the CLI text adapter. The original
        // feedback ledger remains untouched. Remove only the CLI display prefix.
        if(seat==='kimi'&&task==='timber'&&n<2&&b.raw.startsWith('• {')&&b.raw.endsWith('}')){
          assert.ok(list.length===1&&list[0].error);
          list=await T.judge(task,b.raw.slice(2));
          notes.push(b.batch);
        }
        for(const [i,a] of list.entries())attempts.push(await row(task,a,b.batch,i+1));
        if(list.some(a=>a.result?.ok))break;
      }
      book.push({task,seat,name,model,prompts,...notes.length&&{corrected:notes},attempts});
    }
  }
  return book;
}
function validate(group){
  const {seat,name,model,task,attempts,prompts}=group;
  assert.deepEqual(roster[seat],[name,model]);
  assert.ok(Object.hasOwn(T.briefs,task));
  assert.ok(prompts.length>0&&prompts.length<=3);
  assert.equal(prompts[0],T.sha(T.prompt(task)));
  assert.ok(prompts.every(v=>/^[\da-f]{64}$/.test(v)));
  let i=0;
  for(let batch=1;batch<=prompts.length;batch++){
    const list=attempts.filter(a=>a.batch===batch);
    assert.ok(list.length>=1&&list.length<=4);
    for(const [j,a] of list.entries()){
      assert.equal(attempts[i++],a);
      assert.equal(a.slot,j+1);
      if(a.error){assert.deepEqual(Object.keys(a),['batch','slot','error']);continue}
      C.parse(task,stringify(a.entry));
      const {points,step}=a.score,max=task==='timber'?3:1;
      assert.ok(Number.isInteger(points)&&points>=0&&points<=max);
      assert.ok(points===0?step===null:Number.isInteger(step)&&step>0&&step<=8100);
      assert.ok(/^[\da-f]{64}$/.test(a.digest));
      if(task==='mill'&&a.touch){
        assert.ok(a.contacts?.length>0);
        for(const {part,target,attached} of a.contacts){
          assert.ok(part==='wheel'||a.entry.design.parts.some(p=>p.id===part));
          assert.ok(['storey','millhouse','ramp','sails'].includes(target));
          assert.equal(typeof attached,'boolean');
        }
      }else assert.equal(a.contacts,undefined);
      if(points===max)assert.equal(batch,prompts.length);
    }
  }
  assert.equal(i,attempts.length);
  assert.ok(prompts.length===3||attempts.some(a=>a.score?.points===(task==='timber'?3:1)));
}
async function verify(book,filter){
  const seen=new Set();
  let count=0;
  for(const g of book){
    const label=g.task+'/'+g.seat;
    assert.ok(!seen.has(label));
    seen.add(label);
    validate(g);
    if(filter&&filter!==g.task&&filter!==g.seat)continue;
    for(const a of g.attempts){
      if(a.error)continue;
      const run=await C.run(g.task,JSON.stringify(a.entry));
      const actual=await row(g.task,{entry:a.entry,...C.feedback(run)},a.batch,a.slot);
      assert.deepEqual(JSON.parse(JSON.stringify(actual)),a,label+' #'+a.batch+'.'+a.slot);
      count++;
    }
    console.log(label,g.attempts.length,'checked',T.best(g.attempts)?.score);
  }
  for(const task of Object.keys(T.briefs))for(const seat of Object.keys(roster)){
    if(!filter||filter===task||filter===seat)assert.ok(seen.has(task+'/'+seat),'缺少记录 '+task+'/'+seat);
  }
  assert.ok(count>0);
  console.log(count,'valid submissions replayed');
}
async function main(){
  const [action,filter]=process.argv.slice(2);
  if(action==='--export'||action==='--preview'){
    const book=await collect(action==='--preview');
    for(const g of book)validate(g);
    if(action==='--preview'&&fs.existsSync(file)&&read().length>book.length)
      throw Error('不能用不完整的本机试跑覆盖完整赛果');
    fs.writeFileSync(file,serialize(book));
    console.log(book.length,'groups exported');
  }else if(!action||action==='--verify')await verify(read(),filter);
  else throw Error('用法：node rounds/songwan/ledger.cjs [--verify [题号或席号] | --export]');
}
module.exports={read,serialize,collect,verify,validate,roster,millContact};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});

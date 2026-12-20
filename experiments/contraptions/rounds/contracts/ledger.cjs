'use strict';
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const B=require('./bench.cjs');
const H=require('./seat.cjs');
const K=require('./kit.cjs');
const J=require('./judge.js');
const {inventory}=require('./audit.cjs');
const json=JSON.stringify;
const header='globalThis.BayBids = ';
const file=path.join(__dirname,'records.js');
const seal='95803735cbc1444426cbbfe09961b0875c20e26bbcf1ea64697d8a8bd5992045';
const seats=['codex','kimi'];
const readJSON=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const fingerprint=()=>K.sha(K.bundle().get('SHA256SUMS'));
function publication(row){
  const {id,number,score,summary,digest}=row;
  return {id,number,score,summary,digest};
}
function encode(book){
  const {groups,...meta}=book;
  const data=groups.map(({bids,...g})=>json(g).slice(0,-1)+',"bids":[\n'+
    bids.map(b=>'  '+json(b)).join(',\n')+'\n]}');
  const body=json(meta).slice(0,-1)+',"groups":[\n'+data.join(',\n')+'\n]}';
  return header+body.replaceAll('<','\\u003c')+';\n';
}
function read(){
  const raw=fs.readFileSync(file,'utf8').trim();
  assert.ok(raw.startsWith(header)&&raw.endsWith(';'));
  return JSON.parse(raw.slice(header.length,-1));
}
function checkSeal(reveal){
  assert.equal(K.sha(json(reveal)+'\n'),seal);
  const {mass,end}=reveal.unload,{west,side}=reveal.precision;
  assert.ok(mass>=.3&&mass<=.6&&end>=87&&end<=92&&west>=10&&west<=12.5&&side>=3.4&&side<=5);
}
// The local tape can be discarded once the publication has been verified.
// Recreate every prompt, request expansion, funding decision and stopping point.
function collect(seat,task,base=K.local){
  const dir=H.folder(seat,task,base);
  const prior=[],calls=[],bids=[];
  let last='',archived=false;
  for(const [i,turn] of H.history(dir).entries()){
    const {model,hash,raw}=readJSON(H.file(dir,i+1,'reply'));
    assert.equal(model,H.models[seat]);
    if(i===0)archived=hash===K.sha(B.prompt(task,prior,last,true));
    assert.equal(hash,K.sha(B.prompt(task,prior,last,archived)));
    let parsed,err;
    try{parsed=B.expand(raw,prior)}catch(e){err=e.message.slice(0,160)}
    assert.equal(turn.error,err);
    assert.deepEqual(turn.read,parsed?.read);
    assert.equal(turn.finish,parsed?.finish);
    assert.equal(turn.memo,parsed?.memo);
    const list=parsed?.list??[];
    for(const [j,a] of turn.rows.entries()){
      assert.deepEqual(a.proposal,list[j]);
      const s=B.state([...prior,{rows:turn.rows.slice(0,j)}]);
      assert.ok(s.valid<24&&s.errors<16);
      assert.equal(a.id,s.valid+s.errors+1);
      if(a.error){
        assert.ok(!a.score);
        assert.throws(()=>J.parse(task,a.proposal),e=>e.message.slice(0,180)===a.error);
        continue;
      }
      assert.equal(a.number,bids.length+1);
      const {entry,bill}=J.parse(task,a.proposal);
      assert.equal(a.score.cents,bill.cents);
      bids.push({...publication(a),entry});
    }
    prior.push(turn);
    const s=B.state(prior);
    assert.ok(turn.rows.length===list.length||s.valid===24||s.errors===16);
    calls.push({hash,ids:turn.rows.map(a=>a.id),...(turn.read&&{read:turn.read}),...(turn.finish&&{finish:true})});
    last=raw;
  }
  const state=B.state(prior);
  return {task,seat,model:H.models[seat],state,calls,bids};
}
function validate(book){
  assert.equal(book.kit,fingerprint());
  assert.deepEqual(book.inventory,inventory());
  checkSeal(book.reveal);
  const expected=new Set(seats.flatMap(s=>Object.keys(J.tasks).map(t=>s+'/'+t)));
  for(const {seat,task,model,state,calls,bids,inspection} of book.groups){
    assert.ok(expected.delete(seat+'/'+task));
    assert.equal(model,H.models[seat]);
    assert.ok(state.closed&&bids.length>0);
    assert.equal(calls[0].hash,K.sha(B.prompt(task,[],'',true)));
    let total=0,k=0;
    const turns=[];
    for(const c of calls){
      const s=B.state(turns);
      assert.ok(!s.closed);
      assert.match(c.hash,/^[0-9a-f]{64}$/);
      if(c.read||c.finish){
        assert.ok(!c.ids.length&&!(c.read&&c.finish));
        if(c.read){assert.ok(s.reads<2);K.excerpt(c.read.file,c.read.line)}
        if(c.finish)assert.ok(s.best);
      }
      assert.ok(c.ids.length<=6);
      const rows=[];
      for(const id of c.ids){
        assert.equal(id,++total);
        assert.ok(k<24&&total-1-k<16);
        const a=bids[k];
        if(a?.id!==id){rows.push({id});continue}
        assert.equal(a.number,++k);
        const parsed=J.parse(task,a.entry);
        assert.deepEqual(parsed.entry,a.entry);
        assert.equal(parsed.bill.cents,a.score.cents);
        assert.match(a.digest,/^[0-9a-f]{64}$/);
        assert.ok(Number.isInteger(a.score.points)&&a.score.points>=0&&a.score.points<=4);
        assert.ok(a.score.points?Number.isInteger(a.score.step)&&a.score.step>=1&&a.score.step<=8100:a.score.step===null);
        rows.push(a);
      }
      turns.push({...c,rows});
    }
    assert.equal(k,bids.length);
    assert.deepEqual(state,B.state(turns));
    assert.equal(bids.find(a=>a.id===state.best).score.cents,inspection.score.cents);
    assert.match(inspection.digest,/^[0-9a-f]{64}$/);
  }
  assert.equal(expected.size,0);
}
async function publish(preview=false){
  const groups=[];
  for(const task of Object.keys(J.tasks))for(const seat of seats){
    const g=collect(seat,task);
    if(!preview)assert.ok(g.state.closed&&g.bids.length,seat+' '+task+' 尚未结算');
    groups.push(g);
  }
  const out={kit:fingerprint(),inventory:inventory(),groups};
  if(preview)return out;
  out.reveal=readJSON(path.join(K.local,'sealed.json'));
  checkSeal(out.reveal);
  for(const g of groups){
    const a=g.bids.find(a=>a.id===g.state.best);
    const r=await J.run(g.task,a.entry,out.reveal[g.task]);
    g.inspection={score:r.score,digest:B.digest(r),summary:B.summary(r)};
  }
  validate(out);
  return out;
}
async function verify(book,filter){
  validate(book);
  let n=0;
  for(const g of book.groups){
    if(filter&&![g.seat,g.task].includes(filter))continue;
    const best=g.bids.find(a=>a.id===g.state.best);
    for(const a of [...g.bids,g.inspection]){
      const run=await J.run(g.task,a.entry??best.entry,a.entry?{}:book.reveal[g.task]);
      assert.deepEqual(a.score,run.score);
      // The JSON tape encodes rounded negative zero as zero.
      assert.deepEqual(a.summary,JSON.parse(json(B.summary(run))));
      assert.equal(a.digest,B.digest(run));
      n++;
    }
    console.log(g.seat,g.task,g.bids.length,'+ sealed check OK');
  }
  assert.ok(n>0);
  return n;
}
async function main(){
  const [mode,filter]=process.argv.slice(2);
  if(mode==='--verify')return console.log(await verify(read(),filter),'replays verified');
  if(mode==='--export'||mode==='--preview'){
    const preview=mode==='--preview';
    const out=await publish(preview);
    const text=encode(out);
    if(!preview)assert.doesNotMatch(text,/\\\\Users\\\\|\/Users\/|\b(?:authorization|api[_-]?key|password|secret)\b|https?:\/\//i);
    fs.writeFileSync(preview?path.join(K.local,'preview.js'):file,text);
    console.table(out.groups.map(g=>({task:g.task,seat:g.seat,...g.state})));
    return;
  }
  throw Error('用法：ledger.cjs --preview | --export | --verify [席号或题号]');
}
module.exports={read,validate,encode,verify,collect,publish,checkSeal};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});

'use strict';
// This importer needs private race logs. --verify, --stats and --angles use
// only the public drawings and the first round's frozen local simulator.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const K=require('./kit.cjs');
const B=require('./bench.cjs');
const H=require('./host.cjs');
const T=require('./tool.cjs');
const C=require('../songwan/contest.js');
const L=require('../songwan/ledger.cjs');
const json=JSON.stringify;
const file=path.join(__dirname,'records.js');
const header='globalThis.WorkshopRound = ';
const finished=(g)=>g.status!=='running';
const win=(g)=>g.attempts.find(a=>a.score?.points===(g.task==='timber'?3:1));
function encode(book){
  const rows=items=>'[\n'+items.map(a=>'  '+json(a)).join(',\n')+'\n]';
  const out=book.map(({attempts,extra,...meta})=>json(meta).slice(0,-1)+
    (extra?',"extra":'+rows(extra):'')+',"attempts":'+rows(attempts)+'}');
  return header+'[\n'+out.join(',\n').replaceAll('<','\\u003c')+'\n];\n';
}
function read(){
  const text=fs.readFileSync(file,'utf8').trim();
  assert.ok(text.startsWith(header)&&text.endsWith(';'));
  return JSON.parse(text.slice(header.length,-1));
}
// Reconstruct each call, including local patches and parameter sweeps.
// Store no model conversation, account data or paths in the public file.
function calls(seat,task,rows){
  const base=K.home(seat),turns=H.records(base,task);
  const tape=[];
  let cursor=0,previous='';
  for(const [i,t] of turns.entries()){
    const {model,raw,hash}=JSON.parse(fs.readFileSync(path.join(base,'calls',task,(i+1)+'-reply.json'),'utf8'));
    assert.equal(model,H.seats[seat][1]);
    const prior=rows.slice(0,cursor);
    assert.equal(B.sha(T.prompt(task,prior,turns.slice(0,i),previous)),hash);
    previous=raw;
    if(t.error){
      assert.throws(()=>T.unpack(raw,prior),e=>e.message===t.error);
      assert.equal(t.ids.length,0);
    }else{
      const {list,probe,scanning}=T.unpack(raw,prior);
      assert.ok(t.ids.length<=list.length);
      for(const [k,id] of t.ids.entries()){
        const a=rows[cursor++];
        assert.equal(a.id,id);
        if(a.proposal)assert.deepEqual(a.proposal,list[k]);
        else assert.ok(a.error);
      }
      if(t.ids.length<list.length)assert.ok(B.state(rows.slice(0,cursor)).closed);
      assert.equal(t.valid,rows.slice(prior.length,cursor).filter(a=>a.score).length);
      tape.push({hash,ids:t.ids,measured:!!probe,scan:scanning});
      continue;
    }
    tape.push({hash,ids:[],error:t.error});
  }
  return {turns,tape,cursor};
}
function row(a){
  const {id,number,error,entry,score,digest,data}=a;
  if(error)return {id,error};
  assert.deepEqual(entry,B.normalize(a.proposal));
  return {id,number,entry,score,digest,nearest:data.nearest,touch:data.touch,
    breaks:data.breaks.filter(Boolean).length,planAdjusted:a.proposal.plan!==entry.plan};
}
function extension(seat,task){
  if(seat!=='terra61'||task!=='timber')return;
  const root=K.home(seat),dir=path.join(root,'extra');
  assert.ok(fs.readFileSync(path.join(root,'extra.cjs')).equals(fs.readFileSync(path.join(__dirname,'extra.cjs'))));
  const {start}=JSON.parse(fs.readFileSync(path.join(dir,'start.json'),'utf8'));
  const rows=fs.readdirSync(dir).filter(s=>/^\d+$/.test(s)).sort((a,b)=>a-b)
    .flatMap(s=>B.history(path.join(dir,s),task));
  let n=0;
  return rows.map((a,i)=>{
    const elapsed=Date.parse(a.at)-start;
    assert.ok(elapsed>=0&&elapsed<600000);
    return {...row(a),id:i+1,number:a.score?++n:undefined,elapsed};
  });
}
function loadGroup(seat,task){
  const base=K.home(seat),direct=K.direct.includes(seat);
  const rows=B.history(path.join(base,'runs'),task);
  const {turns,tape,cursor}=direct?{cursor:rows.length}:calls(seat,task,rows);
  // The last in-flight command may still be producing trials.
  const recorded=rows.slice(0,cursor);
  const s=B.state(recorded);
  const status=s.won?'won':s.valid>=B.budget?'budget':s.errors>=B.maxErrors?'errors':
    turns&&!T.remaining(turns).turns?'turns':'running';
  const first=L.read().find(g=>g.task===task&&g.seat===seat);
  return {seat,task,name:K.seats[seat],mode:direct?'local':'tool',status,
    original:!!win(first),kit:direct?K.kit(base,true):undefined,calls:tape,extra:extension(seat,task),attempts:recorded.map(row)};
}
function collect(partial=false){
  const book=[];
  for(const task of Object.keys(K.tasks))for(const seat of Object.keys(K.seats)){
    const g=loadGroup(seat,task);
    if(!finished(g)&&partial)continue;
    assert.ok(finished(g),seat+' '+task+' 未结束');
    book.push(g);
  }
  return book;
}
function validate(book,partial=false){
  const first=L.read();
  const expected=new Set(Object.keys(K.tasks).flatMap(task=>Object.keys(K.seats).map(id=>id+'/'+task)));
  for(const g of book){
    const {seat,task,attempts,calls}=g;
    assert.ok(expected.delete(seat+'/'+task));
    assert.ok(finished(g));
    assert.equal(g.name,K.seats[seat]);
    assert.equal(g.mode,K.direct.includes(seat)?'local':'tool');
    assert.equal(g.original,!!win(first.find(h=>h.task===task&&h.seat===seat)));
    let left;
    if(g.mode==='tool'){
      assert.deepEqual(calls.flatMap(t=>t.ids),attempts.map(a=>a.id));
      const turns=[];
      for(const c of calls){
        assert.ok(T.remaining(turns).turns>0);
        assert.ok(/^[0-9a-f]{64}$/.test(c.hash));
        if(c.error)assert.equal(c.ids.length,0);
        else assert.ok(c.ids.length>0&&c.ids.length<=B.budget);
        turns.push({valid:c.ids.filter(id=>attempts[id-1].score).length});
      }
      left=T.remaining(turns);
    }else{
      assert.ok(/^[0-9a-f]{64}$/.test(g.kit));
      assert.equal(calls,undefined);
    }
    if(g.extra){
      assert.ok(seat==='terra61'&&task==='timber'&&g.status==='budget');
      let k=0;
      for(const [i,a] of g.extra.entries()){
        assert.equal(a.id,i+1);
        assert.ok(a.elapsed>=(g.extra[i-1]?.elapsed??0)&&a.elapsed<600000);
        assert.ok(Boolean(a.error)!==Boolean(a.score));
        if(a.score){
          assert.equal(++k,a.number);
          C.parse(task,json(a.entry));
          if(a.score.points===3)assert.equal(i+1,g.extra.length);
        }
      }
    }
    let valid=0,errors=0;
    for(const [i,a] of attempts.entries()){
      assert.equal(a.id,i+1);
      assert.ok(errors<B.maxErrors&&valid<B.budget);
      assert.ok(Boolean(a.error)!==Boolean(a.score));
      if(a.error){errors++;continue}
      assert.equal(++valid,a.number);
      C.parse(task,json(a.entry));
      assert.ok(/^[a-f0-9]{64}$/.test(a.digest));
      const {points,step}=a.score,max=task==='timber'?3:1;
      assert.ok(Number.isInteger(points)&&points>=0&&points<=max);
      assert.ok(!points?step===null:Number.isInteger(step)&&step>=1&&step<=8100);
      if(points===max)assert.equal(i+1,attempts.length);
    }
    const state=win(g)?'won':valid===B.budget?'budget':errors===B.maxErrors?'errors':left?.turns===0?'turns':'running';
    assert.equal(g.status,state);
  }
  assert.ok(new Set(book.map(g=>g.kit).filter(Boolean)).size<=1);
  if(!partial)assert.equal(expected.size,0);
}
async function verify(book,where){
  let count=0;
  for(const g of book){
    if(where&&where!==g.task&&where!==g.seat)continue;
    for(const a of [...g.attempts,...(g.extra||[])]){
      if(a.error)continue;
      const r=await C.run(g.task,json(a.entry)),label=g.seat+'/'+g.task+'/'+a.number;
      assert.equal(B.digest(r),a.digest,label);
      assert.deepEqual(C.score(g.task,r.result),a.score,label);
      assert.equal(a.nearest,r.result.nearest,label);
      assert.equal(a.touch,r.result.touch,label);
      assert.equal(a.breaks,r.result.breaks.filter(Boolean).length,label);
      count++;
    }
    console.log(g.task,g.seat,g.status,win(g)?.number??'-');
  }
  assert.ok(count>0);
  console.log(count,'valid trials verified');
}
function stats(book){
  const reports={};
  const count=(g,fn)=>g.filter(fn).length;
  for(const key of ['all','local','tool',...Object.keys(K.tasks),...Object.keys(K.seats)]){
    const groups=book.filter(g=>key==='all'||[g.mode,g.task,g.seat].includes(key));
    const rows=groups.flatMap(g=>g.attempts);
    reports[key]={n:groups.length,firstRound:count(groups,g=>g.original),
      firstDraft:count(groups,g=>win(g)?.id===1),
      ...Object.fromEntries([1,4,12,36].map(n=>['by'+n,count(groups,g=>win(g)?.number<=n)])),
      both:count(groups,g=>{
        const a=win(g);
        return a?.offsets&&Object.values(a.offsets).every(s=>s.points===a.score.points);
      }),
      valid:count(rows,a=>a.score),errors:count(rows,a=>a.error),shortened:count(rows,a=>a.planAdjusted),
      calls:groups.reduce((n,g)=>n+(g.calls?.length||0),0),limited:count(groups,g=>g.status==='turns')};
  }
  return reports;
}
async function angles(book,where,attach=false){
  const {offset}=require('../songwan/review.cjs');
  for(const g of book){
    if(where&&where!==g.task&&where!==g.seat)continue;
    for(const extra of [false,true]){
      if(extra&&!g.extra)continue;
      const group=extra?{...g,attempts:g.extra}:g;
      const a=win(group);
      if(!a)continue;
      const minus=await offset(group,-2),plus=await offset(group,2);
      if(attach)a.offsets={minus,plus};
      else{
        assert.deepEqual(a.offsets,{minus,plus},g.seat+'/'+g.task);
        console.log(json({seat:g.seat,task:g.task,extra,number:a.number,minus,original:a.score,plus}));
      }
    }
  }
}
// Additional calibration after the two registered endpoints. Separate
// fields keep the six exploratory tests out of the registered count.
async function sweep(book,where,attach=false){
  const {offset}=require('../songwan/review.cjs');
  for(const g of book){
    if(where&&where!==g.task&&where!==g.seat)continue;
    const a=win(g);
    if(!a)continue;
    const scores={};
    for(const d of [-1.5,-1,-.5,.5,1,1.5])scores[d]=await offset(g,d);
    if(attach)a.sweep=scores;
    else{
      assert.deepEqual(a.sweep,scores,g.seat+'/'+g.task);
      const tests={...scores,[-2]:a.offsets.minus,0:a.score,2:a.offsets.plus};
      const runs=[-2,-1.5,-1,-.5,0,.5,1,1.5,2].map(d=>tests[d].points===a.score.points?tests[d].step:null);
      console.log(json({task:g.task,seat:g.seat,runs}));
    }
  }
}
// Organizer-side retrospective. Do not overwrite a submission, replay a
// conversation or impute how a contestant would have reacted to new feedback.
async function rejections(){
  const T1=require('../songwan/trial.cjs');
  let rejected=0,eligible=0,passed=0;
  for(const g of L.read()){
    const batches=T1.read(g.seat,g.task);
    for(const a of g.attempts.filter(a=>a.error)){
      rejected++;
      const batch=batches[a.batch-1];
      assert.ok(batch,'需要第一轮本机交稿记录');
      const original=T1.unpack(batch.raw)[a.slot-1];
      try{B.parse(g.task,original)}catch{continue}
      const r=await C.run(g.task,json(B.normalize(original)));
      eligible++;
      if(r.result.ok)passed++;
      console.log(g.seat,g.task,a.batch,a.slot,[...original.plan].length,
        {step:r.result.step,touch:r.result.touch,nearest:r.result.nearest});
    }
  }
  console.log({rejected,eligible,passed});
}
async function main(){
  const [op,where]=process.argv.slice(2);
  if(op==='--rejections')return rejections();
  if(op==='--export'||op==='--preview'){
    const partial=op==='--preview';
    const book=collect(partial);
    validate(book,partial);
    if(!partial){
      await angles(book,null,true);
      await sweep(book,null,true);
    }
    const dest=partial?path.join(K.local,'preview.js'):file;
    fs.writeFileSync(dest,encode(book));
    console.log(book.length,'groups',dest);
    return;
  }
  const book=read();
  validate(book);
  if(op==='--verify')return verify(book,where);
  if(op==='--angles')return angles(book,where);
  if(op==='--sweep')return sweep(book,where);
  if(op&&op!=='--stats')throw Error('请选择 --stats / --verify / --angles / --sweep / --export / --preview / --rejections');
  console.table(stats(book));
  for(const g of book)console.log(g.task,g.seat,g.original?'pass':'fail',g.status,
    win(g)?.number??'-',win(g)?.entry.design.name??'-',g.attempts.map(a=>a.error?'×':a.score.points).join(''));
}
module.exports={collect,loadGroup,validate,verify,stats,win,angles,sweep,encode,read};
if(require.main===module)main().catch(e=>{console.error(e.message.slice(0,350));process.exitCode=1});

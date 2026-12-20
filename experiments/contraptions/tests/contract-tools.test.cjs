'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const B=require('../rounds/contracts/bench.cjs'),K=require('../rounds/contracts/kit.cjs');
const H=require('../rounds/contracts/seat.cjs');
const tmp=t=>{
  const d=fs.mkdtempDisposableSync(path.join(os.tmpdir(),'contract-'));
  t.after(()=>d.remove());return d.path;
};
test('both seats see the same public source, no organizer or private paths',t=>{
  const dir=path.join(tmp(t),'kit');
  const hash=K.install(dir);
  assert.equal(hash,K.sha(K.bundle().get('SHA256SUMS')));
  assert.ok(require(path.join(dir,'contraptions/rounds/contracts/judge.js')).tasks.precision);
  for(const name of K.bundle().keys())assert.doesNotMatch(name,/records|sealed|test|models|entries|\.local/);
  assert.throws(()=>K.excerpt('../README',1));
  assert.throws(()=>K.excerpt('constructor',1));
  assert.throws(()=>K.excerpt('kit',-1));
  assert.ok(K.excerpt('engine',1).includes('Physics'));
  for(const task of Object.keys(K.tasks)){
    const local=H.view(task,H.folder('codex',task,tmp(t)));
    assert.equal(local,H.view(task,H.folder('kimi',task,tmp(t))));
    assert.ok(local.includes('控制')&&local.includes('fan=5')&&local.length<6000);
  }
});
test('standalone prompts, invalid calls, caps and duplicate prevention are shared',async t=>{
  const base=tmp(t);
  let n=0;
  const send=(id,p)=>{
    assert.equal(id,'kimi');
    assert.ok(p.length<=12000&&!p.includes('定点拆迁'));
    if(++n===1)return '{"read":"dock","line":1}';
    if(n===2){assert.ok(p.includes('function inside'));return 'broken'}
    if(n===3)assert.ok(p.includes('broken'));
    return '{"design":{},"variants":[{},{}]}';
  };
  for(let j=0;j<2;j++)await H.host('kimi','unload',{base,send,log:()=>{}});
  const dir=H.folder('kimi','unload',base),turns=H.history(dir);
  assert.equal(turns.length,n);
  assert.equal(B.state(turns).errors,16);
  assert.equal(B.state(turns).fixes,2);
  assert.equal(B.state(turns).reads,1);
  assert.throws(()=>B.expand('{}',turns));
  assert.throws(()=>B.expand('{"finish":true}',[]));
  assert.throws(()=>B.expand('{"variants":[{},{},{},{},{},{}]}',[]));
  const six={rows:Array.from({length:6},(_,i)=>({id:i+1,score:{points:i%4,cents:500,step:1}}))};
  assert.equal(B.state(Array(4).fill(six)).closed,'trials');
  assert.equal(B.state(Array(8).fill({rows:[six.rows[0]]})).closed,'turns');
});
test('a corrected trial retains the winning draft when a cheaper design fails',async t=>{
  const base=tmp(t),seat='codex',task='precision';
  const dir=H.folder(seat,task,base);
  const design={name:'样件',parts:[{id:'A',at:[0,.45,0],size:[2.7,.6,2.1],material:'iron'}],links:[],
    axles:[-1.1,1.1].map(x=>({on:'A',at:[x,.42],radius:.42,speed:23}))};
  const propose=entry=>H.host(seat,task,{base,send:()=>JSON.stringify(entry),log:()=>{}});
  await propose({design,script:'left=noSuchVariable'});
  const prompt=H.view(task,dir);
  assert.match(prompt,/noSuchVariable/);
  await propose({ref:1,script:'left=x>28?1:0;right=left',probe:{body:'roof'},note:'留这个'});
  assert.match(H.view(task,dir),/留这个/);
  assert.equal(H.history(dir)[1].feedback.probe[0][2],4.2);
  design.parts[0].material='pine';
  const rows=await propose({design,script:'left=0;right=0'});
  assert.equal(B.state(rows).best,2);
  assert.equal(rows[1].rows[0].score.points,4);
  const end=await propose({finish:true});
  assert.equal(B.state(end).closed,'locked');
  assert.equal(B.state(end).best,2);
});

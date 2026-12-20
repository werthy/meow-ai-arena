'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const S=require('../rounds/forest/lab.js');
const H=require('../rounds/forest/host.cjs');
const truck=require('../rounds/forest/calibration.js');
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));

test('rehearsal draws match the published axes and never duplicate the practice set',()=>{
  const base=S.conditions(),known=new Set(S.samples().map(s=>JSON.stringify(S.conditions(s.changes))));
  for(const start of [100,200])for(let i=start;i<start+24;i++)known.add(JSON.stringify(S.sample(i)));
  const seen=new Set();
  for(let i=0;i<32;i++){
    const data=H.draw(),cases=H.cases(data);
    assert.equal(cases.length,4);
    assert.deepEqual(cases[0].changes,base);
    const changed=cases.map(({changes:c})=>Object.keys(base).filter(k=>c[k]!==base[k]));
    assert.deepEqual(changed,[[],['startX','startZ','heading'],['treeX','treeZ','mass'],Object.keys(base)]);
    for(const row of cases.slice(1))assert.ok(!known.has(JSON.stringify(row.changes)));
    assert.ok(!seen.has(H.hash(data)));seen.add(H.hash(data));
    const invalid=structuredClone(data);
    invalid.scenarios[1].berth=.3;
    assert.throws(()=>H.cases(invalid),/范围/);
  }
});

test('discardable contest locks one JSON per seat, detects changes and reveals only after grading',async t=>{
  // Neither this operator nor the independent verifier can read the real event.
  const tmp=fs.mkdtempDisposableSync(path.join(os.tmpdir(),'forest-rehearsal-'));
  t.after(()=>tmp.remove());
  const pub=path.join(tmp.path,'public.json'),dir=path.join(tmp.path,'local');
  const op=H.operator(dir,pub),commitment=op.seal();
  assert.throws(()=>op.seal(),/覆盖/);
  assert.deepEqual(Object.keys(read(pub)),['version','kit','judge','commitment']);
  assert.ok(op.status().kitMatches);
  assert.equal(op.status().locked,false);
  const privateFile=path.join(dir,'private.json'),secret=read(privateFile);
  assert.deepEqual(H.check(commitment,secret),H.cases(secret));
  assert.throws(()=>H.check({...commitment,judge:'changed'},secret),/版本/);
  assert.throws(()=>H.check(commitment,{...secret,salt:'0'.repeat(64)}),/赛前摘要/);
  const a=truck(true);
  assert.throws(()=>op.lock([{name:'bad',entry:{...a,seed:999}}]),/投稿/);
  assert.throws(()=>op.lock([{name:'same',entry:a},{name:'same',entry:a}]),/唯一/);
  assert.equal(op.status().locked,false);
  const {lock,seats}=op.lock([{name:'甲',entry:a},{name:'乙',entry:{...a,script:'left=0;point=99'}}]);
  assert.ok(op.status().locked);
  assert.equal(seats[0].sha256,H.hash(S.parse(a).entry));
  assert.throws(()=>op.lock([{name:'new',entry:a}]),/EEXIST/);
  await assert.rejects(op.grade('wrong'),/锁图/);
  const lockedFile=path.join(dir,'locked.json'),locked=read(lockedFile);
  fs.writeFileSync(lockedFile,JSON.stringify({...locked,entries:locked.entries.slice(1)}));
  await assert.rejects(op.grade(lock),/锁图/);
  assert.equal(op.status().graded,false);
  fs.writeFileSync(lockedFile,JSON.stringify(locked));
  const result=await op.grade(lock);
  assert.equal(result.table[0].name,'甲');
  assert.equal(result.table[0].runs,4);
  assert.equal(result.table[1].total,0);
  assert.ok(op.status().graded);
  await assert.rejects(op.grade(lock),/已有正式成绩/);
  const open=read(result.file);
  assert.equal(H.hash(open.reveal),commitment.commitment);
  assert.equal(open.results[0].rows[0].score.step,11435);
  assert.ok(open.results[1].rows.every(r=>r.error&&r.score.points===0));
  const verifier=H.operator(path.join(tmp.path,'empty'),pub);
  await assert.rejects(verifier.verify(result.file,'wrong'),/锁图/);
  const check=await verifier.verify(result.file,lock);
  assert.equal(check.sha256,result.sha256);
  open.reveal.salt='0'.repeat(64);
  fs.writeFileSync(result.file,JSON.stringify(open));
  await assert.rejects(verifier.verify(result.file,lock),/赛前摘要/);
});

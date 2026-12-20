'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const kit=require('../rounds/forest/kit.cjs');
const lab=require('../rounds/forest/lab.js');
const truck=require('../rounds/forest/calibration.js');

test('the published seal identifies the exact player manifest and referee',()=>{
  const seal=require('../rounds/forest/SEAL.json');
  assert.deepEqual(Object.keys(seal),['version','kit','judge','commitment']);
  assert.equal(seal.kit,kit.sha(kit.bundle().get('SHA256SUMS')));
  assert.equal(seal.judge,kit.judgeHash());
});
test('the validation comparison keeps hardware and price fixed and includes regressions',()=>{
  const bench=require('../rounds/forest/bench.cjs');
  const high=truck(true),aim=truck.aim();
  assert.notEqual(high.script,aim.script);
  assert.deepEqual({...high.design,name:aim.design.name},aim.design);
  assert.deepEqual(high.route,aim.route);
  const a=bench.rows('validation','high'),b=bench.rows('validation','aim');
  assert.equal(a.length,24);
  assert.deepEqual(a.map(o=>o.changes),b.map(o=>o.changes));
  const wins=rows=>rows.filter(o=>o.score.points===5).length;
  assert.deepEqual([wins(a),wins(b)],[14,18]);
  assert.equal(a[7].score.points,0);
  assert.equal(b[7].score.step,11846);
  const losses=a.filter((r,i)=>r.score.points===5&&b[i].score.points<5).map(r=>r.name);
  assert.deepEqual(losses,['208','222']);
});
test('one price, worst case first, then completed trips, total, price and time',()=>{
  const group=(points,cents=5000,step=10000)=>lab.aggregate(points.map(n=>({points:n,cents,step:n?step:null})));
  const ahead=(a,b)=>assert.ok(lab.compare(a,b)<0&&lab.compare(b,a)>0);
  ahead(group([2,2,2,2]),group([5,5,5,1]));
  ahead(group([1,1,1,5]),group([1,4,4,4]));
  ahead(group([2,4,5,5]),group([2,2,5,5]));
  ahead(group([5,5],4900),group([5,5],5000,5000));
  ahead(group([5,5],4900,5000),group([5,5],4900));
  assert.equal(lab.compare(group([0],3000),group([0],4000)),0);
  assert.throws(()=>lab.aggregate([]));
  assert.throws(()=>lab.aggregate([{points:5,cents:10},{points:4,cents:9}]));
  assert.throws(()=>lab.compare(group([0]),group([0,0])));
});
test('seed, manual settings and external traces reproduce the same start and outcome',async()=>{
  const entry=truck(),scene=lab.sample(7);
  const r=await lab.run(entry,scene,{record:true,limit:6});
  const q=await lab.sweep(entry,[{name:'seed',changes:scene},{name:'manual',changes:{...scene}}],{limit:6});
  const {name,...actual}=q.rows[0];
  assert.deepEqual(actual,lab.report(r));
  assert.deepEqual(q.rows[1],{name:'manual',...actual});
  assert.equal(q.summary.runs,2);
  const t=lab.trace(r,.7);
  assert.equal(t.frames[0][0],0);
  assert.equal(t.frames.at(-1)[0],6);
  assert.ok(t.frames.every(row=>t.columns.length===row.length&&row.every(Number.isFinite)));
  assert.throws(()=>lab.trace(r,0));
  assert.throws(()=>lab.trace({...r,frames:null}));
  await assert.rejects(lab.sweep(entry,[{name:'bad',changes:{treeZ:-60}}]));
  const fault={...entry,script:'left=0;right=0;if (baseX<22){point=99}'};
  const check=await lab.sweep(fault,[{name:'bad',changes:{startX:21}},{name:'normal',changes:{}}],{limit:1});
  assert.equal(check.rows.length,2);
  assert.match(check.rows[0].error,/路点/);
  assert.equal(check.rows[0].score.points,0);
  assert.equal(check.rows[1].error,undefined);
  await assert.rejects(lab.sweep(entry,lab.samples(),{limit:200}),/时长/);
});
test('the player receives a self-contained simulator but no rigs, inspection files or examples',()=>{
  const files=kit.bundle(),page=files.get('try.html');
  for(const name of ['START.md','WORKSHOP.md','RULES.md','sim.cjs','LICENSE','try.html','SHA256SUMS',
    'shared/physics/APACHE-2.0','shared/physics/THREE-LICENSE','shared/physics/kit.min.js',
    'contraptions/core/engine.js','contraptions/core/prices.js','contraptions/worlds/bay/land.js',
    'contraptions/challenges/forest/site.js','contraptions/challenges/forest/run.js'])assert.ok(files.has(name),name);
  assert.match(page,/id="licenses"/);
  assert.match(files.get('START.md'),/\]\(try\.html\)/);
  assert.match(files.get('START.md'),/\]\(RULES\.md\)/);
  assert.doesNotMatch(page,/<script\s+src=|<link rel="stylesheet"|file:\/\/\/|localhost:|<!-- ORGANIZER -->/i);
  assert.match(kit.html(true),/侧锯铲车/);
  for(const [name,data] of files){
    assert.doesNotMatch(name,/archive|entries|calibration|host|demo|secret|record|\.local|\.json$/i);
    assert.doesNotMatch(data,/高栏铲车|短栏铲车|侧锯铲车|寻树铲车|Bay\.calibration|短栏掉货|锯座比主铲|保密场地/);
    if(name!=='SHA256SUMS')assert.ok(files.get('SHA256SUMS').includes(kit.sha(data)+'  '+name+'\n'));
  }
});

test('unzip in isolation, verify, run and lock a single JSON, including a Python-style stream',t=>{
  const tmp=fs.mkdtempDisposableSync(path.join(os.tmpdir(),'north-woods-'));
  t.after(()=>tmp.remove());
  const cwd=path.join(tmp.path,'player');
  const python=args=>spawnSync('python',['-I','-B',...args],{windowsHide:true,encoding:'utf8'});
  const files=kit.bundle();
  if(python(['-V']).status===0){
    const out=kit.install(tmp.path);
    assert.deepEqual(kit.install(tmp.path),out);
    const unzipped=python(['-m','zipfile','-e',out.zip,cwd]);
    assert.equal(unzipped.status,0,unzipped.stderr);
    fs.writeFileSync(path.join(out.dir,'player-notes.txt'),'preserve me');
    assert.throws(()=>kit.install(tmp.path),/已变化/);
    assert.equal(fs.readFileSync(path.join(out.dir,'player-notes.txt'),'utf8'),'preserve me');
  }else{
    t.diagnostic('Python unavailable. Checking the unpacked files directly.');
    for(const [name,data] of files){
      const file=path.join(cwd,name);
      fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,data);
    }
  }
  const names=fs.readdirSync(cwd,{recursive:true}).filter(n=>fs.statSync(path.join(cwd,n)).isFile())
    .map(n=>n.split(path.sep).join('/'));
  assert.deepEqual(names.sort(),[...files.keys()].sort());
  for(const name of names)assert.equal(kit.sha(fs.readFileSync(path.join(cwd,name))),kit.sha(files.get(name)));
  function call(args,input='',success=true){
    const r=spawnSync(process.execPath,['sim.cjs',...args],{cwd,input,encoding:'utf8',windowsHide:true,
      env:{...process.env,NODE_PATH:'',NODE_OPTIONS:''}});
    assert.equal(r.status,success?0:1,r.stderr);
    if(!success){assert.equal(r.stdout,'');return r.stderr}
    return r.stdout.trim().split('\n').map(s=>JSON.parse(s));
  }
  const [v]=call(['verify']);
  assert.equal(v.sha256,kit.sha(files.get('SHA256SUMS')));
  assert.deepEqual(call(['cases','0']),[lab.sample(0)]);
  const entry=truck(true),file=path.join(tmp.path,'input.json');
  fs.writeFileSync(file,'\uFEFF'+JSON.stringify(entry));
  assert.equal(call(['check',file])[0].bill.cents,4941);
  const [record]=call(['submit',file,'final.json']);
  assert.equal(record.sha256,kit.sha(fs.readFileSync(path.join(cwd,'final.json'))));
  assert.match(call(['submit',file,'final.json'],'',false),/EEXIST/);
  const [actual]=call(['run','final.json','--set','mass=0.5']);
  assert.deepEqual(actual.score,{points:5,cents:4941,step:11445});
  assert.equal(actual.partial,false);
  fs.writeFileSync(path.join(cwd,'site.json'),JSON.stringify({heading:-6}));
  const [brief]=call(['run',file,'--scene','site.json','--limit','3','--trace','0.25']);
  assert.equal(brief.method,'impact');
  assert.equal(brief.scenario.heading,-6);
  assert.equal(brief.trace.frames.length,13);
  const [sweep]=call(['sweep',file,'--axis','mass=0.32,0.54','--limit','1']);
  assert.deepEqual(sweep.rows.map(o=>o.scenario.mass),[.32,.54]);
  assert.equal(sweep.rows[0].partial,true);
  const [seeds]=call(['sweep',file,'--seeds','0,7,9','--limit','1']);
  assert.deepEqual(seeds.rows.map(o=>o.scenario),[0,7,9].map(lab.sample));
  assert.match(call(['run',file,'--set','mass=0.8'],'',false),/范围/);
  assert.match(call(['run','-'],JSON.stringify({...entry,scenario:{}}),false),/投稿/);
  const stream=['{',...[
    {id:0,entry,limit:1,seed:7,changes:{mass:.5}},
    {id:1,entry,changes:{mass:1}},
    {id:2,entry,limit:1,trace:.2}
  ].map(o=>JSON.stringify(o))].join('\n');
  const out=call(['pipe'],stream+'\n');
  assert.equal(out.length,4);
  assert.ok(out[0].error);
  assert.deepEqual(out[1].result.scenario,{...lab.sample(7),mass:.5});
  assert.match(out[2].error,/范围/);
  assert.equal(out[3].result.trace.frames.length,6);
  fs.appendFileSync(path.join(cwd,'RULES.md'),'!');
  assert.match(call(['verify'],'',false),/已变更/);
});

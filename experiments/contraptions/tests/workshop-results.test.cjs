'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {bay}=require('../pack.cjs');
const C=require('../rounds/songwan/contest.js');
const old=require('../rounds/songwan/ledger.cjs');
const L=require('../rounds/workshop/ledger.cjs');
const R=require('../rounds/workshop/replay.js');
const scenes=require('../rounds/workshop/scenes.js');
const review=require('../rounds/workshop/review.cjs');
const source=name=>fs.readFileSync(path.join(__dirname,'../rounds/workshop',name),'utf8').replace(/\r\n/g,'\n');
const book=L.read(),catalog=R.build(book,old.read());
function lookup(task,id){
  const [seat,key]=id.split(/\.(.*)/s);
  const a=catalog.find(x=>x.seat===seat&&x.task===task)?.picks.find(a=>a.key===key);
  assert.ok(a,[task,id].join('/'));
  return a;
}
function entry(task,id){
  const a=lookup(task,id);
  const t=C.parse(task,JSON.stringify(a.entry));
  t.heading+=a.offset||0;
  return t;
}

test('all formal trials, first passes and independent directional replays are distinct',()=>{
  L.validate(book);
  assert.equal(L.encode(book),source('records.js'));
  const report=L.stats(book);
  assert.equal(report.all.n,21);
  assert.equal(report.all.firstRound,15);
  assert.equal(report.local.n,9);
  assert.equal(report.local.by36,8);
  assert.equal(report.timber.valid,122);
  assert.equal(report.timber.both,4);
  assert.equal(report.bell.by36,7);
  assert.equal(report.bell.both,1);
  assert.equal(report.kimi.by36,2);
  const {groups,tools}=review.totals(book);
  const x=groups.all;
  assert.deepEqual([x.old1,x.old4,x.old12,x.by1,x.by4,x.by12],[5,8,15,9,10,14]);
  const y=groups.bell;
  assert.deepEqual([y['±0.5'],y['±1'],y['±1.5'],y['±2'],y.all9],[7,5,3,1,0]);
  assert.equal(tools.calls,report.all.calls);
  assert.equal(x['±2'],report.all.both);
  assert.equal(report.all.valid,catalog.reduce((s,g)=>s+g.drawings.length,0));
  assert.equal(book.filter(g=>g.extra).length,1);
  for(const g of catalog){
    assert.ok(g.selected);
    assert.equal(g.selected.number,g.drawings.length);
    assert.equal(g.picks.filter(a=>a.offset).length,
      8*Number(g.status==='won')+2*Number(Boolean(g.extra)));
    for(const a of [...g.attempts,...(g.extra||[])]){
      for(const field of ['at','proposal','trace','data','context','raw'])assert.ok(!(field in a));
      if(a.score?.points!==(g.task==='timber'?3:1)){
        assert.equal(a.offsets,undefined);
        continue;
      }
      assert.deepEqual(Object.keys(a.offsets),['minus','plus']);
      if(g.attempts.includes(a))assert.equal(Object.keys(a.sweep).length,6);
      for(const x of Object.values({...a.offsets,...a.sweep})){
        assert.ok(Number.isInteger(x.points)&&x.points>=0&&x.points<=a.score.points);
        assert.ok(x.points?x.step>=1&&x.step<=8100:x.step===null);
      }
    }
  }
});

test('all featured pairings point at recorded entries and have ordered, reachable cues',()=>{
  const ids=new Set();
  for(const [task,a,b,title,cues] of scenes){
    const id=[task,a,b].join('/');
    assert.ok(!ids.has(id)&&title);
    ids.add(id);
    const end=[a,b].map(key=>{
      const v=lookup(task,key);
      const s=v.expected??v.score;
      return s.step?Math.min(2700,Math.ceil(s.step/3)+(task==='bell'?25:60)):2700;
    });
    assert.equal(cues[0][0],0);
    let last=-1;
    for(const [sec,text] of cues){
      assert.ok(sec>last&&text.length>8&&Math.round(sec*60)<=Math.max(...end),id);
      last=sec;
    }
  }
});

test('the on-screen comparison isolates physical fields, guidance and the exact script edits',()=>{
  const compare=(task,a,b)=>R.changes(entry(task,a),entry(task,b));
  assert.deepEqual(compare('bell','opus.13','opus.16'),{fields:[['接头 2 · 转速','2','1.2']],lines:[]});
  assert.deepEqual(compare('bell','astra63.1','astra63.1+2'),{fields:[['起步角度','180','182']],lines:[]});
  const diff=compare('mill','kimi.12','kimi.36');
  assert.deepEqual(diff.fields,[['路点 0','[-68,2]','[-72,2]'],['路点 15','[36,0]','[34,0]']]);
  assert.equal(lookup('mill','kimi.12').touch,lookup('mill','kimi.36').score.step);
  for(const [task,a,b] of scenes){
    const left=entry(task,a),right=entry(task,b);
    const {lines}=R.changes(left,right);
    if(!lines.length)assert.equal(left.script,right.script);
    else for(const [plan,other] of [[left,'+'],[right,'-']]){
      assert.equal(lines.filter(x=>x[0]!==other).map(x=>x[1]).join('\n'),plan.script.replace(/\r\n/g,'\n'));
    }
  }
  const scan=catalog.find(g=>g.task==='bell'&&g.seat==='dsh').drawings.slice(3,28);
  assert.equal(new Set(scan.map(a=>a.entry.script)).size,25);
  assert.equal(new Set(scan.map(a=>a.digest)).size,1);
});

test('the report has a working replay and exact score for each official group',()=>{
  const md=source('RESULTS.md');
  assert.ok(!/\{[a-z]+\}/.test(md));
  for(const g of catalog){
    const a=g.selected;
    const label=a.number+' 趟'+(g.status==='won'?' · '+(a.score.step/180).toFixed(2)+' 秒':'未过');
    const url='index.html#'+g.task+'/'+g.seat+'.'+(a.number===1?'old':1)+'/'+g.seat+'.'+a.number;
    assert.ok(md.includes('['+label+']('+url+')'),url);
  }
  for(const [,key] of md.matchAll(/\]\(index\.html#([^)]+)\)/g)){
    const [task,left,right,seconds='0']=key.split('/');
    const end=[left,right].map(id=>{
      const a=lookup(task,id),s=a.expected??a.score;
      return s.step?Math.ceil(s.step/3)+(task==='bell'?25:60):2700;
    });
    assert.ok(Number(seconds)>=0&&Number(seconds)*60<=Math.max(...end),key);
  }
  const all=L.stats(book).all;
  assert.ok(md.includes('正赛共 '+all.valid+' 趟有效模拟、'+all.errors+' 份登记报错'));
  assert.ok(md.includes('最终是 '+all.by36+' / 21'));
});

test('post-run checks cannot change a drawing or silently claim a different result',async()=>{
  const a=lookup('bell','astra63.1+2'),original=JSON.stringify(a.entry);
  const r=await R.replay('bell',a);
  assert.equal(r.entry.heading,182);
  assert.equal(r.result.nearest,1.8176);
  assert.equal(r.result.ok,false);
  assert.equal(JSON.stringify(a.entry),original);
  await assert.rejects(R.replay('bell',{...a,offset:3}),/未登记/);
  const hover=await review.cargo(lookup('timber','astra63.1'));
  assert.deepEqual(hover,{spatial:3,low:false});
  const car=await review.cargo(lookup('timber','opus.5'));
  assert.deepEqual(car,{spatial:3,low:true});
});

test('the workshop is an offline spectator bundle without operator logs, private paths or provider configuration',()=>{
  const html=bay('rounds/workshop');
  assert.doesNotMatch(html,/<script\s+src=|<link rel="stylesheet"|file:\/\/\/|localhost:|\.local\/workshop|--api-key|\.agent-models|Examples\.rover/i);
  assert.doesNotMatch(source('records.js'),/\\\\Users\\\\|\/Users\/|\b(?:authentication|authorization|api[_-]?key|token|password|secret)\b|https?:\/\//i);
  for(const key of ['id="licenses"','three.js authors','Apache License','meow-ai-arena contributors','Bay.workshop',
    'WorkshopRound','SongwanBook','Bay.routeMap','精选对局','图纸对照'])assert.ok(html.includes(key),key);
});

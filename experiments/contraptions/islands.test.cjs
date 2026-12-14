'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const I=require('./islands/bench.js');
const W=I.classic;
const slab=(m='pine')=>({name:'样品',parts:[I.part('底座',[0,0.5,0],[2,0.4,1],m)],axles:[],links:[]});
const jet=(x=0)=>({...slab(),fans:[{on:'底座',p:[x,0.5,0],power:8,angle:0}]});
const timer=(delay,duration=0)=>({type:'start',delay,duration});
I.sites.test={seconds:4,build(e){
  e.floor(-12,45);
  return {check(){if (e.main?.b.translation().x>=4) e.win()}};
}};
const run=(d,options)=>I.run(d,'test',options);
const pos=(r,i=0,k=0,t=r.ticks)=>r.frames[t*r.stride+i*7+k];
const last=(r,i)=>r.lengths[r.ticks*r.design.links.length+i];

test('legacy blueprints are compatible but the classic judge never acquires new rules',()=>{
  for (const d of Object.values(I.designs)) assert.ok(Math.abs(I.validate(d)-W.validate(d))<1e-6);
  assert.throws(()=>W.validate(slab('rubber')));
  assert.throws(()=>W.validate(jet()));
  assert.notEqual(I.run,W.run);
  assert.equal(W.materials.cork,undefined);
  for (const m of I.materialKeys) {
    const d=slab(m),p=d.parts[0];
    for (const shape of ['box','fall']) {
      p.shape=shape;
      const row=I.stock.rows(I.materials,p).find(x=>x.key===m);
      assert.equal(row.mass,I.validate(d));
    }
  }
});

test('budgets, tools, materials and triggers apply at import and dispatch',async()=>{
  const d=jet();
  d.fans[0].control={type:'water',sensor:'底座',delay:0.3,duration:0.7};
  const info=I.inspect(d);
  assert.equal(info.motors,1);
  assert.ok(Math.abs(info.mass-0.68)<0.00001);
  const no=rule=>assert.throws(()=>I.parse(JSON.stringify(d),rule));
  for (const k of ['switch','timer','fan']) no({allow:I.toolKeys.filter(z=>z!==k)});
  no({materials:['iron']});
  for (const k of ['thrust','fans','mass','motors','boards']) no({limits:{[k]:0}});
  await assert.rejects(run(d,{rule:{limits:{thrust:7.9}}}),/总推力/);
  assert.equal((await run(d,{rule:{limits:{thrust:8}}})).practice,true);
  for (const invalid of [{power:33},{angle:NaN},{p:[0,2,0]},{duration:2},
    {control:{type:'touch',sensor:'空气',delay:0,duration:0}}]) {
    assert.throws(()=>I.validate({...d,fans:[{...d.fans[0],...invalid}]}));
  }
  assert.throws(()=>I.kit({limits:{wheels:-1}}));
  assert.throws(()=>I.kit({materials:[]}));
  assert.throws(()=>I.validate({...slab(),axles:[{...I.pair('底座',0,0.5,0.3,8),far:30}]}));
  assert.throws(()=>I.parse(' '.repeat(32001)));
});

test('a wedge has half the volume and cannot carry bearings in empty space',async()=>{
  const d=jet();
  d.parts[0].shape='rise';
  assert.equal(I.boardMass(d.parts[0]),I.boardMass(slab().parts[0])/2);
  d.fans[0].p[0]=-0.7;
  assert.throws(()=>I.validate(d));
  delete d.fans;
  d.axles=[I.pair('底座',-0.55,0.5,0.25,0)];
  assert.throws(()=>I.validate(d));
  d.axles=[];
  assert.ok(pos(await run(d),0,1)<0.21);
});

test('two woods exchange places in the float and cantilever tests',async()=>{
  const result=async(id,m)=>(await I.bench(id,m,{record:false})).result;
  assert.ok((await result('float','pine')).height>-0.3);
  assert.ok((await result('float','beech')).height<-4);
  assert.ok((await result('float','cork')).height>0.1);
  assert.ok((await result('strain','pine')).breaks[0]>0);
  assert.equal((await result('strain','beech')).breaks[0],null);
  assert.equal((await I.bench('strain','pine',{arm:0.9})).result.breaks[0],null);
  assert.ok((await I.bench('strain','beech',{arm:2.1})).result.breaks[0]>0);
  assert.throws(()=>I.bench('strain','pine',{arm:-1}));
  assert.ok((await result('slide','wax')).far>(await result('slide','rubber')).far*10);
  assert.ok((await result('bounce','rubber')).bounce>1);
  assert.equal((await result('bounce','pine')).bounce,0);
});

test('application point changes torque and an unpowered fan stays dead',async()=>{
  const d=jet();
  const a=await run(d),b=await run(jet(0.8)),c=await run(d,{powered:false});
  assert.ok(a.result.high>8&&a.result.lean<1);
  assert.ok(b.result.high<3&&b.result.lean>120);
  assert.ok(c.result.high<1&&!c.signals.some(Boolean));
  assert.deepEqual(a.result,(await run(d,{record:false})).result);
});

test('clocks count physics steps and trigger once',()=>{
  const c=I.clock({type:'water',sensor:'a',delay:0.25,duration:0.5},180);
  const on=Array.from({length:240},(_,i)=>c(i,(kind,id)=>kind==='water'&&id==='a'&&(i===4||i===160)));
  assert.equal(on.indexOf(true),49);
  assert.equal(on.lastIndexOf(true),138);
  assert.equal(on.filter(Boolean).length,90);
});

test('rope transmits no compression and a winch shortens under contact control',async()=>{
  const d={name:'双滑块',parts:[I.part('甲',[-1.5,0.21,0],[1,0.4,1],'wax'),
    I.part('乙',[1.5,0.21,0],[1,0.4,1],'wax')],axles:[],links:[]};
  const l={kind:'rope',a:'甲',b:'乙',p:d.parts[0].at,q:d.parts[1].at,slack:0.4};
  d.links.push(l);
  const loose=await run(d);
  assert.equal(loose.result.peaks[0],0);
  assert.ok(Math.abs(pos(loose)+1.5)<0.01);
  Object.assign(l,{kind:'winch',speed:1,travel:2,control:{type:'touch',sensor:'乙',delay:0.4,duration:0.9}});
  const winch=await run(d);
  assert.ok(pos(winch)>-1.2);
  assert.equal(winch.events[1].step-winch.events[0].step,162);
  assert.ok(Math.abs(last(winch,0)-2.5)<0.001);
  l.travel=3.4;
  assert.throws(()=>I.validate(d));
});

test('a slider respects its stroke and a release works even with overloads disabled',async()=>{
  const d=slab('beech');
  d.parts.push(I.part('台面',[0,0.9,0],[1.2,0.4,1]));
  const j={kind:'slider',a:'底座',b:'台面',p:[0,0.7,0],speed:1,travel:2};
  d.links.push(j);
  assert.ok(Math.abs(pos(await run(d),1,1)-2.6)<0.02);
  assert.ok(pos(await run(d,{powered:false}),1,1)<0.7);
  d.links=[{...I.bolt(j.a,j.b,j.p),kind:'release',control:timer(0.5)}];
  const r=await run(d,{unbreakable:true});
  assert.equal(r.events[0].type,'release');
  assert.deepEqual(r.result.breaks,[91]);
  assert.ok(r.loads.at(-1)<0);
  assert.deepEqual((await run(d,{powered:false})).result.breaks,[null]);
});

test('four legs may break before a success, with deterministic frames',async()=>{
  const a=await run(I.designs.pine),b=await run(I.designs.pine);
  assert.ok(a.result.ok);
  assert.equal(a.events.filter(e=>e.type==='break'&&e.step<a.result.step).length,4);
  assert.deepEqual(a.result,b.result);
  assert.deepEqual(a.frames,b.frames);
  assert.deepEqual(a.events,b.events);
});

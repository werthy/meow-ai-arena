'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const I=require('./islands/lab.cjs');
const {combine,clip}=I.combine,D=I.desk;
const plug=(host,id,opts={})=>{
  const {face,d,kind}=I.pieces[id];
  return combine(host,d,{face,kind,...opts});
};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);

test('every module fits a plain beam and pays for all its components in an ordinary drawing',async()=>{
  for (const [id,p] of Object.entries(I.pieces)) {
    const h=D.blank(),before=structuredClone([h,p]),result=plug(h,id),{d,info}=result;
    assert.deepEqual([h,p],before);
    assert.equal(d.parts[0].id,h.parts[0].id);
    assert.equal(info.boards,1+p.d.parts.length);
    assert.equal(d.links.length,p.d.links.length+1);
    assert.deepEqual(result.warnings,[]);
    close(info.mass,I.validate(h)+I.validate(p.d));
    const read=I.parse(JSON.stringify(d));
    const r=await I.run(read,'studio',{track:I.yard.patterns.blank()});
    assert.ok(r.frames.every(Number.isFinite),id);
  }
});

test('duplicate names and control references are resolved inside the pasted subassembly',()=>{
  const h=D.blank();
  D.rename(h,0,'接力滑块');
  const a=plug(h,'sled');
  assert.equal(a.d.fans[0].control.sensor,'接力滑块2');
  const {d}=plug(a.d,'sled',{face:-1,flipX:true});
  assert.deepEqual(d.fans.map(f=>[f.on,f.control.sensor,f.angle]),[
    ['接力滑块2','接力滑块2',90],['接力滑块3','接力滑块3',-90]
  ]);
  assert.equal(d.links[1].b,'接力滑块3');
  const shelf=I.example('split'),before=structuredClone(shelf);
  assert.throws(()=>clip(shelf,'西车',['西车']),/感应梁/);
  const cut=clip(shelf,'东车',['东车']);
  assert.equal(cut.axles.length,2);
  assert.equal(cut.links.length,0);
  assert.equal(cut.axles[0].control.sensor,'东车');
  assert.throws(()=>clip(I.pieces.tower.d,0,['双段升降座','升降板']),/未接到/);
  assert.deepEqual(shelf,before);
});

test('reflection transforms pin limits, wheel speeds, wedge orientation and fan direction',()=>{
  const h=D.blank();
  const a=plug(h,'arm',{face:-1,flipX:true}).d.links[1];
  assert.equal(a.speed,-2);
  close(a.limits[0],-1.57);close(a.limits[1],0);
  const p=plug(h,'slide',{face:-1,flipX:true}).d.parts[1];
  assert.equal(p.shape,'rise');
  const wagon=D.clone(I.pieces.wagon.d);
  wagon.axles[0].far=12;
  for (const x of [-1,1]) for (const z of [-1,1]) {
    const opts={flipX:x<0,flipZ:z<0};
    const w=combine(h,wagon,{...opts,face:-2}).d.axles[0];
    assert.equal(w.speed,x*(z<0?12:9));
    assert.equal(w.far,x*(z<0?9:12));
    const src=I.example('strait');
    const f=combine(h,src,opts).d.fans[0],target=I.nozzle(src.fans[0]);
    const axis=I.nozzle(f);
    close(axis.x,x*target.x);close(axis.y,target.y);close(axis.z,z*target.z);
    assert.equal(f.on,'主梁2');
  }
});

test('vertical fitting moves the entire mechanism, preserving all original mounts',()=>{
  const a=plug(D.blank(),'drive').d;
  assert.throws(()=>plug(a,'wagon',{lift:false}),/装配区/);
  const {d,raised}=plug(a,'wagon');
  assert.ok(raised>0);
  close(d.links[0].p[1]-a.links[0].p[1],raised);
  close(d.fans[0].p[1]-a.fans[0].p[1],raised);
  close(d.parts[0].at[1]-a.parts[0].at[1],raised);
  close(d.axles[0].at[1]-d.axles[0].radius,0.01);
  assert.throws(()=>plug(a,'drive'),/重叠/);
  assert.throws(()=>plug(a,'drive',{offset:[NaN,0]}),/偏移/);
  assert.throws(()=>plug(a,'drive',{face:9}),/安装面/);
  assert.throws(()=>plug(a,'drive',{face:1,offset:[1,0]}),/贴合/);
  assert.throws(()=>plug(a,'drive',{anchor:'constructor'}),/接收梁/);
  assert.equal(I.validate(a)>0,true);
});

test('the parts bin cannot override level restrictions and a fitted boat can carry a heavier deck',async()=>{
  const h=D.blank();
  const fit=plug(h,'drive',{rule:I.sites.feet.kit});
  assert.ok(fit.warnings.some(w=>w.includes('风扇')));
  await assert.rejects(I.run(fit.d,'feet'),/风扇/);
  assert.ok(plug(h,'lift',{rule:{limits:{thrust:18}}}).warnings.some(w=>w.includes('总推力')));
  const testBoat=(d,level)=>I.run(d,'raft',{level,record:false}).then(r=>r.result);
  assert.ok((await testBoat(fit.d,1)).ok);
  h.parts[0].material='beech';
  const sunken=await testBoat(plug(h,'drive').d,-1);
  assert.ok(!sunken.ok&&sunken.far>6);
  const floating=plug(plug(h,'pontoon').d,'drive').d;
  assert.ok((await testBoat(floating,-1)).ok);
  assert.ok(!(await testBoat(floating,0)).ok);
});

'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const P=require('./node.cjs');
require('./gallery.js');
const {maps,ram,flash,belt,fork,play,preview,compile,hz,depart,end}=P;
const run=(i,p,record=false)=>play(maps[i],p,record);
const at=(i,k=0)=>P.gallery[i][k][1];
test('limits reject sweepers, intersecting machines, overlaps at spawn and invalid bursts',async()=>{
  const check=p=>compile(maps[0],p);
  assert.throws(()=>check([{...ram(),stroke:6}]),/行程/);
  assert.throws(()=>check([ram(),ram()]),/重叠/);
  assert.throws(()=>check([ram(),ram(2,1.55,180)]),/重叠/);
  assert.throws(()=>check([belt([0,-6],[0,0],7,5),belt([1,-6],[1,0],7,4)]),/重叠/);
  assert.throws(()=>check([{kind:'flip',level:4,at:1}]),/档位/);
  assert.throws(()=>check([{kind:'grab',path:[[0,0,10,0,5],[2,1,1,0,5],[4,1,10,0,5]]}]),/升降和开合/);
  assert.throws(()=>check([{kind:'ram',angle:NaN}]),/朝向/);
  assert.throws(()=>check([{kind:'sweep'}]),/未知/);
  await assert.rejects(run(0,[belt([0,-6],[0,0],7,5)]),/起点/);
});
test('five idle harbors, including the heaviest sea, never score cargo or lose a shop',async()=>{
  for(const m of maps){
    const {result:j}=await play(m,[]);
    assert.equal(j.score,0);assert(!j.pass&&j.safe&&j.intact);
    assert.equal(j.after,0);
  }
});
for(const [i,m] of maps.entries())test(m.name+' / a real delivery, blind machinery run and batch parity',async()=>{
  const plan=at(i,i===3?1:0);
  const site=preview(m,plan),r=await run(i,plan,true),j=r.result;
  assert.equal(r.frames.length,hz*end+1);assert.equal(r.stats.length,r.frames.length);
  assert(j.pass,'expected delivery at '+m.id+' '+j.after+'%');
  assert.deepEqual(j,(await run(i,plan)).result);
  for(const tick of [0,90,145,295,432,570,680,900]){
    const frame=site.frame(tick/hz);
    assert.deepEqual(frame.slice(0,site.parts.length),site.frame(0).slice(0,site.parts.length));
    for(let k=site.parts.length;k<site.firstBoat;k++){
      assert(frame[k].every((x,n)=>Math.abs(x-r.frames[tick][k][n])<1e-5));
    }
  }
  for(const [k,b] of j.boats.entries()){
    const ship=site.firstBoat+k;
    assert(b.event>depart*hz&&r.frames[b.event-1][ship][2]<P.finish&&r.frames[b.event][ship][2]>=P.finish);
    assert.equal(P.round(P.tilt(r.frames[b.peak][ship])),b.maxTilt);
    for(const id of b.arrived){
      for(let n=b.event-P.hold+1;n<=b.event;n++)assert(P.aboard(m.boats[k],r.frames[n][id],r.frames[n][ship]));
    }
  }
  assert.equal(j.shipped.length,new Set(j.shipped).size);
  if(i===2){
    // The load is really lifted into the air. Moving jaws have no cargo binding.
    const lifted=r.frames[5*hz].slice(0,site.count).filter(p=>p[1]>2.4&&p[2]>m.z+4);
    assert(lifted.length>10);
  }
});
test('the belt transfers debris across the warehouse and the new lot is an independent constraint',async()=>{
  const direct=(await run(1,[ram()])).result,relay=(await run(1,at(1))).result;
  assert(direct.after<60&&relay.after>80&&relay.conveyed.length>10);
  const j=(await run(1,flash(2))).result;
  assert(j.freight&&j.safe&&!j.clear&&!j.pass&&j.blocked.length>0);
});
test('one shared loading trace can pass on flat water and shed cargo on a wave',async()=>{
  const a=await run(3,[ram()],true),b=await play({...maps[3],wave:0},[ram()],true);
  assert.deepEqual(a.frames.slice(0,hz*depart+1),b.frames.slice(0,hz*depart+1));
  assert.equal(a.result.before,b.result.before);
  assert(!a.result.pass&&b.result.pass&&a.result.after<b.result.after-40);
  assert(a.result.unload.length>0);
});
test('two ships must each receive at least the minimum share',async()=>{
  const j=(await run(4,at(4,2))).result;
  assert(j.after>=P.target&&j.intact&&!j.split&&!j.pass);
  const n=await run(4,fork());
  assert(n.result.split&&n.result.pass);
});

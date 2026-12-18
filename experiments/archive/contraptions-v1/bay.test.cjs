'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const map=require('./islands/bay/land.js');
const B=require('./islands/bay/entry.js');
const S=require('./islands/bay/scout.js');
const C=require('./islands/bay/cloth.js');

test('the full terrain, local control language and viewer travel in one offline page',()=>{
  const pack=require('./pack.cjs'),html=pack.bay();
  assert.doesNotMatch(html,/<script\s+src=|<link rel="stylesheet"/i);
  assert.ok(!pack.playerFiles().some(name=>name.includes('bay')));
  for(const text of ['id="licenses"','StreetKit.freshPhysics','松湾城','Bay.town','B.attempt','B.compile','B.north','B.scout.survey','慢看离地']){
    assert.ok(html.includes(text),text);
  }
});

test('the bay shares exact ground triangles with the map and has clear settlement greens',()=>{
  const {west,east,north,south,step,faces,points,ground,places,blocks,contains}=map;
  assert.equal((east-west)*(south-north),224*176);
  assert.equal(faces.length,6*(east-west)*(south-north)/step**2);
  for(let i=0;i<faces.length;i+=3){
    const sum=k=>points[faces[i]*3+k]+points[faces[i+1]*3+k]+points[faces[i+2]*3+k];
    assert.ok(Math.abs(ground(sum(0)/3,sum(2)/3)-sum(1)/3)<1e-5);
  }
  for(const {name,x,z} of Object.values(places)){
    assert.ok(!blocks.some(b=>contains(b,x,z,4)),name);
    for(let a=-4;a<=4;a++)for(let b=-4;b<=4;b++){
      assert.equal(ground(x+a,z+b),ground(x,z),name);
    }
  }
  assert.ok(ground(places.pasture.x,places.pasture.z)-ground(places.mill.x,places.mill.z)>10);
  for(const b of blocks.filter(b=>b.kind==='house'))assert.ok(map.toRoad(b.x,b.z)>b.w/2);
});

test('the old mill stays up by itself, and the front gate needs no driver',async()=>{
  const quiet=await B.run(null);
  assert.equal(quiet.result.down,false);
  assert.deepEqual(quiet.events,[]);
  const front=B.entry('quay');
  const r=await B.run(front.design,{from:'quay',heading:180,limit:9});
  assert.ok(r.result.ok&&r.result.entered<r.result.touch&&r.result.touch<r.result.step);
  assert.ok(r.result.step/180<7);
  assert.deepEqual((await B.run(front.design,{from:'quay',heading:180,limit:9,
    pilot:B.compile(front.script,front.design)})).frames,r.frames);
});

test('bounded numeric scripts have fresh state, writable commands and read-only sensors',()=>{
  const d=B.rover(),src='m0 = m0 + 1\nleft = m0/10\nif (t > 0) {right = -left} else {right = abs(-1)}';
  const run=B.compile(src,d);
  const s={point:0,t:0};
  assert.deepEqual(run(s),{point:0,left:0.1,right:1});
  assert.deepEqual(run({...s,t:1}),{point:0,left:0.2,right:-0.2});
  assert.deepEqual(B.compile(src,d)(s),{point:0,left:0.1,right:1});
  assert.equal(B.compile('left = 0.5; left1 = left1 / 2',d)(s).left1,0.25);
  assert.equal(B.compile('left = (1 || 1/0) ? 0.7 : 0',d)(s).left,0.7);
  assert.throws(()=>B.compile('left = 1 / 0',d)(s),/计算/);
  for(const bad of ['x = 1','while (1) {}','left = this','left = Math.random()','left = window',
    'left = 1; point.x = 50','left = __proto__','left = 0.4 +','right = constructor',
    'if (t) { left = 0','left = 0'.repeat(800),'left = '+'-'.repeat(55)+'1',
    'left = fan0','left = right9','point = 0']){
    assert.throws(()=>B.compile(bad,d),/脚本/);
  }
  assert.throws(()=>B.validate({from:'mill'}),/出发地/);
  assert.throws(()=>B.validate({route:[[1000,0]]}),/路点/);
  assert.throws(()=>B.validateEntry({...B.entry(),script:'left = -Infinity'}),/脚本/);
});

test('feedback is held for nine physics steps, clipped to the installed limit and powerless when disconnected',async()=>{
  const d=B.rover(),args={limit:2,from:'quay',heading:180};
  const samples=[];
  const hi=await B.run(d,{...args,pilot:s=>{assert.ok(Object.isFrozen(s));samples.push(s);return {left:100,right:80}}});
  assert.equal(samples.length,40);
  assert.equal(samples[0].x,68);
  assert.equal(samples[1].t,0.05);
  assert.equal(samples.at(-1).t,1.95);
  assert.equal(hi.meters[3].left,1);
  assert.deepEqual(hi.frames,(await B.run(d,args)).frames);
  const no=await B.run(d,{...args,pilot:()=>({left:1,right:1})},{powered:false});
  assert.ok(no.result.travel<0.05);
  const route=[[52,5]];
  const reverse=await B.run(d,{...args,route,pilot:()=>({left:-1,right:-1})});
  assert.ok(reverse.frames[reverse.stride*90]>70);
  await assert.rejects(B.run(d,{...args,pilot:()=>({left:NaN})}),/指令/);
  await assert.rejects(B.run(d,{...args,pilot:()=>({point:-1})}),/路点/);
});

test('waypoints alone have no physical effect on an identical motor sequence',async()=>{
  const d=B.rover(),trial={limit:4,pilot:()=>({left:0.8,right:0.63})};
  const a=await B.run(d,trial),b=await B.run(d,{...trial,route:[[2,30],[80,6]]});
  assert.deepEqual(a.frames,b.frames);
  const c=await B.run(d,{limit:4,pilot:()=>({left:0.8,right:0.8})});
  assert.notDeepEqual(a.frames,c.frames);
});

test('same recorded commands reproduce the baseline frame for frame, until wheel size changes',async()=>{
  const source=B.entry(),save=[];
  const original=await B.attempt(source,{save});
  assert.equal(save.length,45*20);
  assert.ok(original.result.ok&&original.result.entered<original.result.touch);
  assert.ok(original.meters[Math.ceil(original.result.entered/3)].distance>175);
  assert.deepEqual(original.frames,(await B.attempt(JSON.parse(JSON.stringify(source)),{playback:save})).frames);
  const larger={...source,design:B.rover(0.71)};
  const a=await B.attempt(larger,{record:false,playback:save});
  const b=await B.attempt(larger);
  assert.equal(a.result.entered,null);
  assert.equal(a.result.ok,false);
  assert.equal(b.result.ok,true);
  const i=Math.ceil(b.result.step/3+120)*b.stride;
  assert.ok(1-2*(b.frames[i+3]**2+b.frames[i+5]**2)<0);
});

test('north trail entries use the same drawing and route, but one can back out of a jam',async()=>{
  const stuck=B.north(false),retry=B.north();
  assert.deepEqual(stuck.design,retry.design);
  assert.deepEqual(stuck.route,retry.route);
  const a=await B.attempt(stuck),b=await B.attempt(retry);
  const first=b.meters.findIndex((m,i)=>m.left!==a.meters[i].left);
  assert.ok(first>12*b.fps&&first<13*b.fps);
  assert.equal(b.frames.findIndex((v,i)=>v!==a.frames[i])/b.stride|0,first);
  assert.equal(a.result.entered,null);
  assert.ok(a.meters.at(-1).speed<0.1);
  assert.ok(b.meters[14*60].left<0&&b.meters[14*60].right<0);
  assert.ok(b.result.ok);
});

test('three route costs see only geometry and the driver starts each run facing east',async()=>{
  const {ground,west,east,north,south,blocks}=map;
  const grid=S.survey({ground,west,east,north,south,blocks:blocks.map(({x,y,z,w,h,d})=>({x,y,z,w,h,d}))});
  const plans=['short','open','gentle'].map(key=>S.entry(grid,'pasture',key,false));
  const [short,open,gentle]=plans;
  for(const {route,...same} of plans){
    assert.deepEqual(same,{from:'pasture',heading:0,design:B.rover(),script:B.driver(true)});
    assert.ok(route.length&&route.length<=40);
  }
  assert.ok(open.route.some(([x,z])=>Math.abs(x)<10&&z< -25));
  assert.ok(gentle.route.some(([x,z])=>Math.abs(x)<10&&z>25));
  const miss=await B.attempt(short);
  assert.equal(miss.result.entered,null);
  assert.equal(miss.result.ok,false);
  for(const plan of [open,gentle]){
    const r=await B.attempt(JSON.parse(JSON.stringify(plan)));
    const {ok,entered,longest}=r.result;
    assert.ok(ok&&entered>0);
    // Both pass the eastern arch at street level, even though one drove north.
    const i=Math.ceil(entered/3)*r.stride;
    assert.ok(r.frames[i]>42&&r.frames[i+1]<1&&Math.abs(r.frames[i+2])<5.5);
    assert.ok(longest.steps>0&&longest.start+longest.steps<entered);
    assert.equal(r.meters[Math.ceil((longest.start+longest.steps)/3)].airSteps,0);
    if(plan===open){
      assert.equal(longest.steps,108);
      assert.ok(Math.abs(longest.span-7.67)<0.01);
      const again=await B.attempt(S.entry(S.survey(map),'pasture','open',false),{record:false});
      assert.deepEqual(again.result,r.result);
    }
  }
});

test('a sail on the original terrain goes over the back wall, with no special thrust or route data',async()=>{
  const {settings}=require('./islands/bay/cloth.cjs');
  const first=[...settings(false)],second=[...settings(true)];
  assert.equal(first.length,312);
  assert.equal(second.length,230);
  for(const [key,group] of [['clothA',first],['clothB',second]]){
    const e=C.entry(key),{design}=e;
    assert.ok(group.some(o=>Object.entries(o).every(([k,v])=>C.profiles[key][k]===v)));
    assert.deepEqual(design,C.entry().design);
    assert.equal(e.heading,0);
    assert.equal(e.from,'pasture');
    assert.deepEqual(e.route,[]);
    assert.equal(design.parts.length,1);
    assert.equal(design.parts[0].rig,'sail');
    assert.equal(design.axles.length,2);
    assert.deepEqual(design.fans,[]);
    const r=await B.attempt(JSON.parse(JSON.stringify(e)));
    const {longest:a,entered,touch,ok}=r.result;
    assert.ok(ok&&entered<touch);
    assert.ok(a.start<entered&&entered<a.start+a.steps);
    assert.ok(a.steps>1000&&a.span>55);
    const i=Math.ceil(entered/3)*r.stride;
    assert.ok(r.frames[i]< -4.5&&r.frames[i+1]>5.5&&Math.abs(r.frames[i+2])<20);
    assert.equal(r.wind,null);
    assert.equal(r.meters[Math.ceil((a.start+a.steps)/3)].airSteps,0);
    if(key==='clothB'){
      const top=t=>{
        const offset=t*r.stride;
        return 1-2*(r.frames[offset+3]**2+r.frames[offset+5]**2);
      };
      assert.ok(top(9*60)<-0.8&&top(12*60)>0.99);
      continue;
    }
    const stop=await B.attempt(C.entry(key,'side'));
    const full=await B.attempt(C.entry(key,'full'));
    assert.ok(r.meters.slice(12*60,20*60).every(m=>Math.abs(m.up)<0.25));
    assert.ok(r.meters[20*60].near<r.meters[12*60].near-5);
    const firstChange=alt=>Math.floor(alt.frames.findIndex((v,i)=>v!==r.frames[i])/r.stride);
    assert.equal(firstChange(stop),655);
    assert.deepEqual(stop.result.longest,a);
    assert.equal(stop.result.entered,entered);
    assert.equal(stop.result.touch,null);
    assert.ok(stop.result.nearest>10);
    assert.equal(firstChange(full),151);
    assert.equal(full.result.entered,null);
    assert.ok(full.result.longest.span<20);
    delete design.parts[0].rig;
    const plain=await B.attempt(e,{record:false});
    assert.equal(plain.result.entered,null);
  }
});

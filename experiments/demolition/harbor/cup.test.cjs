'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const P=require('./node.cjs');
require('./gallery.js');require('./cup.js');require('./sea.js');require('./effects.js');
const {manifest,hash}=require('./pack.cjs'),{sum}=require('./judge.cjs');
const {players,hidden}=PortCup,all=P.maps.concat(hidden);
const trials=require('./entries/trials.json'),bench=require('./bench.json');
const read=f=>fs.readFileSync(__dirname+'/'+f,'utf8');
test('three programs, practice allowance, frozen pack and per-scene totals',()=>{
  assert.deepEqual(manifest(hidden),require('./freeze.json'));
  assert.deepEqual(hidden,require('./hidden.json'));
  assert.deepEqual(players.map(p=>p.id),['A','B','C']);
  assert.deepEqual(players.map(p=>p.attempts),[63,64,64]);
  for(const p of players){
    assert.equal(hash(read('entries/'+p.id+'.cjs')),p.digest);
    assert.equal(p.attempts,trials[p.id].length);
    assert.equal(p.practice,sum(p.rounds.slice(0,5)));
    assert.equal(p.total,sum(p.rounds.slice(5)));
    assert.equal(p.rounds.length,10);
    for(const [i,{plan,result:j}] of p.rounds.entries()){
      assert.equal(P.compile(all[i],plan).cost,j.cost);
      assert.equal(j.score,bench.find(r=>r.group==='cup'&&r.key.join(',')===[p.id,i,'full'].join(',')).score);
      assert.equal(new Set(j.shipped).size,j.shipped.length);
      assert(j.safe);
    }
  }
});
test('all static page dependencies are local, and the UI references existing controls',()=>{
  const html=read('../harbor.html'),ids=Array.from(html.matchAll(/ id="([^"]+)"/g),m=>m[1]);
  assert.equal(ids.length,new Set(ids).size);
  for(const [,f] of html.matchAll(/(?:src|href)="([^"]+)"/g)){
    assert(!f.includes('://'));
    assert(fs.existsSync(__dirname+'/../'+f.split('#')[0]),f);
  }
  for(const file of ['app.js','panels.js'])for(const [,id] of read(file).matchAll(/\$\('([^']+)'\)/g))
    assert(ids.includes(id),id);
});
test('paired controls preserve the initial load and represent all original submissions',()=>{
  assert.deepEqual(bench.map(({group,key})=>[group,key]),require('./bench.cjs').cases().map(j=>[j.group,j.key]));
  for(const r of bench){
    if(r.group==='cup'&&r.key[2]==='calm'){
      const [id,i]=r.key;
      assert.equal(r.before,players.find(p=>p.id===id).rounds[i].result.before);
    }else if(r.group==='sea'){
      const [,d,y]=r.key;
      assert.equal(r.before,bench.find(m=>m.group==='ram'&&m.key.join(',')===[3,d,y].join(',')).before);
    }
  }
});
test('variable-speed rehearsal spends time on motion and stays synchronized across views',()=>{
  const one=P.preview(P.maps[0],[P.ram()]);
  const two=P.preview(P.maps[0],P.gallery[0][1][1]);
  const solo=P.rehearsalClock([one]);
  assert(solo.seconds>3&&solo.seconds<3.3);
  assert(solo.advance(0,1.5)/P.hz<3);
  const clock=P.rehearsalClock([one,two]),reverse=P.rehearsalClock([two,one]);
  assert(clock.seconds>3.8&&clock.seconds<4.1);
  assert(clock.advance(1.5*P.hz,.7)<2.5*P.hz);
  let k=0;
  for(let n=0;n<100;n++){
    const next=clock.advance(k,.05);
    assert.equal(next,reverse.advance(k,.05));
    assert(next>=k&&next<=P.depart*P.hz);k=next;
  }
  assert.equal(k,P.depart*P.hz);
});
test('stern review locates the heavy loft exiting the correct boat and entering the water',async()=>{
  for(const i of [6,9]){
    const s=all[i],{plan,result}=players[1].rounds[i],site=P.preview(s,plan);
    const replay=await P.play(s,plan,true);
    assert.deepEqual(replay.result,result);
    const [loss]=P.freightEvents(site,replay);
    assert.equal(loss.name,'屋顶小屋');assert.equal(loss.pct,24.65);
    assert.equal(loss.ship,i===6?0:1);
    assert(loss.out<loss.wet&&loss.wet<result.boats[loss.ship].event);
    const inside=k=>P.aboard(s.boats[loss.ship],replay.frames[k][loss.id],replay.frames[k][site.firstBoat+loss.ship]);
    assert(inside(loss.out-1));assert(!inside(loss.out));
    const [x,y,z]=loss.point;
    assert(y<Port.surface(s,loss.wet/P.hz,x,z));
    assert(replay.frames.at(-1)[loss.id][1]<-9);
  }
});

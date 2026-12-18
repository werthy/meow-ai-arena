const test=require('node:test'),assert=require('node:assert/strict');
const {scenes}=require('./practice.cjs'),hidden=require('./hidden.json');
require('./bench.js');require('./players.js');
require('./outtakes.js');
const {all,demos,rows}=FairBench;

test('frozen scenes, score sum and finite range for every recorded plan',()=>{
  assert.deepEqual(require('./pack.cjs').manifest(hidden),require('./freeze.json'));
  assert.deepEqual(all,[...scenes,...hidden]);
  assert.equal(new Set(all.map(s=>s.mode)).size,4);
  for(const player of FairPlayers){
    const total=player.rounds.slice(4).reduce((n,r)=>n+Math.round(100*r.result.score),0);
    assert.equal(total/100,player.total);
  }
  for(const r of [...rows.flat(),...FairPlayers.flatMap(p=>p.rounds.map(r=>r.result))]){
    assert(r.score>=0&&r.score<=100);
    assert.equal(r.points.reduce((n,v)=>n+Math.round(v*100),0)/100,r.score);
    assert.equal(new Set(r.damage.map(d=>d.id)).size,r.damage.length);
  }
});

test('eight fully dynamic scenes remain upright when untouched',async()=>{
  for(const s of all){
    const r=await Festival.play(s,[]);
    assert.equal(r.result.score,0);
    assert.equal(r.result.damage.length,0);
    r.pieces.forEach((p,i)=>assert(Math.abs(r.frames[0][i][1]-p.y)<.05));
  }
});

test('indirect impact physically scatters strawberries, with exact batch / replay parity',async()=>{
  const r=await Festival.play(all[0],demos[16][1],true);
  assert.deepEqual(r.result,rows[0][16]);
  assert.equal(r.frames.length,1351);
  const fruit=r.pieces.map((p,i)=>p.kind==='berry'?i:-1).filter(i=>i>=0);
  assert.equal(fruit.length,6);
  for(const i of fruit)assert(r.frames.some(f=>f[i][1]<1));
  // The rightmost point of the blade never reaches the original cake shop.
  assert(r.frames.every(f=>f.at(-1)[0]+2.6<11-5.64/2));
  assert(r.result.damage.some(d=>r.pieces[d.id].kind==='wall'));
});

test('pendulum joint follows the bridge on a moving, rotating rigid body',async()=>{
  const r=await Festival.play(all[1],demos[17][1],true);
  const i=r.pieces.findIndex(p=>p.kind==='bell'),j=r.pieces[i].hinge;
  function tip([x,y,z,a,b,c,q],length){
    return [x+2*length*(a*b-c*q),y+length*(1-2*(a*a+c*c)),z+2*length*(b*c+a*q)];
  }
  for(const f of r.frames){
    const p=tip(f[i],2),q=tip(f[j],-.22);
    assert(Math.hypot(...p.map((x,k)=>x-q[k]))<.18);
  }
});

test('a small protrusion costs fractional points and protected pieces are excluded from target mass',()=>{
  const pieces=[{x:0,y:5,z:0,w:1,h:1,d:1},{x:0,y:5,z:0,w:1,h:1,d:1,group:'heritage',loss:.8}];
  const score=(h,damage=[])=>FairJudge.score(pieces,[[0,h,0,0,0,0,1]],0,damage);
  assert.equal(score(2).score,100);
  assert.equal(score(3).done,50);
  assert.equal(score(3.5).done,0);
  assert.equal(score(2,[{id:1}]).score,80);
});

test('featured accidents match the seats’ logged practice plans and full replay',async()=>{
  const inputs=require('./entries/trials.json');
  for(const o of Outtakes){
    assert.deepEqual(inputs[o.seat][o.trial-1],{i:o.i,plan:o.plan});
  }
  for(const n of [6,8]){
    const o=Outtakes.find(r=>r.seat==='B'&&r.trial===n);
    const run=await Festival.play(scenes[o.i],o.plan,true);
    assert.deepEqual(run.result,o.result);
    assert.equal(run.result.damage.length,n===6?13:50);
    if(n===8){
      const carton=run.pieces.findIndex(p=>p.kind==='carton');
      assert(run.frames.some(f=>Math.abs(f[carton][0]+11)>1));
    }
  }
});

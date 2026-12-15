'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const I=require('./islands/lab.cjs'),R=I.range,M=I.matrix;
const timber=()=>R.sample('timber').lanes[0];

test('the exact dial setting remains present at either boundary and coarse grids never round it away',()=>{
  const t=R.sample('tray').lanes[0];
  for (const drop of [0.02,0.06,1.32,1.34,4.98,5]) {
    const input={...t,spec:{...t.spec,drop}};
    const p=M.plan(input,{x:'drop',y:'mass',nx:9,ny:7,dx:10,dy:2});
    assert.equal(p.cells.length,63);
    assert.equal(new Set(p.cells.map(c=>JSON.stringify(c.spec))).size,63);
    assert.equal(p.cells.filter(c=>c.current).length,1);
    assert.deepEqual(p.cells.find(c=>c.current).spec,input.spec);
    assert.equal(p.horiz.values[p.horiz.offset],drop);
    assert.ok(p.horiz.values.every(v=>v>=0.02&&v<=5));
  }
  const row=M.plan(t,{x:'mass',nx:7});
  assert.equal(row.cells.length,7);
  assert.throws(()=>M.chosen(row,0),/先试跑/);
  for (const bad of [{x:'wind',y:'wind'},{x:'bar'},{x:'constructor'},{x:'mass',nx:50},{x:'wind',dx:0},
    {x:'rise',y:'drop',nx:9,dx:20}]) assert.throws(()=>M.plan(t,bad));
});

test('a measured square reproduces the same exact readings on replay, including with a light backwards push',async()=>{
  const source=timber(),orig=structuredClone(source);
  const p=await M.sweep(source,{x:'step',y:'speed',nx:3,ny:3},{
    progress:(c,n)=>{
      assert.equal(n,9);
      source.d.parts[0].material='iron';
      source.spec.speed=2;
      c.spec.wind=3;
      c.reading.lean=-1;
    }
  });
  const cell=(i,j)=>p.cells[i+3*j];
  assert.deepEqual(p.d,orig.d);
  assert.deepEqual(cell(1,1).spec,orig.spec);
  assert.ok(cell(1,1).reading.lean>90);
  assert.ok(cell(2,1).reading.lean<30);
  assert.ok(cell(2,0).reading.lean>120);
  assert.ok(cell(1,2).reading.lean<45);
  const row=M.chosen(p,4),r=await R.experiment(row.d,row.spec);
  assert.deepEqual(M.read(r),cell(1,1).reading);
  assert.deepEqual(Object.keys(M.metrics),Object.keys(cell(1,1).reading));
  assert.equal(cell(1,1).reading.boxX,null);
  assert.equal(cell(1,1).reading.count,0);
  row.d.name='另存';
  assert.notEqual(p.d.name,row.d.name);
});

test('partial sweeps do not continue after cancellation and a missing event is distinct from zero',async()=>{
  const t=R.sample('tray').lanes[0],seen=[];
  const r=await M.sweep(t,{x:'drop',y:'mass',nx:7,ny:7},{
    progress:async(c,n)=>{assert.equal(n,49);seen.push(c.index)},cancel:()=>seen.length>=3});
  assert.equal(r,null);
  assert.deepEqual(seen,[0,1,2]);
  const p=await M.sweep(t,{x:'drop',nx:3});
  assert.ok(p.cells[0].reading.depart>3);
  assert.equal(p.cells[1].reading.depart,null);
  assert.ok(p.cells.every(c=>c.reading.count===1));
  assert.ok(p.cells[0].reading.boxY<0.5&&p.cells[1].reading.boxY>2);
});

'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const { cards,points,choose,offsets }=require('./tour.cjs');
const { publicRows,open,mixed }=require('./tour.json');

test('changing the first objective reuses all 396 public runs',()=>{
  const all=cards();
  assert.equal(new Set(all.map(r=>r.id)).size,132);
  assert.equal(offsets.length,20);
  assert.ok(offsets.every(o=>o.shift!==0));
  const rows=all.flatMap(c=>{
    const a=publicRows[c.id];
    return [a.slice(0,2),a.slice(2,4),a.slice(4,6)];
  });
  for(const [s,catchFirst] of [[open,false],[mixed,true]]) {
    const {team,...expected}=s;
    assert.deepEqual(choose(all,rows,catchFirst),expected);
  }
  assert.deepEqual(points([[null,90],[130,0],[300,0]],true),[810,130,300]);
  assert.deepEqual(points([[null,89],[130,0],[300,0]],true),[null,130,300]);
});

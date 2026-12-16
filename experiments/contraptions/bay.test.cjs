'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const map=require('./islands/bay/land.js');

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

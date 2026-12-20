'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const I=require('../core/kit.js');
const P=require('../core/prices.js');
const A=require('../rounds/contracts/audit.cjs');
const base=()=>({name:'测试',parts:[{id:'板',at:[0,1,0],size:[1,1,1],material:'pine'}],links:[],axles:[]});

test('all hardware is priced, real volume and exposed sail area count separately',()=>{
  for(const kind of [...I.materialKeys,...I.linkKinds,'gas','sail','axle','coil','belt','fan','thrust'])
    assert.ok(P.rates[kind]>0);
  const d=base(),p=d.parts[0];
  assert.equal(P.quote(d).cents,200);
  p.rig='gas';
  assert.equal(P.quote(d).cents,700);
  p.shape='rise';
  assert.throws(()=>P.quote(d),/方梁/);
  p.rig='sail';p.coil={pole:-2};
  assert.deepEqual(P.quote(d).lines.map(l=>[l.key,l.cents]),[['pine',100],['sail',141],['coil',600]]);
  p.material='glass';
  assert.throws(()=>P.quote(d),/材料/);
});
test('quotes aggregate SKUs, charge installed power and enforce the cap to a cent',()=>{
  const d=base();
  d.parts[0].size=[0.14,0.14,0.14];
  d.parts.push({...d.parts[0],id:'尾',at:[-0.14,1,0]});
  d.links.push({a:'板',b:'尾',kind:'bolt',p:[-0.07,1,0]});
  d.fans=[{on:'板',p:[0,1,0],power:32,angle:90,control:{type:'start',delay:12,duration:0.1}}];
  const saved=structuredClone(d);
  assert.equal(P.check(d,2151).cents,2151);
  assert.throws(()=>P.check(d,2150),/需省 0.01/);
  assert.throws(()=>P.check(d,NaN),/预算/);
  assert.deepEqual(d,saved);
  d.price=0;
  assert.throws(()=>P.quote(d),/未知字段/);
});
test('two historical rounds can be repriced without exhibition entries or invalid drawings',()=>{
  const all=A.collect();
  assert.equal(all.length,409);
  const before=all.filter(a=>a.round===1),after=all.filter(a=>a.round===2);
  assert.equal(A.summarize(before,Infinity).wins,40);
  assert.equal(A.summarize(before,10000).groups,8);
  assert.equal(A.summarize(after,Infinity).full,7);
  assert.equal(after.filter(a=>a.won&&a.boards===1).length,8);
  assert.deepEqual(A.summarize(after,10000),{drawings:195,wins:7,groups:7,fanless:5,full:0});
  assert.equal(after.find(a=>a.won&&a.seat==='kimi'&&a.task==='mill').cents,1754);
  assert.equal(after.find(a=>a.won&&a.seat==='astra63'&&a.task==='bell').cents,12614);
});
test('repricing retains the best affordable submitted plan and preserves original records',()=>{
  const Q=require('../rounds/contracts/reprice.js');
  const book=require('../rounds/contracts/ledger.cjs').read();
  const original=JSON.stringify(book),groups=Q.candidates(book.groups);
  const active=groups.map(group=>group.find(a=>a.fixed));
  const rows=[...book.inventory,...active];
  assert.deepEqual(Q.assess(rows,10000).totals,[8,7,4]);
  assert.deepEqual(Q.assess(rows,0).totals,[0,0,0]);
  assert.deepEqual(Q.assess(rows,5000).totals,[3,7,4]);
  for(const a of rows)assert.equal(Q.assess([a],10000).entries[0].value,a.cents);
  for(const group of groups){
    const a=group.find(b=>b.fixed);
    assert.deepEqual(Q.choose(group,10000),a);
    assert.equal(Q.choose(group,a.cents).id,a.id);
    assert.notEqual(Q.choose(group,a.cents-1)?.id,a.id);
  }
  assert.deepEqual(groups.map(g=>Q.choose(g,2500)?.id),[20,undefined,12,26]);
  const alt=Q.choose(groups[3],10000,{...P.rates,iron:0});
  assert.deepEqual([alt.id,alt.points,alt.cents],[5,4,1871]);
  assert.equal(JSON.stringify(book),original);
});

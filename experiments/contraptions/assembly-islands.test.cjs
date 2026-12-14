'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const I=require('./islands/lab.cjs');
require('./islands/desk.js');
const D=I.desk,stock=I.kit();
test('the self-contained islands build has no network assets and carries both licences',()=>{
  const {islands,workshop,playerFiles}=require('./pack.cjs');
  const html=islands();
  assert.ok(html.includes('奇械群岛'));
  assert.ok(html.includes('I.openLab=')&&html.includes('I.edit=')&&html.includes('I.view='));
  assert.ok(html.includes('I.designer=')&&html.includes('Y.sketch=')&&html.includes('islands-track-1'));
  assert.ok(html.includes('Apache License')&&html.includes('three.js'));
  assert.doesNotMatch(html,/<script\s+src=|<link\s+rel="stylesheet"/i);
  assert.equal((html.match(/<script>/g)||[]).length,(html.match(/<\/script>/g)||[]).length);
  assert.ok(!workshop().includes('I.openLab='));
  assert.ok(!playerFiles().some(name=>name.includes('islands')));
});
test('editing a grounded lift propagates to the platform without sinking the foot',()=>{
  const d=I.example('lift');
  D.resize(d,0,1,0.45);
  assert.deepEqual(d.parts.map(p=>p.at[1]),[0.235,0.61,0.88]);
  assert.deepEqual(d.links.map(l=>l.p[1]),[0.46,0.76]);
  I.validate(d);
  D.slide(d,0,[0.5,0,0]);
  assert.equal(d.parts[2].at[0],1.4);
  I.validate(d);
});
test('mirroring a wing restores a functional twin-engine design after deletion',async()=>{
  const d=I.example('land');
  D.remove(d,'parts',2);
  assert.equal(d.fans.length,1);
  D.mirror(d,1);
  assert.equal(d.fans[1].on,d.parts[2].id);
  assert.equal(d.fans[0].p[2],-d.fans[1].p[2]);
  assert.equal((await I.run(d,'land')).result.ok,true);
  assert.throws(()=>D.mirror(d,1),/空间/);
  D.resize(d,0,2,0.73);
  assert.equal(d.parts[1].at[2],-0.84);
  assert.equal(d.fans[1].p[2],0.84);
  I.validate(d);
});
test('a split retains the original skin volume and coordinates but gives the front axle a new owner',async()=>{
  const d=I.example('ferry');
  const previous=I.inspect(d),at=d.axles.map(a=>a.at);
  D.split(d,0,'release',stock);
  assert.equal(I.inspect(d).mass,previous.mass);
  assert.deepEqual(d.axles.map(a=>a.at),at);
  assert.equal(d.axles[1].on,d.parts[1].id);
  assert.equal(d.links[0].kind,'release');
  d.links[0].control=D.trigger('touch',d.parts[1].id);
  D.rename(d,1,'前车');
  assert.equal(d.links[0].control.sensor,'前车');
  assert.equal(d.axles[1].on,'前车');
  D.star(d,1);
  assert.equal(d.parts[0].id,'前车');
  I.validate(d);
});
test('a fresh build can add and convert each joint, then position a fan or a pair of wheels',()=>{
  const d=D.blank();
  D.addPart(d,0,2,'pole','bolt',stock);
  for (const kind of I.linkKinds) {
    D.convert(d,0,kind,stock);
    assert.equal(d.links[0].kind,kind);
    I.validate(d);
  }
  D.newFan(d,1);D.move(d,'fans',0,'p',[0,1.1,0]);
  D.slide(d,1,[0.5,0,0]);
  assert.equal(d.fans[0].p[0],0.5);
  D.newAxle(d,0);D.newAxle(d,0);
  I.validate(d);
  D.addLink(d,0,d.parts[1].id,'rope',stock);
  assert.equal(d.links.at(-1).kind,'rope');
  D.remove(d,'parts',1);
  assert.equal(d.fans.length,0);
  I.validate(d);
});
test('mounted points on a slope stay on its solid half',()=>{
  const d=D.blank();
  D.addPart(d,0,2,'slope','bolt',stock);
  D.newFan(d,1);
  const p=d.parts[1];
  D.move(d,'fans',0,'p',[-1,5,1]);
  assert.ok(I.solid(d.fans[0].p,p));
  I.validate(d);
});

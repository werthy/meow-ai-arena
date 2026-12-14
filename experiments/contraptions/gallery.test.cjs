'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const I=require('./islands/catalogue.js');
const G=I.catalogue;

test('the catalogue indexes initial settings and complete drafts for every condition without looking at answers',()=>{
  for (const level of [-1,0,1]) {
    const rows=G.list(I.sites.duet.kit,[],level);
    assert.equal(rows[0].from,'01 第一艘船');
    assert.equal(rows.length,I.yard.catalog().length+Object.keys(I.pieces).length);
    assert.equal(new Set(rows.map(e=>e.id)).size,rows.length);
    for (const e of rows) {
      assert.deepEqual(e.info,I.inspect(e.d));
      if (!e.o) continue;
      assert.deepEqual(e.d,I.sample(e.o.from,e.o.index,e.o.start,level));
      assert.deepEqual(e.issues,I.violations(e.info,I.sites.duet.kit));
    }
    for (const tool of I.toolKeys) {
      const hits=G.filter(rows,{tool});
      assert.ok(hits.length,tool);
      assert.ok(hits.every(e=>e.info.used.includes(tool)));
    }
    for (const stock of I.materialKeys) assert.ok(G.filter(rows,{stock}).length,stock);
  }
});

test('combine shape, stock, source, component and independent text terms, then apply the current rule',()=>{
  const rows=G.list(I.sites.dive.kit);
  const opts={style:'wheel-less',tool:'belt',stock:'pine',source:'samples',query:'  木脚   转轴 '};
  assert.deepEqual(G.filter(rows,opts).map(e=>e.id),['gait-0','gait-1']);
  assert.equal(G.filter(rows,{...opts,fit:true}).length,0);
  assert.deepEqual(G.filter(rows,{source:'parts',style:'passive',tool:'strut',fit:true}).map(e=>e.id),['bracket']);
  assert.equal(G.filter(rows,{style:'passive',tool:'coil'}).length,0);
  assert.equal(G.filter(rows,{tool:'fan',style:'single',stock:'beech'}).some(e=>e.id==='raft-0'),true);
  const shelf=[null,{d:{broken:true}},{d:I.desk.blank()}];
  const fresh=G.list(I.kit(),shelf);
  const [row]=G.filter(fresh,{source:'shelf'});
  assert.equal(row.id,'saved-2');
  row.d.parts[0].material='iron';
  assert.equal(shelf[2].d.parts[0].material,'pine');
  fresh.find(e=>e.id==='bracket').d.links.pop();
  assert.equal(I.pieces.bracket.d.links.length,3);
});

test('a strut under the arm can push up, an equally long rope below it cannot',async()=>{
  const p=I.pieces.bracket;
  const design=I.combine.combine(I.desk.blank(),p.d,{face:p.face}).d;
  const arm=async(d)=>{
    const r=await I.run(d,'studio',{track:I.yard.patterns.blank()});
    assert.equal(r.result.breaks.some(Boolean),false);
    return r.frames[60*r.stride+2*7+1];
  };
  assert.ok(await arm(design)>1.65);
  for (const link of design.links.slice(-2)) {link.kind='rope';link.slack=0}
  assert.ok(await arm(design)<1);
  design.links.length-=2;
  assert.ok(await arm(design)<1);
});

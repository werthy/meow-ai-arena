// A test set contains only tasks. Keep the drawing and trial observations
// independent, including when a standalone custom track is one of the tasks.
(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./patterns.js'):Workshop;
  const Y=I.yard,format='islands-set-1',limit=6;
  const fail=msg=>{throw Error(msg)};
  function shape(o,keys) {
    if (!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!keys.includes(k))) {
      fail('联试文件包含未知字段，题单只接受题目和零件表');
    }
  }
  function task(row) {
    shape(row,['id','level','track']);
    const {id,level}=row;
    if (id==='studio') {
      if (level!==0||!row.track) fail('自制关需要完整场地，档位填 0');
      return {id,level,track:Y.normalize(row.track)};
    }
    if (!I.levels.some(s=>s.id===id)||![-1,0,1].includes(level)||row.track!==undefined) fail('联试关卡或档位不存在');
    return {id,level};
  }
  const siteOf=r=>r.id==='studio'?Y.compile(r.track):I.sites[r.id];
  const caption=(r,s=siteOf(r))=>s.title+' · '+s.variants[r.level+1];
  function normalize(raw) {
    shape(raw,['format','name','tasks','kit']);
    if (raw.format!==format) fail('需要奇械群岛联试题单');
    if (typeof raw.name!=='string'||!raw.name.trim()||raw.name.length>24) fail('题单名为 1 至 24 字');
    if (!Array.isArray(raw.tasks)||!raw.tasks.length||raw.tasks.length>limit) fail('联试请选 1 至 '+limit+' 道题');
    shape(raw.kit,['allow','materials','limits']);
    if (!Array.isArray(raw.kit.allow)||!Array.isArray(raw.kit.materials)||raw.kit.allow.length>I.toolKeys.length||
        raw.kit.materials.length>I.materialKeys.length||!raw.kit.limits) fail('联试零件表不完整');
    return {format,name:raw.name.trim(),tasks:Array.from(raw.tasks,task),kit:I.kit(raw.kit)};
  }
  function parse(text) {
    if (typeof text!=='string'||text.length>48000) fail('题单文件最多 48000 字');
    return normalize(JSON.parse(text));
  }
  function intersect(tables) {
    const allow=I.toolKeys.filter(id=>tables.every(k=>k.allow.includes(id)));
    const materials=I.materialKeys.filter(id=>tables.every(k=>k.materials.includes(id)));
    const limits={};
    for (const table of tables) for (const [k,v] of Object.entries(table.limits)) {
      limits[k]=Math.min(limits[k]??Infinity,v);
    }
    if (!materials.length) fail('题目之间没有共同材料。请换题或放宽附加限制。');
    return I.kit({allow,materials,limits});
  }
  function inspect(raw,d) {
    const spec=normalize(raw);
    const sites=spec.tasks.map(siteOf);
    const kit=intersect([spec.kit,...sites.map(s=>s.kit)]);
    const info=d?I.inspect(d):null;
    const problems=table=>info?I.violations(info,table):[];
    return {spec,sites,kit,info,reasons:problems(kit),extra:problems(spec.kit),blocked:sites.map(s=>problems(s.kit))};
  }
  async function run(d,raw,{record=false,progress=null,cancel=null}={}) {
    const drawing=structuredClone(d),{spec,kit}=inspect(raw,drawing);
    I.validate(drawing,kit);
    const rows=[];
    for (const [i,{id,level,track}] of spec.tasks.entries()) {
      if (cancel?.()) return null;
      const r=await I.run(structuredClone(drawing),id,{level,track,rule:kit,record});
      if (cancel?.()) return null;
      rows.push(r);
      await progress?.(i,r);
    }
    if (cancel?.()) return null;
    return {rows,spec,kit,passed:rows.filter(r=>r.result.ok).length};
  }
  function make(name,tasks,kit) {
    return normalize({name,format,tasks,kit:I.kit(kit)});
  }
  const all=id=>[-1,0,1].map(level=>({id,level}));
  const template=name=>({id:'studio',level:0,track:Y.patterns[name]()});
  I.circuit={format,limit,normalize,parse,task,siteOf,caption,intersect,inspect,run,make,all,template};
  if (typeof module!=='undefined') module.exports=I;
})();

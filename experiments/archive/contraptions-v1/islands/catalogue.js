// Index actual, unmodified drawings at their starting dial setting. A match
// is a parts-list check only. No physics, solution search or award here.
(function () {
  'use strict';
  const node=typeof module!=='undefined',I=node?require('./patterns.js'):Workshop;
  if (node) require('./parts-bin.js');
  const shape={
    'wheel-less':'无轮',wheeled:'有轮',passive:'无动力件',motor:'有动力件',
    single:'单块梁',cluster:'多块梁',flat:'全平板',prism:'带斜面'
  };
  const material=k=>I.materials[k].label;
  function tags(info) {
    return [info.wheels?'wheeled':'wheel-less',info.motors?'motor':'passive',info.boards===1?'single':'cluster',
      info.used.includes('wedge')?'prism':'flat'];
  }
  function samples(level=0) {
    return I.yard.catalog().map(o=>{
      const site=I.sites[o.from];
      const from=String(site.number).padStart(2,'0')+' '+site.title;
      return {id:o.from+'-'+o.index,source:'samples',from,o,level,d:I.sample(o.from,o.index,o.start,level),
        face:2,note:o.lesson};
    });
  }
  function list(rule,shelf=[],level=0) {
    const entries=samples(level);
    for (const p of Object.values(I.pieces)) entries.push({...p,source:'parts',from:'机构箱',d:structuredClone(p.d)});
    shelf.forEach((p,j)=>{
      if (!p?.d) return;
      try {I.validate(p.d)} catch {return}
      entries.push({id:'saved-'+j,source:'shelf',from:'图纸柜',face:2,d:structuredClone(p.d),
        note:'自己保存的副本。拆下某几块梁时，要同时保留需要的转轴、感应梁和连接关系。'});
    });
    return entries.map(e=>{
      const info=I.inspect(e.d),style=tags(info),issues=I.violations(info,rule);
      const text=[e.d.name,e.from,e.o?.title,...style.map(k=>shape[k]),...info.stock.map(material),
        ...info.used.map(k=>I.tools[k]),...e.d.parts.map(p=>p.id)].join(' ').toLowerCase();
      return {...e,info,style,issues,text};
    });
  }
  function filter(rows,{source,style,tool,stock,fit,query=''}={}) {
    const words=query.toLowerCase().trim().split(/\s+/);
    return rows.filter(e=>(!source||source===e.source)&&(!style||e.style.includes(style))&&
      (!tool||e.info.used.includes(tool))&&(!stock||e.info.stock.includes(stock))&&
      (!fit||!e.issues.length)&&words.every(w=>e.text.includes(w)));
  }
  I.catalogue={samples,list,filter,tags,shape,material};
  if (node) module.exports=I;
})();

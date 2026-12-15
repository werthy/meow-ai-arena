// One persistent renderer for the gallery. Only copy the twelve current
// thumbnails, yielding between pairs, and reuse the same canvas to inspect.
(function () {
  'use strict';
  const I=Workshop,G=I.catalogue,{$,el,button,choice,decorate,format}=I.ui;
  const root=$('gallery'),pageSize=12;
  root.innerHTML=
    '<div class="dialogTop"><h2 id="galleryTitle">样机图鉴</h2><span id="galleryCount" role="status"></span>'+
    '<span class="filler"></span><select id="gallerySort" aria-label="排序"><option value="mix">先看特色</option>'+
    '<option value="map">按关卡</option><option value="light">按质量</option><option value="complex">多梁优先</option></select>'+
    '<button class="circle" data-dismiss data-i="close" aria-label="关闭图鉴"></button></div>'+
    '<div id="galleryFilters"><div class="row"><input type="search" id="galleryFind" placeholder="搜名字、梁名、材料…" aria-label="搜索样机">'+
    '<select id="gallerySource" aria-label="图纸来源"></select><select id="galleryShape" aria-label="构造"></select>'+
    '<select id="galleryTool" aria-label="零件"></select><select id="galleryStock" aria-label="材料"></select></div>'+
    '<div class="row"><label><input type="checkbox" id="galleryFit"><span id="galleryHere"></span></label>'+
    '<span class="filler"></span><button id="galleryReset" class="bare" data-i="replay">清空筛选</button></div></div>'+
    '<div id="galleryGrid"></div>'+
    '<div id="galleryNav" class="row"><button class="circle" id="galleryPrev" aria-label="上一页" data-i="prev"></button>'+
    '<strong id="galleryPage"></strong><button class="circle" id="galleryNext" aria-label="下一页" data-i="next"></button></div>'+
    '<div id="galleryItem"><div id="galleryStage" class="benchField">'+
    '<canvas id="galleryModel" aria-label="拖动旋转，滚轮缩放"></canvas><canvas id="galleryLabels" aria-hidden="true"></canvas>'+
    '<button id="galleryBack" data-i="prev">返回图鉴</button><small>拖动旋转 · 滚轮缩放</small></div>'+
    '<div id="galleryData"><small id="galleryFrom"></small><h2 id="galleryName"></h2><p id="galleryLesson"></p>'+
    '<div id="galleryTuner"><div class="row"><label for="galleryDial"></label><output for="galleryDial"></output></div>'+
    '<input type="range" id="galleryDial"></div><p id="galleryWeight"></p><div id="galleryTags"></div>'+
    '<p id="galleryRule"></p><div id="galleryActions" class="row"></div></div></div>';
  const grid=$('galleryGrid'),stage=$('galleryModel'),dial=$('galleryDial'),actions=$('galleryActions');
  const src=$('gallerySource'),shape=$('galleryShape'),tool=$('galleryTool'),stock=$('galleryStock');
  const find=$('galleryFind'),fit=$('galleryFit');
  const sort=$('gallerySort');
  const picks=['gait-0','airpost-0','pillow-1','sail-1','split-1','viaduct-1','lift-0','feet-0','haul-0','duet-0','balloon','bracket'];
  choice(src,[['','所有来源'],['samples','关卡样机'],['parts','机构箱'],['shelf','图纸柜']],'');
  choice(shape,[['','所有构造'],...Object.entries(G.shape)],'');
  choice(tool,[['','所有零件'],...Object.entries(I.tools)],'');
  choice(stock,[['','所有材料'],...I.materialKeys.map(k=>[k,G.material(k)])],'');
  decorate(root);
  let view,app,rows,page,which,items,focused,savedScroll,raf,queue,cache;
  function show(d,reset=true) {
    view??=I.view(stage,$('galleryLabels'));
    const r=I.fixture.preview(d,['parts',0],2,{});
    r.thumbnail=true;
    view.load(r,reset);
    if (reset) view.sync({mode:'wide',yaw:0.44,pitch:0.33,scale:0.83});
    else view.draw(0);
  }
  function paint() {
    if (!root.open||which) return;
    for (let i=0;i<2&&queue.length;i++) {
      const [e,c]=queue.shift();
      if (!c.isConnected) continue;
      show(e.d);
      c.getContext('2d').drawImage(stage,0,0,c.width,c.height);
      c.dataset.ready='yes';cache.set(e.id,c);
    }
    if (queue.length) raf=requestAnimationFrame(paint);
  }
  function drawPage() {
    cancelAnimationFrame(raf);queue=[];
    const count=items.length,pages=Math.ceil(count/pageSize);
    $('galleryCount').textContent=count+' / '+rows.length+' 张';
    $('galleryPrev').disabled=page===0;
    $('galleryNext').disabled=page+1>=pages;
    $('galleryPage').textContent=(pages?page+1:0)+' / '+pages;
    grid.replaceChildren();
    if (!count) grid.append(el('p','noMatches',src.value==='shelf'&&!rows.some(e=>e.source==='shelf')?
      '图纸柜还没有图。先在关卡里保存一份自己的设计。':'没有匹配的初始图纸。可以去掉一项筛选，或直接拆出合规的部分。'));
    for (const e of items.slice(page*pageSize,page*pageSize+pageSize)) {
      const card=button('',()=>detail(e,card),'modelCard'),art=el('span','galleryArt');
      card.dataset.id=e.id;
      card.dataset.source=e.source;
      card.dataset.fit=e.issues.length?'no':'yes';
      const c=cache.get(e.id)||el('canvas');
      if (!cache.has(e.id)) {c.width=400;c.height=204;queue.push([e,c])}
      c.setAttribute('aria-hidden','true');
      const rating=el('span','fitBadge',e.issues.length?'受限':'可用');
      rating.title=e.issues.join('，')||'整机符合本关零件表';
      art.append(c,rating);
      const summary=el('span','gallerySummary');
      const title=el('strong','',e.d.name);title.title=e.d.name;
      const info=el('small','',e.from+' · '+e.info.boards+' 块梁');
      summary.append(title,info);
      card.append(art,summary);grid.append(card);
    }
    grid.scrollTop=0;raf=requestAnimationFrame(paint);
  }
  function search() {
    page=0;
    items=G.filter(rows,{source:src.value,style:shape.value,tool:tool.value,
      stock:stock.value,fit:fit.checked,query:find.value});
    const rank=e=>picks.includes(e.id)?picks.indexOf(e.id):picks.length;
    if (sort.value==='mix') items.sort((a,b)=>rank(a)-rank(b));
    if (sort.value==='complex') items.sort((a,b)=>b.info.boards-a.info.boards);
    if (sort.value==='light') items.sort((a,b)=>a.info.mass-b.info.mass);
    drawPage();
  }
  function reset(key='') {
    for (const select of [src,shape,tool,stock]) {
      select.value=[...select.options].some(o=>o.value===key)?key:'';
    }
    fit.checked=false;find.value='';search();
  }
  for (const n of [src,shape,tool,stock,fit,sort]) n.onchange=search;
  find.oninput=search;
  $('galleryReset').onclick=()=>reset();
  $('galleryPrev').onclick=()=>{page--;drawPage()};
  $('galleryNext').onclick=()=>{page++;drawPage()};
  function detail(e,b) {
    cancelAnimationFrame(raf);which=e;focused=b;savedScroll=grid.scrollTop;
    root.classList.add('inDetail');root.scrollTop=0;
    const {o,level}=e;
    $('galleryCount').textContent=e.from;
    $('galleryFrom').textContent=o?'关卡样机 · '+I.sites[o.from].variants[level+1]:e.from;
    $('galleryLesson').textContent=e.note;
    $('galleryTuner').hidden=!o;
    if (o) {
      Object.assign(dial,{min:o.min,max:o.max,step:o.step,value:o.start});
      $('galleryTuner').querySelector('label').textContent=o.label;
    }
    let n,d;
    const act=(id,title,art,action,cls='')=>{
      const b=button(title,()=>{root.close();action()},cls,art);b.id=id;actions.append(b);return b;
    };
    actions.replaceChildren();
    if (o) act('galleryGo','去原关','map',()=>{
      app.load(o.from,{record:{id:o.from,level,index:o.index,n,d,custom:false,reference:false,rule:null,off:false,safe:false}});
    });
    act('galleryKeep','存副本','save',()=>I.panels.keep(app,d,o?{id:o.from,level,site:I.sites[o.from]}:app));
    act('galleryPlay','去自由场','route',()=>I.openPlay(app,'own',d));
    const borrow=act('galleryBorrow','拆到当前图纸','pin',()=>I.edit(app,false,x=>app.use(x,true),{...e,d}));
    borrow.disabled=!I.linkKinds.some(k=>app.kit.allow.includes(k));
    if (borrow.disabled) borrow.title='本关没有可用的接头';
    const use=act('galleryUse','带到本关','ok',()=>{
      if (app.id===o?.from) app.select(o.index,n);
      else app.use(d);
    },'teal');
    const edit=act('galleryEdit','改装后再试','tool',()=>I.edit({...app,kit:app.kit,site:app.site,d},false,x=>app.use(x,true)),'teal');
    function update(first=false) {
      n=o?+dial.value:null;
      d=o?I.sample(o.from,o.index,n,level):e.d;
      if (o) $('galleryTuner').querySelector('output').textContent=o.choices?o.choices[n]:format(n)+' '+o.unit;
      $('galleryName').textContent=d.name;
      const info=I.inspect(d),issues=I.violations(info,app.kit);
      $('galleryWeight').textContent=info.boards+' 块梁 · '+info.motors+' 个动力件 · 总质量 '+format(info.mass);
      const tags=[...info.stock.map(G.material),...info.used.map(k=>I.tools[k])];
      $('galleryTags').replaceChildren(...tags.map(t=>el('span','',t)));
      const note=$('galleryRule');
      note.className=issues.length?'restricted':'';
      note.textContent=app.site.title+' · '+(issues.length?issues.join('，'):'符合零件表，带到本关后可直接试跑。');
      use.hidden=!!issues.length;edit.hidden=!issues.length;
      show(d,first);
    }
    dial.oninput=()=>update();update(true);$('galleryBack').focus({preventScroll:true});
  }
  function back() {
    which=null;root.classList.remove('inDetail');
    $('galleryCount').textContent=items.length+' / '+rows.length+' 张';
    grid.scrollTop=savedScroll;
    focused?.focus({preventScroll:true});raf=requestAnimationFrame(paint);
  }
  $('galleryBack').onclick=back;
  root.oncancel=e=>{if (which) {e.preventDefault();back()}};
  root.onclose=()=>{
    if (root.open) return;
    cancelAnimationFrame(raf);cache?.clear();
    grid.replaceChildren();actions.replaceChildren();dial.oninput=null;
    rows=items=queue=focused=which=null;view?.clear();
    if (location.hash.startsWith('#gallery')) {
      try {history.replaceState(null,'','#'+app.route)} catch {}
    }
  };
  function open(a,key) {
    app=a;which=null;cache=new Map();rows=G.list(app.kit,app.shelf,app.level);
    $('galleryHere').textContent='整机符合「'+app.site.title+'」零件表';
    root.classList.remove('inDetail');
    root.showModal();root.scrollTop=0;reset(key);
  }
  I.gallery={open};
})();

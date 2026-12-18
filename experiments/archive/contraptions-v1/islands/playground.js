// Paired free play lives inside the same replay as the notebook. Keep
// experimental drawings and their launches separate from the main editor.
(function () {
  'use strict';
  const I=Workshop,R=I.range,{$,el,button,choice,format,download}=I.ui;
  const name=i=>i?'乙':'甲',has=(o,k)=>Object.hasOwn(o,k);
  const label=(node,title)=>{
    const l=el('label','',title);
    l.append(node);return l;
  };
  const {usable}=R;
  let previous,source;
  function changes([left,right]) {
    const {spec:a}=left,{spec:b}=right,items=[];
    const drawing=d=>JSON.stringify([d.parts,d.axles,d.links,d.fans||[]]);
    if (drawing(left.d)!==drawing(right.d)) items.push('图纸不同');
    if (a.terrain!==b.terrain) items.push(R.terrains[a.terrain]+' → '+R.terrains[b.terrain]);
    for (const [k,title] of [['off','断电'],['safe','防断']]) {
      if (a[k]!==b[k]) items.push((a[k]?'甲':'乙')+'侧'+title);
    }
    for (const k of usable(a).filter(k=>usable(b).includes(k))) {
      if (a[k]!==b[k]) items.push(R.params[k][0]+' '+a[k]+' → '+b[k]);
    }
    return items.length?'甲 → 乙　'+items.join('，'):'两边的图纸和有效设置相同。';
  }
  function configure(app,i,lane,apply) {
    const {body,foot,close}=I.panels.sheet(name(i)+' · 选择机器和场地','rangeSetup');
    const inputs={},fields={},spec={...lane.spec};
    const stock=I.kit(),drafts=[
      {d:lane.d,from:'保留本侧'}, {d:app.d,from:'主场'}, {d:I.desk.blank(),from:'从头造'},
      ...I.catalogue.list(stock,app.shelf).sort((a,b)=>(b.source==='shelf')-(a.source==='shelf'))
    ];
    const select=el('select'),terrain=el('select'),pair=el('div','rangeBase');
    select.id='freeMachine';terrain.id='freeTerrain';
    choice(select,drafts.map(({d,from},j)=>[j,from+' · '+d.name]),0);
    choice(terrain,Object.entries(R.terrains),spec.terrain);
    pair.append(label(select,'图纸'),label(terrain,'地形'));body.append(pair);
    const group=el('div','rangeValues');
    for (const [k,[title,min,max,step,,unit]] of Object.entries(R.params)) {
      const n=el('input');n.type='number';n.id='free-'+k;
      Object.assign(n,{min,max,step,value:spec[k]});
      inputs[k]=n;
      fields[k]=label(n,title+(unit?'（'+unit+'）':''));
      group.append(fields[k]);
    }
    const refresh=()=>{
      spec.terrain=terrain.value;spec.mass=inputs.mass.valueAsNumber;
      const visible=usable(spec);
      for (const k of Object.keys(fields)) fields[k].hidden=!visible.includes(k);
    };
    inputs.mass.oninput=terrain.onchange=refresh;refresh();
    const switches=el('div','row');
    for (const [k,title] of [['off','断电'],['safe','防断']]) {
      const n=el('input');n.type='checkbox';n.id='free-'+k;n.checked=spec[k];
      n.onchange=()=>{spec[k]=n.checked};switches.append(label(n,title));
    }
    const note=el('p','guide','正值向右，Z 正值朝近侧。风只推帆和气囊。枕木、低门或缺口从 X＝4 开始。整机按图纸位置再抬高，起步横速也给货箱。');
    const cargo=el('p','','货箱质量 0 表示不放箱子。放箱位置用场地坐标，高度从全机最高点起算，箱子能从侧边掉下去。');
    const problem=el('p','alert');problem.role='alert';problem.hidden=true;
    body.append(group,switches,note,cargo,problem);
    const commit=button('应用设置',()=>{
      try {
        for (const [k,n] of Object.entries(inputs)) spec[k]=fields[k].hidden?lane.spec[k]:n.valueAsNumber;
        // A hidden dial never changes the current experiment.
        const row={d:structuredClone(drafts[+select.value].d),spec:R.normalize(spec)};
        close();apply(row);
      } catch (err) {problem.hidden=false;problem.textContent=err.message;problem.scrollIntoView({block:'nearest'})}
    },'teal','ok');
    commit.id='rangeApply';
    foot.append(button('取消',close),commit);
  }
  function create({app,d,lanes,stop,start}) {
    const top=$('rangeTop'),pick=el('select'),file=el('input'),options=Object.entries(R.examples).map(([k,o])=>[k,o.name]);
    const water=!!app.run?.water,initial=structuredClone(d);
    let rows,keys,seed,chosen,metric,view;
    const controls=[],scanCache={};
    const updateRoute=id=>{
      try {history.replaceState(null,'','#play'+(id?'/'+id:''))} catch {}
    };
    function show(i) {
      const {spec}=rows[i],c=controls[i],codes=usable(spec);
      if (!codes.includes(keys[i])) keys[i]=codes.includes(spec.terrain)?spec.terrain:'mass';
      const k=keys[i],[title,min,max,step]=R.params[k];
      choice(c.kind,codes.map(k=>[k,R.params[k][0]]),k);
      Object.assign(c.dial,{min,max,step,value:spec[k]});
      c.dial.setAttribute('aria-label',name(i)+' · '+title);
      c.display(spec[k]);
    }
    function refresh(keep=true) {
      if (keep) {
        updateRoute('');
        $('studySite').textContent='自绘对照 · 可在同一时刻观察两边的变化';
      }
      for (const i of [0,1]) show(i);
      previous=R.pair(rows);
      source=JSON.stringify(app.d);
      start(keep);
    }
    function choose(id) {
      if (!has(R.examples,id)&&!(id==='loaded'&&seed)) id='own';
      chosen=id;
      const o=R.examples[id];
      const data=id==='loaded'?seed:R.sample(id,initial,water);
      rows=structuredClone(data.lanes);
      view=o?.view||'wide';metric=o?.metric||'星标 · Y 高度';
      keys=[o?.key||'mass',o?.key||'mass'];
      if (seed) choice(pick,[...options,['loaded','上次设置 / 导入']],id);
      pick.value=id;updateRoute(o?id:'');
      $('studySite').textContent=o?.note||'两侧图纸和场地已恢复。可以继续改装。';
      $('studySite').title=$('studySite').textContent;
      $('wholePlot').checked=false;
      refresh(false);
    }
    pick.id='rangePick';pick.setAttribute('aria-label','自由试验');
    seed=previous;
    choice(pick,options,'own');
    pick.onchange=()=>choose(pick.value);
    file.type='file';file.hidden=true;file.accept='.json,application/json';file.id='rangeFile';
    file.onchange=async()=>{
      const data=file.files[0];
      if (!data) return;
      stop();
      try {
        if (data.size>280000) throw Error('文件太大');
        const value=R.parse(await data.text());
        if (!file.isConnected||!$('study').open||top.hidden) return;
        seed=value;choose('loaded');
      } catch (err) {
        if (file.isConnected) {const tag=$('studySite');tag.textContent='未导入 · '+err.message;tag.title=tag.textContent}
      } finally {file.value=''}
    };
    function action(id,title,art,fn,cls='bare') {
      const b=button(title,()=>{stop();fn()},cls,art);b.id=id;return b;
    }
    top.replaceChildren(pick,action('rangeReset','还原','reset',()=>choose(chosen)),
      action('rangeCopy','甲 → 乙','copy',()=>{
        rows[1]=structuredClone(rows[0]);keys[1]=keys[0];refresh();
      }),action('rangeSweep','逐档试跑','tune',()=>I.openMatrix(rows,keys,chosen,(next,key,track)=>{
        rows=next;keys=[key,key];metric=track||'星标 · Y 高度';
        previous=R.pair(rows);source=JSON.stringify(app.d);
        updateRoute('');
        $('studySite').textContent='来自参数表 · 两格使用同一张图纸，保留各自的起始设置';
        for (const i of [0,1]) show(i);
        start(false);
      },scanCache),'teal'),action('rangeExport','下载实验','send',()=>download('自由场 · '+rows[0].d.name,R.pair(rows))),
      action('rangeImport','导入','open',()=>file.click()),file);
    for (const [i,l] of lanes.entries()) {
      const kind=el('select'),dial=el('input'),amount=el('output'),bar=el('div','row');
      kind.id='rangeParam'+i;dial.id='rangeDial'+i;dial.type='range';
      kind.setAttribute('aria-label',name(i)+' · 调节变量');
      amount.setAttribute('for',dial.id);
      function display(n) {
        const [,min,max,,,unit]=R.params[keys[i]];
        amount.textContent=format(n)+unit;
        dial.setAttribute('aria-valuetext',amount.textContent);
        minus.disabled=n<=min;plus.disabled=n>=max;
      }
      function set(n) {
        if (rows[i].spec[keys[i]]===n) return;
        rows[i].spec[keys[i]]=n;refresh();
      }
      const adjust=step=>()=>{dial.stepUp(step);set(+dial.value)};
      const minus=action('rangeMinus'+i,'','minus',adjust(-1),'circle');
      const plus=action('rangePlus'+i,'','plus',adjust(1),'circle');
      minus.setAttribute('aria-label',name(i)+' · 减少一档');plus.setAttribute('aria-label',name(i)+' · 增加一档');
      kind.onchange=()=>{stop();keys[i]=kind.value;show(i)};
      dial.oninput=()=>{stop();display(+dial.value)};dial.onchange=()=>set(+dial.value);
      const config=action('rangeSetup'+i,'设置','tune',()=>configure(app,i,rows[i],row=>{
        const old=rows[i].spec;rows[i]=row;
        const changed=usable(row.spec).filter(k=>row.spec[k]!==old[k]);
        if (changed.length===1) keys[i]=changed[0];
        refresh();
      }),'');
      const edit=action('rangeEdit'+i,'改装','tool',()=>{
        const site={title:'自由场'},kit=I.kit();
        const a={site,kit,rule:kit,d:rows[i].d,range:rows[i].spec,level:0,shelf:app.shelf};
        I.edit(a,false,d=>{rows[i].d=d;refresh()});
      },'');
      const save=action('rangeKeep'+i,'存图','save',()=>I.panels.keep(app,rows[i].d,{id:'range',level:0,site:{title:'自由场'}}));
      controls.push({kind,dial,display});
      bar.append(config,edit,save);
      const line=el('div','row');line.append(kind,minus,dial,plus,amount);
      l.freeDial.replaceChildren(line,bar);
    }
    function snapshot() {
      const titles=rows.map(({d,spec})=>d.name+' · 机重 '+format(I.inspect(d).mass)+
        (spec.mass?' · 箱重 '+format(spec.mass):''));
      return {rows:R.pair(rows).lanes,metric,view,titles,changes:changes(rows)};
    }
    return {choose,snapshot};
  }
  I.playground={create,resume:d=>previous&&source===JSON.stringify(d)?'loaded':'own'};
})();

(function () {
  'use strict';
  const I=Workshop,{$,el,label,choice,button,pressed}=I.ui;
  const root=$('materials');
  const recommended={float:['pine','beech'],strain:['pine','beech'],slide:['rubber','wax'],bounce:['beech','rubber']};
  const pairs=structuredClone(recommended),cache=new Map();
  const scenarios={
    float:'与试块等体积的水，质量是 1.15。单块材料的密度小于水（1.00）就能浮，上面加了重物则要重新算。',
    strain:'比较最先失效的接面。栓接的承载能力取决于接触面积和较弱那一端的接头系数。100% 就断。',
    slide:'摩擦越小，通常越晚停下。蜡板与地面接触时取较小的摩擦系数，其他材料与地面取平均。',
    bounce:'橡胶碰撞时会带回一部分速度。反弹高度从试块最低点量起，落地后才开始计数。'
  };
  let installed=false,id='float',arms=1.5,lanes=[],tick=0,ticks=0,generation=0,request=0,stamp=0;
  const stop=()=>{
    if (request) cancelAnimationFrame(request);
    request=0;
    label($('benchPlay'),tick===ticks?'replay':'play',tick===ticks?'重放':tick?'继续':'一起放手');
  };
  const pick=()=>Object.keys(I.materials).map(k=>[k,I.materials[k].label+' · '+I.stock.descriptions[k][0]]);
  function lane(i) {
    const frame=el('section','benchLane'),top=el('div','row');
    const select=el('select'),mass=el('span','mass'),dot=el('i','swatch');
    select.setAttribute('aria-label',i?'右侧材料':'左侧材料');
    choice(select,pick(),i?'beech':'pine');
    select.onchange=()=>start(true);
    top.append(dot,select,mass);
    const field=el('div','benchField'),world=el('canvas'),markers=el('canvas');
    field.append(world,markers);
    const read=el('div','row reading'),what=el('strong'),value=el('b'),tip=el('p');
    read.append(what,value);
    frame.append(top,field,read,tip);$('benchViews').append(frame);
    return {select,mass,dot,what,value,tip,view:I.view(world,markers)};
  }
  function setup() {
    root.setAttribute('aria-labelledby','labTitle');
    root.innerHTML='<div class="dialogTop"><h2 id="labTitle">材料台</h2><div class="row labSelect">'+
      '<label><input type="checkbox" id="labLock">换项目时保留材料</label><button id="labSuggest">推荐对照</button></div></div>'+
      '<div class="dialogBody"><div id="experiments" class="row variants"></div>'+
      '<div class="row labDesc"><p id="benchDesc"></p><label id="armLength">铁臂全长 <input id="reach" type="range" min="0.6" max="2.1" step="0.05" value="1.5"><b id="reachOut">1.5 格</b></label></div>'+
      '<div id="benchViews"></div><div class="benchControls"><button class="primary" id="benchPlay"></button>'+
      '<input type="range" aria-label="材料台时间" id="film" min="0" step="1" value="0"><span id="filmTime"></span>'+
      '<select id="benchRate" aria-label="材料台播放速度"><option value="0.125">⅛ 倍</option><option value="0.5">半速</option><option selected value="1">正常</option><option value="2">2 倍</option></select></div>'+
      '<p id="benchRule" class="guide"></p><div id="labRound" class="row"><b id="labDelta"></b>'+
      '<button id="showSix" aria-pressed="false">实测全部材料</button></div>'+
      '<p id="labPending" role="status" hidden></p><div id="tableArea"></div></div>';
    const quit=button('',()=>root.close(),'circle','close');
    quit.setAttribute('aria-label','关闭材料台');
    root.querySelector('.dialogTop').append(quit);
    for (const [key,item] of Object.entries(I.benches)) {
      const b=button(item.title,()=>{
        id=key;
        if (!$('labLock').checked) lanes.forEach((a,i)=>{a.select.value=pairs[id][i]});
        start();
      });b.dataset.test=key;
      $('experiments').append(b);
    }
    lanes=[lane(0),lane(1)];
    $('labSuggest').onclick=()=>{
      lanes.forEach((a,i)=>{a.select.value=recommended[id][i]});
      if (id==='strain') {arms=1.5;$('reach').value=arms;$('reachOut').textContent='1.5 格'}
      start();
    };
    $('showSix').onclick=()=>{
      const b=$('showSix'),active=b.getAttribute('aria-pressed')!=='true';
      pressed(b,active);b.textContent=active?'收起实测':'实测全部材料';
      start(true);
    };
    $('reach').oninput=()=>{$('reachOut').textContent=$('reach').value+' 格'};
    $('reach').onchange=()=>{arms=Number($('reach').value);start(true)};
    $('benchPlay').onclick=()=>{
      if (request) return stop();
      if (tick>=ticks) draw(0);
      stamp=performance.now();
      label($('benchPlay'),'pause','暂停');request=requestAnimationFrame(frame);
    };
    $('film').oninput=()=>{draw(+$('film').value);stop()};
    document.addEventListener('visibilitychange',()=>{if (root.open&&document.hidden) stop()});
    root.onclose=()=>{generation++;stop()};
    installed=true;
  }
  function difference() {
    const [a,b]=lanes.map(o=>I.materials[o.select.value]);
    if (a===b) return '两边是相同试块，检查同一条件下是否一致。';
    const heavier=a.density>b.density?a:b,lighter=heavier===a?b:a;
    const strong=a.grip>b.grip?a:b,weak=strong===a?b:a;
    const mass=heavier.label+'比'+lighter.label+'重 '+Math.round((heavier.density/lighter.density-1)*100)+'%';
    if (id==='float') return '同体积下，'+mass+'。水的密度为 1。';
    if (id==='strain') return '同体积下，'+mass+'。'+strong.label+'的接头系数高 '+Math.round((strong.grip/weak.grip-1)*100)+'%。';
    const prop=id==='slide'?'friction':'rebound';
    const val=o=>o.label+' '+(o[prop]||0).toFixed(3).replace(/0+$/,'').replace(/\.$/,'');
    return (id==='slide'?'表面摩擦系数':'反弹系数')+'　'+val(a)+'　/　'+val(b);
  }
  const headers={float:'浸水比例',strain:'峰值与结果',slide:'滑行距离',bounce:'弹起高度'};
  function table(part,measured=null) {
    const t=el('table'),head=el('tr');
    t.classList.toggle('measured',!!measured);
    for (const name of ['同尺寸对照',...(measured?[headers[id]]:[]),'质量','密度','接头系数','摩擦','反弹系数','放到']) head.append(el('th','',name));
    t.append(head);
    for (const m of I.stock.rows(I.materials,part)) {
      const row=el('tr');
      const th=el('th','',m.label);th.prepend(I.panels.swatch(m.key));row.append(th);
      if (measured) {
        const r=measured.get(m.key);
        const b=I.benchReading(id,r);
        const cell=el('td','measuredValue',b.text);
        cell.style.setProperty('--size',b.fill*100+'%');
        cell.classList.toggle('broken',!!b.broken);
        row.append(cell);
      }
      for (const n of [m.mass,m.density,m.grip,m.friction,m.rebound||0]) row.append(el('td','',n.toFixed(n>0&&n<0.1?3:2)));
      const col=el('td','row');
      for (const [i,a] of lanes.entries()) {
        const choose=button(i?'右':'左',()=>{a.select.value=m.key;start(true)});
        choose.title='将'+m.label+'放到'+(i?'右':'左')+'侧';
        pressed(choose,m.key===a.select.value);col.append(choose);
      }
      row.append(col);t.append(row);
    }
    $('tableArea').replaceChildren(t);
  }
  function draw(t) {
    tick=t;
    $('filmTime').textContent=(tick/60).toFixed(2)+' s';
    $('film').value=tick;
    for (const a of lanes) {
      const r=a.run;
      a.view.draw(tick);
      const m=r.meters[tick];
      a.what.textContent=m.label;
      a.value.textContent=m.value;
      if (id==='strain') {
        const load=r.loads[tick];
        a.what.textContent='当前负荷';
        a.value.textContent=load<0?'断开于 '+(r.result.breaks[0]/r.rate).toFixed(2)+' 秒':Math.round(load*100)+'%';
        if (tick===ticks) {
          a.what.textContent='接头峰值';
          a.value.textContent=Math.round(r.result.peaks[0]*100)+'% · '+
            (load<0?(r.result.breaks[0]/r.rate).toFixed(2)+' 秒断开':'保持');
        }
      }
      if (id==='float'&&tick===ticks) {
        const top=r.result.height+0.3;
        a.what.textContent=top<0?'已经下沉':'仍有浮力';
        a.value.textContent=(top<0?'没入 ':'露出 ')+Math.abs(top).toFixed(2)+' 格';
      }
    }
  }
  function frame(now) {
    const elapsed=(now-stamp)*0.06*Number($('benchRate').value);
    if (elapsed>=1) {
      stamp+=(now-stamp)*Math.floor(elapsed)/elapsed;
      draw(Math.min(ticks,tick+Math.floor(elapsed)));
    }
    if (tick>=ticks) stop();
    else request=requestAnimationFrame(frame);
  }
  async function start(retain=false) {
    const epoch=++generation;
    const position=retain?tick:0;
    pairs[id]=lanes.map(a=>a.select.value);
    stop();ticks=0;
    $('labPending').hidden=true;
    $('labDelta').textContent=difference();
    $('benchPlay').disabled=$('film').disabled=true;
    $('benchDesc').textContent=I.benches[id].desc;
    $('benchRule').textContent=scenarios[id];$('armLength').hidden=id!=='strain';
    for (const item of $('experiments').children) pressed(item,item.dataset.test===id);
    const results=await Promise.all(lanes.map(a=>I.bench(id,a.select.value,{arm:arms})));
    if (epoch!==generation||!root.open) return;
    for (const [i,a] of lanes.entries()) {
      const r=a.run=results[i],m=a.select.value,part=r.design.parts[0];
      a.mass.textContent=(id==='strain'?'柱重 ':'质量 ')+I.boardMass(part).toFixed(2);
      a.dot.style.backgroundColor=I.stock.descriptions[m][2];
      a.tip.textContent=I.stock.descriptions[m][1];
      a.view.load(r);
    }
    table(results[0].design.parts[0]);
    ticks=results[0].ticks;
    $('film').max=ticks;$('benchPlay').disabled=$('film').disabled=false;
    draw(Math.min(position,ticks));stop();
    if ($('showSix').getAttribute('aria-pressed')!=='true') return;
    $('labPending').textContent='同尺寸试块逐一实测中…';$('labPending').hidden=false;
    const measured=new Map();
    for (const key of I.materialKeys) {
      const label=[id,id==='strain'?arms:0,key].join('/');
      const tried=lanes.find(a=>a.select.value===key);
      if (tried) cache.set(label,tried.run.result);
      if (!cache.has(label)) {
        await new Promise(requestAnimationFrame);
        if (epoch!==generation||!root.open) return;
        const r=await I.bench(id,key,{arm:arms,record:false});
        if (epoch!==generation||!root.open) return;
        cache.set(label,r.result);
      }
      measured.set(key,cache.get(label));
    }
    $('labPending').hidden=true;
    table(results[0].design.parts[0],measured);
  }
  I.openLab=()=>{
    root.showModal();
    if (!installed) setup();
    root.scrollTop=0;
    start();
  };
})();

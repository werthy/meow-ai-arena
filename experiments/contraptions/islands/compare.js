(function () {
  'use strict';
  const I=Workshop,{$,el,button,label,pressed,choice,format,decorate}=I.ui;
  const root=$('study'),colors=['#007665','#be4926'];
  let app,source,prior,lanes,active,series,pair,range,tick,request,stamp,inspect=false,epoch=0;
  const fmt=n=>Number(n.toFixed(2)).toString();
  const time=t=>(t/60).toFixed(2)+' s';
  const summary=r=>{
    const {d,id,index,n,custom,safe,off}=r;
    const s=I.presets[id][index];
    const value=custom?'':s.label+' '+(s.choices?s.choices[n]:format(n)+s.unit);
    return [d.name,value,safe?'防断':'',off?'断电':''].filter(Boolean).join(' · ');
  };
  function stop() {
    if (request) cancelAnimationFrame(request);
    request=0;
    const end=tick>=app.run.ticks;
    label($('twinPlay'),end?'replay':'play',end?'重放':tick?'继续':'同步试跑');
  }
  function seek(t) {
    if (!pair) return;
    draw(t);stop();
  }
  function play() {
    if (!pair) return;
    if (request) return stop();
    if (tick===app.run.ticks) draw(0);
    stamp=performance.now();label($('twinPlay'),'pause','暂停');
    request=requestAnimationFrame(frame);
  }
  function frame(now) {
    if (!pair||!root.open) return;
    const elapsed=(now-stamp)*0.06*Number($('twinRate').value);
    if (elapsed>=1) {
      stamp+=(now-stamp)*Math.floor(elapsed)/elapsed;
      draw(tick+Math.floor(elapsed));
    }
    if (tick>=app.run.ticks) stop();
    else request=requestAnimationFrame(frame);
  }
  function camera(mode) {
    for (const b of $('twinCameras').children) pressed(b,b.dataset.view===mode);
  }
  function lane(i) {
    const pane=el('section','recordPane'),head=el('div','row'),tag=el('span','recordTag',i?'对照':'当前');
    const title=el('strong'),status=el('b','trialState');
    head.append(tag,title,status);
    const field=el('div','benchField'),world=el('canvas'),overlay=el('canvas');
    field.append(world,overlay);
    const footer=el('div','trialFoot'),desc=el('div','row'),metric=el('b'),tip=el('span'),notes=el('p');
    desc.append(metric,tip);footer.append(desc,notes);
    pane.append(head,field,footer);
    $('twinField').append(pane);
    const view=I.view(world,overlay,i,(mode,link)=>{
      if (!pair) return;
      if (link!==undefined&&inspect) {
        const idx=pair.tracks.findIndex(t=>t.kind==='load'&&t.name.startsWith('接头 '+(link+1)+' ·'));
        if (idx>=0) metricChanged(idx);
      }
      camera(mode);
      lanes[1-i].view.sync(view.camera());
    });
    return {title,status,view,metric,tip,notes};
  }
  function draw(at) {
    if (!pair) return;
    tick=Math.min(app.run.ticks,Math.max(0,Math.round(at)));
    $('twinTime').textContent=time(tick);
    $('twinSeek').value=tick;
    for (const s of lanes) {
      const r=s.run,reading=r.meters[tick];
      s.view.draw(tick,inspect);
      const latest=r.events.findLast(e=>e.tick<=tick);
      s.notes.textContent=latest?(latest.step/r.rate).toFixed(2)+' s　'+latest.title:'暂无事件';
      s.metric.textContent=reading.label+'　'+reading.value;
      s.tip.textContent=reading.detail;
      const won=r.result.ok&&r.result.step<=tick*r.rate/r.fps;
      s.status.textContent=won?'已达标':tick===r.ticks?'未达标':'';
      s.status.classList.toggle('lit',won);
    }
    plot();
  }
  function metricChanged(index) {
    $('pairMetric').value=index;
    series=pair.tracks[index];range=pair.extrema(series);
    plot();
  }
  const inset=42;
  function plot() {
    if (!pair||!series||!root.open) return;
    const node=$('pairPlot'),w=node.clientWidth,h=node.clientHeight,ticks=app.run.ticks;
    if (!w||!h) return;
    const end=$('wholePlot').checked?ticks:tick;
    const shown=end===ticks?range:pair.extrema(series,end);
    const px=Math.min(2,devicePixelRatio||1),W=Math.round(w*px),H=Math.round(h*px);
    if (node.width!==W||node.height!==H) {node.width=W;node.height=H}
    const c=node.getContext('2d'),X=t=>inset+t/ticks*(w-inset-14),Y=s=>11+(h-23)*(shown.max-s)/(shown.max-shown.min);
    c.setTransform(px,0,0,px,0,0);c.clearRect(0,0,w,h);
    c.font='11px Consolas,monospace';c.textBaseline='middle';c.textAlign='right';
    const line=(x0,y0,x1,y1,color)=>{
      c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);
      c.strokeStyle=color;c.lineWidth=1;c.stroke();
    };
    for (const value of [shown.min,(shown.max+shown.min)/2,shown.max]) {
      line(inset,Y(value),w-13,Y(value),'#c5d7d6');c.fillStyle='#4b6776';
      c.fillText(fmt(value),inset-6,Y(value),inset-10);
    }
    if (shown.min<0&&shown.max>0) line(inset,Y(0),w-13,Y(0),'#85a6a8');
    if (series.kind==='load') line(inset,Y(100),w-13,Y(100),'#bb5b3d');
    line(X(tick),3,X(tick),h-4,'#294458');
    for (const [i,read] of [series.left,series.right].entries()) {
      c.beginPath();c.lineWidth=2.4;c.strokeStyle=colors[i];
      c.setLineDash(i?[5,3]:[]);
      for (let t=0;t<=end;t++) {
        const val=read(t);
        if (val===null) break;
        if (t) c.lineTo(X(t),Y(val));else c.moveTo(X(t),Y(val));
      }
      c.stroke();c.setLineDash([]);
      const value=read(tick);
      if (value!==null) {
        c.beginPath();c.arc(X(tick),Y(value),4.5-i*1.8,0,Math.PI*2);
        c.fillStyle=colors[i];c.fill();
      }
      $('curveValue'+i).textContent=(i?'对照　':'当前　')+(value===null?'已断开':fmt(value)+series.unit);
    }
  }
  function material() {
    const index=+$('changePart').value,original=source.d.parts[index].material;
    const other=original==='pine'?'beech':original==='beech'?'pine':original==='iron'?'cork':'iron';
    const choices=I.materialKeys.filter(k=>k!==original);
    choice($('changeTo'),choices.map(k=>[k,I.materials[k].label]),other);
  }
  function right() {
    const key=$('pairKind').value;
    const r=structuredClone(source);
    if (key==='safe') r.safe=!r.safe;
    else if (key==='off') r.off=!r.off;
    else if (key==='stock') {
      const item=r.d.parts[+$('changePart').value];
      const from=I.materials[item.material].label;
      item.material=$('changeTo').value;
      r.why=item.id+' · '+from+' → '+I.materials[item.material].label;
      r.custom=true;
    } else return prior[+key];
    return r;
  }
  async function start() {
    const ticket=++epoch;stop();pair=null;series=null;tick=0;
    const materialMode=$('pairKind').value==='stock';
    $('changeStock').hidden=!materialMode;
    const other=right();
    $('studyBusy').textContent='正在重算对照图纸…';$('studyBusy').hidden=false;
    $('trialTools').inert=true;
    try {
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
      if (ticket!==epoch||!root.open) return;
      const rule=other.rule||app.site.kit;
      const reasons=I.violations(I.inspect(other.d),rule);
      const fresh=await I.run(other.d,other.id,{level:other.level,free:true,track:other.track,
        rule,powered:!other.off,unbreakable:other.safe});
      if (ticket!==epoch||!root.open) return;
      const note=other.why?other.why+'。':'';
      $('compareRule').textContent=note+(reasons.length?'仅作材料实验，超出原限制。'+reasons.join('，')+'。':
        '拖动任一镜头可以同步转向。')+'对照不会保存成绩或改变原图。';
      active=[source,other];
      for (const [i,s] of lanes.entries()) {
        const r=s.run=i?fresh:app.run;
        s.view.load(r);
        s.title.textContent=summary(active[i])+'　质量 '+r.mass.toFixed(2);
        s.title.title=s.title.textContent;
      }
      camera('wide');
      pair=I.dual.data(app.run,fresh);
      const pick=pair.tracks.indexOf(pair.best);
      choice($('pairMetric'),pair.tracks.map((s,i)=>[i,s.name]),pick);
      metricChanged(pick);
      $('findSplit').disabled=false;
      $('pairInfo').textContent='看同名零件、星标或货物，哪一处先相距 0.1 格。';
      $('twinSeek').max=app.run.ticks;
      $('studyBusy').hidden=true;$('trialTools').inert=false;
      draw(0);stop();
    } catch (err) {
      if (ticket===epoch) $('studyBusy').textContent='无法对照 · '+err.message;
    }
  }
  function setup() {
    root.innerHTML=[
      '<div class="dialogTop"><h2 id="studyTitle">同步对照</h2><small id="studySite"></small>',
      '<span class="filler"></span><button class="circle" data-i="close" aria-label="关闭对照" data-dismiss></button></div>',
      '<div class="dialogBody"><div id="studyOptions" class="row">',
      '<label class="row">对照方式<select id="pairKind"></select></label>',
      '<div id="changeStock" class="row" hidden><select id="changePart" aria-label="替换哪块梁"></select>',
      '<b>→</b><select id="changeTo" aria-label="替换材料"></select></div>',
      '<span class="filler"></span><button id="pairInspect" aria-pressed="false" data-i="pin">看受力</button>',
      '<div id="twinCameras" class="row"></div></div>',
      '<div id="trialTools"><div id="twinField"></div>',
      '<div class="benchControls"><button class="primary" id="twinPlay">同步试跑</button>',
      '<button id="twinPrev" class="circle" aria-label="后退一帧" data-i="prev"></button>',
      '<input type="range" id="twinSeek" min="0" step="1" value="0" aria-label="对照时间">',
      '<button id="twinNext" class="circle" aria-label="前进一帧" data-i="next"></button><span id="twinTime"></span>',
      '<select id="twinRate" aria-label="对照速度"><option value="0.125">⅛ 倍</option><option value="0.25">¼ 倍</option>',
      '<option value="0.5">半速</option><option value="1" selected>正常</option><option value="2">2 倍</option><option value="4">4 倍</option></select></div>',
      '<div id="curves"><div class="row"><select id="pairMetric" aria-label="对照读数"></select>',
      '<b id="curveValue0"></b><b id="curveValue1"></b><span class="filler"></span>',
      '<label><input id="wholePlot" type="checkbox">完整曲线</label></div>',
      '<canvas id="pairPlot" aria-label="位置或接头负荷随时间变化，单击跳转"></canvas></div>',
      '<div class="row" id="pairFocus"><button id="findSplit" data-i="follow">找差异</button>',
      '<span id="pairInfo" role="status"></span></div></div><p id="studyBusy" hidden></p>',
      '<small id="compareRule"></small></div>'
    ].join('');
    decorate(root);
    lanes=[lane(0),lane(1)];
    for (const [mode,title] of [['wide','全景'],['side','正侧'],['top','俯视'],['follow','跟拍']]) {
      const b=button(title,()=>{
        if (!pair) return;
        for (const l of lanes) {l.view.orient(mode);l.view.draw()}
        camera(mode);
      });
      b.dataset.view=mode;$('twinCameras').append(b);
    }
    $('pairKind').onchange=start;
    $('changePart').onchange=()=>{material();start()};
    $('changeTo').onchange=start;
    $('pairInspect').onclick=()=>{
      inspect=!inspect;pressed($('pairInspect'),inspect);draw(tick);
    };
    $('twinPlay').onclick=play;
    $('twinRate').onchange=()=>{stamp=performance.now()};
    $('twinSeek').oninput=()=>seek(+$('twinSeek').value);
    $('twinPrev').onclick=()=>seek(tick-1);
    $('twinNext').onclick=()=>seek(tick+1);
    $('wholePlot').onchange=plot;
    $('pairMetric').onchange=()=>metricChanged(+$('pairMetric').value);
    $('findSplit').onclick=()=>{
      const s=pair.split;
      $('pairInfo').textContent=s?s.name+' 在 '+time(s.tick)+' 首次相距 0.1 格以上。'+(s.tick<30?'从开头看。':'已回到此前半秒。'):
        '这些中心点的距离一直小于 0.1 格。仍可比较接头负荷和分离时间。';
      if (s) {metricChanged(pair.tracks.indexOf(pair.early));seek(s.tick-30)}
    };
    $('pairPlot').onpointerdown=e=>{
      const rect=$('pairPlot').getBoundingClientRect();
      seek((e.clientX-rect.left-inset)/(rect.width-inset-14)*app.run.ticks);
    };
    new ResizeObserver(plot).observe($('pairPlot'));
    document.addEventListener('visibilitychange',()=>{if (root.open&&document.hidden) stop()});
    root.onclose=()=>{epoch++;stop();pair=null;active=null;series=null;prior=[]};
    root.onkeydown=e=>{
      if (e.altKey||e.metaKey||e.ctrlKey||/^(SELECT|INPUT)$/.test(e.target.tagName)) return;
      if (e.code==='Space') {e.preventDefault();if (!e.repeat) play()}
      if (['ArrowLeft','ArrowRight'].includes(e.key)) {
        e.preventDefault();seek(tick+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?30:1));
      }
    };
  }
  I.compare=(a,record)=>{
    if (!a.run) return;
    if (!lanes) setup();
    app=a;
    source={id:a.id,level:a.level,d:a.d,index:a.index,n:a.n,custom:a.custom,
      track:a.run.track,rule:a.rule,off:$('off').checked,safe:$('safe').checked};
    prior=a.records.filter(r=>I.dual.scene(source,r)&&(r===record||I.dual.different(source,r)));
    const entries=prior.map((r,i)=>[i,'试车 '+(a.records.length-a.records.indexOf(r))+' · '+summary(r)]);
    entries.unshift(['safe',source.safe?'恢复超载断裂':'打开防断'],['off',source.off?'恢复动力':'切断动力'],['stock','换一块材料']);
    const chosen=record?prior.indexOf(record):prior.length?0:'safe';
    $('studySite').textContent=a.site.title+' · '+a.site.variants[a.level+1];
    choice($('pairKind'),entries,chosen);
    choice($('changePart'),a.d.parts.map((p,i)=>[i,p.id+' · '+I.materials[p.material].label]),0);
    material();
    root.showModal();root.scrollTop=0;
    start();
  };
})();

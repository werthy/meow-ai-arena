(function () {
  'use strict';
  const I=Workshop,{$,label,button,el,pressed,choice,notify,pad,format}=I.ui;
  function read(key,fallback) {
    try {
      const raw=localStorage.getItem('islands.v1.'+key);
      if (raw) {
        const data=JSON.parse(raw);
        if (Array.isArray(fallback)?Array.isArray(data):typeof data==='object'&&data!==null&&!Array.isArray(data)) return data;
      }
    } catch {}
    return fallback;
  }
  const app=I.app={
    id:'dive',level:0,index:0,n:0,d:null,custom:false,reference:false,rule:null,inspect:false,epoch:0,
    run:null,playing:false,tick:0,seen:0,records:[],solved:read('solved',{}),shelf:read('shelf',[]),
    lastTrack:read('lastTrack',{}),tracks:read('tracks',[]),sets:read('sets',[]),
    get site(){return I.sites[this.id]},
    get kit(){return this.rule||this.site.kit},
    get preset(){return I.presets[this.id][this.index]},
    get key(){return this.id+'.'+this.level},
    store(key) {
      try {localStorage.setItem('islands.v1.'+key,JSON.stringify(this[key]));return true}
      catch {return false}
    }
  };
  const memory=new Map();
  const view=I.view($('world'),$('overlay'),0,(mode,link)=>{
    if (link!==undefined) {
      for (const b of $('channels').children) b.classList.toggle('picked',+b.dataset.link===link);
      const node=$('channels').children[link];
      if (node) notify(node.innerText.replace(/\n/g,'　'));
    }
    activeLens(mode);
  });
  const sound=I.audio($('audio'));
  const check=(id,b)=>{$(id).disabled=b};
  let scroll=0,stamp=0,stopAt=0,highlight=0,attempt=null,lines=[],cards=[],last=-1;
  function activeLens(mode) {
    for (const b of $('camera').children) pressed(b,b.dataset.mode===mode);
  }
  function lens(mode) {
    if (!app.run) return;
    view.orient(mode);view.draw();activeLens(mode);
  }
  for (const [mode,title] of [['wide','全景'],['side','正侧'],['top','俯视'],['follow','跟拍']]) {
    const b=button(title,()=>lens(mode));b.dataset.mode=mode;$('camera').append(b);
  }
  function stop() {
    if (app.playing) cancelAnimationFrame(scroll);
    app.playing=false;
  }
  function playText() {
    if (!app.run) return;
    const playing=app.playing,end=app.tick>=stopAt;
    const lead=app.tick===highlight&&highlight<stopAt;
    label($('play'),playing?'pause':end?'replay':'play',playing?'暂停':end?'重放':lead?'续播':app.tick?'继续':'试跑');
    $('play').title=lead?'已在达标后暂停，点击看剩余时间':'';
  }
  function pause() {
    stop();playText();
    if (app.run) status();
  }
  function enlarge(on) {
    document.body.classList.toggle('enlarged',on);pressed($('full'),on);
    $('full').title=on?'退出放大':'放大画面';
    $('full').setAttribute('aria-label',$('full').title);
    if (on) window.scrollTo(0,0);
  }
  function mark(t) {
    const r=app.run;
    if (t<=app.seen) return;
    app.seen=t;
    if (!attempt) {
      attempt={id:app.id,level:app.level,d:structuredClone(app.d),index:app.index,n:app.n,
        custom:app.custom,reference:app.reference,rule:app.rule,off:$('off').checked,safe:$('safe').checked,
        ok:false,seen:0,practice:r.practice,events:[],track:r.track};
      app.records.unshift(attempt);
      if (app.records.length>24) app.records.pop();
    }
    attempt.seen=t;
    attempt.events=r.events.filter(o=>o.tick<=t);
    if (!r.result.ok||r.result.step>t*r.rate/r.fps||attempt.ok) return;
    attempt.ok=true;
    if (!r.practice&&!Object.hasOwn(app.solved,app.key)) {
      app.solved[app.key]=true;
      app.store('solved');showStamps();
    }
  }
  function status() {
    const r=app.run,t=app.tick;
    const win=r.result.ok&&r.result.step<=t*r.rate/r.fps;
    const [tone,text]=win?['good','已达标']:t===r.ticks?['miss','未达标']:
      app.playing?['play','试跑中']:t?['wait','已暂停']:['wait','待试跑'];
    if ($('status').textContent!==text) {$('status').dataset.tone=tone;$('status').textContent=text}
  }
  function events() {
    const r=app.run;
    const visible=r.events.filter(e=>e.tick<=app.seen);
    if (!visible.length&&app.seen>=r.ticks) last=-1;
    if (visible.length!==last) {
      if (last<=0) {$('marks').replaceChildren();$('events').replaceChildren();lines=[]}
      const edge=$('events').scrollTop+$('events').clientHeight>=$('events').scrollHeight-25;
      const start=lines.length;
      last=visible.length;
      if (!last) $('events').textContent=app.seen>=r.ticks?'这次没有触发机关。试着改动一个参数再跑。':'试跑后，点选发生过的事件，回到那一刻的前半秒。';
      for (let i=start;i<visible.length;i++) {
        const e=visible[i];
        const dot=el('i');dot.style.left=100*e.tick/r.ticks+'%';dot.dataset.type=e.type;
        $('marks').append(dot);
        const b=button(I.ui.eventName(r,e),()=>{pause();seek(e.tick-30)},e.type);
        if (e.link!==undefined) b.title=e.title+' · 接头 '+(e.link+1);
        b.prepend(el('b','',(e.step/r.rate).toFixed(2)+'s'));
        $('events').append(b);
        lines.push({b,t:e.tick});
      }
      if (edge) $('events').scrollTop=$('events').scrollHeight;
    }
    let current=null;
    for (const {b,t} of lines) b.classList.toggle('near',app.tick>=t&&app.tick<t+15);
    for (const e of visible) if (e.tick<=app.tick&&app.tick-e.tick<72) current=e;
    $('live').hidden=!current;
    if (current) {
      $('live').dataset.event=current.type;
      const n=current.type==='break'?I.ui.fractures(r,app.tick):0;
      $('live').textContent=I.ui.eventName(r,current)+(n>1?' · 已断 '+n+' 处':'');
    }
  }
  function channels() {
    const r=app.run;
    $('channels').replaceChildren();
    const card=(name,i)=>{
      const row=el('div','row');
      if (i!==null) row.dataset.link=i;
      const value=el('output');row.append(el('b','',name),value);$('channels').append(row);
      return {row,value};
    };
    const joints=r.design.links.map((l,i)=>{
      const ui=card((i+1)+' · '+I.tools[l.kind]+'　'+l.a+' / '+l.b,i);
      const effect=r.events.find(o=>o.link===i);
      return t=>{
        const x=r.loads[t*r.design.links.length+i];
        if (l.belt) {
          const k=(t*r.belts.length+r.belts.indexOf(i))*4;
          const hit=!!r.transfers[k+3];
          ui.row.classList.toggle('hot',hit);
          ui.value.textContent=(hit?'打滑 · ':'')+'黄 '+r.transfers[k].toFixed(2)+' → 蓝 '+r.transfers[k+1].toFixed(2)+
            ' rad/s　扭矩 '+Math.abs(r.transfers[k+2]).toFixed(2)+' / '+l.belt.torque;
          return;
        }
        ui.row.classList.toggle('broken',x<0);
        ui.row.classList.toggle('hot',x>0.8);
        ui.value.textContent=x<0?(effect?.type==='release'?'已脱扣':'已断开'):
          l.kind==='shock'?'压缩 '+Math.max(0,l.travel-r.lengths[t*r.design.links.length+i]).toFixed(2)+' 格':
          ['pin','slider'].includes(l.kind)?'刚性导向':Math.round(x*100)+'%';
      };
    });
    const powered=r.drives.map((o,i)=>{
      const ui=card('动力 · '+o.name,null);
      return t=>{
        const signal=r.signals[t*r.drives.length+i];
        ui.row.classList.toggle('on',!!signal);
        ui.row.classList.toggle('reverse',signal<0);
        ui.value.textContent=signal&&o.type==='coil'?(signal*app.d.parts[o.index].coil.pole>0?'红极 ＋':'蓝极 −'):
          signal<0?'反转':signal?'开':'关';
      };
    });
    const lift=r.rigs.map((id,i)=>{
      const p=app.d.parts[id],ui=card(I.tools[p.rig]+' · '+p.id,null);
      return t=>{
        const a=(t*r.rigs.length+i)*3;
        ui.value.textContent='X '+r.pressure[a].toFixed(2)+' · Y '+r.pressure[a+1].toFixed(2)+' · Z '+r.pressure[a+2].toFixed(2);
        ui.row.classList.toggle('on',r.pressure[a+1]>I.boardMass(p)*9.81);
      };
    });
    const magnetic=r.poles.map((id,i)=>{
      const o=r.shapes[id],role=o.part?.id||({cart:o.pole>0?'红车':'蓝车',package:'铁箱',courier:'邮车',magnet:'磁柱 '+(i+1)})[o.kind];
      const ui=card('磁力 · '+role,null);
      return t=>{
        const a=(t*r.poles.length+i)*4+1;
        ui.value.textContent='X '+r.fields[a].toFixed(2)+' · Y '+r.fields[a+1].toFixed(2)+' · Z '+r.fields[a+2].toFixed(2);
        ui.row.classList.toggle('on',!!r.fields[a-1]);
      };
    });
    cards=[...joints,...powered,...lift,...magnetic];
    if (!cards.length) $('channels').append(el('small','','单块梁没有接头和动力件。虚线显示最近 3 秒的运动轨迹。'));
  }
  function inspect(t) {
    $('telemetry').hidden=!app.inspect||document.body.classList.contains('enlarged');
    if (!app.inspect) return;
    const r=app.run;
    const lost=r.result.breaks.filter(s=>s!==null&&s<=t*r.rate/r.fps).length;
    $('jointsCount').textContent='已分离 '+lost+' / '+r.result.breaks.length+'　·　100% 超载';
    cards.forEach(set=>set(t));
  }
  function draw(t,withSound=false) {
    const r=app.run;
    if (!r) return;
    const old=app.tick;
    app.tick=t=Math.max(0,Math.min(r.ticks,Math.round(t)));
    if (withSound) sound([{run:r}],old,t);
    mark(t);
    view.draw(t,app.inspect);
    const m=r.meters[t];
    $('now').textContent=(t/r.fps).toFixed(2);
    $('seek').value=t;
    $('reading').textContent=m.label;$('value').textContent=m.value;
    $('detail').textContent=m.detail;$('detail').hidden=!m.detail;
    $('fill').style.width=m.progress*100+'%';
    events();inspect(t);status();
  }
  function seek(t) {
    if (!app.run) return;
    draw(t);playText();
  }
  function animate(now) {
    if (!app.playing||!app.run) return;
    const elapsed=(now-stamp)/1000*app.run.fps*Number($('rate').value);
    if (elapsed>=1) {
      const skip=Math.floor(elapsed);
      stamp+=(now-stamp)*skip/elapsed;
      const target=app.tick<highlight?highlight:stopAt;
      const t=Math.min(app.tick+skip,target);
      draw(t,true);
      if (t===target) {pause();return}
    }
    scroll=requestAnimationFrame(animate);
  }
  function play() {
    if (!app.run) return;
    if (app.playing) return pause();
    if (app.tick>=stopAt) seek(0);
    stamp=performance.now();app.playing=true;playText();status();
    scroll=requestAnimationFrame(animate);
  }
  function showStamps() {
    $('earned').hidden=!!app.site.practice||!Object.hasOwn(app.solved,app.key);
    for (const [i,node] of [...$('variants').children].entries()) {
      node.classList.toggle('done',Object.hasOwn(app.solved,app.id+'.'+(i-1)));
      pressed(node,i-1===app.level);
    }
  }
  function knob(n) {
    const s=app.preset;
    $('amount').textContent=s.choices?s.choices[Math.round(n)]:format(n)+' '+s.unit;
    check('less',n<=s.min);check('more',n>=s.max);
  }
  function controls() {
    const {site,index,custom,d,id,n,preset,reference}=app;
    const built=!!site.custom;
    label($('mapName'),built?'cubes':'map',built?'自制关 · 编辑':I.regions[site.region].title+'　/　'+pad(site.number));
    for (const key of ['variants','prev','next']) $(key).hidden=built;
    $('studio').classList.toggle('openMap',built);
    $('atlas').classList.toggle('openMap',!built);
    $('title').textContent=site.title;document.title=site.title+' · 奇械群岛';
    $('variants').replaceChildren(...site.variants.map((name,i)=>button(name,()=>{
      if (i-1===app.level) return;
      app.level=i-1;prepare();
    })));
    showStamps();
    $('mission').textContent=I.note(id,app.level);
    $('tip').textContent=site.tip;
    label($('limits'),'kit',app.rule?'自定零件表':'本关零件');
    const samples=I.presets[id].map((s,i)=>[i,s.title]);
    if (custom) samples.unshift([-1,d.name+' · 自绘']);
    if (reference&&!custom) samples[index][1]+=' · 参考';
    choice($('machine'),samples,custom?-1:index);
    const info=I.inspect(d);
    $('minidata').textContent=info.boards+' 块梁　'+info.motors+' 个动力件　总质量 '+info.mass.toFixed(2)+
      (info.cloth?'　帆面积 '+format(info.cloth):'')+(info.lift?'　气囊可托 '+format(info.lift):'')+
      (info.flux?'　总磁力档位 '+format(info.flux):'');
    $('quick').hidden=custom;
    if (!custom) {
      const k=$('knob');
      k.min=preset.min;k.max=preset.max;k.step=preset.step;k.value=n;
      $('what').textContent=preset.label;knob(n);
    }
    label($('example'),built?'edit':'note',built?'继续改关':reference?'参考思路':'查看参考做法');
    $('practice').hidden=!(site.practice||app.rule||$('off').checked||$('safe').checked);
    $('hint').setAttribute('aria-expanded',String(!$('tip').hidden));
  }
  async function prepare(autoplay=false,reset=false) {
    stop();
    const epoch=++app.epoch;
    app.run=null;app.tick=0;app.seen=0;attempt=null;last=-1;
    $('seek').value=0;
    $('busy').hidden=false;$('failure').hidden=true;
    $('telemetry').hidden=true;
    $('events').replaceChildren();$('marks').replaceChildren();$('live').hidden=true;
    $('status').dataset.tone='wait';$('status').textContent='准备中';
    label($('play'),'play','试跑');
    for (const key of ['play','home','seek','frame','compare']) check(key,true);
    controls();
    try {
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      if (epoch!==app.epoch) return;
      const r=await I.run(app.d,app.id,{level:app.level,rule:app.rule,
        powered:!$('off').checked,unbreakable:$('safe').checked});
      if (epoch!==app.epoch) return;
      app.run=r;
      stopAt=r.ticks;
      highlight=r.result.ok?Math.min(stopAt,Math.ceil(r.result.step*r.fps/r.rate)+r.fps):stopAt;
      $('seek').max=r.ticks;$('total').textContent=' / '+(r.ticks/r.fps).toFixed(0)+'s';
      view.load(r,reset);activeLens(view.mode());channels();
      for (const key of ['play','home','seek','frame','compare']) check(key,false);
      draw(0);
      if (autoplay) play();
    } catch (err) {
      if (epoch!==app.epoch) return;
      app.run=null;
      $('status').textContent='待修改';
      $('failure').hidden=false;
      const reasons=I.violations(I.inspect(app.d),app.kit);
      $('failure').textContent=reasons.length?
        reasons.join('，')+'。请改装图纸或在零件表中调整限制。':'试跑未完成 · '+err.message;
    } finally {
      if (epoch===app.epoch) $('busy').hidden=true;
    }
  }
  function select(i=0,n,reference=false,autoplay=false) {
    app.index=i;app.n=n??app.preset.start;
    app.custom=false;app.reference=reference;
    app.d=I.sample(app.id,i,app.n,app.level);
    return prepare(autoplay);
  }
  function tune(n) {
    const v=Math.max(app.preset.min,Math.min(app.preset.max,Number(n.toFixed(5))));
    return select(app.index,v);
  }
  function remember() {
    if (!app.d) return;
    const {id,level,index,n,d,custom,reference,rule}=app;
    memory.set(id,{id,level,index,n,d,custom,reference,rule,track:app.site.spec});
  }
  function load(id,{carry=false,record=null,preview=''}={}) {
    if (id!=='studio'&&!Object.hasOwn(I.presets,id)) return;
    const previous=app.d;
    remember();
    app.route=preview?'map/'+preview:id;
    const saved=memory.get(id);
    if (id==='studio') {
      record=record||saved||I.designer.resume(app.lastTrack);
      const site=I.yard.install(record.track||app.lastTrack.spec);
      if (!preview) {
        app.lastTrack={spec:site.spec,index:record.custom?-1:record.index,n:record.n};
        if (!app.store('lastTrack')) notify('此浏览器未保存最近关卡，请下载关卡文件。');
      }
    }
    if (record) {
      const {level,index,n,d,custom,reference,rule,off,safe}=record;
      Object.assign(app,{id,level,index,n,d,custom,reference,rule});
      $('off').checked=off;$('safe').checked=safe;
    } else {
      Object.assign(app,saved||{id,level:0,index:0,n:I.presets[id][0].start,d:I.sample(id),
        custom:false,reference:false,rule:null});
      if (carry&&previous) Object.assign(app,{d:previous,custom:true,reference:false});
      $('off').checked=false;$('safe').checked=false;
    }
    $('tip').hidden=true;
    if (location.hash!=='#'+app.route) {
      try {history.replaceState(null,'','#'+app.route)} catch {}
    }
    return prepare(false,true);
  }
  function jump(delta) {
    const i=(app.site.number-1+delta+I.levels.length)%I.levels.length;
    return load(I.levels[i].id);
  }
  function use(d,autoplay=false) {
    I.validate(d);
    app.d=structuredClone(d);app.custom=true;app.reference=false;
    return prepare(autoplay);
  }
  function editor(blank) {
    pause();
    I.edit(app,blank,d=>use(d,true));
  }
  $('home').onclick=()=>{pause();seek(0)};
  $('play').onclick=play;
  $('frame').onclick=()=>{pause();seek(app.tick+1)};
  $('seek').oninput=()=>{pause();seek(+$('seek').value)};
  $('rate').onchange=()=>{stamp=performance.now()};
  $('machine').onchange=()=>{const i=+$('machine').value;if (i>=0) select(i)};
  $('original').onclick=()=>select(app.index);
  $('knob').oninput=()=>knob(+$('knob').value);
  $('knob').onchange=()=>tune(+$('knob').value);
  $('less').onclick=()=>tune(app.n-app.preset.step);
  $('more').onclick=()=>tune(app.n+app.preset.step);
  $('next').onclick=()=>jump(1);$('prev').onclick=()=>jump(-1);
  $('inspect').onclick=()=>{
    app.inspect=!app.inspect;pressed($('inspect'),app.inspect);
    if (app.run) draw(app.tick);
  };
  $('off').onchange=$('safe').onchange=()=>prepare();
  $('full').onclick=()=>enlarge(!document.body.classList.contains('enlarged'));
  $('hint').onclick=()=>{
    $('tip').hidden=!$('tip').hidden;
    $('hint').setAttribute('aria-expanded',String(!$('tip').hidden));
  };
  $('edit').onclick=()=>editor(false);$('blank').onclick=()=>editor(true);
  for (const id of ['help','atlas','archive','limits','lab','keep','recall']) {
    $(id).onclick=()=>{pause();I.panels[id](app)};
  }
  $('studio').onclick=()=>{pause();I.designer.open(app)};
  $('compare').onclick=()=>{pause();I.compare(app)};
  $('notebook').onclick=()=>{pause();I.openBook(app)};
  $('seriesOpen').onclick=()=>{pause();I.trials.open(app)};
  $('galleryOpen').onclick=()=>{pause();I.gallery.open(app)};
  $('roam').onclick=()=>{pause();I.openPlay(app,I.playground.resume(app.d))};
  $('example').onclick=()=>{pause();app.site.custom?I.designer.open(app):I.panels.example(app)};
  $('mapName').onclick=()=>app.site.custom?$('studio').click():$('atlas').click();
  window.addEventListener('keydown',e=>{
    if (document.querySelector('dialog[open]')||e.altKey||e.metaKey||e.ctrlKey) return;
    if (e.key==='Escape') enlarge(false);
    if (/^(SELECT|TEXTAREA)$/.test(e.target.tagName)||e.target.tagName==='INPUT'&&e.target.id!=='seek') return;
    if (e.code==='Space'&&(!e.repeat||app.playing)) {
      e.preventDefault();if (!e.repeat) play();
    }
    if (['ArrowLeft','ArrowRight'].includes(e.key)) {
      e.preventDefault();pause();seek(app.tick+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?30:1));
    }
  });
  function route(first=false) {
    const hash=location.hash.slice(1);
    const runFree=hash.match(/^play(?:\/([a-z]+))?$/);
    if (runFree) {
      for (const panel of document.querySelectorAll('dialog[open]')) panel.close();
      const open=()=>I.openPlay(app,runFree[1]||'own');
      if (app.d) {pause();open()}
      else load('dive').then(open);
      return;
    }
    const gallery=hash.match(/^gallery(?:\/([a-z-]+))?$/);
    if ($('gallery').open) $('gallery').close();
    if (gallery) {
      for (const panel of document.querySelectorAll('dialog[open]')) panel.close();
      const open=()=>I.gallery.open(app,gallery[1]);
      if (app.d) {pause();open()}
      else load('dive').then(open);
      return;
    }
    const set=hash.match(/^set\/([a-z]+)$/);
    if (set&&Object.hasOwn(I.circuit.sets,set[1])) {
      if ($('study').open) $('study').close();
      const key=set[1],open=()=>I.trials.open(app,key);
      if (app.d) {pause();open()}
      else load(I.circuit.sets[key].build().tasks[0].id).then(open);
      return;
    }
    if ($('series').open) $('series').close();
    const template=hash.match(/^(map|pair)\/([a-z]+)$/);
    if (template&&Object.hasOwn(I.yard.patterns,template[2])) {
      const preview=template[2],pair=template[1]==='pair';
      if ($('study').open) $('study').close();
      const record=I.designer.pattern(preview,pair);
      load('studio',{record,preview}).then(()=>{
        if (app.route!=='map/'+preview||!app.run||!pair||document.querySelector('dialog[open]')) return;
        I.compare(app,null,true);
        try {history.replaceState(null,'','#pair/'+preview)} catch {}
      });
      return;
    }
    const book=hash.startsWith('try/'),id=book?hash.slice(4):hash;
    if (!first&&!book&&id!=='studio'&&!Object.hasOwn(I.presets,id)) return;
    const target=id==='studio'||Object.hasOwn(I.presets,id)?id:'dive';
    if (book&&app.d) {pause();I.openBook(app,target);return}
    if ($('study').open) $('study').close();
    load(target).then(()=>{if (book&&!document.querySelector('dialog[open]')) I.openBook(app,target)});
  }
  window.addEventListener('hashchange',()=>route());
  document.addEventListener('visibilitychange',()=>{if (document.hidden) pause()});
  Object.assign(app,{load,use,prepare,select,pause,seek,lens});
  route(true);
})();

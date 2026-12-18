(function () {
  'use strict';
  const W=Workshop,$=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
  const stories={
    blind:W.blind.stages,
    bell:[
      ['加一根撑','plain','braced','两台高架车只差一根斜撑。鸣铃之后，哪台能过低门？'],
      ['挪动弹簧','low','high','两边转轴都没通电。右边的挂点比左边高了 0.1 格。'],
      ['再往上挂','high','taut','同样的弹簧，挂得越高越好吗？']
    ],
    mail:[
      ['同图禁断','parcel','parcel','两辆车共用一张图纸。左边的接头不会断，只有送到的包裹算数。',0,'locked'],
      ['八轮和两截','rail','parcel','两辆车都能跑到跷板上。包裹什么时候会和车分开？'],
      ['木头换铁','parcel','heavy','尺寸相同，铸铁更重，接头也更能扛。包裹会落在哪里？']
    ],
    stairs:[
      ['轮子和脚','tires','feet','右边没装轮子。四块会转的长木头，能走多远？'],
      ['十字脚','pine','beech','两边都是四对交叉木条。先盯住发车后的半秒。']
    ],
    lantern:[
      ['配重之差','light','weight','两台都没电机。右边的两块铁砣各厚了 0.1 格。'],
      ['灯笼偏了','light','tied','灯笼偏放，两根柱子的顶部只差一根水平撑杆。',0.25],
      ['谁要通电','lift','light','左边靠电机，右边靠配重。各自从起始灯心的高度往上算。'],
      ['抬臂加速','lift','haste','灯笼放在托板上，没有固定。抬得快，停得住吗？']
    ]
  };
  const rules={
    bell:'机器的任何部分碰到铜铃，铃心横移至少 0.23 格。之后让星标从左向右越过方格线。门梁固定，挂铃会摆动。',
    mail:'包裹自由放在起点上方。包裹中心进入绿区，接触绿台，脱离所有车件，线速度小于 0.25 格/秒且角速度小于 0.45 弧度/秒，维持半秒。车无须登岸。',
    stairs:'主梁中心越过顶层白线，保持在平台上方，倾斜小于约 37°。持续半秒后，仍连接主梁的零件须触及顶层。中间可以跳起。',
    lantern:'灯心目标线在各自起点上方 1.6 格。最后一秒内每一步，灯心都要在目标线或更高处，并且灯笼必须碰着仍连接主梁的零件。'
  };
  const sites={
    bell:['低门位置','格'], mail:['跷板支点','格'], stairs:['每级高度','格'], lantern:['灯笼偏移','格']
  };
  const names={bolt:'栓接',pin:'转轴',strut:'撑杆',spring:'弹簧'};
  const palette=['pine','beech','iron'];
  const dt=W.fps, end=dt*W.duration;
  const pressed=(el,on)=>el.setAttribute('aria-pressed',String(on));
  const homeOrbit=()=>({pitch:0.14,yaw:0.23,zoom:1,mode:'track',inspect:false});
  let orbit=homeOrbit();
  const lanes=[],library=new Map(Object.entries(W.designs)),cache=new Map();
  for (const [id,{machine}] of Object.entries(W.entries)) library.set(id,machine);
  for (const [id,d] of Object.entries(W.blind.extras)) library.set(id,d);
  let group,course,episode=0,frame=0,position=0,playing=false,serial=0,last=0,anim=0;
  let revealed=false,photoTick=null;
  let seen=0,ready=false,saved=0,refresher=0,adjust=null,custom=false,selected=null;
  const play=$('#play'),slider=$('#time'),knob=$('#knob'),speed=$('#speed');
  const shift=$('#shift'),film=$('#film'),marks=$('#marks'),label=$('#knobName');
  const audio=W.audio($('#sound'));
  function error(err) {
    $('#error').hidden=false;
    $('#error').textContent='试车遇到问题。'+err.message;
    console.error(err);
  }
  function choose(lane,id,mode='normal') {
    if (lane.key&&lane.design.value!==''&&lane.design.options.length) {
      for (const option of lane.design.options) option.textContent=W.blind.title(option.value,library.get(option.value));
    }
    lane.key=id;
    lane.seed=library.get(id);
    lane.blueprint=structuredClone(lane.seed);
    lane.mode.value=mode;
    lane.design.value=id;
  }
  function updateOptions() {
    for (const lane of lanes) {
      lane.design.replaceChildren();
      for (const [id,d] of library) lane.design.add(new Option(W.blind.title(id,d),id));
      lane.design.value=lane.key;
    }
  }
  function showNotes() {
    const show=group==='blind'&&!custom;
    $('#quotes').hidden=!show;
    $('#credits').textContent=(custom?'自由试验':show?(episode>=3?'赛后改装 · 不计入成绩':'B01 · 四席盲造'):'手工样机与程序选型')+'　180 步/秒';
    if (!show) return;
    const notes=$$('#quotes > div');
    lanes.forEach((lane,i)=>{
      const [author,plan]=W.blind.note(lane.key,revealed);
      notes[i].querySelector('span').textContent=author;
      notes[i].querySelector('p').textContent=plan;
    });
    $('#reveal').textContent=revealed?'隐藏作者':'揭晓作者';
    pressed($('#reveal'),revealed);
  }
  function storeDesign(lane,d) {
    W.validate(d);
    const id='mine'+(++saved);
    library.set(id,structuredClone(d));
    updateOptions();
    choose(lane,id,lane.mode.value);
  }
  function fitting(d,key) {
    const springs=d.links.filter(l=>l.kind==='spring');
    if (['low','high','taut'].includes(key)) {
      const p=d.parts.find(p=>p.id==='铃杆');
      const i=d.links.indexOf(springs[0]);
      const low=Math.ceil((p.at[1]-p.size[1]/2)*10),hi=Math.floor((p.at[1]+p.size[1]/2)*10);
      return ['弹簧挂点',low,hi,Math.round(springs[0].q[1]*10),n=>(n/10).toFixed(1)+' 格',
        (x,n)=>{x.links[i].q[1]=n/10;x.name='点头草 · '+(n/10).toFixed(1)}];
    }
    if (['light','weight','tied'].includes(key)) {
      const value=d.parts.find(p=>p.id==='近砣').size[1];
      return ['铁砣厚度',40,110,Math.round(value*100),n=>(n/100).toFixed(2)+' 格',(x,n)=>{
        for (const b of x.parts.filter(p=>p.id==='近砣'||p.id==='远砣')) {
          b.at[1]+=(b.size[1]-n/100)/2;
          b.size[1]=n/100;
        }
        x.name='配重 · '+(n/100).toFixed(2);
      }];
    }
    if (['pine','beech'].includes(key)) {
      return ['木脚材料',0,2,palette.indexOf(d.parts[1].material),n=>W.materials[palette[n]].label+' · '+W.stock.descriptions[palette[n]][0],
        (x,n)=>{x.parts.slice(1).forEach(p=>p.material=palette[n]);x.name='十字脚 · '+W.materials[palette[n]].label}];
    }
    if (d.axles.length&&d.axles.every(ax=>ax.speed===d.axles[0].speed)) {
      return ['轮轴转速',-24,24,d.axles[0].speed,n=>n+' rad/s',(x,n)=>x.axles.forEach(a=>a.speed=n)];
    }
    const engine=d.links.find(l=>l.kind==='pin'&&l.speed);
    if (engine) {
      return ['转轴速度',0,60,Math.round(Math.abs(engine.speed)*10),n=>(n/10).toFixed(1)+' rad/s',
        (x,n)=>x.links.filter(l=>l.kind==='pin'&&l.speed).forEach(l=>l.speed=Math.sign(l.speed)*n/10)];
    }
    return ['主梁材料',0,2,palette.indexOf(d.parts[0].material),n=>W.materials[palette[n]].label,
      (x,n)=>{x.parts[0].material=palette[n]}];
  }
  function offerSetting() {
    adjust=fitting(lanes[1].seed,lanes[1].key);
    label.textContent='B · '+adjust[0];
    knob.min=adjust[1];knob.max=adjust[2];knob.step=Number.isInteger(adjust[3])?1:0.1;knob.value=adjust[3];
    $('#setting').value=adjust[4](+knob.value);
  }
  function useSetting() {
    const lane=lanes[1],d=structuredClone(lane.seed);
    try {
      adjust[5](d,+knob.value);
      W.validate(d);
      lane.blueprint=d;
      lane.design.selectedOptions[0].textContent=W.blind.title(lane.key,d)+(+knob.value===adjust[3]?'':' *');
      rebuild(true);
    } catch (e) {error(e)}
  }
  function selectScene(id,index=0,keep=false) {
    if (!Object.hasOwn(stories,id)) return;
    group=id;
    course=group==='blind'?'bell':group;
    revealed=false;
    episode=index;
    const list=stories[id],entry=list[index];
    $('h2#goal').textContent=group==='blind'?'先碰响铜铃，再让星标越线。':W.courses[course].goal;
    $('#fineprint').textContent=rules[course];
    $$('.top [data-course]').forEach(b=>pressed(b,b.dataset.course===id));
    $('#episodes').replaceChildren();
    list.forEach(([name],i)=>{
      const b=document.createElement('button');
      b.textContent=name;
      b.onclick=()=>selectScene(id,i);
      $('#episodes').append(b);
    });
    $('#shiftCaption').textContent=sites[course][0];
    shift.replaceChildren();
    for (const s of [-0.4,-0.25,-0.1,-0.05,0,0.05,0.1,0.25,0.4]) {
      const distance=course==='stairs'?(0.58+s*0.4).toFixed(2):(s>0?'+':'')+s;
      const text=distance+' '+sites[course][1]+(s===0?' (原位)':'');
      shift.add(new Option(text,String(s)));
    }
    shift.value=String(entry[4]||0);
    if (!keep) {
      updateOptions();
      choose(lanes[0],entry[1],entry[5]);
      choose(lanes[1],entry[2],entry[6]);
      offerSetting();
    }
    orbit=homeOrbit();
    const anchor='#'+id+(index?'-'+(index+1):'');
    if (location.hash!==anchor) {
      try {history.replaceState(null,'',anchor)} catch {location.hash=anchor}
    }
    rebuild(keep);
  }
  function fromHash() {
    const [site,n]=location.hash.slice(1).split('-');
    if (!Object.hasOwn(stories,site)) selectScene(document.body.dataset.start||'bell');
    else selectScene(site,Number.isInteger(+n)&&+n>=1&&+n<=stories[site].length?+n-1:0);
  }
  async function simulate(lane) {
    const key=JSON.stringify([lane.blueprint,course,lane.mode.value,shift.value]);
    if (cache.has(key)) return cache.get(key);
    const r=await W.run(lane.blueprint,course,{powered:lane.mode.value!=='off',
      unbreakable:lane.mode.value==='locked',shift:+shift.value});
    cache.set(key,r);
    if (cache.size>18) cache.delete(cache.keys().next().value);
    return r;
  }
  function rebuild(modified) {
    pause();
    custom=modified;
    $$('#episodes button').forEach((b,i)=>pressed(b,!custom&&i===episode));
    $('#prompt').textContent=custom?'自由试验。图纸、场地或开关已改动，点上面的组合可还原样机。':stories[group][episode][3];
    showNotes();
    const ticket=++serial;
    ready=false;play.disabled=true;slider.disabled=true;
    play.textContent='组装中';
    selected=null;
    $('#error').hidden=true;film.hidden=true;
    for (const l of lanes) {l.status.textContent='组装中';delete l.status.dataset.outcome}
    clearTimeout(refresher);
    refresher=setTimeout(async()=>{
      try {
        const runs=await Promise.all(lanes.map(simulate));
        if (ticket!==serial) return;
        photoTick=group==='blind'&&episode>=3&&!custom?W.blind.closest(runs[episode===3?1:0]).tick:null;
        lanes.forEach((l,i)=>{
          l.run=runs[i];
          l.view.load(l.run);
          populate(l);
        });
        ready=true;play.disabled=false;slider.disabled=false;
        home();
      } catch(e) {if(ticket===serial)error(e)}
    },22);
  }
  function populate(l) {
    l.joints.replaceChildren();
    l.rows=l.run.design.links.map((link,i)=>{
      const el=document.createElement('button'),strong=document.createElement('strong');
      const val=document.createElement('span');
      strong.textContent=(i+1)+' '+names[link.kind]+' · '+link.a+'–'+link.b;
      el.title=strong.textContent;
      el.append(strong,val);
      el.onclick=()=>highlight(l,i);
      l.joints.append(el);
      return {el,val};
    });
    if (!l.rows.length) l.joints.textContent='单块梁，没有可断接头。';
  }
  function highlight(l,i) {
    selected={lane:l,i};
    const event=l.run.events.find(e=>e.i===i);
    if (event&&event.tick<=seen) replay(event);
    else paint();
  }
  function readouts(l) {
    const r=l.run,d=r.design,n=d.links.length;
    const history=r.events.filter(e=>e.tick<=frame);
    const falls=history.filter(e=>e.type==='break');
    const win=history.find(e=>e.type==='win');
    const t=history.at(-1);
    const hold=r.progress[frame]/r.rate;
    let verdict=win?'通过':frame===end?'未通过':frame===0?'待发':playing?'进行中':'暂停';
    if (!win&&frame!==end&&frame>0&&course==='lantern'&&hold>0) verdict='亮起';
    if (!win&&frame!==end&&frame>0&&course==='bell'&&history.some(e=>e.type==='ring')) verdict='已鸣铃';
    if (t?.type==='break'&&frame-t.tick<r.fps*0.47&&!win&&frame!==end) verdict='断开';
    l.status.textContent=verdict;
    l.status.dataset.outcome=win?'ok':frame===end?'miss':'';
    let line=d.parts.length+' 块梁板 · '+d.axles.length+' 对轮 · 质量 '+r.mass.toFixed(2);
    if (frame>0) {
      if (frame===end&&!win) {
        line=course==='bell'?(r.result.ring===null?'没有碰响铃':'未过终点'):
          course==='mail'?(r.result.land===null?'包裹未上绿台':'未停稳或仍碰车'):
          course==='lantern'?'终场连续托住 '+r.result.endHold.toFixed(2)+' 秒':'未在顶层站稳';
      } else if (photoTick===frame) {
        line='星标 '+r.frames[frame*r.stride].toFixed(5)+' / 10 格';
      } else if (win) line=(win.step/r.rate).toFixed(2)+' 秒 · '+win.title;
      else if (t&&frame-t.tick<45) line=t.title;
      else if (course==='lantern'||course==='mail') {
        line=(course==='mail'?'包裹停稳 ':'连续托住 ')+hold.toFixed(2)+' 秒';
      } else line='星标位置 '+r.frames[frame*r.stride].toFixed(2)+' 格';
    }
    l.stat.textContent=line;
    let max=0,fasteners=0;
    d.links.forEach((link,i)=>{
      const v=r.loads[frame*n+i];
      if (link.kind!=='pin') {max=Math.max(max,v);fasteners++}
      if (!orbit.inspect) return;
      const {el,val}=l.rows[i];
      val.textContent=link.kind==='pin'?(link.speed&&l.mode.value!=='off'?link.speed+' rad/s':'自由'):
        v<0?'已断':Math.round(v*100)+'%';
      el.classList.toggle('focus',selected?.lane===l&&selected.i===i);
      el.toggleAttribute('data-dead',v<0||v>0.8);
    });
    const remaining=fasteners-falls.length;
    const detail=remaining?'负载 '+Math.round(100*max)+'%':'';
    l.load.textContent=falls.length?'已断 '+falls.length+' 处'+(detail?' · '+detail:''):
      detail||(n?n+' 个转轴':'单梁');
    pressed(l.load,orbit.inspect);
    l.details.hidden=!orbit.inspect;
  }
  function stamp() {
    const past=[];
    for (const [i,l] of lanes.entries()) {
      for (const e of l.run.events) if (e.tick<=seen) past.push({...e,lane:i});
    }
    const photo=photoTick!==null&&seen>=photoTick;
    if (past.length+Number(photo)===marks.children.length) return;
    marks.replaceChildren();
    film.hidden=!past.length&&!photo;
    if (photo) {
      const b=document.createElement('button');
      b.className='photo';
      b.textContent='终点定格';
      b.title='对齐星标最接近终点的回放帧，读数保留五位小数';
      b.onclick=()=>{pause();position=photoTick;paint()};
      marks.append(b);
    }
    for (const e of past.sort((a,b)=>a.tick-b.tick)) {
      const b=document.createElement('button');
      b.dataset.lane=e.lane;
      const seconds=(e.step/lanes[e.lane].run.rate).toFixed(2);
      const text=e.type==='break'?'断 '+(e.i+1):e.title;
      b.textContent=(e.lane?'B ':'A ')+seconds+'s · '+text;
      b.title=e.title+'，从前半秒开始慢放';
      b.onclick=()=>replay(e);
      marks.append(b);
    }
  }
  function paint() {
    if (!ready) return;
    frame=Math.max(0,Math.min(end,Math.floor(position+1e-6)));
    seen=Math.max(seen,frame);
    slider.value=frame;
    $('#timecode').textContent=(frame/dt).toFixed(2)+' / '+W.duration+' s';
    play.textContent=playing?'Ⅱ  暂停':frame===0?'▶  同时启动':frame===end?'↻  再来一次':'▶  继续';
    pressed($('#follow'),orbit.mode==='follow');
    pressed($('#inspect'),orbit.inspect);
    const scale=!playing&&photoTick===frame?(episode===4?0.025:1):0;
    for (const l of lanes) {
      l.view.draw(frame,orbit,scale);
      readouts(l);
    }
    stamp();
  }
  function pause() {
    cancelAnimationFrame(anim);
    playing=false;
  }
  function home() {
    pause();
    seen=0;position=0;
    marks.replaceChildren();
    film.hidden=true;
    paint();
  }
  function go() {
    if (!ready) return;
    if (playing) {pause();paint();return}
    if (frame>=end) home();
    playing=true;
    last=performance.now();
    paint();
    function step(now) {
      if (!playing) return;
      position+=Math.min(0.12,Math.max(0,(now-last)/1000))*dt*(+speed.value);
      last=now;
      if (position>=end) {position=end;pause()}
      if (!playing||Math.floor(position)!==frame) {
        const before=frame;
        paint();
        audio(lanes,before,frame);
      }
      if (playing) anim=requestAnimationFrame(step);
    }
    anim=requestAnimationFrame(step);
  }
  function replay(e) {
    pause();
    position=Math.max(0,e.tick-dt/2);
    speed.value='0.25';
    paint();
    go();
  }
  function structure() {
    orbit.inspect=!orbit.inspect;
    selected=null;
    paint();
  }
  function connect(l) {
    const c=l.canvas;
    let drag=null;
    c.onpointerdown=e=>{
      drag={x:e.clientX,y:e.clientY,yaw:orbit.yaw,pitch:orbit.pitch};
      c.setPointerCapture(e.pointerId);
    };
    c.onpointermove=e=>{
      if (!drag) return;
      orbit.yaw=drag.yaw-(e.clientX-drag.x)*0.009;
      orbit.pitch=Math.max(-0.02,Math.min(1.28,drag.pitch+(e.clientY-drag.y)*0.009));
      paint();
    };
    c.onpointerup=e=>{
      if (drag&&orbit.inspect&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4) {
        const i=l.view.nearest(e.offsetX,e.offsetY);
        if (i!==undefined) highlight(l,i);
      }
      drag=null;
    };
    c.onpointercancel=c.onlostpointercapture=()=>{drag=null};
    c.addEventListener('wheel',e=>{
      e.preventDefault();
      orbit.zoom=Math.max(0.5,Math.min(3,orbit.zoom*Math.exp(-0.0013*e.deltaY)));
      paint();
    },{passive:false});
    l.design.onchange=()=>{
      choose(l,l.design.value,l.mode.value);
      if (l===lanes[1]) offerSetting();
      rebuild(true);
    };
    l.mode.onchange=()=>rebuild(true);
    l.load.onclick=structure;
    l.edit.onclick=()=>{
      pause();paint();
      W.openEditor(l.blueprint,l===lanes[0]?'A':'B',d=>{
        storeDesign(l,d);
        if (l===lanes[1]) offerSetting();
        rebuild(true);
      });
    };
  }
  function init() {
    for (const [i,tag] of ['A','B'].entries()) {
      const el=$('#lane').content.firstElementChild.cloneNode(true);
      $('#duel').append(el);
      const get=s=>el.querySelector('.'+s);
      get('badge').textContent=tag;
      const canvas=get('scene'),view=W.createView(canvas,get('overlay'),i);
      canvas.setAttribute('aria-label',tag+' 侧三维回放');
      get('design').setAttribute('aria-label',tag+' 侧作品');
      get('mode').setAttribute('aria-label',tag+' 侧物理开关');
      const l={el,canvas,view};
      for (const k of ['design','status','mode','edit','stat','load','details','joints']) l[k]=get(k);
      lanes.push(l);
      connect(l);
    }
    $$('nav button').forEach(b=>b.onclick=()=>selectScene(b.dataset.course,0,$('#keep').checked));
    $('#how').onclick=()=>{pause();paint();$('#help').showModal()};
    $$('#help .dismiss').forEach(b=>b.onclick=()=>$('#help').close());
    $('#play').onclick=go;
    $('#home').onclick=home;
    $('#camera').onclick=()=>{orbit={...homeOrbit(),inspect:orbit.inspect};paint()};
    $('#follow').onclick=()=>{orbit.mode=orbit.mode==='follow'?'track':'follow';paint()};
    $('#inspect').onclick=structure;
    $('#reveal').onclick=()=>{revealed=!revealed;showNotes()};
    $('#copy').onclick=()=>{
      const [a,b]=lanes;
      if (JSON.stringify(a.blueprint)===JSON.stringify(a.seed)) choose(b,a.key,b.mode.value);
      else storeDesign(b,a.blueprint);
      offerSetting();rebuild(true);
    };
    $('#reset').onclick=()=>selectScene(group,episode);
    knob.oninput=()=>{$('#setting').value=adjust[4](+knob.value)};
    knob.onchange=useSetting;
    shift.onchange=()=>rebuild(true);
    slider.oninput=()=>{pause();position=+slider.value;paint()};
    document.addEventListener('keydown',e=>{
      if (!ready||$('dialog[open]')||e.altKey||e.ctrlKey||e.metaKey||
        e.target.matches('input,select,textarea,button:not(#play)')) return;
      if (e.code==='Space') {e.preventDefault();if(!e.repeat) go()}
      if (e.key==='Home') {e.preventDefault();home()}
      if (['ArrowLeft','ArrowRight'].includes(e.key)) {
        e.preventDefault();pause();
        position=Math.min(end,Math.max(0,frame+(e.key==='ArrowRight'?1:-1)));
        paint();
      }
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing){pause();paint()}});
    window.addEventListener('resize',paint);
    window.addEventListener('hashchange',fromHash);
    fromHash();
  }
  try {init()} catch (err) {error(err)}
})();

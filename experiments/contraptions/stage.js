(function () {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const {simulate, courses, designs, lowerTip} = Mill;
  const races = {
    first: { label:'初次碰面', course:'thin', cars:['low','hook'], drop:0 },
    change: { label:'只挪一块', course:'thin', cars:['hook','custom'], drop:2 },
    catch: { label:'反过来接球', course:'thin', cars:['hook','custom'], drop:2, catch:true },
    power: { label:'加倍转速', course:'thick', cars:['plain','hook'], drop:0, speed:28 },
    spoon: { label:'饭勺对决', course:'thin', cars:['noRim','cup'], drop:0, catch:true },
    flip: { label:'挡边翻面', course:'thin', cars:['down','cup'], drop:0, catch:true, speed:28 },
    gate: { label:'折尺过门', course:'gate', cars:['short','long'], drop:0 },
    quick: { label:'抬臂加速', course:'gate', cars:['short','long'], drop:0, arm:3.5 },
    tour: { label:'三场联试', course:'thin', cars:['cup','long'], drop:0, arm:3.5, speed:28 },
    final: { label:'折叠勺', course:'gate', cars:['hybrid','ramp'], drop:0, arm:2.95 }
  };
  const inputs=all('.car'), lanes=all('.lane'), play=$('#play'), slider=$('#time');
  const course=$('#course'), motor=$('#motor'), drop=$('#drop'), rate=$('#rate');
  const vote=$('#guess'), notice=$('#notice'), watch=all('.watch');
  const defaults=()=>({yaw:0.19,pitch:0.225,zoom:1,follow:false});
  const hz=90, seconds=n=>(n/hz).toFixed(2), clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  let current, views, runs, orbit=defaults(), frame=0, ceiling=900, predicted=null;
  let playing=false, start=0, startFrame=0, anim, serial=0, timer;
  const cache = new Map();
  let opened = false, removeGate=false;
  let catchMode=false, gateShift=0;
  const armRate=$('#armRate');

  function fail(err) {
    console.error(err);
    notice.hidden=false;
    notice.textContent='试跑未完成，请检查浏览器是否开启 WebGL 2 和 WebAssembly。'+err.message;
    play.disabled=true;
  }
  function trackEnd(run) {
    return catchMode ? run.steps : run.result.hit ?? run.steps;
  }
  function draw() {
    if (!runs) return;
    const tail=Math.max(0,...runs.map(r=>{
      if (!r.design.arm) return 0;
      const k=Math.min(frame,trackEnd(r))*r.stride+r.base*7;
      return r.design.arm.length-r.design.arm.pivot-r.frames[k]-1.4;
    }));
    runs.forEach((run,i)=>views[i].draw(Math.min(frame,trackEnd(run)),orbit,tail));
    $('#follow').setAttribute('aria-pressed',orbit.follow);
    $('#cut').setAttribute('aria-pressed',!!orbit.cut);
  }
  function outcome() {
    const passed=runs.map(r=>catchMode ? r.result.held>=hz : r.result.hit!==null);
    const actual=passed[0] ? (passed[1]?'both':'A') : (passed[1]?'B':'none');
    let text={none:'都没完成',both:'两车都完成了',A:'只有 A 车完成',B:'只有 B 车完成'}[actual];
    if (actual==='both' && !catchMode) {
      const diff=runs[0].result.hit-runs[1].result.hit;
      text+=diff===0?'，同时落地':'，'+(diff<0?'A':'B')+' 车快 '+seconds(Math.abs(diff))+' 秒';
    }
    return (predicted ? (predicted===actual?'猜中了！':'猜错了！'):'')+text;
  }
  function paint() {
    if (!runs) return;
    draw();
    play.textContent=playing?'暂停':frame===0?'同时启动':frame===ceiling?'重播':'继续';
    play.classList.toggle('playing',playing);
    slider.value=frame;
    $('#clock').firstChild.nodeValue=seconds(frame)+' ';
    slider.setAttribute('aria-valuetext',seconds(frame)+' 秒');
    lanes.forEach((lane,i)=>{
      const run=runs[i], r=run.result, t=Math.min(frame,trackEnd(run));
      const landed=r.hit!==null && t>=r.hit, held=run.holding[t];
      const label=lane.querySelector('.status'), event=lane.querySelector('.event');
      const first=r.first!==null && r.first<=t;
      label.textContent=frame===0?'待发':landed ? seconds(r.hit)+' s 落地':
        frame===ceiling ? (catchMode && held>=hz?'接住了':'未完成'):held ? '接球中':first?'已碰塔':'行驶中';
      if (!frame) {
        const key=inputs[i].value;
        const source=key.startsWith('user')?'自选图纸':['flat','cup','ramp'].includes(key)?'程序选型':
          ['down','noRim','custom','hybrid'].includes(key)?'改装对照':'手工样机';
        event.textContent=source+' · 附加用料 '+r.extra.toFixed(3)+' 格³';
      } else if (held) {
        event.textContent='高处连续接球 '+seconds(held)+' 秒';
      } else if (t===trackEnd(run) && r.longest>=hz) {
        event.textContent='曾接住 '+seconds(r.longest)+' 秒';
      } else if (course.value==='gate') {
        event.textContent=r.top!==null && t>=r.top ? seconds(r.top)+' 秒 · 碰到顶层木箱':
          first ? '碰到石台':r.cleared!==null && t>=r.cleared?'车身中心已过门':
          r.roof!==null && t>=r.roof?'碰到门梁':'向高台前进';
      } else {
        event.textContent=first ? '首次接触第 '+r.layers.join('、')+' 层 · '+seconds(r.first)+' 秒':
          '球心高度 '+run.frames[t*run.stride+7*run.ball+1].toFixed(2)+' 格';
      }
      watch[i].hidden=frame!==ceiling || (r.longest<hz && r.roof===null);
      if (!watch[i].hidden) watch[i].textContent=r.roof!==null?'回看碰门':r.held<hz?'回看脱手':'回看接球';
    });
    vote.hidden=opened;
    notice.hidden=!opened;
    if (opened) notice.textContent=frame===ceiling?outcome():catchMode?'最后 1 秒必须一直接着球':'触地的车会先定格，另一边继续跑';
  }
  function pause() {
    playing=false;
    cancelAnimationFrame(anim);
  }
  function advance(now) {
    if (!playing) return;
    const next=clamp(startFrame+Math.round((now-start)*hz*Number(rate.value)/1000),0,ceiling);
    if (next===ceiling) pause();
    if (frame!==next) {frame=next;paint();}
    if (playing) anim=requestAnimationFrame(advance);
  }
  function begin() {
    if (!runs) return;
    if (frame===ceiling) frame=0;
    opened=true;
    start=performance.now();
    startFrame=frame;
    playing=true;
    paint();
    anim=requestAnimationFrame(advance);
  }
  function seek(tick) {
    if (!runs) return;
    pause();
    frame=clamp(tick,0,ceiling);
    if (frame) opened=true;
    paint();
  }
  function reset() {
    predicted=null;
    if (orbit.cut || orbit.follow) orbit=defaults();
    for (const button of all('[data-vote]')) button.setAttribute('aria-pressed','false');
    opened=false;
    seek(0);
  }

  async function assemble(id) {
    const design=id==='custom' ? lowerTip(Number(drop.value)/10) : structuredClone(designs[id]);
    if (design.arm) design.arm.rate=Number(armRate.value);
    const options={course:course.value,design,speed:Number(motor.value),removeGate,gateShift};
    const key=JSON.stringify(options);
    if (!cache.has(key)) {
      cache.set(key,await simulate(options));
      if (cache.size>12) cache.delete(cache.keys().next().value);
    }
    return cache.get(key);
  }
  function load(delay=0) {
    const request=++serial;
    const gate=course.value==='gate';
    const tour=current===races.tour || current===races.final;
    $('#series').hidden=!tour;
    $('#seriesHint').textContent=current===races.final?'试薄塔接球、厚塔落地和低门落地。再只挪动低门。':
      '先试三场落地。再把薄塔改判接球，图纸和档位不变。';
    $('[data-stop=move]').hidden=current!==races.final;
    $('#folding').hidden=!gate || tour;
    $('#blocks').hidden=gate || tour || current===races.spoon || current===races.flip;
    $('#question').textContent=catchMode?'谁能把金球接到最后？':'谁能让金球落地？';
    $('#rule').textContent=catchMode?'球心至少 3 格高，全程不落地。最后 1 秒只碰车、不碰塔。':'10 秒内让金球碰到地面。一次通电，途中不能操控。';
    for (const b of all('[data-stop]')) {
      b.setAttribute('aria-pressed',b.dataset.stop===(catchMode?'catch':gateShift?'move':course.value));
    }
    $('#cut').hidden=!gate || removeGate;
    if (orbit.cut && $('#cut').hidden) orbit=defaults();
    $('#armSetting').hidden=!inputs.some(s=>designs[s.value]?.arm);
    if (!gate) removeGate=false;
    $('#remove').setAttribute('aria-pressed',removeGate);
    $('#remove').textContent=removeGate?'装回低门':'拿掉低门';
    pause();
    clearTimeout(timer);
    play.disabled=true;
    for (const e of all('.edit')) e.disabled=true;
    play.textContent='组装中';
    notice.hidden=false; notice.textContent='两台样机分别试跑中…';
    vote.hidden=true;
    runs=null;
    watch.forEach(b=>b.hidden=true);
    for(const e of all('.status')) e.textContent='组装中';
    for(const e of all('.event')) e.textContent='';
    $('#distance').textContent=(Number(drop.value)/10).toFixed(1)+' 格';
    timer=setTimeout(async()=>{
      try {
        const data=await Promise.all(inputs.map(select=>assemble(select.value)));
        if (serial!==request) return;
        data.forEach((run,i)=>views[i].load(run));
        runs=data;
        ceiling=Math.max(...runs.map(trackEnd));
        // Keep a full-length time axis. Its length must not reveal the winner.
        slider.max=hz*10;
        play.disabled=false;
        for (const e of all('.edit')) e.disabled=false;
        reset();
      } catch (err) {if (serial===request) fail(err);}
    },delay);
  }

  function race(id) {
    if (!Object.hasOwn(races,id)) id='first';
    current=races[id];
    catchMode=Boolean(current.catch);
    gateShift=0;
    orbit=defaults();
    course.value=current.course;
    motor.value=current.speed||14;
    setArm(current.arm||2.5);
    removeGate=false;
    drop.value=current.drop;
    inputs.forEach((s,i)=>s.value=current.cars[i]);
    rate.value=1;
    for (const b of all('[data-race]')) b.setAttribute('aria-pressed',b.dataset.race===id);
    $('#smallnav').value=id;
    load();
  }

  function setArm(value) {
    if (![...armRate.options].some(o=>+o.value===value)) armRate.add(new Option(value+' rad/s',value));
    armRate.value=value;
  }

  function blueprints() {
    const editor=$('#editor'), draft=$('#draft'), error=$('#error'), upload=$('#upload');
    let side;
    for (const [i,b] of all('.edit').entries()) b.onclick=()=>{
      if (!runs) return;
      pause();
      paint();
      side=i;
      const {design,speed}=runs[i];
      $('#draftTitle').textContent=(i?'B':'A')+' 车图纸 · '+design.name;
      draft.value=JSON.stringify({version:1,speed,design},null,2);
      error.textContent='';
      upload.value='';
      editor.showModal();
    };
    function checked(fn) {
      try { fn(Mill.parseEntry(draft.value)); error.textContent=''; }
      catch (e) { error.textContent=e.message; }
    }
    upload.onchange=async()=>{
      const file=upload.files[0];
      if (!file) return;
      if (file.size>64000) {error.textContent='文件过大';return;}
      try {
        draft.value=await file.text();
        checked(()=>{});
      } catch (err) {error.textContent=err.message;}
    };
    $('#apply').onclick=()=>checked(({design,speed})=>{
      const id='user'+side, sel=inputs[side];
      designs[id]=design;
      const option=sel.querySelector('option[value='+id+']')||new Option();
      option.value=id;
      option.text=design.name;
      sel.add(option);
      sel.value=id;
      motor.value=speed;
      if (design.arm) setArm(design.arm.rate);
      editor.close();
      load();
    });
    $('#download').onclick=()=>checked(entry=>{
      const link=document.createElement('a');
      link.href=URL.createObjectURL(new Blob([JSON.stringify(entry,null,2)+'\n'],{type:'application/json'}));
      link.download='machine-'+(side?'B':'A')+'.json';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),1000);
    });
  }

  function controls() {
    for (const [i,[id,r]] of Object.entries(races).entries()) {
      const b=document.createElement('button');
      const number=String(i+1).padStart(2,'0');
      b.innerHTML='<b>'+number+'</b>'+r.label;
      b.dataset.race=id;
      b.onclick=()=>{if (location.hash.slice(1)===id) race(id);else location.hash=id;};
      $('#episodes').appendChild(b);
      $('#smallnav').add(new Option(number+'  '+r.label,id));
    }
    $('#smallnav').onchange=()=>{location.hash=$('#smallnav').value;};
    for (const [id,c] of Object.entries(courses)) course.add(new Option(c.name,id));
    for (const [i,s] of inputs.entries()) {
      for (const [id,d] of Object.entries(designs)) s.add(new Option(d.name,id));
      if (i===1) s.add(new Option('长颈鹿 · 改','custom'));
    }
    for (const input of [motor,armRate]) input.onchange=()=>load();
    for (const select of inputs) select.onchange=()=>{
      const d=designs[select.value];
      if (d?.arm && $('#armSetting').hidden) setArm(d.arm.rate);
      load();
    };
    course.onchange=()=>{gateShift=0;if (current===races.tour||current===races.final) catchMode=false;load();};
    for (const b of all('[data-stop]')) b.onclick=()=>{
      catchMode=b.dataset.stop==='catch';
      gateShift=b.dataset.stop==='move'?0.1:0;
      course.value=catchMode?'thin':gateShift?'gate':b.dataset.stop;
      orbit=defaults();
      load();
    };
    $('#remove').onclick=()=>{removeGate=!removeGate;load();};
    for (const b of all('[data-vote]')) b.onclick=()=>{
      predicted=predicted===b.dataset.vote?null:b.dataset.vote;
      for (const other of all('[data-vote]')) other.setAttribute('aria-pressed',predicted===other.dataset.vote);
    };
    for (const [i,b] of watch.entries()) b.onclick=()=>{
      const run=runs[i], end=run.holding.indexOf(run.result.longest);
      rate.value='0.5';
      if (run.result.roof!==null) {
        orbit=gateCamera();
        seek(run.result.roof-45);
      } else {
        orbit={...defaults(),follow:true,zoom:1.65};
        seek(run.result.held<hz ? end-hz : end-run.result.longest-30);
      }
      begin();
    };
    drop.oninput=()=>{inputs[1].value='custom';load(110);};
    $('#compare').onclick=()=>{inputs[0].value='hook';inputs[1].value='custom';load();};
    $('#help').onclick=()=>{pause();paint();$('#info').showModal();};
    play.onclick=()=>{if (playing) {pause();paint();} else begin();};
    slider.oninput=()=>seek(Number(slider.value));
    rate.onchange=()=>{if (playing) {pause();begin();}};
    $('#reset').onclick=reset;
    window.onkeydown=e=>{
      if (document.querySelector('dialog[open]') || e.target.matches('select,textarea') || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.code==='Space' && (!e.target.matches('button') || e.target===play)) play.click();
      else if (e.key==='Home') reset();
      else if (e.key==='ArrowLeft' || e.key==='ArrowRight') {
        if (e.target===drop) return;
        seek(frame+(e.key==='ArrowLeft'?-1:1));
      } else return;
      e.preventDefault();
    };
    function gateCamera() {return {yaw:0.01,pitch:0.018,cut:true,zoom:1.44,follow:false};}
    $('#cut').onclick=()=>{orbit=orbit.cut ? defaults() : gateCamera();draw();};
    $('#follow').onclick=()=>{
      const follow=!orbit.follow;
      orbit={...defaults(),follow};
      draw();
    };
    $('#camera').onclick=()=>{orbit=defaults();draw();};
    for (const c of all('canvas')) {
      let previous;
      c.onpointerdown=e=>{previous=e;c.setPointerCapture(e.pointerId);};
      c.onpointermove=e=>{
        if (!previous || !c.hasPointerCapture(e.pointerId)) return;
        orbit.yaw-=(e.clientX-previous.clientX)*0.009;
        orbit.pitch=clamp(orbit.pitch+(e.clientY-previous.clientY)*0.008,0.03,1.54);
        previous=e;
        draw();
      };
      c.onlostpointercapture=()=>{previous=null;};
      c.onwheel=e=>{
        e.preventDefault();
        orbit.zoom=clamp(orbit.zoom*Math.exp(-e.deltaY*0.001),0.48,2.7);
        draw();
      };
      new ResizeObserver(draw).observe(c);
    }
    window.onhashchange=()=>race(location.hash.slice(1));
  }
  try {
    views=all('canvas').map(Mill.createView);
    controls();
    blueprints();
    race(location.hash.slice(1));
  } catch (err) {fail(err);}
})();

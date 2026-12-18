(function(){
  'use strict';
  const B=Bay,$=id=>document.getElementById(id);
  const world=$('world'),box=$('box'),seek=$('seek'),pace=$('pace'),planHelp=$('editTips').textContent;
  const examples=['east','south','north'],angles=['overview','follow','high'];
  const pageKey=()=>location.hash==='#routes'?'strategies':location.hash==='#cloth'?'cloths':'examples';
  const groupId=pageKey(),scouting=groupId==='strategies',cloth=groupId==='cloths';
  const strategies=['open','gentle','short'],cloths=['around','clothA','clothB'];
  const colors=['#006766','#c24818','#7446a0'],races=[];
  const title=(a,t)=>{if(a.textContent!==t)a.textContent=t};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(reduced)pace.value='1';
  const audio=Workshop.audio($('sound'));
  const clamp=(a,l,r)=>Math.min(r,Math.max(l,a));
  const buttons=(ids,which)=>{for(const key of ids)$(key).setAttribute('aria-pressed',String(key===which))};
  const schedule=()=>new Promise(resolve=>setTimeout(resolve,0));
  let view,chart,data,film,soundTrack,other,example,variant,edit,lane=0;
  let raf=0,last=0,cursor=0,tick=0,stop=0,speed=0,locked=true,auto=false,drag=null;
  const cache=new Map();
  let tape,watch=false,clip=null;
  const contest=()=>scouting&&strategies.includes(example);
  const canvasCart=()=>Object.hasOwn(Examples.cloth.profiles,example);
  function endClip(){
    if(!clip)return;
    pace.value=clip.previous;
    pace.disabled=false;
    clip=null;
  }
  function angle(id){
    endClip();
    view.orient(id);buttons(angles,id);
  }
  function runner(){
    for(const id of [...examples,...strategies,...cloths,...angles,'go','reset','seek','plus','minus','swap','ref','edit','code','apply']){
      $(id).disabled=locked;
    }
    $('busy').hidden=!locked;
    const text=locked?'试算中':raf?'暂停':tick>=stop?'重播':tick?'继续':'出发';
    title($('go').querySelector('span'),text);
    title($('go').querySelector('b'),raf?'Ⅱ':'▶');
    $('go').dataset.running=String(!!raf);
  }
  function moving(busy){
    locked=busy;runner();
    if(busy){$('error').hidden=true;title($('busy'),'正在本机试算…')}
  }
  function pause(){
    if(raf)cancelAnimationFrame(raf);
    raf=0;runner();
  }
  function page(){
    buttons(examples,example);
    buttons(strategies,example);
    buttons(cloths,example);
    box.classList.toggle('multi',contest());
    $('foot').classList.toggle('cloth',canvasCart());
    if(canvasCart()){
      $('ref').hidden=false;
      $('swap').hidden=false;
      $('ref').classList.toggle('active',variant==='side');
      $('swap').classList.toggle('active',variant==='full');
      title($('ref'),variant==='side'?'恢复转轮':'侧翻停轮');
      title($('swap'),variant==='full'?'恢复调速':'离地全速');
      title($('hint'),variant==='side'?'只加了一条判断。车快翻倒时，左右轮一起制动。':
        variant==='full'?'连续离地超过 0.25 秒，左右轮都改成全速。':
        '软木板蒙帆，四个轮子。甲乙只差三个参数。');
      title($('machine'),$(example).textContent+(lane?' · 对照':''));
      return;
    }
    if(contest()){
      $('ref').hidden=!film.result.longest;
      title($('ref'),'慢看离地');
      $('swap').hidden=false;
      title($('swap'),example==='short'?'从头跟车':'重看进城');
      title($('machine'),$(example).textContent);
      title($('hint'),'同一台车，朝东出发。点左上角切换路线。');
      return;
    }
    $('ref').hidden=example!=='south'||variant==='base';
    $('swap').hidden=example==='east'||example==='custom'||example==='around';
    if(example==='north')title($('swap'),variant==='base'?'对照 · 去掉倒车':'对照 · 恢复倒车');
    if(example==='south'){
      title($('swap'),variant==='base'?'试试大 0.01 格的轮子':variant==='plus'?'照放原车的指令':'切回主动控制');
      title($('ref'),'原车');
    }
    const cues={
      around:'同一地点朝东出发。山羊号自己找宽敞的路。',
      north:variant==='base'?'从牧场出发，穿过北坡树林。路点和驾驶脚本都可以改。':'相同的车和路点，去掉处理低速卡住的那段脚本。',
      south:variant==='base'?'牧场出发，沿商路去港口。轮半径 0.70 格。':
        variant==='plus'?'轮半径 0.71 格。脚本每秒读 20 次车况，现场调节轮速。':'同样的 0.71 格轮子，照放 0.70 格原车的左右轮指令。',
      east:'从东港出发，车头朝着城门。脚本只写了左右轮全速前进。',
      custom:'自己的方案 · '+B.map.places[data.from].name+'出发 · '+data.route.length+' 个中间点'
    };
    title($('hint'),cues[example]);
    title($('machine'),data.design.name+(lane?' · 对照':''));
  }
  function draw(frame=tick,speak=false){
    if(!film)return;
    const before=tick;
    tick=clamp(Math.round(frame),0,film.ticks);
    view.draw(tick);
    chart.show(data,film,tick,edit,other,lane,contest()?races:null);
    $('ranks').hidden=!contest()||!!edit||view.mode!=='overview'||!tick;
    if(!$('ranks').hidden)for(const item of races){
      const r=item.film,m=r.meters[tick];
      title(item.status,r.result.ok&&tick*3>=r.result.step?(r.result.step/180).toFixed(2)+' 秒':
        tick===r.ticks?'未达成':m.inside?'进城':'已行 '+Math.round(m.distance)+' 格');
    }
    const m=film.meters[tick],t=tick/60;
    if(speak&&tick>before)audio([{run:soundTrack}],before,tick);
    seek.value=tick;
    title($('clock'),t.toFixed(2)+' / '+B.seconds+' s');
    seek.setAttribute('aria-valuetext',t.toFixed(2)+' 秒');
    const won=film.result.ok&&tick*3>=film.result.step;
    const start=contest()||example==='around'?'程序选路':variant==='tape'?'原车指令':example==='east'?'直开':example==='north'&&lane?'只追路点':'主动控制';
    const drive=m.up< -0.65?'倒扣':m.up<0.25?'侧翻':m.left<-.1&&m.right<-.1?'倒车中':m.speed<0.22&&t>1?'停住了':'行驶中';
    const label=won?'已推倒 · '+(film.result.step/180).toFixed(2)+' 秒':tick===film.ticks?'未达成':
      !tick?start:m.hit?'已碰到风车':m.airSteps>27?'离地 '+(m.airSteps/180).toFixed(2)+' 秒':
      m.inside?(m.up<0.25?'城内 · '+drive:'已进城'):drive;
    $('badge').dataset.state=won?'pass':tick===film.ticks?'miss':'';
    const gap=film.result.longest;
    title($('state'),clip&&tick*3>=gap.start+gap.steps?
      '离地 '+(gap.steps/180).toFixed(2)+' 秒 · '+gap.span.toFixed(2)+' 格':label);
    $('reads').hidden=!tick;
    title($('distance'),m.airSteps>27?'距地 '+m.floor.toFixed(1)+' 格':'已行 '+m.distance.toFixed(1)+' 格');
    title($('driveSpeed'),m.speed.toFixed(1)+' 格/秒');
    for(const [i,b] of Array.from($('outputs').querySelectorAll('b')).entries()){
      const v=i?m.right:m.left;
      b.style.width=Math.abs(v)*50+'%';
      b.style.left=(50+Math.min(v,0)*50)+'%';
      b.style.backgroundColor=v<0?'#db591d':'#008777';
    }
  }
  function advance(now){
    if(!raf)return;
    const m=film.meters[tick];
    const slow=m.inside||m.hit||m.left<0&&m.right<0||m.speed<5||m.airSteps>45;
    const factor=pace.value==='auto'?(m.speed<0.25&&tick>110&&!m.hit?3:slow?0.95:2.05):+pace.value;
    speed+=(factor-speed)*0.24;
    cursor+=Math.min(Math.max(0,now-last),160)*0.06*speed;
    last=now;
    const until=clip?.end??stop,n=Math.min(until,Math.floor(cursor));
    if(watch&&view.mode==='overview'&&film.result.entered&&n>=film.result.entered/3-105){
      angle('follow');watch=false;
    }
    if(n!==tick)draw(n,true);
    if(n>=until){pause();return}
    raf=requestAnimationFrame(advance);
  }
  function play(){
    if(locked||edit||!film)return;
    if(raf){pause();return}
    if(clip&&tick>=clip.end){angle('follow');draw()}
    if(tick>=stop){
      if(contest()){auto=true;angle('overview')}
      draw(0);
    }
    if(auto&&view.mode==='overview'&&!reduced){
      if(contest())watch=true;
      else{angle('follow');draw()}
    }
    auto=false;cursor=tick;last=performance.now();speed=pace.value==='auto'?1:+pace.value;
    raf=requestAnimationFrame(advance);runner();
  }
  function jump(t){
    if(edit||locked||!film)return;
    if(clip&&(t<clip.begin||t>clip.end))angle('follow');
    pause();draw(t);runner();
  }
  function start(name,version){
    if(name==='around')return Examples.scout.entry(Examples.scout.survey(B.map),'pasture','open',false);
    if(Object.hasOwn(Examples.cloth.profiles,name))return Examples.cloth.entry(name,version);
    if(name==='north')return Examples.north(version==='base');
    if(name==='east')return Examples.entry('quay');
    const e=Examples.entry();
    if(version!=='base')e.design=Examples.rover(0.71);
    return e;
  }
  function line(r){
    return {events:r.events.map(e=>({...e,type:({enter:'gate',touch:'land'})[e.type]||e.type}))};
  }
  async function race(name,version='base',{custom,go=false,at=0}={}){
    if(locked)return;
    pause();watch=false;moving(true);
    try{
      const group=name+'/'+version;
      const item=custom||start(name,version);
      let next=custom?null:cache.get(group);
      if(!next){
        const record=name==='south'&&version==='base'?[]:undefined;
        const progress=async value=>{
          title($('busy'),'本机试算 · '+Math.round(value*100)+'%');await schedule();
        };
        await schedule();
        next=await B.attempt(item,{save:record,playback:version==='tape'?tape:null,progress});
        if(record)tape=record;
        if(!custom)cache.set(group,next);
      }
      other=null;
      if(example===name&&name==='north'&&version!==variant)other=film;
      if(name==='south'&&version!=='base')other=cache.get('south/'+(version==='plus'?'tape':'plus'));
      const previous=film;
      data=item;film=next;example=name;variant=version;
      soundTrack=line(film);
      lane=+(version==='stuck'||version==='tape'||version==='side'||version==='full');
      if(canvasCart()&&go){
        other=lane?cache.get(name+'/base'):previous;
        const first=other?.frames.findIndex((v,i)=>v!==film.frames[i])??-1;
        at=Math.max(0,Math.floor(first/film.stride)-90);
      }
      view.load(film,lane);
      stop=film.result.ok?Math.min(film.ticks,Math.ceil(film.result.step/3)+165):film.ticks;
      auto=true;
      page();angle(go&&!reduced?'follow':'overview');draw(at);
      moving(false);
      if(go)play();
    }catch(e){
      moving(false);
      if(!film)throw e;
      if(custom){$('desk').showModal();problem(e.message)}
      else fail(e);
    }
  }
  function fail(e){
    $('busy').hidden=true;
    $('error').hidden=false;
    title($('error'),film?e.message:'无法开始。请用支持 WebGL 2 和 WebAssembly 的浏览器打开。\n'+e.message);
    console.error(e);
  }
  async function compare(){
    const grid=Examples.scout.survey(B.map);
    for(const [i,key] of strategies.entries()){
      const style=colors[i],btn=$(key),name=btn.textContent;
      btn.style.setProperty('--c',style);
      const item=Examples.scout.entry(grid,'pasture',key,false);
      const progress=async value=>{
        title($('busy'),'试算三种走法 · '+Math.round((i+value)*100/strategies.length)+'%');
        await schedule();
      };
      const r=await B.attempt(item,{progress});
      const row=document.createElement('div'),status=document.createElement('strong');
      row.style.setProperty('--c',style);
      row.append(document.createElement('i'),name,status);
      $('ranks').append(row);
      races.push({key,data:item,film:r,color:style,status});
      if(!i){
        view.load(r);view.draw();
      }
    }
    locked=false;select('open');
  }
  function select(key){
    if(locked||edit)return;
    const item=races.find(x=>x.key===key);
    const fromRun=contest();
    if(clip)angle('follow');
    data=item.data;film=item.film;example=key;variant='base';other=null;
    lane=+(key==='gentle');
    stop=film.result.ok?Math.min(film.ticks,Math.ceil(film.result.step/3)+165):film.ticks;
    soundTrack=line(film);view.load(film,lane,key==='short'?0x8754ad:undefined);
    if(!fromRun){
      pause();tick=0;angle('overview');auto=true;
    }
    if(tick>=stop)pause();
    page();draw(tick);runner();
  }
  function slowMotion(){
    if(canvasCart())return race(example,variant==='side'?'base':'side',{go:true});
    if(!contest())return race('south');
    const a=film.result.longest;
    if(!a)return;
    pause();endClip();watch=false;auto=false;
    const begin=Math.max(0,Math.floor(a.start/3)-24),end=Math.min(film.ticks,Math.ceil((a.start+a.steps)/3)+22);
    clip={begin,end,previous:pace.value};
    pace.value='0.25';pace.disabled=true;
    buttons(angles,'');
    view.side(a.start/3,(a.start+a.steps)/3);
    draw(begin);play();
  }
  function switchRun(){
    if(canvasCart())return race(example,variant==='full'?'base':'full',{go:true});
    if(contest()){
      pause();angle('follow');watch=false;auto=false;
      jump(example==='short'?0:Math.max(0,Math.round(film.result.entered/3)-125));play();
      return;
    }
    if(example==='north')race('north',lane?'base':'stuck',{go:true,at:660});
    else if(example==='south')race('south',variant==='plus'?'tape':'plus',{go:true});
  }
  // Painting the map only edits a contestant's data. The road never supplies
  // steering, collision assistance or checkpoints to the physics stage.
  let history=[],previousView,priorAuto;
  function editing(enabled){
    box.classList.toggle('editing',enabled);
    for(const id of ['badge','angles',groupId,'player','foot'])$(id).hidden=enabled;
    for(const id of ['planner','editTips'])$(id).hidden=!enabled;
    for(const id of ['edit','code'])$(id).disabled=enabled;
  }
  function planUi(){
    $('from').value=edit.from;$('facing').value=String(edit.heading);
    title($('count'),edit.route.length+' / 40 点');
    $('clear').disabled=!edit.route.length;$('undo').disabled=!history.length;
    const direct=data.script===Examples.entry('quay').script;
    $('followOption').hidden=!direct;
    title($('editTips'),direct&&!$('usePoints').checked?'这份脚本只直开。勾选「换循迹脚本」才能按路点转弯。':planHelp);
    draw();
  }
  function save(){history.push(structuredClone(edit));if(history.length>80)history.shift()}
  function begin(){
    pause();history=[];previousView=clip?'follow':view.mode;priorAuto=auto;
    edit=B.validate(data);
    $('usePoints').checked=false;
    editing(true);angle('plan');planUi();
  }
  function closePlan(apply){
    const changes=edit;
    edit=null;drag=null;editing(false);
    if(!apply){
      angle(previousView);auto=priorAuto;draw();return;
    }
    const custom={...data,...changes};
    if(!$('followOption').hidden&&$('usePoints').checked)custom.script=Examples.script;
    race('custom','base',{custom});
  }
  function pick(e){
    const b=world.getBoundingClientRect();
    return [e.clientX-b.left,e.clientY-b.top];
  }
  function pixel(x,y){
    const p=view.ground(x,y);
    if(!p||p[0]<B.map.west||p[0]>B.map.east||p[1]<B.map.north||p[1]>B.map.south)return null;
    return p.map(v=>Math.round(v*10)/10);
  }
  function down(e){
    if(locked||drag||e.button>2)return;
    world.setPointerCapture(e.pointerId);
    const [x,y]=pick(e);
    drag={id:e.pointerId,x,y,u:x,v:y,item:edit?chart.pick(x,y):-1,moved:false,
      pan:e.button!==0||e.shiftKey,view:view.mode};
  }
  function motion(e){
    if(!drag||drag.id!==e.pointerId||locked)return;
    const [x,y]=pick(e),dx=x-drag.u,dy=y-drag.v;
    if(!drag.moved&&Math.hypot(x-drag.x,y-drag.y)<4)return;
    if(edit&&drag.item>=0&&!drag.pan){
      const p=pixel(x,y);
      if(!p)return;
      if(!drag.moved)save();
      edit.route[drag.item]=p;
      $('undo').disabled=false;
    }else if(edit||drag.pan&&view.mode==='overview'){
      const a=view.ground(drag.u,drag.v),b=view.ground(x,y);
      if(a&&b)view.move(a[0]-b[0],a[1]-b[1]);
    }else if(!edit){
      auto=false;watch=false;view.orbit(dx,dy);
      buttons(angles,'');
    }
    drag.moved=true;drag.u=x;drag.v=y;draw();
  }
  function release(e){
    if(!drag||drag.id!==e.pointerId)return;
    const {item,moved,pan}=drag;
    drag=null;
    if(!edit||moved||pan)return;
    const p=pixel(...pick(e));
    if(item>=0){save();edit.route.splice(item,1)}
    else if(p&&edit.route.length<40){
      save();
      const end=B.map.places.mill;
      const a=edit.route.concat([[end.x,end.z]]);
      const src=B.map.places[edit.from];
      let at=a.length-1,best=4.5,prev=[src.x,src.z];
      for(const [i,pt] of a.entries()){
        const dx=pt[0]-prev[0],dz=pt[1]-prev[1],den=dx*dx+dz*dz;
        const n=den?((p[0]-prev[0])*dx+(p[1]-prev[1])*dz)/den:0;
        const gap=Math.hypot(p[0]-prev[0]-dx*n,p[1]-prev[1]-dz*n);
        if(n>0&&n<1&&gap<best){best=gap;at=i}
        prev=pt;
      }
      edit.route.splice(at,0,p);
    }
    planUi();
  }
  function zoom(delta){
    if(locked)return;
    auto=false;watch=false;view.scale(delta);draw();
  }
  function planner(){
    world.oncontextmenu=e=>e.preventDefault();
    world.onpointerdown=down;world.onpointermove=motion;world.onpointerup=release;
    world.onlostpointercapture=world.onpointercancel=()=>{drag=null};
    world.addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY)},{passive:false});
    $('plus').onclick=()=>zoom(-280);$('minus').onclick=()=>zoom(280);
    $('edit').onclick=begin;
    for(const key of B.places)$('from').add(new Option(B.map.places[key].name,key));
    $('from').onchange=()=>{save();edit.from=$('from').value;planUi()};
    $('usePoints').onchange=planUi;
    $('facing').onchange=()=>{
      if(!$('facing').checkValidity()){$('facing').value=String(edit.heading);return}
      save();edit.heading=Number($('facing').value);planUi();
    };
    $('undo').onclick=()=>{if(history.length){edit=history.pop();planUi()}};
    $('clear').onclick=()=>{save();edit.route=[];planUi()};
    $('discard').onclick=()=>closePlan(false);$('apply').onclick=()=>closePlan(true);
  }
  function problem(message){
    $('problem').hidden=!message;title($('problem'),message);
    if(message)$('problem').scrollIntoView({block:'nearest'});
  }
  function tab(which){
    buttons(['program','drawing'],which);
    $('source').hidden=which!=='program';$('design').hidden=which!=='drawing';
    $('estimate').hidden=which!=='program';
  }
  let draft;
  function fill(item){
    draft=B.validate(item);const d=item.design;
    title($('deskTitle'),d.name+' · 改装');
    $('tapeWarning').hidden=variant!=='tape';
    $('source').value=item.script;
    $('design').value=JSON.stringify(d,null,2);
    const r=d.axles[0]?.radius;
    $('quick').hidden=!r||JSON.stringify(Examples.rover(r))!==JSON.stringify(d);
    if(r)$('radius').value=r.toFixed(2);
    tab('program');problem('');quote();
  }
  function readDesk(){
    if(!$('quick').hidden&&(!$('radius').checkValidity()||!$('radius').value))
      throw Error('山羊号轮半径可调范围为 0.31 到 0.80 格');
    const board=Workshop.parse($('design').value);
    return B.validateEntry({...draft,design:board,script:$('source').value});
  }
  function quote(){
    try{
      const {lines,logic,parts,code,points,total}=B.estimate(readDesk());
      title($('bill'),'控制费试算 · 脚本 '+code+' ＋ 路线 '+2*points+' ＝ '+total+' 点');
      title($('breakdown'),lines+' 行脚本，含 '+logic+' 个操作和 '+parts.numbers+' 个数字。另有 '+points+' 个中间路点。');
    }catch(e){
      title($('bill'),'控制费试算 · 待校验');title($('breakdown'),e.message);
    }
  }
  function editor(){
    const desk=$('desk');
    for(const dialog of [desk,$('rules')]){
      dialog.querySelector('[data-close]').onclick=()=>dialog.close();
      dialog.addEventListener('click',e=>{
        if(e.target!==dialog)return;
        const rect=dialog.getBoundingClientRect();
        if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)dialog.close();
      });
    }
    $('code').onclick=()=>{pause();fill(data);desk.showModal();desk.scrollTop=0};
    $('help').onclick=()=>{pause();$('rules').showModal()};
    $('program').onclick=()=>tab('program');$('drawing').onclick=()=>tab('drawing');
    $('radius').onchange=()=>{
      const r=Number($('radius').value);
      if(!$('radius').checkValidity()||r<0.31){problem('山羊号轮半径可调范围为 0.31 到 0.80 格');return}
      $('design').value=JSON.stringify(Examples.rover(r),null,2);problem('');quote();
    };
    $('source').oninput=quote;
    $('design').oninput=()=>{$('quick').hidden=true;quote()};
    $('try').onclick=()=>{
      try{
        const custom=readDesk();
        desk.close();race('custom','base',{custom,go:true});
      }catch(e){problem(e.message)}
    };
    $('export').onclick=()=>{
      try{
        const item=readDesk();
        const url=URL.createObjectURL(new Blob([JSON.stringify(item,null,2)],{type:'application/json'}));
        const a=document.createElement('a');a.href=url;a.download='songwan.json';a.click();
        setTimeout(()=>URL.revokeObjectURL(url),1500);problem('');
      }catch(e){problem(e.message)}
    };
    $('import').onclick=()=>$('file').click();
    $('file').onchange=async()=>{
      const file=$('file').files[0];if(!file)return;
      try{
        if(file.size>120000)throw Error('作品文件超过 120 KB');
        const raw=JSON.parse(await file.text());
        if(raw.parts)fill({...data,design:Workshop.parse(JSON.stringify(raw))});
        else fill(B.validateEntry(raw));
        title($('deskTitle'),'已载入 · '+file.name);
      }catch(e){problem(e.message)}
      $('file').value='';
    };
  }
  function controls(){
    for(const id of ['examples','strategies','cloths'])$(id).hidden=id!==groupId;
    $('searchHelp').hidden=!scouting;$('handHelp').hidden=scouting||cloth;
    $('clothHelp').hidden=$('switchHelp').hidden=!cloth;
    $('clothLink').hidden=cloth;
    if(scouting){
      title($('scout'),'看手绘方案');$('scout').href='#north';
      $('strategies').querySelectorAll('button').forEach(b=>b.onclick=()=>select(b.id));
    }
    window.addEventListener('hashchange',()=>{if(pageKey()!==groupId)location.reload()});
    for(const id of [...examples,...cloths])$(id).onclick=()=>race(id);
    for(const id of angles)$(id).onclick=()=>{auto=false;watch=false;angle(id);draw()};
    $('radar').onclick=()=>{auto=false;watch=false;angle('overview');draw()};
    $('reset').onclick=()=>{auto=true;watch=false;angle('overview');jump(0)};
    $('go').onclick=play;
    $('swap').onclick=switchRun;
    $('ref').onclick=slowMotion;
    seek.oninput=()=>jump(+seek.value);
    window.addEventListener('keydown',e=>{
      if(document.querySelector('dialog[open]')||e.altKey||e.ctrlKey||e.metaKey||locked)return;
      if(edit){if(e.key==='Escape')closePlan(false);return}
      if(e.target===pace)return;
      if(['ArrowLeft','ArrowRight'].includes(e.key)){
        e.preventDefault();jump(tick+(e.key==='ArrowRight'?1:-1)*(e.shiftKey?30:1));
      }else if(e.code==='Space'){
        if(e.target.tagName==='BUTTON'&&e.target!==$('go')&&e.target.matches(':focus-visible'))return;
        e.preventDefault();if(!e.repeat)play();
      }
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
    new ResizeObserver(()=>draw()).observe(box);
  }
  async function open(){
    try{
      await schedule();
      view=B.viewer(world);
      chart=B.chart(view,$('ink'),$('radar'));
      planner();controls();editor();
      if(scouting)return await compare();
      locked=false;
      await race(cloth?'clothA':'north');
    }catch(error){fail(error)}
  }
  open();
})();

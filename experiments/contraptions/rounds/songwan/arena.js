(function(){
  'use strict';
  const C=Bay.contest,$=id=>document.getElementById(id);
  const text=(id,value)=>{$(id).textContent=value};
  const active=(button,on)=>button.setAttribute('aria-pressed',String(on));
  const element=(tag,value,cls)=>{
    const node=document.createElement(tag);
    if(value!==null)node.textContent=value;
    if(cls)node.className=cls;
    return node;
  };
  const descriptions={
    timber:'从北坡林场出发，让三根原木在东港栈桥同时停稳一秒。',
    bell:'从东港出发，碰到七米高的钟体，使大钟摆动至少 15°。',
    mill:'从高山牧场出发，碰到风车，让红顶机房降到半高并保持半秒。'
  };
  const details={
    timber:'原木长 2，直径 0.6。整根原木的水平投影要进入栈桥标线，中心高度在 0.25 到 6 之间，线速度不超过 0.75，角速度不超过 1.5 弧度/秒。每根满足全部条件满 180 步才算停稳。取同时停稳根数的最高值，允许留在车上。',
    bell:'门洞高 6，钟底高 7。任何自制零件都可以敲钟，包括已经脱落的零件。必须实际碰到可摆动的钟体，并在接触当步或之后达到规定摆角。碰钟架无效。进城路线不限。',
    mill:'机器的任一零件必须实际碰过旧风车。红顶机房中心由原高 4.2 降到 2.1 或更低，连续保持 90 步。以两个条件都满足的第一步为准。本题沿用已有公开样车的练习题。'
  };
  const preferred={timber:'opus',bell:'dsh',mill:'opus'};
  const label=a=>'第 '+a.batch+' 批 · '+a.slot+' 稿';
  const seconds=step=>(step/180).toFixed(2);
  const full=task=>task==='timber'?3:1;
  const won=(task,a)=>a?.score?.points===full(task);
  const score=(task,a)=>{
    if(!a||a.error)return '无有效稿';
    const n=a.score.points;
    if(task==='timber')return n+' / 3 根'+(n?'\n'+seconds(a.score.step)+' 秒':'');
    return n?seconds(a.score.step)+' 秒':'未完成';
  };
  function pick(g){
    let choice=null;
    for(const a of g.attempts)if(!a.error&&(!choice||C.compare(a.score,choice.score)<0||
      (!a.score.points&&!choice.score.points)))choice=a;
    return choice;
  }
  let task,groups=[],group,current,run,view,chart,tick=0,until=0,moment=0;
  let playing=false,since=0,base=0,reveal=false,generation=0,drag=null,frame=0;
  const cache=new Map(),sound=Workshop.audio($('audio'));
  let cues=[],showCargo=false;
  function roster(){
    const rows=groups.map((g,i)=>{
      const a=pick(g),row=element('button',null,'row');
      row.dataset.seat=g.seat;
      active(row,group===g);
      const id=element('span',null,'id');
      id.append(element('b',g.name),element('small',a?.entry.design.name||'无有效稿'));
      const mark=element('span',reveal?score(task,a):'',reveal?'verdict'+(won(task,a)?' win':''):'now');
      row.append(element('span',String(i+1).padStart(2,'0'),'badge'),id,mark);
      row.onclick=()=>choose(g,pick(g)||g.attempts[0]);
      return row;
    });
    $('roster').replaceChildren(...rows);
    active($('reveal'),reveal);
    $('reveal').querySelector('span').textContent=reveal?'隐藏成绩':'揭晓成绩';
  }
  function setTask(key,seat,version,start=0,clip=null){
    if(!Object.hasOwn(descriptions,key))key='timber';
    task=key;
    $('cargo').hidden=task!=='timber';
    groups=SongwanBook.filter(g=>g.task===task);
    for(const b of $('tasks').children)active(b,b.dataset.task===key);
    text('title',C.tasks[key].name);text('goal',descriptions[key]);
    const g=groups.find(g=>g.seat===(seat||preferred[key]))||groups[0];
    if(!g)return;
    const a=g.attempts.find(v=>v.batch+'.'+v.slot===version)||pick(g)||g.attempts[0];
    const time=Number(start);
    choose(g,a,Number.isFinite(time)&&time>0&&time<45?time:0,clip);
  }
  function choose(g,a,start=0,clip=null){
    pause();drag=null;
    const request=++generation;
    group=g;current=a;run=null;tick=0;
    history.replaceState(null,'','#'+task+'/'+g.seat+'/'+a.batch+'.'+a.slot+(start?'/'+start:''));
    roster();
    text('author',g.name);
    text('name',a.entry?.design.name||'图纸未通过');
    const best=pick(g);
    active($('first'),a===g.attempts[0]);active($('best'),a===best);
    $('best').disabled=!best;
    $('versions').replaceChildren(...g.attempts.map((item,i)=>{
      const desc=label(item)+(item.error?' · 无效':'');
      return new Option(desc,String(i),false,item===a);
    }));
    $('code').disabled=!!a.error;
    $('cover').hidden=false;
    $('cover').replaceChildren(element('strong',a.error?'这一稿未能起跑':'正在复算物理轨迹'));
    text('live','准备中');text('motion','');text('plan',a.entry?.plan||a.error);
    text('pieces',g.attempts.length+' 份投稿');
    $('result').hidden=true;
    $('time').value=0;$('time').style.setProperty('--progress','0%');
    text('clock','0.00');text('end','—');$('marks').replaceChildren();
    $('lost').hidden=true;controls(false);
    if(a.error){
      $('cover').append(element('p',a.error));
      if(best){
        const button=element('button','播放该席代表作');
        button.onclick=()=>choose(g,best);$('cover').append(button);
      }
      text('live','无效稿');
      return;
    }
    requestAnimationFrame(()=>requestAnimationFrame(()=>simulate(request,a,start,clip)));
  }
  function controls(on){
    for(const id of ['play','again','speed','time','moment','map'])$(id).disabled=!on;
    for(const b of $('cameras').children)b.disabled=!on;
  }
  async function simulate(request,a,start,clip){
    if(request!==generation)return;
    try{
      if(!view){
        view=Bay.viewer($('track'));
        chart=Bay.routeMap(view,$('mini'),$('trail'));
      }
      const r=cache.get(a)||await C.run(task,JSON.stringify(a.entry));
      if(request!==generation)return;
      const s=C.score(task,r.result);
      if(s.step!==a.score.step||s.points!==a.score.points)throw Error('当前环境的复算结果与封存成绩不一致，请用 Node 24 复核。');
      cache.set(a,r);
      if(cache.size>5)cache.delete(cache.keys().next().value);
      run=r;
      cues=[{run:{events:r.events.map(e=>task==='bell'&&e.type==='win'?{...e,type:'ring'}:e)}}];
      const d=r.design;
      text('pieces',[d.parts.length+' 块梁',d.axles.length+' 对轮',(d.fans||[]).length+' 台风机',
        '控制费 '+r.cost.total,group.attempts.length+' 份投稿'].join('　'));
      view.load(r,0,undefined,Workshop.paintObjectives);chart.load(r);
      until=r.result.ok?Math.min(r.ticks,Math.ceil(r.result.step/3)+
        (task==='mill'?70:task==='bell'?20:35)):r.ticks;
      const hit=r.result.touch;
      let closest=0;
      for(let i=1;i<=until;i++)if(r.meters[i].near<r.meters[closest].near)closest=i;
      const firstBreak=Math.min(...r.result.breaks.filter(Number.isFinite));
      const event=hit??s.step;
      const detached=r.meters.findIndex(m=>m.loose>0);
      $('lost').hidden=detached<0||detached>=until;
      $('lost').onclick=()=>{
        seek(detached-48);$('speed').value='0.5';setCamera('follow');play();
      };
      moment=event?Math.ceil(event/3):Number.isFinite(firstBreak)?Math.ceil(firstBreak/3):closest;
      const marks=[...new Set(r.events.filter(e=>e.tick<=until&&['enter','touch','deliver','win','break'].includes(e.type)).map(e=>e.tick))];
      $('marks').replaceChildren(...marks.map(n=>{
        const m=element('i');m.style.left=100*n/until+'%';return m;
      }));
      $('time').max=until;
      $('speed').value=until<140?'0.1':until<300?'0.5':'1';
      text('end',(until/r.fps).toFixed(2));
      text('moment',event?(hit?'回看触碰':'回看交货'):Number.isFinite(firstBreak)?'查看断裂':'查看最近点');
      tick=Math.min(until,Math.round(start*r.fps));
      setCamera('follow');controls(true);$('cover').hidden=true;
      if(clip){
        $('speed').value=clip.speed;
        if(clip.mark!==showCargo&&task==='timber')$('cargo').click();
        $('player').scrollIntoView({block:'nearest'});play();
      }
    }catch(e){
      run=null;$('cover').hidden=false;
      $('cover').replaceChildren(element('strong','无法回放'),element('p',e.message));
      console.error(e);
    }
  }
  function impact(){
    const d=current.entry.design;
    const targets={storey:'塔身',millhouse:'机房',ramp:'屋顶',sails:'风叶'};
    const pairs=current.contacts.map(({part,target,attached})=>{
      const name=part==='wheel'?'车轮':part===d.parts[0].id?(d.axles.length?'底盘':'主梁'):part;
      return (attached?'':'脱落的')+name+'碰到'+(targets[target]||target);
    });
    return [...new Set(pairs)].join('、');
  }
  function result(){
    if(!run)return;
    const s=current.score,r=run.result;
    const show=reveal||tick>=until||s.step&&tick*3>=s.step;
    $('result').hidden=!show;
    if(!show)return;
    const lines=[];
    if(task==='timber')lines.push('最多同时停稳 '+s.points+' 根');
    else lines.push(r.ok?(task==='bell'?'钟已敲响':'风车倒下'):r.touch?'碰到目标，未达标':'没有碰到目标');
    if(s.step)lines.push(seconds(s.step)+' 秒达成');
    if(current.contacts)lines.push(seconds(r.touch)+' 秒首次接触，'+impact());
    if(task==='bell')lines.push(r.touch?'首次触钟 '+seconds(r.touch)+' 秒':'最大摆角 '+r.peakAngle.toFixed(1)+'°');
    if(!r.ok)lines.push('主梁距终点最近 '+r.nearest.toFixed(1)+' 米');
    if(current.broken)lines.push('全程断裂 '+current.broken+' 处');
    if(group.corrected?.includes(current.batch))lines.push('本批已剥离客户端显示符号复算');
    $('result').className=r.ok?'win':'';
    text('result',lines.join('　·　'));
  }
  function draw(){
    if(!run)return;
    view.draw(tick);chart.draw(tick,showCargo);
    const m=run.meters[tick];
    text('clock',(tick/60).toFixed(2));
    $('time').value=tick;$('time').style.setProperty('--progress',(100*tick/until)+'%');
    $('time').setAttribute('aria-valuetext',(tick/60).toFixed(2)+' 秒');
    let live=task==='timber'?'停稳 '+m.stable+' / 3 根':task==='bell'?'摆角 '+m.angle.toFixed(1)+'°':m.hit?'已碰风车':'距目标 '+m.near.toFixed(1)+' 米';
    if(m.hit&&current.contacts)live=impact();
    if(run.result.ok&&tick*3>=run.result.step)live=['三木送达','大钟鸣响','风车倒下'][['timber','bell','mill'].indexOf(task)];
    if(m.loose>0&&!(run.result.ok&&tick*3>=run.result.step))live+=($('stage').clientWidth<440?'\n':' · ')+'脱落 '+m.loose+' 块';
    text('live',live);text('motion',m.speed.toFixed(1)+' 米/秒 · 高 '+run.frames[tick*run.stride+1].toFixed(1)+' 米');
    result();
  }
  function setCamera(mode){
    if(!view||!run)return;
    view.orient(mode);
    for(const b of $('cameras').children)active(b,b.dataset.camera===mode);
    $('map').hidden=mode==='overview';draw();
  }
  function pause(){
    playing=false;cancelAnimationFrame(frame);
    $('play').querySelector('use').setAttribute('href','#start');
    $('play').setAttribute('aria-label','播放');
  }
  function loop(now){
    if(!playing||!run)return;
    const next=Math.min(until,base+Math.floor(Math.max(0,now-since)*0.06*Number($('speed').value)));
    if(next!==tick){sound(cues,tick,next);tick=next;draw()}
    if(tick>=until)pause();else frame=requestAnimationFrame(loop);
  }
  function play(){
    if(!run)return;
    if(playing){pause();return}
    if(tick>=until){tick=0;draw()}
    playing=true;since=performance.now();base=tick;
    $('play').querySelector('use').setAttribute('href','#stop');
    $('play').setAttribute('aria-label','暂停');frame=requestAnimationFrame(loop);
  }
  function seek(to){
    if(!run)return;
    pause();tick=Math.min(until,Math.max(0,Math.round(to)));draw();
  }
  $('play').onclick=play;
  $('again').onclick=()=>seek(0);
  $('speed').onchange=()=>{base=tick;since=performance.now()};
  $('time').oninput=e=>seek(+e.target.value);
  $('moment').onclick=()=>{
    seek(moment-Math.min(72,moment*.35));
    $('speed').value=moment<80?'0.1':'0.5';
    setCamera('follow');play();
  };
  $('cargo').onclick=()=>{
    showCargo=!showCargo;active($('cargo'),showCargo);
    text('cargo',showCargo?'关透视':'看原木');draw();
  };
  $('map').onclick=()=>setCamera('overview');
  $('best').onclick=()=>choose(group,pick(group));
  $('first').onclick=()=>choose(group,group.attempts[0]);
  $('versions').onchange=e=>choose(group,group.attempts[+e.target.value]);
  $('reveal').onclick=()=>{reveal=!reveal;roster();result()};
  for(const b of $('tasks').children)b.onclick=()=>setTask(b.dataset.task);
  for(const b of $('cameras').children)b.onclick=()=>setCamera(b.dataset.camera);
  $('track').onpointerdown=e=>{
    if(!run)return;
    drag=[e.clientX,e.clientY];e.target.setPointerCapture(e.pointerId);
  };
  $('track').onpointermove=e=>{
    if(!drag||!run)return;
    view.orbit(e.clientX-drag[0],e.clientY-drag[1]);drag=[e.clientX,e.clientY];draw();
  };
  $('track').onlostpointercapture=()=>{drag=null};
  $('track').onwheel=e=>{if(run){e.preventDefault();view.scale(e.deltaY);draw()}};
  $('full').hidden=!document.fullscreenEnabled;
  $('full').onclick=async()=>{
    if(document.fullscreenElement)await document.exitFullscreen();else await $('player').requestFullscreen();
  };
  function modal(source){
    pause();
    text('heading',source?current.entry.design.name:C.tasks[task].name+' · 赛制');
    $('source').hidden=$('download').hidden=!source;
    text('source',source?JSON.stringify(current.entry,null,2):'');
    const copy=source?[group.name+'　'+label(current),current.entry.plan]:[
      descriptions[task],details[task],
      '每题最多三批，每批最多四稿。整批试完再反馈，出现满分就结束该题。无效稿也占名额。按最高分、首次取得该分的物理步排序，零分并列。并列零分时展示最后一份有效稿。',
      '物理每秒 180 步，驾驶每秒 20 次。下方时间轴每秒 60 帧，成功后留一小段余韵。成绩以物理步为准。拆风车的首次接触部件由碰撞记录确认。小地图中青色为已走路线，虚线连接设定路点，橙点为终点。全景可看原木是否掉队。',
      '选手按固定顺序陈列，编号仅用于选座。不同模型的调用方式和上下文不同，结果只代表本轮作品。Kimi 运木前两批因客户端显示符号收到错误反馈，原稿已更正解析并复算。'
    ];
    $('explain').replaceChildren(...copy.map(s=>element('p',s)));
    $('dialog').showModal();
  }
  // Film choices only. These seek into unmodified, scored runs.
  const cuts=[
    ['timber','opus',15,1,false,'沿北路拐进港口','四轮斗车到了急弯，侧推风扇能帮它转过来吗？'],
    ['timber','neon',13.8,0.5,true,'飞艇着陆','上舱开始摇晃，留意三根原木和气囊的去向。'],
    ['bell','dsh',28,0.5,false,'钟下停车','车顶的木臂平放着过了门，还差两米才能碰到大钟。'],
    ['bell','astra63',0,0.1,false,'一块软木，六台风机','这份驾驶脚本只有一条赋值，用十分之一速看它穿门。'],
    ['mill','opus',0,2,false,'撞板能撑多久','车头顶着四米高的撞板，还要先绕过半座城。'],
    ['mill','terra61',5.8,0.5,false,'从空中拆风车','越过西墙后，飞槌只剩一小段距离调整下落位置。']
  ];
  $('cuts').onclick=()=>{
    pause();text('heading','松湾城 · 精选片段');
    $('source').hidden=$('download').hidden=true;
    const buttons=[];
    for(const [key,seat,start,speed,mark,title,copy] of cuts){
      const g=SongwanBook.find(g=>g.task===key&&g.seat===seat);
      if(!g||!pick(g))continue;
      const b=element('button',null,'cut'),desc=element('span');
      desc.append(element('b',title+' · '+g.name),element('small',copy));
      b.append(element('em',start.toFixed(1)+' s'),desc);
      b.onclick=()=>{$('dialog').close();setTask(key,seat,'best',start,{speed,mark})};
      buttons.push(b);
    }
    $('explain').replaceChildren(...buttons);$('dialog').showModal();
  };
  $('rules').onclick=()=>modal(false);
  $('code').onclick=()=>modal(true);
  $('dismiss').onclick=()=>$('dialog').close();
  $('download').onclick=()=>{
    if(!current?.entry)return;
    const url=URL.createObjectURL(new Blob([JSON.stringify(current.entry,null,2)],{type:'application/json'}));
    const link=element('a');link.href=url;
    link.download=[task,group.seat,current.batch,current.slot].join('-')+'.json';
    link.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
  };
  addEventListener('keydown',e=>{
    if($('dialog').open||e.altKey||e.ctrlKey||e.metaKey||!run||['SELECT','INPUT'].includes(e.target.tagName))return;
    if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();play()}
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();seek(tick+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?60:1));
    }
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  new ResizeObserver(()=>draw()).observe($('stage'));
  const fromURL=()=>setTask(...location.hash.slice(1).split('/').slice(0,4));
  addEventListener('hashchange',fromURL);
  fromURL();
})();

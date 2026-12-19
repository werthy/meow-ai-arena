(function(){
  'use strict';
  const C=Bay.contest,$=id=>document.getElementById(id);
  const make=(tag,text,cls)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el};
  const active=(button,on)=>button.setAttribute('aria-pressed',String(on));
  const button=(label,action,cls)=>{const b=make('button',label,cls);b.onclick=action;return b};
  const sec=s=>(s/180).toFixed(2);
  const limit=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
  const goal={
    timber:'把三根原木送到东港栈桥，全部停稳一秒。允许连车或悬空交货。',
    bell:'城门高六米，钟底高七米。碰到钟体并让它摆过 15°。',
    mill:'从高山牧场出发，碰到风车，让红顶机房中心降至 2.1 米或更低，保持半秒。'
  };
  const scenes=Bay.scenes,book=Bay.workshop.build(WorkshopRound,SongwanBook);
  function lookup(task,key){
    const [seat,num]=key.split(/\.(.*)/s);
    const g=book.find(v=>v.task===task&&v.seat===seat);
    const a=g?.picks.find(v=>v.key===num);
    return a?{g,a,key}:null;
  }
  const available=()=>scenes.filter(([k,a,b])=>lookup(k,a)&&lookup(k,b));
  const tracks=$('lanes'),notes=$('notes'),cache=new Map(),audio=Workshop.audio($('sound'));
  let task,mode='follow',clock=0,duration=2700,playing=false,stamp,frame,start=0,token=0,
    ready=false,pan=[0,0],zoom=1,drag,events=[],sounds=[],showLogs=true,cues=[],chapter=-1;
  const lanes=['A','B'].map((name,index)=>{
    const el=$('pane').content.firstElementChild.cloneNode(true);
    const note=$('note').content.firstElementChild.cloneNode(true);
    tracks.append(el);notes.append(note);
    const get=cls=>el.querySelector('.'+cls);
    const canvas=get('render'),mini=get('mini'),seat=get('seat'),trial=get('trial');
    get('badge').textContent=name;
    seat.setAttribute('aria-label',name+' 选手');trial.setAttribute('aria-label',name+' 试车版本');
    canvas.setAttribute('aria-label',name+' 三维画面');
    seat.onchange=()=>switchSide(index,seat.value);
    trial.onchange=()=>switchSide(index,seat.value,trial.value);
    mini.onclick=()=>camera(mode==='overview'?'follow':'overview');
    canvas.onpointerdown=e=>{
      if(!ready||mode==='overview')return;
      drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);
    };
    canvas.onlostpointercapture=()=>{drag=null};
    canvas.onpointermove=e=>{
      if(!drag||!ready)return;
      pan=[pan[0]-(e.clientX-drag[0])*.006,pan[1]+(e.clientY-drag[1])*.006];
      drag=[e.clientX,e.clientY];draw();
    };
    canvas.onwheel=e=>{
      if(!ready||mode==='overview')return;
      e.preventDefault();zoom=limit(zoom*Math.exp(e.deltaY*.001),.42,3);draw();
    };
    note.querySelector('button').onclick=()=>drawing(lanes[index]);
    return {index,el,name,canvas,mini,seat,trial,note,hud:get('hud'),finish:get('finish'),trail:get('trail')};
  });
  function switchSide(i,seat,version){
    const g=book.find(v=>v.task===task&&v.seat===seat);
    const choices=lanes.map(l=>l.key);
    choices[i]=seat+'.'+(version||g.selected.key);
    load(task,...choices);
  }
  function setup(l,item){
    Object.assign(l,item);
    const {g,a,note,name,seat,trial}=l;
    seat.replaceChildren(...book.filter(v=>v.task===task&&v.selected).map(v=>new Option(v.name,v.seat,false,v===g)));
    const groups=new Map();
    for(const v of g.picks){
      const group=v.offset?'赛后偏转':v.key==='old'?'上轮盲造':v.key.startsWith('x')?'独立加时':'本轮有效试车';
      if(!groups.has(group)){
        const section=make('optgroup');section.label=group;groups.set(group,section);
      }
      groups.get(group).append(new Option(v.label,v.key));
    }
    trial.replaceChildren(...groups.values());trial.value=a.key;
    l.el.querySelector('h2').textContent=a.entry.design.name;
    l.el.querySelector('h2').title=a.entry.design.name;
    l.finish.hidden=true;l.mini.hidden=true;
    const call=g.calls?.findIndex(c=>c.ids.includes(a.id));
    const source=a.offset?'赛后偏转测试':a.key==='old'?'上轮盲造':a.key.startsWith('x')?'赛后加时':
      g.mode==='local'?'本地引擎':'第 '+(call+1)+' 次调用';
    note.querySelector('b').textContent=name+'  /  '+source;
    const d=a.entry.design;
    note.querySelector('small').textContent=d.parts.length+' 块梁 · '+d.axles.length+' 对轮 · '+(d.fans?.length||0)+' 台风机';
    note.querySelector('p').textContent=a.entry.plan+(a.planAdjusted&&[...a.entry.plan].length===120?'…':'');
    l.inventory=note.querySelector('.cargo-data');
    l.inventory.hidden=true;
    l.inventory.replaceChildren(make('span','原木距桥心'),...['红','青','黄'].map(label=>{
      const part=make('span');part.title=label+'色原木中心到栈桥中心的水平距离';return part;
    }));
    note.querySelector('.detail').textContent='';
  }
  function openTask(t){
    const preset=available().find(v=>v[0]===t);
    if(preset)return load(...preset.slice(0,3));
    const picks=book.filter(g=>g.task===t&&g.selected).map(g=>g.seat+'.'+g.selected.key);
    return load(t,picks[0],picks[1]||picks[0]);
  }
  async function load(t,left,right,position=0){
    if(!Object.hasOwn(goal,t))return openTask('timber');
    const pair=[left,right].map(key=>lookup(t,key||''));
    if(!pair.every(Boolean))return openTask(t);
    pause();ready=false;clock=0;drag=null;
    const mine=++token;
    task=t;
    const episode=scenes.find(a=>a[0]===task&&a[1]===left&&a[2]===right);
    $('story').textContent=episode?.[3]||C.tasks[t].name+' · 同步对照';
    $('brief').textContent=goal[t]+(pair.some(l=>l.a.offset)?'　偏转测试不计分。':'');
    cues=episode?.[4]||[];
    chapter=-1;
    $('guide').hidden=!cues.length;
    $('chapters').replaceChildren(...cues.map(([s])=>{
      const b=button(s.toFixed(2)+'s',()=>seek(Math.round(s*60)));
      b.title='跳到 '+s+' 秒';
      b.setAttribute('aria-label',b.title);
      return b;
    }));
    $('cargo').hidden=t!=='timber';
    for(const b of $('tabs').children)active(b,b.dataset.task===task);
    for(const l of lanes)setup(l,pair[l.index]);
    $('cover').hidden=false;$('cover').textContent='正在复算两条轨迹…';
    $('time').value=0;$('time').style.setProperty('--pos','0%');$('now').textContent='0.00';
    history.replaceState(null,'','#'+[t,left,right,...(+position>0?[position]:[])].join('/'));
    enable(false);
    try{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      for(const l of lanes){
        if(mine!==token)return;
        const {a}=l;
        const run=cache.get(a)||await Bay.workshop.replay(t,a);
        if(mine!==token)return;
        cache.set(a,run);
        if(cache.size>6)cache.delete(cache.keys().next().value);
        if(!l.view){
          l.view=Bay.viewer(l.canvas);
          l.map=Bay.routeMap(l.view,l.mini.firstElementChild,l.trail);
        }
        l.run=run;
        l.house=run.shapes.find(s=>s.kind==='millhouse');
        l.logs=run.shapes.filter(s=>s.kind==='log');
        l.view.load(run,l.index,undefined,Workshop.paintObjectives);
        l.map.load(run);
        l.shot=Bay.cameraPath(run);
        l.end=run.result.ok?Math.min(run.ticks,Math.ceil(run.result.step/3)+(task==='bell'?25:60)):run.ticks;
        l.events=run.events.filter(e=>e.tick<=l.end&&['touch','enter','deliver','win','break'].includes(e.type));
        l.snap=null;
      }
      duration=Math.max(...lanes.map(l=>l.end));
      sounds=lanes.map(l=>({run:{events:l.events.map(e=>task==='bell'&&e.type==='win'?{...e,type:'ring'}:e)}}));
      $('time').max=duration;$('end').textContent=(duration/60).toFixed(2);
      const fast=task==='bell'&&Math.min(...lanes.map(l=>l.end))<130;
      $('speed').value=duration<=220||(fast&&pair.some(p=>p.a.offset))?'0.1':fast?'0.25':'1';
      events=[];$('marks').replaceChildren();
      for(const l of lanes){
        for(const e of l.events){
          const mark=make('i',null,l.name.toLowerCase());
          mark.style.left=(100*e.tick/duration)+'%';$('marks').append(mark);
          events.push(e.tick);
        }
      }
      events.sort((a,b)=>a-b);
      clock=limit(Math.round((Number(position)||0)*60),0,duration);
      $('cover').hidden=true;ready=true;enable(true);camera('follow');
    }catch(e){
      if(mine===token){
        ready=false;$('cover').hidden=false;
        $('cover').textContent='未能回放 · '+e.message;console.error(e);
      }
    }
  }
  function enable(v){
    for(const id of ['time','speed','play','restart','cargo','next','compare'])$(id).disabled=!v;
    for(const b of $('cameras').children)b.disabled=!v;
    for(const b of notes.querySelectorAll('button'))b.disabled=!v;
  }
  function camera(next){
    mode=next;pan=[0,0];zoom=1;
    for(const b of $('cameras').children)active(b,b.dataset.mode===next);
    for(const l of lanes){
      l.view.orient(mode);l.mini.hidden=mode==='overview';
    }
    draw();
  }
  function draw(){
    if(!ready)return;
    const k=cues.findLastIndex(([s])=>clock>=Math.round(s*60));
    if(chapter!==k){
      chapter=k;
      $('cue').textContent=cues[k]?.[1]||'';
      [...$('chapters').children].forEach((b,i)=>active(b,i===k));
    }
    $('now').textContent=(clock/60).toFixed(2);
    $('time').value=clock;
    $('time').setAttribute('aria-valuetext',(clock/60).toFixed(2)+' 秒');
    $('time').style.setProperty('--pos',(100*clock/duration)+'%');
    for(const l of lanes){
      const {run,canvas,view,map,finish,hud,note}=l;
      const r=run.result,t=Math.min(l.end,clock),m=run.meters[t];
      const signature=[t,mode,pan[0],pan[1],zoom,showLogs,canvas.clientWidth,canvas.clientHeight].join('/');
      if(l.snap!==signature&&canvas.clientHeight>0){
        const shot=mode==='overview'?null:l.shot(t,canvas.clientWidth/canvas.clientHeight,mode,pan,zoom);
        view.draw(t,shot);
        map.draw(t,showLogs&&task==='timber');
        l.snap=signature;
      }
      const won=r.ok&&t*3>=r.step;
      const hit=r.touch!=null&&t*3>=r.touch;
      let status=task==='timber'?'停稳 '+m.stable+' / 3 根':task==='bell'?'摆角 '+m.angle.toFixed(1)+'°':hit?'已碰风车':'距塔 '+m.near.toFixed(1)+' 米';
      if(l.house&&hit)status='机房高 '+Bay.point(run,t,l.house.id)[1].toFixed(2)+' 米';
      if(won)status={timber:'三木送达',bell:'大钟鸣响',mill:'风车倒下'}[task];
      hud.firstElementChild.textContent=status;
      const [x,y,z]=Bay.point(run,t);
      const off=x<Bay.map.west||x>Bay.map.east||z<Bay.map.north||z>Bay.map.south||y>110||y<Bay.map.sea-2;
      hud.lastElementChild.textContent=hit&&l.house?'达标线 2.10 米 · 保持半秒':
        task==='bell'&&won?'当前 '+m.angle.toFixed(1)+'° · 达标线 15°':
        (off?'主梁已离场 · ':m.speed.toFixed(1)+' 米/秒 · ')+'高 '+y.toFixed(1)+' 米';
      finish.hidden=!won&&t<l.end;
      if(!finish.hidden){
        finish.classList.toggle('good',won);
        finish.textContent=won?sec(r.step)+' 秒达成'+(clock>l.end?' · 定格':''):
          task==='timber'?'限时到 · 交付 '+r.delivered+' 根':hit?'碰到目标，未达标':'限时到 · 未触碰';
      }
      l.inventory.hidden=!showLogs||!l.logs.length;
      if(!l.inventory.hidden)l.logs.forEach((item,i)=>{
        const [x,,z]=Bay.point(run,t,item.id);
        l.inventory.children[i+1].textContent=Math.hypot(x-84,z).toFixed(1)+' 米';
      });
      const recent=l.events.filter(e=>e.tick<=t).at(-1);
      const broken=r.breaks.filter(v=>v&&v<=t*3).length;
      const at='主梁 ['+x.toFixed(1)+', '+z.toFixed(1)+']';
      note.querySelector('.detail').textContent=[at,broken?'断开 '+broken+' 处':'连接完好',
        recent?sec(recent.step)+' 秒 '+recent.title:''].filter(Boolean).join('　·　');
    }
  }
  function pause(){
    playing=false;cancelAnimationFrame(frame);
    $('play').setAttribute('aria-label','播放');
    $('play').querySelector('use').setAttribute('href','#start');
  }
  function resetClock(){stamp=performance.now();start=clock}
  function animate(now){
    if(!ready||!playing)return;
    const next=Math.min(duration,start+Math.floor(Math.max(0,now-stamp)*.06*Number($('speed').value)));
    if(next!==clock){audio(sounds,clock,next);clock=next;draw()}
    if(clock>=duration)pause();else frame=requestAnimationFrame(animate);
  }
  function play(){
    if(!ready)return;
    if(playing)return pause();
    if(clock>=duration){clock=0;draw()}
    playing=true;resetClock();$('play').setAttribute('aria-label','暂停');
    $('play').querySelector('use').setAttribute('href','#stop');
    frame=requestAnimationFrame(animate);
  }
  function seek(t){
    if(!ready)return;
    pause();clock=limit(t,0,duration);draw();
  }
  $('play').onclick=play;
  $('time').oninput=e=>seek(Number(e.target.value));
  $('restart').onclick=()=>seek(0);
  $('speed').onchange=resetClock;
  $('cargo').onclick=()=>{showLogs=!showLogs;active($('cargo'),showLogs);draw()};
  $('next').onclick=()=>{
    const e=events.find(t=>t>clock);
    seek(e??duration);
  };
  $('full').hidden=!document.fullscreenEnabled;
  $('full').onclick=async()=>{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await $('arena').requestFullscreen();
  };
  for(const b of $('tabs').children)b.onclick=()=>openTask(b.dataset.task);
  for(const b of $('cameras').children)b.onclick=()=>camera(b.dataset.mode);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  new ResizeObserver(()=>draw()).observe(tracks);
  addEventListener('keydown',e=>{
    if(!ready||$('pop').open||e.ctrlKey||e.metaKey||e.altKey||['INPUT','SELECT'].includes(e.target.tagName))return;
    if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();play()}
    if(['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();seek(clock+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?60:1));
    }
  });
  function modal(title,...nodes){
    pause();$('title').textContent=title;$('body').replaceChildren(...nodes);
    if(!$('pop').open)$('pop').showModal();
    $('pop').scrollTop=0;
  }
  const close=()=>$('pop').close();
  $('close').onclick=close;
  const para=text=>make('p',text);
  function drawing(l){
    const source=JSON.stringify(l.a.entry,null,2);
    const save=button('保存图纸 JSON',()=>{
      const a=make('a'),url=URL.createObjectURL(new Blob([source],{type:'application/json'}));
      a.download=[l.g.task,l.g.seat,l.a.key].join('-')+'.json';a.href=url;a.click();
      setTimeout(()=>URL.revokeObjectURL(url),2000);
    });
    save.id='save';
    const errors=l.g.attempts.filter(a=>a.error);
    const more=[];
    if(l.a.offset)more.push(para('此处保存的是原图纸。赛后仅将出发朝向改为 '+l.run.entry.heading+'°，不改机器和脚本。'));
    if(l.a.key!=='old'&&errors.length)more.push(para('本题另有 '+errors.length+' 份校验未通过，不计有效趟数。'),
      ...[...new Set(errors.map(e=>e.error))].map(e=>para(e)));
    modal(l.a.entry.design.name,para(l.g.name+'　'+l.a.label),save,make('pre',source),...more);
  }
  $('picks').onclick=()=>{
    const items=available().map(([k,a,b,title,chapters],i)=>{
      const line=button('',()=>{close();load(k,a,b)},'card');
      const desc=make('span');
      desc.append(make('b',title),make('small',C.tasks[k].name+' · '+chapters[0][1]));
      line.append(make('em',String(i+1).padStart(2,'0')),desc);
      return line;
    });
    modal('精选对局',...items);
  };
  $('rules').onclick=()=>modal('第二轮 · 开放试车',
    ...Object.values(goal).map(para),
    para('每趟限时 45 秒，每题最多 36 次有效试车，首次满分就停。早过关的一边会在结果出现后定格。两边用同一个时钟，互不干扰。原木距离显示各自中心到栈桥中心的水平距离，交货判定还要看整根投影、高度、速度和停稳时间。右下角的地图标有青色轨迹、设定路点虚线和橙色目标。'),
    para('三席 GPT 可以读取引擎源码并自行编程。另四席用工具调用模拟器、测量位置和扫描参数，每题八次交互，整条无效时最多补两次。校验报错不扣有效趟数。入口和模型用时不同，不按能力排名。'),
    para('每一边都能单独选人、换试车版本。上轮是第一轮盲造代表作。加时是 Terra 运木另限十分钟的赛后测试，单独记录。'),
    para('首胜图纸可以分别偏转 ±0.5°、±1°、±1.5° 和 ±2° 重新出发，保持驾驶脚本不动。偏转试跑不计分，也不给选手反馈。精选对局下方的看点会随时间更新，点击时间按钮可直接跳转。'),
    para('图纸旁是选手的试车计划，可能与实际表现有出入。标记为试跑事件，上排属于 A，下排属于 B。点击下一事件逐个查看。物理每秒 180 步，画面每秒 60 帧。拖动画面可同时旋转两台相机，点当前视角可复位。'));
  function table(headers,rows){
    const el=make('table');
    for(const [i,items] of [headers,...rows].entries()){
      const row=el.insertRow();
      for(const item of items){
        const cell=make(i?'td':'th');cell.append(item);row.append(cell);
      }
    }
    return el;
  }
  $('compare').onclick=()=>{
    const {fields,lines}=Bay.workshop.changes(...lanes.map(l=>l.run.entry));
    const names=lanes.map(l=>l.a.entry.design.name+' · '+l.a.label);
    const summary=fields.length?'有 '+fields.length+' 处字段变化':'装配、路点与起步条件相同';
    const content=[para('A　'+names[0]),para('B　'+names[1]),
      make('b',summary+'，驾驶脚本'+(lines.length?'有改动':'相同')+'。')];
    if(fields.length){
      const grid=table(['位置','A','B'],fields);
      grid.className='diff';
      content.push(grid);
    }
    if(lines.length){
      const code=make('pre',null,'patch');
      for(const [kind,text] of lines)code.append(make('span',kind+' '+text+'\n',kind==='-'?'minus':kind==='+'?'plus':''));
      content.push(para('驾驶脚本　− 仅 A 使用　＋ 仅 B 使用'),code);
    }
    content.push(make('small','按图纸中的数组顺序从 0 编号，忽略名称和计划文字。偏转测试会列出实际起步角。'));
    modal('图纸对照',...content);
  };
  $('board').onclick=()=>{
    const keys=Object.keys(goal),steps=[1,4,12,36];
    const heading=keys.map(k=>C.tasks[k].name);
    const win=g=>g?.selected?.score.points===(g?.task==='timber'?3:1);
    const totals=keys.map((k,i)=>{
      const gs=book.filter(g=>g.task===k);
      return [heading[i],...steps.map(n=>String(gs.filter(g=>win(g)&&g.selected.number<=n).length))];
    });
    const seats=book.filter(g=>g.task==='timber');
    const rows=seats.map(({seat,name})=>[name,...keys.map(k=>{
      const g=book.find(g=>g.task===k&&g.seat===seat);
      if(!g?.selected)return '—';
      const item=button(win(g)?g.selected.number+' 趟':g.drawings.length+' 趟未过',()=>{
        close();
        const first=g.drawings[0].key;
        load(k,seat+'.'+(first===g.selected.key?'old':first),seat+'.'+g.selected.key);
      },win(g)?'':'miss');
      item.title=[name,heading[keys.indexOf(k)],g.calls?g.calls.length+' 次调用':'本地引擎',
        g.drawings.length+' 趟有效',(g.attempts.length-g.drawings.length)+' 份报错'].join(' · ');
      return item;
    })]);
    const panel=make('div'),factor=make('select');
    factor.id='factor';factor.setAttribute('aria-label','起步偏转角');
    for(const d of [2,1.5,1,.5])factor.add(new Option('±'+d+'°',String(d)));
    function stress(){
      const delta=Number(factor.value);
      const angles=seats.map(({seat,name})=>[name,...keys.map(k=>{
        const g=book.find(g=>g.task===k&&g.seat===seat);
        const a=g?.selected;
        if(!a?.offsets)return '—';
        const scores=delta===2?Object.values(a.offsets):[a.sweep[-delta],a.sweep[delta]];
        const wins=scores.filter(s=>s.points===a.score.points).length;
        const pick=seat+'.'+a.key;
        return button(wins+' / 2',()=>{
          close();
          load(k,pick+'-'+delta,pick+'+'+delta);
        },wins===2?'':'miss');
      })]);
      panel.replaceChildren(table(['选手',...heading],angles));
    }
    factor.onchange=stress;stress();
    const subtitle=make('div',null,'stress');
    subtitle.append(make('b','偏转起步 · 赛后测试'),factor);
    modal('试车榜 · 首胜趟数',
      make('small','点表内结果对比首趟与末趟。一次过关的作品与上一轮代表作对照。'),
      table(['选手',...heading],rows),
      para('各题累计过关席数'),
      table(['试车上限',...steps.map(n=>n+' 趟')],totals),
      make('small','只计算本轮正式有效试车。工具组可能先用完交互机会。加时和上轮作品不计入表内。'),
      subtitle,
      make('small','点击分数可同看首胜图纸向负方向和正方向偏转起步的两趟。横线表示没有首胜图纸。±2° 为赛前约定，其余角度为赛后追加。'),
      panel);
  };
  const route=()=>load(...location.hash.slice(1).split('/').slice(0,4));
  addEventListener('hashchange',route);
  route();
})();

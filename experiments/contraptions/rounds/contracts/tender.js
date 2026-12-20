(function(){
  'use strict';
  const J=Bay.contracts,P=Workshop.prices,A=Bay.siteArt;
  const $=id=>document.getElementById(id);
  const el=(tag,value,cls)=>{
    const node=document.createElement(tag);
    if(value!=null)node.textContent=value;
    if(cls)node.className=cls;
    return node;
  };
  function button(text,onclick,cls){
    const b=el('button',text,cls);b.onclick=onclick;return b;
  }
  const press=(b,on)=>b.setAttribute('aria-pressed',String(on));
  const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
  const seconds=step=>(step/180).toFixed(2);
  const name=seat=>seat==='codex'?'Codex':'Kimi';
  const money=P.money;
  const lanes=[],cache=new Map(),audio=Workshop.audio($('sound'));
  const stacked=matchMedia('(max-width:620px) and (orientation:portrait)');
  const caption=s=>!stacked.matches?s:s.replace(/(?<!最)左[边侧]/g,'上方').replace(/右[边侧]/g,'下方');
  const groups=BayBids.groups.filter(g=>g.bids.length);
  const picks=Bay.tenderPicks;
  const selected=g=>g.bids.find(a=>a.id===g.state.best);
  const key=(g,a=selected(g))=>g.seat+'.'+a.id;
  const forTask=t=>groups.filter(g=>g.task===t);
  const official=(t,site='bid')=>forTask(t).map(g=>site==='test'?g.seat+'.x':key(g));
  function lookup(t,k){
    const g=forTask(t).find(g=>k?.startsWith(g.seat+'.'));
    if(!g)return;
    const test=k===g.seat+'.x';
    if(test&&!g.inspection)return;
    const a=test?selected(g):g.bids.find(a=>key(g,a)===k);
    if(a)return {g,a,test,key:k,record:test?g.inspection:a};
  }
  let task,site,mode='follow',show=true,ready=false,ticket=0,pan=[0,0],zoom=1,drag;
  let tick=0,end=0,playing=false,frame,at,base,events=[],sounds=[],cues=[],current=-1;
  function create(index){
    const root=$('lane').content.firstElementChild.cloneNode(true);
    $('lanes').append(root);
    const get=cls=>root.querySelector('.'+cls);
    const tag=index?'B':'A',canvas=get('render');
    get('letter').textContent=tag;
    get('select').onclick=()=>ledger(index);
    get('code').onclick=()=>drawing(lanes[index]);
    get('receipt').onclick=()=>{if(ready)receipt(lanes[index])};
    canvas.setAttribute('aria-label',tag+' 三维画面');
    canvas.onpointerdown=e=>{
      if(!ready)return;
      drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);
    };
    canvas.onlostpointercapture=()=>{drag=null};
    canvas.onpointermove=e=>{
      if(!drag||!ready)return;
      pan=[pan[0]-(e.clientX-drag[0])*.006,pan[1]+(e.clientY-drag[1])*.006];
      drag=[e.clientX,e.clientY];draw();
    };
    canvas.onwheel=e=>{
      if(!ready)return;
      e.preventDefault();zoom=clamp(zoom*Math.exp(e.deltaY*.001),.35,2.8);draw();
    };
    return {index,tag,root,get,canvas};
  }
  lanes.push(create(0),create(1));
  function camera(next){
    mode=next;pan=[0,0];zoom=1;
    for(const b of $('cameras').children)press(b,b.dataset.mode===mode);
    draw();
  }
  function setup(l){
    const {a,g,test,get}=l;
    get('select').textContent=name(g.seat)+' · '+(test?'复检':a.id===g.state.best?'定稿':'第 '+a.number+' 趟');
    get('design').textContent=a.entry.design.name;
    get('design').title=a.entry.plan;
    get('receipt').querySelector('strong').textContent=money(a.score.cents);
    get('chips').replaceChildren(...(task==='unload'?['木 1','木 2','木 3','归位']:['西柜','北柜','南柜'])
      .map(text=>el('span',text)));
    get('finish').hidden=true;
  }
  const same=(pair,other)=>pair[0]===other[0]&&pair[1]===other[1];
  function intro(keys){
    const test=site==='test',dock=task==='unload';
    const variant=BayBids.reveal?.[task];
    const scene=site==='mixed'?(keys[0].endsWith('.x')?'A 复检，B 原场':'A 原场，B 复检'):'复检';
    const condition=(test||site==='mixed')&&variant?scene+' · '+(dock?'每根 '+variant.mass+'，后墙移至 '+variant.end+' 米':
      '西柜移到 x='+variant.west+'，南北柜距塔心 '+variant.side+' 米'):'';
    $('headline').textContent=dock?'把木头留下，车开回来':'拆掉风车，保住三座货柜';
    $('brief').textContent=condition||(dock?'三根原木同时停稳，每根 1 分。整车退回再得 1 分。':
      '机房在圈内落稳 3 秒得 1 分，每保住一座货柜再得 1 分。');
    for(const b of $('tasks').children)press(b,b.dataset.task===task);
    for(const b of $('stages').children)press(b,b.dataset.site===site);
    const featured=picks.filter(p=>p.task===task&&p.keys.every(k=>lookup(task,k)));
    const chosen=featured.find(p=>same(p.keys,keys));
    cues=chosen?.cues||[[0,site==='mixed'?'标有“复检”的一侧使用封存场地。点击图纸对照可以核对两边的设计。':
      '点选试车簿可以更换单侧稿件，点击价格能查看用料和单价。']];
    current=-1;
    $('times').replaceChildren(...cues.map(([s])=>button(s.toFixed(2)+'s',()=>seek(Math.round(60*s)))));
    $('picks').replaceChildren(...featured.map((p,i)=>{
      const b=button('',()=>{
        load(task,...p.keys,p.start||0);
        $('arena').scrollIntoView({block:'start'});
      },'pick');
      b.append(el('small',String(i+1).padStart(2,'0')+'　'+p.label),el('span',p.title),el('p',p.desc));
      press(b,p===chosen);return b;
    }));
  }
  async function sim(l){
    if(cache.has(l.record))return cache.get(l.record);
    const r=await Bay.watchBids.replay(l.g.task,l.a.entry,l.test?BayBids.reveal[l.g.task]:{});
    const s=l.record.score;
    if(r.score.points!==s.points||r.score.cents!==s.cents||r.score.step!==s.step)
      throw Error('本机复算与档案不同，请核对运行环境');
    cache.set(l.record,r);
    if(cache.size>6)cache.delete(cache.keys().next().value);
    return r;
  }
  async function load(t,left,right,start=0){
    const own=++ticket;
    if($('pop').open)$('pop').close();
    pause();ready=false;drag=null;
    if(!Object.hasOwn(J.tasks,t)||!forTask(t).length)t='unload';
    const defaults=official(t,left==='test'?'test':'bid');
    const pair=[left,right].map((k,i)=>lookup(t,k)||lookup(t,defaults[i]||defaults[0]));
    task=t;site=pair.every(l=>l.test)?'test':pair.some(l=>l.test)?'mixed':'bid';
    const keys=pair.map(p=>p.key);
    intro(keys);
    for(const l of lanes){Object.assign(l,pair[l.index]);setup(l)}
    $('cover').hidden=false;$('cover').textContent='正在复算两份图纸…';
    $('play').disabled=true;
    history.replaceState(null,'','#'+[task,...keys,...(+start>0?[Number(start)]:[])].join('/'));
    try{
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
      for(const l of lanes){
        if(own!==ticket)return;
        const r=await sim(pair[l.index]);
        if(own!==ticket)return;
        l.run=r;
        if(!l.view)l.view=Bay.viewer(l.canvas);
        l.view.load(r,l.index,undefined,A.paint);
        l.path=A.path(r);
        l.end=r.result.step===null?r.ticks:Math.ceil(r.result.step/3);
        l.events=r.events.filter(e=>e.step<=(r.result.step??8100)).map(e=>({...e,tick:Math.ceil(e.step/3)}));
        l.impact=r.markers.find(e=>e.key==='impact');
      }
      end=Math.max(...lanes.map(l=>l.end));
      sounds=lanes.map(l=>({run:{events:l.events.map(e=>({...e,
        type:({touch:'board',cross:'gate',damage:'break',deliver:'land'})[e.type]||e.type}))}}));
      $('time').max=end;
      $('end').textContent=(end/60).toFixed(2);
      $('marks').replaceChildren();events=[];
      for(const l of lanes)for(const e of l.events){
        const mark=el('i',null,l.index?'b':'a');
        mark.style.left=(100*e.tick/end)+'%';
        $('marks').append(mark);
        events.push(e.tick);
      }
      events.sort((a,b)=>a-b);
      tick=clamp(Math.round((Number(start)||0)*60),0,end);
      ready=true;$('play').disabled=false;$('cover').hidden=true;
      camera('follow');
    }catch(e){
      if(own!==ticket)return;
      ready=false;$('cover').hidden=false;$('cover').textContent='未能回放 · '+e.message;console.error(e);
    }
  }
  function render(l){
    const {run,view,canvas,get}=l;
    const f=Math.min(tick,l.end),m=run.meters[f],r=run.result,s=l.record.score;
    const last=f>=l.end;
    const aspect=canvas.clientWidth/Math.max(canvas.clientHeight,1);
    view.draw(f,l.path(f,aspect,mode,pan,zoom));
    A.labels(get('overlay'),view,run,f,show);
    const chips=get('chips').children;
    const broken=r.breaks.filter(n=>n&&n<=f*3).length;
    const suffix=broken?' · 断开 '+broken+' 处':'';
    const recent=l.events.findLast(e=>e.tick<=f);
    get('reading').textContent=task==='unload'&&m.delivered?'曾停稳 '+m.delivered+' 根 · 离车最高 '+m.peak+' 根':
      l.impact&&m.hit?'首次触塔 · '+l.impact.part+suffix:m.speed.toFixed(1)+' 米/秒'+suffix;
    if(task==='unload'){
      for(let i=0;i<3;i++)chips[i].className=m.mask&(1<<i)?'ok':'';
      chips[3].className=m.home?'ok':'';
      get('hud').textContent='停稳 '+m.stable+'　离车停稳 '+m.clear;
    }else{
      for(let i=0;i<3;i++)chips[i].className=m.lost[i]?'bad':'ok';
      get('hud').textContent=m.hit?'落稳 '+(m.hold/180).toFixed(1)+' / 3 秒':'距塔 '+m.near.toFixed(1)+' 米';
    }
    get('status').textContent=recent?seconds(recent.step)+'s '+recent.title:'东港出发';
    const finish=get('finish');
    finish.hidden=!last;
    if(last)finish.textContent=s.points+' 分 · '+(s.step?seconds(s.step)+'s':'到时')+(tick>f?' 定格':'');
  }
  function draw(){
    if(!ready)return;
    $('now').textContent=(tick/60).toFixed(2);
    $('time').value=tick;$('time').style.setProperty('--progress',100*tick/end+'%');
    $('time').setAttribute('aria-valuetext',(tick/60).toFixed(2)+' 秒');
    const n=Math.max(0,cues.findLastIndex(([s])=>Math.round(s*60)<=tick));
    if(n!==current){
      current=n;$('cue').textContent=caption(cues[n][1]);
      [...$('times').children].forEach((b,i)=>press(b,i===n));
    }
    lanes.forEach(render);
  }
  function pause(){
    playing=false;cancelAnimationFrame(frame);
    $('play').setAttribute('aria-label','播放');$('play').querySelector('use').setAttribute('href','#start');
  }
  function seek(f){if(ready){pause();tick=clamp(f,0,end);draw()}}
  function reset(){at=performance.now();base=tick}
  function animate(now){
    if(!playing||!ready)return;
    const n=Math.min(end,base+Math.floor(Math.max(0,now-at)*.06*Number($('speed').value)));
    if(n!==tick){audio(sounds,tick,n);tick=n;draw()}
    if(tick===end)pause();else frame=requestAnimationFrame(animate);
  }
  function play(){
    if(!ready)return;
    if(playing)return pause();
    if(tick===end)seek(0);
    playing=true;reset();
    $('play').setAttribute('aria-label','暂停');$('play').querySelector('use').setAttribute('href','#stop');
    frame=requestAnimationFrame(animate);
  }
  $('play').onclick=play;
  $('time').oninput=e=>seek(Number(e.target.value));
  $('restart').onclick=()=>seek(0);
  $('speed').onchange=reset;
  $('next').onclick=()=>seek(events.find(f=>f>tick)??end);
  $('labels').onclick=()=>{show=!show;press($('labels'),show);draw()};
  $('full').hidden=!document.fullscreenEnabled;
  $('full').onclick=async()=>{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await $('arena').requestFullscreen();
  };
  for(const b of $('tasks').children)b.onclick=()=>load(b.dataset.task);
  for(const b of $('stages').children)b.onclick=()=>load(task,b.dataset.site);
  for(const b of $('cameras').children)b.onclick=()=>camera(b.dataset.mode);
  $('official').onclick=()=>{load(task);$('arena').scrollIntoView({block:'start'})};
  stacked.addEventListener('change',()=>{current=-1;draw()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  new ResizeObserver(draw).observe($('lanes'));
  addEventListener('keydown',e=>{
    if(!ready||$('pop').open||e.ctrlKey||e.metaKey||e.altKey||['INPUT','SELECT'].includes(e.target.tagName))return;
    if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();play()}
    if(['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();seek(tick+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?60:1));
    }
  });

  // Dialogs never inject participant-authored strings as HTML.
  const close=()=>$('pop').close();
  $('close').onclick=close;
  function modal(title,...nodes){
    pause();$('title').textContent=title;$('body').replaceChildren(...nodes);
    if(!$('pop').open)$('pop').showModal();
    $('pop').scrollTop=0;
  }
  const p=text=>el('p',text);
  function table(headers,rows){
    const wrap=el('div',null,'scroller'),t=el('table'),tr=el('tr');
    for(const text of headers)tr.append(el('th',text));
    t.createTHead().append(tr);
    const body=t.createTBody();
    for(const cells of rows){
      const row=body.insertRow();
      if(cells.best)row.className='best';
      for(const x of cells)row.insertCell().append(x);
    }
    wrap.append(t);return wrap;
  }
  function receipt(l){
    const {lines,cents}=l.run.bill;
    modal(l.a.entry.design.name+' · 报价单',
      el('div',money(cents)+' 币　剩余 '+money(J.limit-cents)+' 币','total'),
      table(['材料或机构','用量','单价','小计'],lines.map(a=>[a.label,Number(a.quantity.toFixed(5))+' '+a.unit,money(a.rate),money(a.cents)])),
      p('同类用量先合并再计费。用量最多显示五位小数，报价使用原值。'),
      button('查看完整图纸',()=>drawing(l),'cta'));
  }
  function drawing(l){
    const source=JSON.stringify(l.a.entry,null,2);
    const save=button('保存图纸 JSON',()=>{
      const link=document.createElement('a'),url=URL.createObjectURL(new Blob([source],{type:'application/json'}));
      link.href=url;link.download=[task,l.g.seat,l.a.id].join('-')+'.json';link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    },'cta');
    modal(name(l.g.seat)+' · '+l.a.entry.design.name,
      p('第 '+l.a.number+' 趟，稿号 '+l.a.id+'。'+l.a.entry.plan),save,el('pre',source));
  }
  $('diff').onclick=()=>{
    if(!ready)return;
    const [x,y]=lanes.map(l=>l.a.entry);
    const {fields,lines}=Bay.workshop.changes(x,y);
    const code=el('pre');
    for(const [type,text] of lines)code.append(el('span',type+' '+text,type==='+'?'plus':type==='-'?'minus':''));
    modal('图纸对照 · A → B',p(x.design.name+' 与 '+y.design.name+'，零件编号从 0 开始。'),
      fields.length?table(['改动','A','B'],fields):p('硬件、装载和路点相同。'),
      el('h3','驾驶程序'),lines.length?code:p('两份驾驶程序相同。'));
  };
  function ledger(index=0,seat=lanes[index].g.seat){
    const g=forTask(task).find(g=>g.seat===seat);
    const actions=el('div',null,'actions');
    for(const group of forTask(task)){
      const b=button(name(group.seat),()=>ledger(index,group.seat),'outline');
      press(b,seat===group.seat);actions.append(b);
    }
    function choose(i,k){
      const keys=lanes.map(l=>l.key);keys[i]=k;
      close();load(task,...keys);
    }
    const rows=g.bids.map(a=>{
      const best=a.id===g.state.best;
      const row=[a.number+' / '+a.id,a.entry.design.name+(best?' · 定稿':''),String(a.score.points),money(a.score.cents),
        a.score.step?seconds(a.score.step)+'s':'—',button('放入 A',()=>choose(0,key(g,a))),button('放入 B',()=>choose(1,key(g,a)))];
      row.best=best;return row;
    });
    if(g.inspection)actions.append(button('原场与复检并排',()=>{close();load(task,key(g),seat+'.x')},'cta'));
    modal(J.tasks[task].name+' · 试车簿',actions,p(g.state.valid+' 趟有效试车，'+g.state.errors+' 份退稿。稿号包含退稿。选 A 或 B 替换一侧画面。'),
      table(['趟 / 稿','机器','得分','造价','计分时刻','画面 A','画面 B'],rows));
  }
  $('ledger').onclick=()=>ledger();
  $('result').onclick=()=>{
    const list=forTask(task).slice().sort((a,b)=>J.compare(selected(a).score,selected(b).score));
    const top=selected(list[0]).score;
    const rows=list.map(g=>{
      const a=selected(g),s=a.score;
      return [name(g.seat),a.entry.design.name,String(s.points),money(s.cents),s.step?seconds(s.step)+'s':'—',
        g.inspection?g.inspection.score.points+' 分':'待验',button('试车簿',()=>ledger(0,g.seat))];
    });
    const winners=list.filter(g=>!J.compare(selected(g).score,top));
    modal(J.tasks[task].name+' · 正式开标',
      el('div',!top.points?'本题流标':winners.map(g=>name(g.seat)).join(' 与 ')+(winners.length>1?' 并列':' 中标'),'total'),
      table(['投标方','定稿','得分','报价','计分时刻','复检','记录'],rows),
      p('只评各席自动保留的正赛定稿。先比得分，再比低造价，同价比达成时间。零分并列。封题复检使用相同图纸和控制程序，单列观察。'),
      button('看两份定稿',()=>{close();load(task)},'cta'));
  };
  function tariff(){
    const I=Workshop;
    modal('硬件价目 · 每台预算 100 币',
      button('调价试算',calculator,'outline'),
      p('每立方米材料按实体体积计费，楔形减半。附件另计，动力按安装规格结算。控制程序和路点免费。'),
      table(['品名','字段','单位','单价 / 币'],Object.entries(P.rates).map(([k,v])=>[
        I.materials[k]?.label??I.tools[k]??'额定推力',k,I.materials[k]||k==='gas'?'m³':k==='sail'?'m²':k==='thrust'?'推力':k==='axle'?'对':'件',money(v)])),
      p('点击任一机器的报价，可以展开逐项用料。'));
  }
  const prices={...P.rates,budget:J.limit};
  function calculator(){
    const compare=(ref,bid)=>{
      load(ref.task,ref.seat+'.'+ref.id,bid.seat+'.'+bid.id);
      $('arena').scrollIntoView({block:'start'});
    };
    modal('造价试算',button('查看正式价目',tariff,'outline'),Bay.reprice.panel(BayBids.inventory,groups,prices,compare));
  }
  $('prices').onclick=calculator;
  $('rules').onclick=()=>modal('松湾城 · 投标与验收',
    p('每题从东港出发，45 秒内完成，预算 100 币。每席有 8 次设计操作、24 趟有效试车，首次过关后仍可改造。两边独立运行，互不碰撞。'),
    el('h3','港口卸货'),p('原木越过 0.4 米挡坎，整根在料场里低速停稳一秒，每根 1 分，取同时最大值，即使还留在车上也算。主梁先过 76 米线，所有零件完整退到 77 米线以西，主梁在归位区低速直立，与三木同时停稳一秒才得第 4 分。木头指示灯表示进入料场。'),
    p('“离车停稳”是赛后加测。整整一秒内还须与所有自制零件无接触，按满足条件的同时根数显示。此数不影响原榜。'),
    el('h3','定点拆迁'),p('机器要碰到旧风车。红顶机房的中心在半径 6 米圈内，高度 0.25 至 2.1 米，速度不超过 2.5 米/秒，连续 3 秒才得 1 分。验收成功后另加保住的货柜数。货柜水平移动达到 0.35 米或倾斜达到 20° 即损坏，碎片误伤也算。'),
    el('h3','开标与复检'),p('每题各自评标。分高优先，再比低价、用时。隐藏场景在赛前封存，赛后用正赛定稿直接复测，成绩单列。时间按 180 Hz 计算，回放以 60 帧显示，提前验收的一侧会定格。'),
    p('Codex 和 Kimi 都用同一试车工具。Codex 可以记住本题各次对话，Kimi 通过每轮提示获得已压缩的本席记录和备忘。'));
  const route=()=>load(...location.hash.slice(1).split('/').slice(0,4));
  addEventListener('hashchange',route);route();
})();

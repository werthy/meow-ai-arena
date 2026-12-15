(function () {
  'use strict';
  const I=Workshop,C=I.circuit,{$,el,button,label,choice,format,pad,pressed,download}=I.ui;
  const root=$('series'),pick=$('seriesPick'),design=$('seriesDesign'),knob=$('seriesKnob'),run=$('seriesRun');
  const drafts=new Map(),replay=C.replay();
  let app,key='',entry,report,results=[],previous=null,selected=0,options,rows=[],running=false,epoch=0;
  const copy=d=>structuredClone(d);
  function message(text='',bad=false) {
    const area=$('seriesMessage');
    area.hidden=!text;area.textContent=text;area.classList.toggle('alert',bad);
  }
  function route() {
    const target=Object.hasOwn(C.sets,key)&&root.open?'set/'+key:app.route;
    try {history.replaceState(null,'','#'+target)} catch {}
  }
  function setMenu() {
    const entries=Object.entries(C.sets).map(([id,s])=>[id,s.build().name]);
    entries.push(['home','用主场图纸试当前关']);
    for (const [id,o] of drafts) if (id.startsWith('draft')) entries.push([id,'编题 · '+o.spec.name]);
    for (const [i,o] of app.sets.entries()) {
      try {entries.push(['saved'+i,'已存 · '+C.normalize(o).name])} catch {}
    }
    choice(pick,entries,key);
    $('seriesRemove').hidden=!key.startsWith('saved');
  }
  function drawings() {
    const list=[];
    function add(title,d,n,kind) {
      list.push({title,d,n,kind});
    }
    const {preset,d,n,kind}=entry;
    if (preset) {
      add('初稿 · '+preset.start().name,preset.start(),preset.dial.initial,'start');
      add('参考 · '+preset.example().name,preset.example(),preset.dial.solution,'example');
    }
    add('主场 · '+app.d.name,app.d,null,'home');
    if (previous&&JSON.stringify(previous.d)!==JSON.stringify(d)) {
      add('上一次 · '+previous.d.name,previous.d,previous.n,'last');
    }
    for (const [i,o] of app.shelf.entries()) {
      try {I.validate(o.d);add('图纸柜 · '+o.d.name,o.d,null,'shelf'+i)} catch {}
    }
    for (const [i,o] of I.yard.catalog().entries()) {
      add('样机 · '+o.title,I.sample(o.from,o.index),null,'model'+i);
    }
    let index=list.findIndex(o=>o.kind===kind&&JSON.stringify(d)===JSON.stringify(o.d));
    if (index<0) {
      list.unshift({title:(n!=null?'调整 · ':'自绘 · ')+d.name,d,n,kind:'active'});index=0;
    }
    options=list;
    choice(design,list.map((o,i)=>[i,o.title]),index);
    $('seriesTune').hidden=n==null;
    if (n!=null) {
      const {min,max,step,label}=preset.dial;
      Object.assign(knob,{min,max,step,value:n});
      $('seriesKnobName').textContent=label;
      tuneValue(n);
    }
  }
  function tuneValue(n) {
    const a=entry.preset.dial;
    $('seriesAmount').textContent=a.choices?a.choices[n]:format(n)+(a.unit?' '+a.unit:'');
    $('seriesAmount').title='设置值。事件按每秒 180 步处理，在满足条件后执行。';
    $('seriesLess').disabled=n<=a.min;$('seriesMore').disabled=n>=a.max;
  }
  function kitSummary() {
    const {kit,info,reasons,extra}=report;
    const summary=$('commonSummary'),content=$('seriesKit');
    summary.textContent='共同零件表 · '+kit.materials.length+' 种材料 / '+kit.allow.length+' 种零件';
    content.replaceChildren();
    const parts=el('p','sharedStock');
    for (const k of kit.materials) {
      const chip=el('span','',I.materials[k].label);chip.prepend(I.panels.swatch(k));parts.append(chip);
    }
    content.append(parts,el('p','',kit.allow.map(k=>I.tools[k]).join('、')||'只能使用普通梁板'));
    const limits=el('div','sharedLimits');
    for (const [id,v] of Object.entries(kit.limits)) {
      const line=el('span','',I.limitLabels[id]+' '+format(info[id])+' / '+format(v));
      if (info[id]>v+1e-6) line.className='alert';
      limits.append(line);
    }
    content.append(limits,el('small','','各关都允许的零件才能用，配额取最小值。只可额外收紧。'));
    $('seriesMachine').textContent=entry.d.name+' · '+info.boards+' 块梁 · '+info.motors+' 个动力件 · 质量 '+format(info.mass);
    $('seriesReason').textContent=reasons.length?(extra.length?'含附加限制 · ':'')+reasons.join('，'):
      '每题重新装配 · 散架不扣分';
    $('seriesReason').classList.toggle('alert',!!reasons.length);
    run.disabled=!!reasons.length;
  }
  function renderRows() {
    $('seriesName').textContent=report.spec.name;
    $('seriesClue').textContent=key.startsWith('draft')&&entry.preset?
      '沿用「'+entry.preset.build().name+'」的可调图纸。编题只改变任务与限制。':
      entry.preset?.clue||'可从图纸柜换一套机械，或用共同零件从头造。点题目看目标和回放。';
    $('seriesRows').replaceChildren();
    rows=report.spec.tasks.map((task,i)=>{
      const s=report.sites[i],node=button('',()=>select(i),'setTask');
      const head=el('strong','',C.caption(task,s));
      const sub=el('small','','等待联试'),status=el('b','verdict','—');
      const text=el('span');text.append(head,sub);
      node.append(el('i','',pad(i+1)),text,status);
      $('seriesRows').append(node);
      return {node,sub,status};
    });
    score();
  }
  function score() {
    const count=results.filter(r=>r.result.ok).length,done=results.length===rows.length;
    $('seriesScore').textContent=done?'通过 '+count+' / '+rows.length:running?'试跑 '+results.length+' / '+rows.length:'共 '+rows.length+' 题';
    $('seriesScore').classList.toggle('complete',done&&count===rows.length);
    rows.forEach(({node,status,sub},i)=>{
      const r=results[i],blocked=report.blocked[i];
      const before=previous?.marks[i];
      const time=step=>(step/r.rate).toFixed(2)+' s';
      const messages=[];
      let verdict='—',tone='idle';
      if (r) {
        verdict=r.result.ok?time(r.result.step):'未过';
        tone=r.result.ok?'won':'lost';
        const release=r.events.find(e=>e.type==='release');
        const n=I.ui.fractures(r,r.ticks);
        if (release) messages.push(time(release.step)+' 脱扣');
        if (n) messages.push('断 '+n+' 处');
        if (before) messages.push('上次'+(before.ok?' '+time(before.step):'未过'));
        if (!messages.length) messages.push('看回放');
      } else if (blocked.length) {
        verdict='受限';tone='lost';messages.push(blocked.join('，'));
      } else if (report.extra.length) messages.push('检查附加限制');
      else messages.push(running&&i===results.length?'试跑中':'等待联试');
      status.textContent=verdict;node.dataset.tone=tone;
      sub.textContent=messages.join(' · ');sub.title=sub.textContent;
    });
    const action=running?'停止联试':done?'再跑一轮':'开始联试';
    if (run.textContent!==action) label(run,running?'close':done?'replay':'flag',action);
  }
  function select(i) {
    selected=i;
    rows.forEach(({node},j)=>pressed(node,j===i));
    const task=report.spec.tasks[i],site=report.sites[i];
    $('seriesTask').textContent=pad(i+1)+'　'+C.caption(task,site);
    $('seriesGoal').textContent=site.custom?site.goal:I.note(task.id,task.level);
    if (results[i]) {
      replay.show(results[i],site);
    } else {
      replay.empty(report.reasons.length?'图纸暂时不适用。请查看零件表或改装。':running?
        '正在依次试跑，完成后可以点选回放。':'按「开始联试」逐题试跑');
    }
  }
  // Always release the previous rendering before a rule or drawing changes.
  function stop() {
    epoch++;
    running=false;
    replay.pause();
  }
  function install(next,auto=true,focus=0) {
    const inspected=C.inspect(next.spec,next.d);
    stop();message();
    entry=next;report=inspected;results=[];
    drafts.set(key,entry);
    setMenu();drawings();kitSummary();renderRows();
    select(focus);
    route();
    if (auto&&!report.reasons.length) start();
  }
  function changePlan({d,n=null,kind='custom'}) {
    if (results.length===rows.length) previous={d:entry.d,n:entry.n,marks:results.map(r=>r.result)};
    install({...entry,d:copy(d),n,kind},true,selected);
  }
  function tune(n) {
    const a=entry.preset.dial;
    const value=Math.max(a.min,Math.min(a.max,+n.toFixed(5)));
    changePlan({d:a.drawing(value),n:value,kind:'tuned'});
  }
  async function start() {
    stop();message();
    const token=epoch,cancel=()=>token!==epoch||!root.open;
    running=true;results=[];score();select(selected);
    try {
      const paint=()=>new Promise(resolve=>requestAnimationFrame(resolve));
      await paint();
      if (cancel()) return;
      const flight=await C.run(entry.d,entry.spec,{record:true,cancel,progress:async(i,row)=>{
        results.push(row);score();
        if (selected===i) select(i);
        await paint();
      }});
      if (!flight||cancel()) return;
      running=false;score();
    } catch (err) {
      if (!cancel()) {stop();score();select(selected);message(err.message,true)}
    }
  }
  function choose(id) {
    let next=drafts.get(id);
    if (id==='home') {
      const {site,d}=app;
      const tasks=site.custom?[C.currentTask(app)]:C.all(app.id);
      next={spec:C.make(site.title.slice(0,21)+'联试',tasks,app.rule||undefined),d:copy(d),kind:'home'};
    }
    if (!next&&Object.hasOwn(C.sets,id)) {
      const preset=C.sets[id];
      next={spec:preset.build(),preset,d:preset.start(),n:preset.dial.initial,kind:'start'};
    }
    if (!next&&id.startsWith('saved')) {
      next={spec:C.normalize(app.sets[+id.slice(5)]),d:copy(app.d),kind:'home'};
    }
    C.inspect(next.spec,next.d);
    key=id;previous=null;
    install(next);
  }
  let draftNumber=0;
  function customize(spec,imported=false) {
    const next=imported?{d:copy(app.d),kind:'home'}:{...entry};
    C.inspect(spec,next.d);
    if (imported||!key.startsWith('draft')) key='draft'+(++draftNumber);
    previous=null;
    install({...next,spec,preset:imported?undefined:entry.preset},!imported);
  }
  function modify(fresh) {
    replay.pause();
    const {spec,kit}=report;
    I.edit({site:{title:spec.name},kit,rule:kit,d:entry.d,shelf:app.shelf,tasks:spec.tasks,selected},
      fresh,d=>changePlan({d}));
    label($('commit'),'flag','应用并联试');
  }
  function open(a,id) {
    app=a;
    if (!root.open) {root.showModal();root.scrollTop=0}
    try {choose(id||key||'post')}
    catch (err) {choose('post');message(err.message,true)}
  }
  root.onclose=()=>{
    if (root.open) return;
    stop();results=[];previous=null;replay.empty('');
    if (/^#set\//.test(location.hash)) route();
  };
  pick.onchange=()=>{
    try {choose(pick.value)}
    catch (err) {pick.value=key;message(err.message,true)}
  };
  design.onchange=()=>changePlan(options[+design.value]);
  knob.oninput=()=>tuneValue(+knob.value);
  knob.onchange=()=>tune(+knob.value);
  $('seriesLess').onclick=()=>tune(entry.n-entry.preset.dial.step);
  $('seriesMore').onclick=()=>tune(entry.n+entry.preset.dial.step);
  $('seriesEdit').onclick=()=>modify(false);
  $('seriesBlank').onclick=()=>modify(true);
  $('seriesKeep').onclick=()=>{
    replay.pause();
    I.panels.keep(app,entry.d,{...report.spec.tasks[selected],site:report.sites[selected]});
    $('sheet').addEventListener('close',()=>{if (root.open) drawings()},{once:true});
  };
  run.onclick=()=>{
    if (running) {stop();results=[];score();select(selected);message('已停止，本轮结果已清空。')}
    else start();
  };
  $('seriesMake').onclick=()=>{
    replay.pause();C.builder(app,report.spec,entry.d,spec=>customize(spec));
  };
  $('seriesLimit').onclick=()=>{
    replay.pause();
    const {spec}=report;
    I.panels.limits({site:{title:spec.name},d:entry.d,kit:spec.kit},kit=>{
      try {customize({...spec,kit})} catch (err) {message(err.message,true)}
    },'题单');
  };
  $('seriesExport').onclick=()=>download(report.spec.name+'-联试',report.spec);
  $('seriesSave').onclick=()=>{
    const spec=copy(report.spec);
    if (app.sets.some(o=>JSON.stringify(o)===JSON.stringify(spec))) {
      message('相同题单已经保存在此浏览器。');return;
    }
    app.sets.push(spec);
    if (!app.store('sets')) {
      app.sets.pop();message('浏览器没有可用空间。请下载题单备份。',true);return;
    }
    setMenu();message('已存「'+spec.name+'」，在顶部题单里可找到。图纸请另存到图纸柜。');
  };
  $('seriesRemove').onclick=()=>{
    if (!key.startsWith('saved')) return;
    replay.pause();
    if (!confirm('从本地移除「'+report.spec.name+'」？当前题单和图纸仍留在联试中。')) return;
    const index=+key.slice(5),old=app.sets.splice(index,1)[0];
    if (!app.store('sets')) {
      app.sets.splice(index,0,old);message('无法写入本地存档。',true);return;
    }
    for (let i=index;i<=app.sets.length;i++) {
      const next=drafts.get('saved'+(i+1));
      if (next) drafts.set('saved'+i,next);
      else drafts.delete('saved'+i);
    }
    key='draft'+(++draftNumber);drafts.set(key,entry);
    setMenu();message('已从本地存档中移除。');
  };
  $('seriesImport').onclick=()=>$('seriesUpload').click();
  $('seriesUpload').onchange=async()=>{
    const input=$('seriesUpload'),file=input.files[0],token=epoch;
    if (!file) return;
    try {
      if (file.size>192000) throw Error('题单文件最多 48000 字');
      const spec=C.parse(await file.text());
      if (root.open&&token===epoch) customize(spec,true);
    } catch (err) {if (root.open&&token===epoch) message(err.message,true)}
    input.value='';
  };
  I.trials={open};
})();

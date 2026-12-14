// Edit task copies. A saved task embeds the course, never the current solution.
(function () {
  'use strict';
  const I=Workshop,C=I.circuit,Y=I.yard,{button,choice,el,pad}=I.ui;
  function currentTask(app) {
    return app.id==='studio'?C.task({id:'studio',level:0,track:app.site.spec}):{id:app.id,level:app.level};
  }
  function builder(app,spec,d,done) {
    const {body,foot,close}=I.panels.sheet('编题 · 同一张图跑到底','setBuilder');
    let tasks=structuredClone(spec.tasks);
    const name=el('input','saveName');name.maxLength=24;name.id='draftName';
    name.setAttribute('aria-label','题单名');name.value=spec.name;
    body.append(name,el('p','guide','每个场地都用完整的新机器重新开始。选 1 至 '+C.limit+' 题，零件要同时符合所有题目的要求。'));
    const pick=el('select'),level=el('select'),row=el('div','row addChallenge');
    pick.id='taskChoice';pick.setAttribute('aria-label','要加入的场地');
    level.id='taskLevel';level.setAttribute('aria-label','要加入的档位');
    const choices=[];
    function group(title,list) {
      if (!list.length) return;
      const group=el('optgroup');group.label=title;
      for (const task of list) {
        const site=C.siteOf(task);
        const opt=new Option((task.id==='studio'?'':pad(site.number)+' · ')+site.title,choices.length);
        choices.push(task);group.append(opt);
      }
      pick.append(group);
    }
    group('主场当前关卡',[currentTask(app)]);
    const local=[];
    for (const track of app.tracks) {
      try {local.push(C.task({id:'studio',level:0,track}))} catch {}
    }
    group('我的自制关',local);
    group('造关模板',Object.keys(Y.patterns).map(C.template));
    for (const [id,region] of Object.entries(I.regions)) {
      group(region.title,I.levels.filter(s=>s.region===id).map(s=>({id:s.id,level:0})));
    }
    const add=button('加一题',()=>{
      const t=choices[+pick.value];
      tasks.push(...(level.value==='all'?C.all(t.id):[{...t,level:+level.value}]));
      render();
    },'teal','plus');
    add.id='taskAdd';
    const list=el('div','draftTasks'),status=el('p','setMessage');
    const empty=button('清空列表',()=>{tasks=[];render()},'bare');
    empty.id='taskClear';
    const apply=button('使用题单',()=>{
      const next=C.make(name.value,tasks,spec.kit);
      C.inspect(next,d);
      close();done(next);
    },'teal','ok');
    apply.id='taskApply';
    function check() {
      const count=level.value==='all'?3:1;
      add.disabled=tasks.length+count>C.limit;
      empty.disabled=!tasks.length;
      try {
        const next=C.make(name.value,tasks,spec.kit);
        const {kit,reasons}=C.inspect(next,d);
        status.textContent=tasks.length+' / '+C.limit+' 题，共用 '+kit.materials.length+' 种材料、'+kit.allow.length+
          ' 种零件。'+(reasons.length?'当前图纸需要改装。'+reasons.join('，'):'当前图纸可用。');
        status.classList.toggle('alert',!!reasons.length);
        apply.disabled=false;
      } catch (err) {
        status.classList.add('alert');status.textContent=err.message;apply.disabled=true;
      }
    }
    function render() {
      list.replaceChildren();
      for (const [i,t] of tasks.entries()) {
        const s=C.siteOf(t),item=el('div','row'),label=s.title;
        item.append(el('small','',pad(i+1)),el('strong','',label));
        if (t.id==='studio') item.append(el('small','','自制关'));
        else {
          const variant=el('select');variant.setAttribute('aria-label',label+'档位');
          choice(variant,s.variants.map((n,j)=>[j-1,n]),t.level);
          variant.onchange=()=>{t.level=+variant.value;check()};
          item.append(variant);
        }
        const up=button('上移',()=>{[tasks[i],tasks[i-1]]=[tasks[i-1],tasks[i]];render()},'bare');
        up.disabled=!i;
        const remove=button('',()=>{tasks.splice(i,1);render()},'circle','close');
        remove.setAttribute('aria-label','删除第 '+(i+1)+' 题');
        item.append(up,remove);list.append(item);
      }
      check();
    }
    function options() {
      const t=choices[+pick.value],s=C.siteOf(t);
      const variants=t.id==='studio'?[[0,'自制关']]:[...s.variants.map((n,i)=>[i-1,n]),['all','三档一起']];
      choice(level,variants,t.level);level.disabled=t.id==='studio';check();
    }
    pick.onchange=options;level.onchange=check;name.oninput=check;
    row.append(pick,level,add);
    body.append(row,list,status);
    const loosen=button('清除附加限制',()=>{spec={...spec,kit:I.kit()};check()});
    loosen.title='各题原规则仍然有效';
    foot.append(empty,loosen,el('span','filler'),button('取消',close),apply);
    options();render();
  }
  Object.assign(C,{builder,currentTask});
})();

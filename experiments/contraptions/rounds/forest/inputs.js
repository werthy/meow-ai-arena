(function(){
  'use strict';
  const S=Bay.forestLab,$=id=>document.getElementById(id),money=n=>(n/100).toFixed(2);
  const fields={startX:'起点 X',startZ:'起点 Z',heading:'朝向 °',treeX:'标记树 X',treeZ:'标记树 Z',mass:'原木质量',berth:'泊位 Z'};
  const titles={help:'北坡伐运 · 验收规则',editor:'图纸与报价',changes:'调整练习开局',data:'本趟记录'};
  function element(kind,value){
    const e=document.createElement(kind);
    if(value!==undefined)e.textContent=value;
    return e;
  }
  function table(labels,rows){
    const out=element('table');
    for(const [n,row] of [labels,...rows].entries()){
      const tr=element('tr');
      for(const v of row)tr.append(element(n?'td':'th',v));
      out.append(tr);
    }
    return out;
  }
  function save(name,data){
    const a=element('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(data)+'\n'],{type:'application/json'}));
    a.download=name;a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }
  function invoice(bill){
    return table(['零件','用量','单价','金额'],[
      ...bill.lines.map(o=>[o.label,+o.quantity.toFixed(4)+' '+o.unit,money(o.rate),money(o.cents)]),
      ['合计','','',money(bill.cents)+' 币']]);
  }
  function controls({current,pause,change,load}){
    const modal=$('modal'),warn=$('warning'),source=$('json');
    let draft=null,previous=null;
    function open(id){
      pause();warn.hidden=true;
      for(const key of Object.keys(titles))$(key).hidden=id!==key;
      $('title').textContent=titles[id];
      modal.showModal();modal.scrollTop=0;
    }
    function button(id,fn){
      $(id).onclick=async()=>{
        warn.hidden=true;
        try{await fn()}catch(e){warn.textContent=e.message;warn.hidden=false;warn.scrollIntoView({block:'nearest'})}
      };
    }
    button('close',()=>modal.close());
    button('rules',()=>open('help'));
    for(const [key,name] of Object.entries(fields)){
      const [,min,max,step]=S.fields[key],row=element('div');
      const label=element('label',name),range=element('input'),exact=element('input');
      label.htmlFor=key;label.append(element('small',min+' ~ '+max));
      Object.assign(range,{type:'range',min,max,step,id:key+'Slider'});
      range.setAttribute('aria-label',name+' 滑杆');
      Object.assign(exact,{type:'number',min,max,step:'any',id:key});
      range.oninput=()=>{exact.value=range.value};
      exact.oninput=()=>{range.value=exact.value};
      row.append(label,range,exact);$('fields').append(row);
    }
    function fill(c){
      for(const key of Object.keys(fields))$(key+'Slider').value=$(key).value=c[key];
    }
    const changes=()=>S.conditions(Object.fromEntries(Object.keys(fields).map(k=>[k,$(k).valueAsNumber])));
    button('setup',()=>{
      fill(current().scenario);$('apply').textContent=current().design?'应用并试跑':'勘察新开局';
      open('changes');
    });
    button('restore',()=>fill(S.conditions()));
    button('roll',()=>fill(S.sample($('seed').valueAsNumber)));
    button('saveScene',()=>save('scene.json',changes()));
    button('apply',()=>{
      const c=changes();modal.close();change(c);
    });
    button('edit',()=>{
      const r=current();
      if(previous!==r.entry||draft===null){
        previous=r.entry;draft=r.entry?JSON.stringify(r.entry,null,2):'';
      }
      source.value=draft;
      $('limit').value=String(r.ticks/r.fps);
      if(!r.design)$('limit').value='120';
      $('bill').replaceChildren();open('editor');
    });
    source.oninput=()=>{draft=source.value;$('bill').replaceChildren();warn.hidden=true};
    $('file').onchange=async()=>{
      const f=$('file').files[0];if(!f)return;
      try{
        if(f.size>120000)throw Error('投稿超过 120000 字节');
        source.value=await f.text();source.oninput();source.focus();
      }catch(e){warn.textContent=e.message;warn.hidden=false}
      $('file').value='';
    };
    button('check',()=>{
      const {bill}=S.parse(source.value);
      $('bill').replaceChildren(invoice(bill));
      $('bill').scrollIntoView({block:'nearest'});
    });
    button('save',()=>save('entry.json',S.parse(source.value).entry));
    button('accept',()=>{
      const {entry}=S.parse(source.value);
      modal.close();load(entry,+$('limit').value);
    });
    button('detail',()=>{
      const r=current(),p=S.report(r),area=$('data');
      const rows=r.result.marks.map((step,i)=>[S.phases[i+1],(step/r.rate).toFixed(3),step]);
      if(r.result.firstLand)rows.splice(1,0,['原木首次落地',(r.result.firstLand/r.rate).toFixed(3),r.result.firstLand]);
      area.replaceChildren(element('p',r.entry.design.name+' · '+p.price+' 币 · '+p.score.points+' / 5'+(p.partial?' · 截短练习':'')),
        element('p',p.note),table(['事件','秒','物理步'],rows),
        element('p','采伐方式 '+({impact:'撞断',saw:'锯断'}[p.method]??'未采伐')+'　有效载运 '+p.carry+' 米　断开接头 '+p.broken),
        invoice(r.bill));
      const download=element('button','导出成绩与轨迹 JSON');
      download.onclick=()=>save('report.json',{...p,trace:S.trace(r,.1)});
      area.append(download);open('data');
    });
  }
  Bay.forestInputs=controls;
})();

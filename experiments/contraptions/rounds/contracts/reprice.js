(function(){
  'use strict';
  const node=typeof module!=='undefined',P=node?require('../../core/prices.js'):Workshop.prices;
  const J=node?require('./judge.js'):Bay.contracts;
  const names={codex:'Codex',kimi:'Kimi',neon:'Neon',opus:'Opus',dsh:'DeepSeek',
    astra63:'Astra 6.3',astra62:'Astra 6.2',terra61:'Terra'};
  const labels={unload:'卸货',precision:'拆迁',timber:'运木',bell:'敲钟',mill:'风车'};
  const amount=(row,prices)=>row.items.reduce((n,[key,q])=>n+Math.round(q*prices[key]+1e-9),0);
  function assess(rows,limit,prices=P.rates){
    const totals=[0,0,0],cheapest=new Map();
    for(const row of rows){
      const k=[row.round,row.task,row.seat].join('/');
      const value=amount(row,prices);
      if(cheapest.has(k)&&cheapest.get(k).value<=value)continue;
      cheapest.set(k,{...row,value});
    }
    const entries=[...cheapest.values()];
    for(const r of entries)if(r.value<=limit)totals[r.round-1]++;
    return {entries,totals};
  }
  function candidates(groups){
    return groups.map(g=>g.bids.map(a=>({
      round:3,task:g.task,seat:g.seat,id:a.id,number:a.number,name:a.entry.design.name,
      fixed:g.state.best===a.id,...a.score,items:P.quote(a.entry.design).lines.map(l=>[l.key,l.quantity])
    })));
  }
  // Restrict the hypothetical field to drawings the seat actually submitted.
  function choose(group,limit,prices=P.rates){
    let best;
    for(const bid of group){
      const cents=amount(bid,prices);
      if(cents>limit)continue;
      const choice={...bid,cents};
      if(!best||J.compare(choice,best)<0)best=choice;
    }
    return best;
  }
  function panel(inventory,groups,limits,compare){
    const bids=candidates(groups),active=bids.map(group=>group.find(a=>a.fixed));
    const rows=[...active,...inventory.slice().sort((a,b)=>b.round-a.round)];
    const make=(tag,txt,cls)=>{
      const e=document.createElement(tag);
      if(txt!=null)e.textContent=txt;
      if(cls)e.className=cls;
      return e;
    };
    const box=make('div',null,'calculator'),controls=make('div',null,'rates');
    const sliders=[];
    for(const [key,text,max,step] of [['budget','整车预算',26000,100],['thrust','每点推力',100,5],
      ['axle','每对轮子',2400,50],['iron','每立方米铁',3000,50],
      ['slider','每条伸缩轨',3000,50],['beech','每立方米榉木',2000,50]]){
      const label=make('label'),value=make('output'),input=make('input');
      input.type='range';input.min=0;input.max=max;input.step=step;input.value=limits[key];
      input.setAttribute('aria-label',text);
      const read=()=>{limits[key]=Number(input.value);value.textContent=P.money(limits[key])};
      read();input.oninput=()=>{read();refresh()};
      label.append(make('span',text),value,input);
      controls.append(label);sliders.push([input,key==='budget'?J.limit:P.rates[key],read]);
    }
    const reset=make('button','恢复原价','outline'),totals=make('div',null,'totals'),list=make('div',null,'costs');
    reset.onclick=()=>{for(const [input,n,read] of sliders){input.value=n;read()}refresh()};
    const alternatives=make('div',null,'alternatives');
    const titles=['第一轮过关组','第二轮过关组','本轮定稿'];
    function refresh(){
      const {entries,totals:counts}=assess(rows,limits.budget,limits);
      totals.replaceChildren(...titles.map((txt,i)=>{
        const cell=make('div');
        cell.append(make('span',txt),make('b',counts[i]+' / '+entries.filter(r=>r.round===i+1).length));
        return cell;
      }));
      alternatives.replaceChildren(...bids.map((group,i)=>{
        const a=choose(group,limits.budget,limits),ref=active[i];
        const block=make('div'),label=labels[ref.task]+' · '+names[ref.seat];
        block.append(make('b',label));
        if(!a){block.append(make('span','预算内没有图纸'));return block}
        block.append(make('span','第 '+a.number+' 趟　'+a.name),
          make('strong',a.points+' 分 · '+P.money(a.cents)+' 币'));
        if(a.fixed)block.append(make('small','仍选定稿'));
        else{
          const b=make('button','对照定稿');
          b.onclick=()=>compare(ref,a);
          b.setAttribute('aria-label',label+' 第 '+a.number+' 趟对照定稿');
          block.append(b);
        }
        return block;
      }));
      const max=Math.max(1,limits.budget,...entries.map(o=>o.value));
      list.replaceChildren();
      for(const round of [3,2,1]){
        list.append(make('h3',titles[round-1]));
        const data=entries.filter(r=>r.round===round).sort((a,b)=>a.value-b.value);
        for(const row of data){
          const item=make('div',null,'charge'),bar=make('div'),fill=make('i'),line=make('b');
          item.classList.toggle('over',row.value>limits.budget);
          fill.style.width=100*row.value/max+'%';line.style.left=100*limits.budget/max+'%';
          bar.append(fill,line);
          item.append(make('span',labels[row.task]+' · '+names[row.seat]),bar,make('strong',P.money(row.value)),
            make('small',row.value>limits.budget?'超支':'可用'));
          list.append(item);
        }
      }
    }
    box.append(make('p','调价后，前两轮各组取最便宜的过关图。本轮先看四份定稿还能买得起几份。'),
      controls,totals,reset,make('h3','按新价重选'),make('p','每席每题从已跑过的 24 趟中重选，先比分数，再比造价和用时。回放始终显示正式报价。'),
      alternatives,list);refresh();
    return box;
  }
  if(node)module.exports={assess,candidates,choose};
  else Bay.reprice={panel,assess};
})();

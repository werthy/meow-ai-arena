'use strict';
const {replay}=require('./observe.js');
const bench=require('./bench.cjs');

async function inspect(task,bid,site={}){
  const r=await replay(task,bid.entry,site);
  const {markers}=r;
  if(bench.digest(r)!==bid.digest)throw Error('附加观测改变了成绩或事件');
  const events=r.events.filter(e=>!r.result.step||e.step<=r.result.step).map(({step,title})=>({step,title}));
  return [...events,...markers].sort((a,b)=>a.step-b.step);
}
async function unloaded(book){
  const rows=[];
  for(const g of book.groups.filter(g=>g.task==='unload')){
    const best=g.bids.find(a=>a.id===g.state.best);
    for(const a of [...g.bids,...(g.inspection?[{...g.inspection,entry:best.entry}]:[])]){
      const events=await inspect('unload',a,a.id?{}:book.reveal.unload);
      const clear=events.findLast(e=>e.clear)?.clear||0;
      rows.push({seat:g.seat,id:a.id??'test',points:a.score.points,clear,
        strict:clear+Number(a.score.points===4&&clear===3),onVehicle:events.findLast(e=>e.onVehicle)?.onVehicle});
    }
  }
  return rows;
}
module.exports={inspect,unloaded};
if(require.main===module){
  const [task,seat,ref]=process.argv.slice(2);
  const book=require('./ledger.cjs').read();
  if(task==='--unloaded')unloaded(book).then(rows=>console.table(rows));
  else{
    const g=book.groups.find(g=>g.task===task&&g.seat===seat);
    if(!g)throw Error('用法：inspect.cjs unload|precision codex|kimi [稿号]');
    const bid=g.bids.find(a=>a.id===(Number(ref)||g.state.best));
    inspect(task,bid).then(events=>console.table(events));
  }
}

'use strict';
// Replay the same inputs using the literal wording of the original slider instruction.
// Generate the comparison judge in a fresh throwaway copy. Never edit a competition file.
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const assert=require('node:assert/strict');
const K=require('./kit.cjs');
const L=require('./ledger.cjs');
const J=require('./judge.js');
const B=require('./bench.cjs');

function alternate(root){
  const dir=path.join(root,'kit');
  K.install(dir);
  const file=path.join(dir,'contraptions/core/engine.js');
  const source=fs.readFileSync(file,'utf8');
  const seam='axis[k]=Math.sign(b.at[k]-a.at[k]);';
  assert.equal(source.split(seam).length,2);
  fs.writeFileSync(file,source.replace(seam,"if(l.kind==='slider')axis[0]=1;else "+seam));
  return require(path.join(dir,'contraptions/rounds/contracts/judge.js'));
}
function extension(r,link){
  const a=r.shapes.find(o=>o.part?.id===link.a);
  const b=r.shapes.find(o=>o.part?.id===link.b);
  const V=StreetKit.Vector3,Q=StreetKit.Quaternion;
  const local=i=>{
    const point=o=>new V().fromArray(r.frames,i*r.stride+o.id*7);
    const pose=new Q().fromArray(r.frames,i*r.stride+a.id*7+3);
    return point(b).sub(point(a)).applyQuaternion(pose.invert());
  };
  const start=local(0),max=[0,0,0];
  for(let f=0;f<=Math.ceil((r.result.step??8100)/3);f++){
    local(f).sub(start).toArray().forEach((v,i)=>{max[i]=Math.max(max[i],Math.abs(v))});
  }
  return max.map(v=>+v.toFixed(3));
}
async function sliders(book){
  const tmp=fs.mkdtempDisposableSync(path.join(os.tmpdir(),'contracts-comparison-'));
  const rows=[];
  try{
    const translated=alternate(tmp.path);
    for(const g of book.groups)for(const a of g.bids){
      const joint=a.entry.design.links.find(l=>l.kind==='slider');
      if(!joint)continue;
      const r=await J.run(g.task,a.entry);
      assert.equal(B.digest(r),a.digest);
      const other=await translated.run(g.task,a.entry);
      rows.push({task:g.task,seat:g.seat,id:a.id,normal:a.score.points,alongX:other.score.points,
        actual:extension(r,joint),revised:extension(other,joint),step:other.score.step});
    }
  }finally{tmp.remove()}
  return rows;
}
// Separate a two-variable inspection into its two single changes.
async function factors(book){
  L.checkSeal(book.reveal);
  const rows=[];
  for(const g of book.groups){
    const a=g.bids.find(a=>a.id===g.state.best);
    for(const [key,value] of Object.entries(book.reveal[g.task])){
      const r=await J.run(g.task,a.entry,{[key]:value});
      rows.push({task:g.task,seat:g.seat,id:a.id,changed:key,value,
        original:a.score.points,single:r.score.points,step:r.score.step,both:g.inspection.score.points});
    }
  }
  return rows;
}
// Fill in the missing corner of Kimi's early hammer/ballast comparison, retaining the controller.
async function weights(book){
  const g=book.groups.find(g=>g.task==='precision'&&g.seat==='kimi');
  const source=g.bids.find(a=>a.id===5).entry,rows=[];
  for(const keep of [['ram','ballast'],['ram'],['ballast'],[]]){
    const copy=structuredClone(source),d=copy.design;
    d.parts=d.parts.filter(o=>o.id==='body'||keep.includes(o.id));
    d.links=d.links.filter(l=>keep.includes(l.b));
    const same=g.bids.find(a=>{
      const candidate=structuredClone(a.entry);
      candidate.design.name=d.name;
      return JSON.stringify(copy)===JSON.stringify(candidate);
    });
    const r=await J.run(g.task,copy);
    if(same)assert.equal(B.digest(r),same.digest);
    rows.push({id:same?.id??'post-match',hammer:keep.includes('ram'),ballast:keep.includes('ballast'),
      cents:r.score.cents,points:r.score.points,touch:r.result.touch,down:r.result.down,step:r.score.step});
  }
  return rows;
}
module.exports={sliders,extension,factors,weights};
if(require.main===module){
  const run=new Map([['--sliders',sliders],['--factors',factors],['--weights',weights]]).get(process.argv[2]||'--sliders');
  if(!run)throw Error('用法：review.cjs [--sliders | --factors | --weights]');
  run(L.read()).then(rows=>console.table(rows));
}

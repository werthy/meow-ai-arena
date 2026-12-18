'use strict';
// The share file contains poses from the original judge, not a second solver.
// Build on Node 24. Keep the local player independent of accounts and network.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),zlib=require('node:zlib');
const B=require('../bay/entry.js'),C=require('../bay/cloth.js'),S=require('../bay/scout.js'),I=B.I;
const lineup=require('../discoveries/lineup.cjs');
const root=path.resolve(__dirname,'../..');
const output=path.join(root,'奇械大赛·四场试车.html');
const read=name=>fs.readFileSync(path.resolve(root,name),'utf8').replaceAll('\r\n','\n');
const three='../demolition/street3d/';
const cuts={Workshop:{}};
vm.runInNewContext(read('islands/discoveries/cuts.js'),cuts);
const keys=['parcel','roll','dock','bay'];
const steps=[[881,null],[1750,1298],[null,770,null],[4727,4952,null]];
function inputs(){
  const city=[S.entry(S.survey(B.map),'pasture','open',false),C.entry('clothA'),C.entry('clothA','side')];
  return keys.map((key,i)=>{
    if(key==='bay')return city.map((data,j)=>({step:steps[i][j],run:()=>B.attempt(data)}));
    return lineup.find(row=>row.key===key).runs.map(({d,track,options,step},j)=>{
      if(step!==steps[i][j])throw Error('判定基准有变 '+key+j);
      return {step,run:async()=>{
        const r=await I.run(structuredClone(d),'studio',{track,...options});
        const {view,height,region}=I.yard.compile(track);
        return {...r,scene:{view,height,region}};
      }};
    });
  });
}
function compact(r,key,j){
  const cut=cuts.Workshop.cuts[key],v=cut?.versions[j];
  const {design,course,rate,fps,stride,shapes,drives,rigs,poles,markers,wind,water,level,scene,track}=r;
  const {step,ok,entered,touch,longest}=r.result;
  const ticks=ok?Math.min(r.ticks,Math.ceil(step*fps/rate)+(key==='bay'?105:44)):r.ticks;
  const events=r.events.filter(ev=>ev.tick<=ticks);
  const result={step,ok,entered,touch,longest};
  const meters=r.meters.slice(0,ticks+1).map(({sea,lit,airSteps,up,floor,inside})=>
    key==='bay'?{airSteps,up,floor,inside}:{sea,lit});
  const slice=(data,n)=>Array.from(data.subarray(0,(ticks+1)*n));
  const meta={design,course,rate,fps,stride,ticks,shapes,drives,rigs,poles,markers,wind,water,level,
    scene,track,events,result,meters,belts:[],loads:slice(r.loads,design.links.length),
    lengths:slice(r.lengths,design.links.length),signals:slice(r.signals,drives.length)};
  if(cut)Object.assign(meta,{lens:v.lens||cut.lens,yaw:cut.yaw??0.115,angle:cut.angle,orange:cut.marker,
    pace:cut.pace,rush:v.rush,look:cut.look});
  if(r.belts.length||r.poles.length||design.parts.some(p=>I.shapeOf(p)!=='box'))
    throw Error('放映器需适配新零件 '+key);
  if(r.frames.length!==(r.ticks+1)*stride||!(r.frames instanceof Float32Array))throw Error('未知姿态格式');
  return {meta,frames:r.frames.subarray(0,(ticks+1)*stride)};
}
// Across time, many channels (especially static scenery) are constant.
// Group their bytes by component to make gzip useful without rounding poses.
function arrange(frames,stride){
  const src=Buffer.from(frames.buffer,frames.byteOffset,frames.byteLength),out=Buffer.alloc(src.length);
  const n=stride*4;
  let j=0;
  for(let i=0;i<n;i++)for(let k=i;k<src.length;k+=n)out[j++]=src[k];
  return out;
}
async function reel(){
  const groups=inputs(),manifest=[],buffers=[];
  for(const [i,list] of groups.entries()){
    const page=[];
    for(const [j,input] of list.entries()){
      const r=await input.run();
      if(r.result.step!==input.step||r.result.ok!==(input.step!==null))throw Error('原片判定变化 '+keys[i]+j);
      const {meta,frames}=compact(r,keys[i],j);
      page.push(meta);
      buffers.push(arrange(frames,r.stride));
    }
    manifest.push(page);
  }
  const info=Buffer.from(JSON.stringify(manifest)),size=Buffer.alloc(4);
  size.writeUInt32LE(info.length);
  return zlib.gzipSync(Buffer.concat([size,info,...buffers]),{level:9}).toString('base64');
}
function renderer(){
  const lib=read(three+'kit.min.js').split('\nStreetKit.freshPhysics=function(){');
  if(lib.length!==2)throw Error('无法单独提取 Three.js');
  const init='globalThis.Workshop={courtyard:{},stock:{descriptions:'+JSON.stringify(I.stock.descriptions)+
    '},sub:(a,b)=>a.map((n,i)=>n-b[i]),shapeOf:'+String(I.shapeOf)+'};\n'+
    '(()=>{const V=StreetKit.Vector3,rad=Math.PI/180,shapeOf=Workshop.shapeOf;'+
    'Workshop.face='+String(I.face)+';Workshop.nozzle='+String(I.nozzle)+'})();';
  const list=['workshop/models','workshop/sounds','islands/belt-art','islands/vessel',
    'islands/horizon','islands/scenery','islands/view','islands/courtyard/diorama',
    'islands/bay/land','islands/bay/landscape','islands/bay/town','islands/bay/viewer'];
  return [lib[0],init,...list.map(name=>read(name+'.js'))].join('\n');
}
function render(tape){
  const licenses=['../../../LICENSE',three+'THREE-LICENSE',three+'APACHE-2.0'].map(read).join('\n\n');
  const include={style:read('islands/showcase/style.css'),tape,
    renderer:renderer(),player:read('islands/showcase/play.js'),
    licenses:licenses.replaceAll('&','&amp;').replaceAll('<','&lt;')};
  for(const id of ['renderer','player'])include[id]=include[id].replace(/<\/script/gi,'<\\/script');
  const html=read('islands/showcase/page.html').replace(/@@(\w+)@@/g,(_,key)=>include[key]);
  if(/<script\s+src=|<link rel="stylesheet"|@@\w+@@|StreetKit\.freshPhysics|[A-Z]:\\Users\\/i.test(html))
    throw Error('放映页应离线独立运行');
  return html;
}
async function build(check=false){
  const html=render(await reel());
  if(check){
    if(read(output)!==html)throw Error('请重新生成分享页');
  }else fs.writeFileSync(output,html);
  return output;
}
module.exports={output,keys,steps,inputs,compact,arrange,reel,render,build};
if(require.main===module)build(process.argv.includes('--check')).then(console.log).catch(e=>{console.error(e);process.exitCode=1});

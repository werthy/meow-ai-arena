'use strict';
// No edits to the simulator. Test the explanations against contacts from a
// duplicate run, and check the observer has not changed even a replay frame.
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const I=require('../lab.cjs');
const {observe}=require('./observe.cjs');
const {summary}=require('./scan.cjs');
const lineup=require('./lineup.cjs');
const courses=require('./courses.cjs'),fleet=require('./fleet.cjs');
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const overlap=(a,b)=>Math.min(a.last,b.last)-Math.max(a.first,b.first)+1;
function evidence(key,{r,intervals:contacts}){
  const {shapes,frames,stride,result}=r;
  const shape=kind=>shapes.find(o=>o.kind===kind)?.id;
  const end=result.ok?Math.ceil(result.step*r.fps/r.rate):r.ticks;
  const pos=(n,t,i=0)=>frames[t*stride+7*n+i];
  const up=(n,t)=>1-2*(pos(n,t,3)**2+pos(n,t,5)**2);
  const pairs=(a,b)=>contacts.filter(e=>e.a===a&&e.b===b||e.b===a&&e.a===b);
  const parcel=shape('package'),pad=shape('pad'),cart=shape('courier');
  const onBell=contacts.find(e=>e.b===shape('chime')&&e.first===result.step);
  const events=r.events.map(e=>e.title);
  const {star}=summary(r);
  switch(key){
    case 'boxes':{
      // One of the crates touches the deck and chassis simultaneously.
      const crate=shapes.find(o=>o.style==='stack'&&pairs(0,o.id).some(a=>
        pairs(o.id,pad).some(b=>overlap(a,b)>=18)));
      return {story:!!crate&&result.ok&&!!onBell,crate:crate?.id,striker:onBell?.a};
    }
    case 'sail':{
      const pier=pairs(0,shape('raft')).find(c=>c.last===result.step&&c.last-c.first>=r.rate);
      const bell=pairs(0,shape('bar'))[0];
      return {story:!!pier&&bell?.last<pier.first&&!!onBell,hitBar:bell?.first,
        boarded:pier?.first,secondsOnRaft:pier&&+((pier.last-pier.first)/r.rate).toFixed(2)};
    }
    case 'parcel':{
      // Cross from behind to ahead while the beam is resting on the parcel.
      const base=pairs(parcel,pad);
      const support=pairs(0,parcel).find(c=>{
        for(let t=Math.max(1,Math.ceil(c.first/3));t*3<=c.last;t++){
          if(pos(0,t-1)<pos(parcel,t-1)&&pos(0,t)>=pos(parcel,t)&&
            pos(0,t,1)>pos(parcel,t,1)+0.3&&base.some(b=>b.first<=t*3&&b.last>=t*3))return true;
        }
        return false;
      });
      return {story:!!support&&result.ok,under:support&&[support.first,support.last]};
    }
    case 'ride':{
      const rides=events.filter(t=>['星标搭上了邮车','星标重新落回车上'].includes(t)).length;
      const degrees=Math.acos(Math.min(1,Math.max(-1,up(cart,end))))*180/Math.PI;
      return {story:rides>=2&&!result.ok&&degrees>35,rides,cartTilt:Math.round(degrees)};
    }
    case 'tower':{
      const plate=shapes.find(o=>o.part?.id==='升降板').id;
      const leans=contacts.some(c=>c.loose&&shapes[c.b].style==='stack'&&c.last-c.first>r.rate/2);
      return {story:onBell?.a===plate&&onBell.loose&&leans,broken:result.breaks[0],
        distance:+(pos(shape('chime'),end)-pos(0,end)).toFixed(2),striker:onBell?.a};
    }
    case 'roll':{
      const inverted=Array.from({length:end+1},(_,t)=>t).find(t=>up(0,t)<-0.95);
      const rail=shapes.find(o=>o.kind==='bar'&&o.at[0]>shapes[shape('bridge')].at[0]);
      const struck=contacts.some(c=>c.b===rail?.id&&shapes[c.a].own&&c.first>inverted*3);
      return {story:result.ok&&star.back>1&&struck&&up(0,end)>0.9,invertedAt:inverted,
        retreat:star.back,finishUp:+up(0,end).toFixed(2)};
    }
    case 'dock':{
      const board=shapes.find(o=>o.part?.id==='后挡').id;
      const loose=pairs(board,parcel).filter(c=>c.loose);
      const carried=loose.some(c=>pairs(board,pad).some(b=>overlap(c,b)>8));
      const ground=pairs(parcel,pad)[0]?.first;
      return {story:carried&&!!ground&&result.ok,broken:result.breaks[0],ground,
        stillOnBoard:loose.some(c=>c.last===end*3),stillOnBoat:pairs(0,parcel).some(c=>c.last===end*3)};
    }
    case 'choice':{
      const fixed=shape('step'),swing=shape('swing');
      const trapped=contacts.some(c=>c.b===swing&&shapes[c.a].own&&c.last===end*3);
      const wedged=shapes.find(o=>o.style==='stack'&&pairs(o.id,fixed).some(a=>
        pairs(0,o.id).some(b=>overlap(a,b)>=30)));
      const finalX=pos(0,end);
      return {story:result.ok&&!!wedged&&!trapped,wedged:wedged?.id,trapped,finalX:+finalX.toFixed(2)};
    }
    default:throw Error(key);
  }
}
function nearby(key,d,i){
  d=structuredClone(d);
  const scale=1+[-0.05,-0.02,0.02,0.05][i];
  if(key==='dock')d.fans[0].control.duration=[2.50,2.55,2.65,2.70][i];
  else if(key==='sail')d.parts[0].at[1]*=scale;
  else if(key==='ride')for(const arm of d.links)arm.speed*=scale;
  else for(const axle of d.axles)axle.speed*=scale;
  I.validate(d);
  return d;
}
async function verify(){
  assert.equal(hash(courses.ids.map(courses.course)),'54a8296f4b1a3cf71fabad864a5cec56befd837b87c0b93baa8c40bed50c5c3b');
  assert.equal(hash([...fleet.values()]),'6ef60dfee9816f0266840e294d929862b49abe378b09c6a016b01d9576148643');
  for(const {key,runs} of lineup){
    const facts=[];
    for(const {d,track,options,step} of runs){
      const r=await I.run(structuredClone(d),'studio',{track,...options});
      const obs=await observe(d,track,options);
      assert.equal(r.result.step,step,key);
      assert.equal(r.rate,180);assert.equal(r.fps,60);
      for(const prop of ['frames','events','result','meters'])assert.deepEqual(obs.r[prop],r[prop],key+' '+prop);
      facts.push(evidence(key,obs));
    }
    const original=key==='dock'?1:0;
    assert.ok(facts[original].story,key);
    if(key==='dock')assert.ok(facts[0].stillOnBoard&&!facts[0].ground&&facts[2].stillOnBoat);
    else if(key==='choice')assert.ok(facts[1].finalX===13.50&&facts[2].trapped);
    else assert.ok(!facts[1].story,key+' control');
    const {d,track}=runs[original],neighbors=[];
    for(let i=0;i<4;i++){
      const obs=await observe(nearby(key,d,i),track);
      neighbors.push(evidence(key,obs).story?'same':obs.r.result.ok?'pass':'miss');
    }
    console.log(key,JSON.stringify(facts),neighbors.join(' '));
  }
}
if(require.main===module)verify().catch(e=>{console.error(e);process.exitCode=1});
module.exports={verify,evidence,nearby};

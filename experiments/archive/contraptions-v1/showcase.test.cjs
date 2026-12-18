'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),zlib=require('node:zlib');
const show=require('./islands/showcase/build.cjs');
const html=fs.readFileSync(show.output,'utf8').replaceAll('\r\n','\n');
const tape=html.match(/<script id="poses" type="application\/octet-stream">([^<]+)<\/script>/)?.[1];
test('the four-chapter edition travels alone, with the renderer but no solver or local paths',()=>{
  assert.ok(tape);
  assert.ok(Buffer.byteLength(html)<3*1024*1024);
  assert.equal((html.match(/<button data-page=/g)||[]).length,4);
  for(const label of ['连播四场','并排慢放','旧风车','慢看进城','慢看撞击','<template id="licenses">',
    'meow-ai-arena contributors','three.js authors','Apache License'])assert.ok(html.includes(label),label);
  assert.doesNotMatch(html,/<script\s+src|<iframe|<link\s+rel="stylesheet"|StreetKit\.freshPhysics|[A-Z]:\\Users\\|file:\/\/\/|localhost:|localStorage\.|sessionStorage\./i);
  assert.ok(show.render(tape)===html,'配套镜头或页面已变化，请重新生成分享页');
});
test('each film contains original 60 Hz poses through the result, byte for byte',async()=>{
  const raw=zlib.gunzipSync(Buffer.from(tape,'base64'));
  let at=4+raw.readUInt32LE(0);
  const pages=JSON.parse(raw.subarray(4,at).toString());
  assert.deepEqual(pages.map(list=>list.map(r=>r.result.step)),show.steps);
  const sources=show.inputs();
  for(const [i,runs] of pages.entries())for(const [j,data] of runs.entries()){
    const key=show.keys[i],r=await sources[i][j].run(),tag=key+' '+j;
    assert.equal(r.result.step,data.result.step,tag);
    assert.equal(r.result.ok,data.result.ok,tag);
    assert.equal(data.rate,180);assert.equal(data.fps,60);
    if(r.result.ok)assert.ok(data.ticks*3>=r.result.step);
    else assert.equal(data.ticks,r.ticks);
    const {meta,frames}=show.compact(r,key,j);
    assert.ok(JSON.stringify(data)===JSON.stringify(meta),'metadata '+tag);
    const n=4*data.stride,decoded=Buffer.alloc((data.ticks+1)*n);
    for(let c=0;c<n;c++)for(let a=c;a<decoded.length;a+=n)decoded[a]=raw[at++];
    assert.ok(decoded.equals(Buffer.from(frames.buffer,frames.byteOffset,frames.byteLength)),tag);
  }
  assert.equal(at,raw.length);
});

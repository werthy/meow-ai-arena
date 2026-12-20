'use strict';
// Optional acceptance run against an actual, offline WebGL browser.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const {publish}=require('../rounds/forest/kit.cjs');
const truck=require('../rounds/forest/calibration.js');
async function main(){
  const {page:host,dir}=publish();
  const browser=await chromium.launch({headless:true,executablePath:process.env.ISLANDS_BROWSER||undefined,
    args:['--disable-background-networking']});
  try{
    const p=await browser.newPage({viewport:{width:1366,height:800}});
    p.setDefaultTimeout(90000);
    const errors=[];
    p.on('pageerror',err=>errors.push(err.message));
    p.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))errors.push(r.url())});
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    await p.context().setOffline(true);
    const $=s=>p.locator(s),content=id=>$('#'+id).textContent();
    const click=id=>$('#'+id).click();
    async function ready(){
      await $('#cover').waitFor({state:'hidden'});
      assert.ok(await $('#error').isHidden(),await content('error'));
      assert.ok(await $('#edit').isEnabled());
      assert.deepEqual(errors,[]);
    }
    async function seek(time){
      await $('#time').evaluate((e,t)=>{e.value=t;e.dispatchEvent(new Event('input'))},time);
    }
    async function layout(){
      for(const [width,height] of [[1366,800],[1280,720],[1024,768],[820,820],[768,1024],[640,420],[430,940],[390,844],[320,640]]){
        await p.setViewportSize({width,height});
        await p.waitForTimeout(80);
        const bad=await p.evaluate(()=>{
          const issues=[];
          if(document.documentElement.scrollWidth>innerWidth+1)issues.push('page');
          for(const e of document.querySelectorAll('.bar,.transport,.summary,.stage,#steps,#steps button,header,aside')){
            if(e.scrollWidth>e.clientWidth+1)issues.push(e.className||e.id||e.tagName);
          }
          return issues;
        });
        assert.deepEqual(bad,[],width+' overflow '+bad.join(','));
      }
      await p.setViewportSize({width:1366,height:800});
    }
    await p.goto(pathToFileURL(path.join(dir,'try.html')).href);await ready();
    assert.equal(await content('name'),'空场勘察');
    assert.ok(await $('#play').isDisabled());
    await click('focus');await click('focus');assert.equal(await content('place'),'东港驳船');
    await click('reset');assert.equal(await content('place'),'北坡林场');
    assert.equal(await p.evaluate(()=>!!(Bay.calibration||Bay.bench)),false);
    assert.equal(await p.evaluate(()=>new Set([...document.querySelectorAll('[id]')].map(e=>e.id)).size===document.querySelectorAll('[id]').length),true);
    await layout();
    await click('setup');await click('roll');
    assert.equal(await $('#heading').inputValue(),'8');
    await $('#mass').fill('0.61');await click('apply');
    assert.match(await content('warning'),/范围/);
    await $('#mass').fill('0.5');await click('apply');await ready();
    assert.match(await content('settings'),/0.50/);
    assert.match(await content('settings'),/8°/);
    await $('#case').selectOption('normal');await ready();
    await click('edit');
    await $('#json').fill('{"mass":1}');await click('check');
    assert.match(await content('warning'),/投稿/);
    const payload=truck.saw();
    await $('#file').setInputFiles({name:'truck.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(payload))});
    await p.waitForFunction(()=>document.getElementById('json').value.includes('chain'));
    await click('check');assert.match(await content('bill'),/65.38/);
    await $('#limit').selectOption('12');await click('accept');await ready();
    assert.equal(await content('points'),'2 / 5');
    assert.equal(await content('verdict'),'截短练习');
    await seek(4.4);assert.match(await content('cargo'),/锯切/);
    await seek(8.4);assert.equal(await content('cargo'),'车上承载');
    await click('detail');assert.match(await content('data'),/锯断/);
    const event=p.waitForEvent('download');await $('#data button').click();
    const report=JSON.parse(fs.readFileSync(await (await event).path(),'utf8'));
    assert.equal(report.score.points,2);assert.ok(report.partial);
    assert.equal(report.trace.frames.length,121);
    await click('close');await click('focus');assert.equal(await content('focus'),'看原木');await click('reset');
    await click('rules');await click('close');
    console.log('选手包通过离线勘察、调整开局、导入、校验、锯切、轨迹导出和九种窗口检查');
    await p.goto(pathToFileURL(host).href+'#low/heavy/11.1');await ready();
    assert.equal(await content('points'),'2 / 5');
    assert.equal(await content('cargo'),'未承载');
    assert.equal(await content('clock'),'11.10');
    await layout();
    await $('[data-rig="high"]').click();await ready();
    assert.equal(await content('clock'),'11.10');
    assert.equal(await content('points'),'5 / 5');
    assert.equal(await content('cargo'),'车上承载');
    assert.ok(Math.abs(Number(await $('#time').getAttribute('max'))-63.583)<.02);
    await $('#steps button').nth(3).click();
    assert.ok(Number(await content('clock'))>28);
    await p.keyboard.press('Shift+ArrowLeft');
    await click('play');
    await p.waitForFunction(()=>document.getElementById('play').getAttribute('aria-label')==='暂停');
    await p.keyboard.press('Space');
    assert.equal(await $('#play').getAttribute('aria-label'),'播放');
    await seek(60);assert.equal(await content('cargo'),'船上停稳');
    await $('#moments').selectOption({label:'侧锯贴根'});await ready();
    assert.equal(await content('clock'),'3.00');
    assert.match(await content('note'),/66.55/);
    await seek(4.3);assert.match(await content('cue'),/锯切/);
    await seek(100);assert.equal(await content('cue'),'全程验收通过');
    await $('[data-rig="high"]').click();await ready();
    await click('setup');await $('#seed').fill('207');await click('roll');await click('apply');await ready();
    assert.equal(await content('points'),'0 / 5');
    await seek(2);
    await $('[data-rig="aim"]').click();await ready();
    assert.equal(await content('points'),'5 / 5');
    assert.equal(await content('clock'),'2.00');
    assert.match(await content('cost'),/49.41/);
    assert.match(p.url(),/#aim\/custom\/2\.00\//);
    await p.reload();await ready();
    assert.equal(await content('points'),'5 / 5');
    assert.equal(await content('clock'),'2.00');
    assert.deepEqual(errors,[]);
    console.log('主办方回放通过同秒换车、分段跳转、播放、返程、侧锯与九种窗口检查');
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});

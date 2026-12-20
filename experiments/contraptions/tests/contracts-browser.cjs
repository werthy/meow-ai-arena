'use strict';
// Optional offline acceptance run. No accounts, server or model CLI.
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
async function main(){
  const browser=await chromium.launch({headless:true,executablePath:process.env.ISLANDS_BROWSER||undefined,
    args:['--disable-background-networking']});
  try{
    const file=process.argv.slice(2).find(x=>x!=='--all')||path.join(__dirname,'../rounds/contracts/index.html');
    const url=pathToFileURL(path.resolve(file)).href;
    const p=await browser.newPage({viewport:{width:1366,height:800}});
    p.setDefaultTimeout(60000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))errors.push(r.url())});
    p.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())});
    await p.context().setOffline(true);
    const $=s=>p.locator(s);
    const click=id=>$('#'+id).click();
    async function ready(){
      await p.waitForFunction(()=>document.querySelector('#cover').hidden||
        document.querySelector('#cover').textContent.includes('未能'));
      assert.ok(await $('#cover').isHidden(),await $('#cover').textContent());
      assert.ok(await $('#play').isEnabled());
      assert.deepEqual(errors,[]);
    }
    async function seek(t){
      await $('#time').evaluate((e,t)=>{e.value=t;e.dispatchEvent(new Event('input'))},t);
    }
    const time=async()=>Number(await $('#time').inputValue());
    const close=()=>click('close');
    await p.goto(url);await ready();
    const picks=await p.evaluate(()=>Bay.tenderPicks);
    assert.equal(await $('canvas.render').count(),2);
    assert.ok(await p.evaluate(()=>{
      const ids=[...document.querySelectorAll('[id]')].map(x=>x.id);
      return new Set(ids).size===ids.length;
    }));
    for(const [w,h] of [[1470,920],[1280,720],[1024,768],[820,820],[768,1024],[640,420],[430,940],[390,844],[320,640]]){
      await p.setViewportSize({width:w,height:h});
      await p.waitForTimeout(110);
      const bad=await p.evaluate(()=>{
        const issues=[];
        if(document.documentElement.scrollWidth>innerWidth+1)issues.push('document');
        for(const e of document.querySelectorAll('.bar,.transport,.strip,.tools,.nameplate,.screen,.intro,.actions')){
          if(e.scrollWidth>e.clientWidth+1)issues.push(e.className);
        }
        return issues;
      });
      assert.deepEqual(bad,[],w+' overflow '+bad.join(','));
    }
    await click('prices');
    assert.deepEqual(await $('.totals b').allTextContents(),['8 / 15','7 / 17','4 / 4']);
    assert.equal(await $('.alternatives small').count(),4);
    await $('.rates input').first().fill('2500');
    assert.match(await $('.alternatives').textContent(),/预算内没有图纸/);
    assert.match(await $('.alternatives').textContent(),/双轴破阵/);
    assert.ok(await $('#pop').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    await $('.alternatives button').click();await ready();
    assert.match(p.url(),/precision\/codex\.23\/codex\.12$/);
    await click('prices');
    assert.equal(await $('.rates input').first().inputValue(),'2500');
    await $('.rates input').first().fill('0');
    assert.deepEqual(await $('.totals b').allTextContents(),['0 / 15','0 / 17','0 / 4']);
    await $('.calculator > button').click();
    assert.equal(await $('.charge').count(),36);
    await $('#body > .outline').click();assert.ok(await $('#body td').count()>30);
    await close();
    await $('[data-task="unload"]').click();await ready();
    assert.match(await $('#cue').textContent(),/上方/);
    await p.setViewportSize({width:1366,height:800});
    await $('.receipt').first().click();assert.match(await $('#body').textContent(),/剩余/);await close();
    await $('.code').first().click();assert.match(await $('#body pre').textContent(),/design/);await close();
    await click('rules');assert.match(await $('#body').textContent(),/倾斜/);await close();
    await click('result');assert.match(await $('#body').textContent(),/复检/);await close();
    await click('diff');assert.match(await $('#body').textContent(),/驾驶程序/);await close();
    await click('next');assert.ok(await time()>0);
    await click('restart');assert.equal(await time(),0);
    await click('play');await p.waitForFunction(()=>Number(document.getElementById('time').value)>0);
    await click('play');await seek(60);
    await $('body').click({position:{x:5,y:20}});
    await p.keyboard.press('ArrowRight');assert.equal(await time(),61);
    for(const b of await $('#cameras button').all()){
      await b.click();assert.equal(await b.getAttribute('aria-pressed'),'true');
    }
    await click('labels');assert.equal(await $('#labels').getAttribute('aria-pressed'),'false');
    await click('labels');
    if(await $('#full').isVisible()){
      await click('full');
      await p.waitForFunction(()=>document.fullscreenElement?.id==='arena');
      await click('diff');assert.ok(await $('#pop').isVisible());await close();
      await click('full');
      await p.waitForFunction(()=>!document.fullscreenElement);
    }
    await click('ledger');
    await $('#body tbody tr').first().getByText('放入 A').click();await ready();
    await click('ledger');await $('#body .cta').click();await ready();
    assert.match(p.url(),/\.x$/);
    await click('diff');assert.match(await $('#body').textContent(),/驾驶程序相同/);await close();
    let count=0;
    for(const t of ['unload','precision']){
      await $('[data-task="'+t+'"]').click();await ready();
      for(const b of await $('#stages button').all()){
        await b.click();await ready();await seek(8100);
        assert.equal(await $('.finish:visible').count(),2);
        assert.equal(await b.getAttribute('aria-pressed'),'true');
      }
      if(process.argv.includes('--all'))for(const pick of picks.filter(a=>a.task===t)){
        await $('.pick').filter({hasText:pick.title}).first().click();await ready();
        assert.ok(p.url().includes('#'+t+'/'+pick.keys.join('/')));
        assert.ok(await $('#arena').evaluate(e=>e.getBoundingClientRect().top>=-2));
        assert.equal(await $('#times button').count(),pick.cues.length);
        assert.ok((await time())===Math.round(60*(pick.start||0)));
        for(const b of await $('#times button').all()){
          await b.click();assert.equal(await b.getAttribute('aria-pressed'),'true',pick.title);
        }
        count++;
      }
    }
    await p.goto(url+'#precision/kimi.5/kimi.12/1.8');
    await p.waitForFunction(()=>document.querySelector('#time').value==='108');
    await ready();
    assert.match(await $('#cue').textContent(),/配重/);
    assert.deepEqual(await $('.receipt strong').allTextContents(),['35.51','17.71']);
    assert.deepEqual(errors,[]);
    console.log('Offline check OK. 9 layouts, both contracts, inspection, prices, drawing comparison, '+count+' features.');
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});

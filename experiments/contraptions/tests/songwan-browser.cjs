'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function main(){
  const file=process.argv.slice(2).find(x=>x!=='--all')||path.join(__dirname,'../rounds/songwan/index.html');
  const browser=await chromium.launch({headless:true,executablePath:process.env.ISLANDS_BROWSER||undefined,
    args:['--disable-background-networking']});
  try{
    const p=await browser.newPage({viewport:{width:1366,height:768}}),errors=[];
    p.setDefaultTimeout(30000);
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    p.on('request',r=>{if(!/^(file|blob|data):/.test(r.url()))errors.push(r.url())});
    await p.context().setOffline(true);
    const $=s=>p.locator('#'+s);
    const click=s=>$(s).click();
    const go=async(key,seat)=>{
      await p.click('[data-task="'+key+'"]');
      if(seat)await p.click('[data-seat="'+seat+'"]');
      await ready();
    };
    async function ready(){
      await p.waitForFunction(()=>document.querySelector('#cover').hidden||
        document.querySelector('#cover strong')?.textContent!=='正在复算物理轨迹');
      assert.equal(await $('cover').isVisible(),false,await $('cover').textContent());
      assert.equal(await $('play').isDisabled(),false);
    }
    const seek=async tick=>$('time').evaluate((el,v)=>{
      el.value=v;el.dispatchEvent(new Event('input'));
    },tick);
    await p.goto(pathToFileURL(path.resolve(file)).href);
    await ready();
    assert.ok((await $('roster').locator('button').count())>=3);
    assert.ok(!(await $('result').isVisible()));
    for(const [width,height] of [[320,568],[390,844],[690,430],[820,1180],[1024,768],[1366,768],[1440,900]]){
      await p.setViewportSize({width,height});
      await p.waitForTimeout(90);
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),String(width));
      const rect=await $('track').boundingBox();
      assert.ok(rect.width>275&&rect.height>275);
      assert.ok(await p.evaluate(()=>{
        const [a,b]=['#cameras','.hud'].map(s=>document.querySelector(s).getBoundingClientRect());
        return b.right<=a.left;
      }),width+' HUD overlaps camera controls');
    }
    await click('cuts');
    assert.equal(await $('dialog').locator('.cut').count(),6);
    await $('dialog').locator('.cut').nth(1).click();
    await ready();
    assert.match(await $('name').textContent(),/飞艇/);
    const startTime=Number(await $('clock').textContent());
    assert.ok(startTime>=13.8,'clip time '+startTime);
    assert.equal(await $('cargo').getAttribute('aria-pressed'),'true');
    await click('again');await seek(1066);
    await p.setViewportSize({width:320,height:595});await p.waitForTimeout(150);
    assert.ok(await p.evaluate(()=>{
      const [a,b]=['#cameras','.hud'].map(s=>document.querySelector(s).getBoundingClientRect());
      return b.right<=a.left;
    }));
    await p.setViewportSize({width:1366,height:768});
    await click('cargo');
    await click('again');
    await click('rules');
    assert.match(await $('explain').innerText(),/原木/);
    await p.keyboard.press('Escape');
    await click('code');
    const data=JSON.parse(await $('source').innerText());
    assert.equal(data.logs.length,3);
    const [download]=await Promise.all([p.waitForEvent('download'),click('download')]);
    assert.match(download.suggestedFilename(),/^timber-.*\.json$/);
    await p.keyboard.press('Escape');
    await go('timber','opus');
    await click('first');await ready();await click('best');await ready();
    await click('map');
    await p.click('[data-camera="target"]');
    await p.click('[data-camera="high"]');
    await p.click('[data-camera="follow"]');
    await seek(4000);
    assert.match(await $('result').innerText(),/停稳 3 根/);
    await click('again');
    assert.equal(await $('clock').textContent(),'0.00');
    await click('reveal');
    assert.ok((await $('roster').textContent()).includes('3 / 3 根'));
    await click('reveal');
    await click('audio');await click('audio');
    await go('timber','terra61');await click('first');
    assert.match(await $('cover').innerText(),/未能起跑/);
    assert.ok(await $('play').isDisabled());
    await click('best');await ready();
    await go('bell','dsh');
    await seek(1910);
    assert.match(await $('result').innerText(),/31.83 秒/);
    assert.ok(!(await $('cargo').isVisible()));
    await go('bell','astra63');
    await seek(36);assert.ok(!(await $('result').isVisible()));
    await seek(38);assert.match(await $('result').innerText(),/0.62 秒/);
    await click('again');await click('play');await p.waitForTimeout(520);
    await click('play');assert.ok(Number(await $('clock').innerText())>0);
    await click('moment');await p.waitForTimeout(200);
    await go('mill','opus');
    assert.ok(await $('lost').isVisible());
    await seek(1718);assert.doesNotMatch(await $('live').innerText(),/底盘碰到塔身/);
    await seek(1719);assert.match(await $('live').innerText(),/底盘碰到塔身/);
    await click('lost');
    assert.ok(Number(await $('clock').textContent())>=1.9);
    await click('again');
    await go('mill','neon');
    await seek(1252);assert.match(await $('live').innerText(),/车轮碰到塔身/);
    await seek(4000);assert.match(await $('result').innerText(),/20.87 秒首次接触，车轮碰到塔身/);
    await go('mill','astra63');
    await seek(62);assert.equal(await $('live').innerText(),'主梁碰到屋顶');
    await go('mill','terra61');
    await seek(4000);
    assert.match(await $('result').innerText(),/风车倒下/);
    await p.goto(pathToFileURL(path.resolve(file)).href+'#timber/neon/2.4/15.2');
    await ready();
    assert.equal(await $('clock').textContent(),'15.20');
    assert.match(await $('name').textContent(),/飞艇/);
    if(process.argv.includes('--all')){
      const book=require('../rounds/songwan/ledger.cjs').read();
      const {best}=require('../rounds/songwan/trial.cjs');
      let count=0;
      for(const g of book){
        const a=best(g.attempts);
        if(!a)continue;
        const expected='#'+g.task+'/'+g.seat+'/'+a.batch+'.'+a.slot;
        await p.evaluate(h=>{location.hash=h},expected);
        await p.waitForFunction(([key,seat,name])=>
          document.querySelector('[data-task][aria-pressed=true]')?.dataset.task===key&&
          document.querySelector('[data-seat][aria-pressed=true]')?.dataset.seat===seat&&
          document.querySelector('#name')?.textContent===name,[g.task,g.seat,a.entry.design.name]);
        await ready();await seek(4000);
        assert.ok(await $('result').isVisible(),expected);
        if(a.score.step)assert.ok((await $('result').textContent()).includes((a.score.step/180).toFixed(2)),expected);
        count++;
      }
      console.log(count,'representatives played in Chromium');
    }
    assert.deepEqual(errors,[]);
    console.log('7 layouts, 3 challenges, invalid/valid drafts, offline playback, controls and download OK');
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});

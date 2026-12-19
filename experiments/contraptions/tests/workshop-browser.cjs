'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

async function main(){
  const file=process.argv.slice(2).find(x=>x!=='--all')||path.join(__dirname,'../rounds/workshop/index.html');
  const browser=await chromium.launch({headless:true,executablePath:process.env.ISLANDS_BROWSER||undefined,
    args:['--disable-background-networking']});
  try{
    const p=await browser.newPage({viewport:{width:1366,height:780}}),errors=[];
    p.setDefaultTimeout(30000);
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())});
    p.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))errors.push(r.url())});
    await p.context().setOffline(true);
    const $=selector=>p.locator(selector);
    const click=s=>$('#'+s).click();
    const at=async n=>$('#time').evaluate((el,v)=>{
      el.value=v;el.dispatchEvent(new Event('input'));
    },Math.round(60*n));
    const time=async()=>Number(await $('#time').inputValue());
    async function ready(){
      await p.waitForFunction(()=>document.querySelector('#cover').hidden||
        document.querySelector('#cover').textContent.includes('未能'));
      assert.equal(await $('#cover').isVisible(),false,await $('#cover').textContent());
      assert.equal(await $('#play').isDisabled(),false);
      assert.deepEqual(errors,[]);
    }
    const scene=async text=>{
      await click('picks');
      await $('.card').filter({hasText:text}).first().click();
      await ready();
    };
    const url=pathToFileURL(path.resolve(file)).href;
    await p.goto(url);await ready();
    assert.equal(await $('canvas.render').count(),2);
    assert.ok(await p.evaluate(()=>{
      const ids=[...document.querySelectorAll('[id]')].map(el=>el.id);
      return new Set(ids).size===ids.length;
    }),'duplicate ids');
    assert.equal(await $('#time').getAttribute('max'),'2284');
    assert.deepEqual(await $('.seat').evaluateAll(els=>els.map(el=>el.value)),['opus','astra63']);
    assert.ok(await $('#guide').isVisible());
    for(const [width,height] of [[320,568],[390,844],[680,430],[768,1024],[820,1180],[1024,768],[1366,768],[1440,920]]){
      await p.setViewportSize({width,height});
      await p.waitForTimeout(100);
      const dims=await p.evaluate(()=>{
        const bounds=s=>[...document.querySelectorAll(s)].map(el=>el.getBoundingClientRect());
        const [a,b]=bounds('.render');
        const usable=bounds('#play,#time,#next,.trial,.seat,.controls button').every(el=>
          el.width>12&&el.x>=0&&el.right<=innerWidth);
        const [intro,picker]=bounds('#brief,#picks');
        return {fits:document.documentElement.scrollWidth<=innerWidth,usable,
          intro:intro.right<=picker.x||intro.y>=picker.bottom,
          full:a.width>=278&&b.width>=278&&a.height>=180&&b.height>=180,
          apart:a.right<=b.x||a.bottom<=b.y};
      });
      for(const [key,value] of Object.entries(dims))assert.ok(value,width+' '+key);
    }
    const before=await $('.render').first().screenshot();
    await $('.render').first().hover();
    await p.mouse.down();await p.mouse.move(190,280,{steps:3});await p.mouse.up();
    await p.mouse.wheel(0,200);await p.waitForTimeout(170);
    assert.ok(!before.equals(await $('.render').first().screenshot()));
    await $('[data-mode=follow]').click();
    await click('cargo');assert.equal(await $('#cargo').getAttribute('aria-pressed'),'false');
    assert.ok(!(await $('.cargo-data').first().isVisible()));
    await click('cargo');
    assert.equal(await $('.cargo-data:visible span').count(),8);
    await $('.mini').first().click();
    assert.equal(await $('[data-mode=overview]').getAttribute('aria-pressed'),'true');
    assert.ok(!(await $('.mini').first().isVisible()));
    for(const mode of ['target','high','follow'])await $('[data-mode='+mode+']').click();
    await click('next');
    assert.equal(await time(),237);
    await $('#chapters button').last().click();
    assert.equal(await time(),27*60);
    assert.match(await $('#cue').innerText(),/栈桥/);
    assert.match(await $('.finish').last().textContent(),/定格/);
    assert.ok(!(await $('.finish').first().isVisible()));
    await p.keyboard.press('ArrowRight');
    assert.equal(await time(),27*60+1);
    await p.keyboard.press('Shift+ArrowLeft');
    assert.equal(await time(),26*60+1);
    await click('restart');
    await $('#speed').selectOption('2');
    await click('play');
    await p.waitForFunction(()=>Number(document.querySelector('#time').value)>5);
    await click('rules');
    assert.equal(await $('#play').getAttribute('aria-label'),'播放');
    assert.match(await $('#body').innerText(),/不计分/);
    await p.keyboard.press('Escape');
    await $('.log button').first().click();
    assert.equal(JSON.parse(await $('pre').textContent()).design.name,'封箱运木车');
    const [download]=await Promise.all([p.waitForEvent('download'),click('save')]);
    assert.equal(download.suggestedFilename(),'timber-opus-5.json');
    await download.delete();await click('close');
    await $('.trial').last().selectOption('old');await ready();
    assert.match(await $('.log').last().innerText(),/上轮盲造/);
    assert.ok(!(await $('#guide').isVisible()));
    await $('.seat').last().selectOption('terra61');await ready();
    assert.equal(await $('.trial').last().inputValue(),'36');
    await $('.trial').last().selectOption('x12');await ready();
    await at(41);
    assert.match(await $('.finish').last().textContent(),/40\.32/);
    await scene('起步偏两度');
    assert.equal(await $('#speed').inputValue(),'0.1');
    assert.equal(await $('.trial').last().inputValue(),'1+2');
    await at(1);
    assert.match(await $('.finish').first().innerText(),/0\.62/);
    assert.ok(!(await $('.finish').last().isVisible()));
    assert.match(await $('#cue').innerText(),/1\.82/);
    await $('[data-task=mill]').click();
    await ready();await at(9.5);
    assert.match(await $('.hud').last().innerText(),/机房高/);
    assert.match(await $('.hud').first().innerText(),/距塔/);
    await p.goto(url+'#mill/kimi.12/kimi.36/39.85');
    await p.waitForFunction(()=>document.querySelector('.trial')?.value==='12');
    await ready();
    assert.equal(await time(),2391);
    assert.match(await $('#cue').innerText(),/7172/);
    assert.match(await $('.finish').last().innerText(),/39\.84/);
    await click('compare');
    assert.match(await $('.patch').innerText(),/vmax/);
    assert.equal(await $('.diff tr').count(),3);
    await click('close');
    await scene('慢一点');
    await click('compare');
    assert.equal(await $('.diff tr').count(),2);
    assert.match(await $('.diff').innerText(),/转速/);
    assert.match(await $('#body').innerText(),/驾驶脚本相同/);
    await click('close');
    await scene('二十五次');
    await at(14.5);assert.match(await $('.finish').last().innerText(),/14\.42/);
    await click('board');
    assert.equal(await $('#body table').count(),3);
    const board=$('#body table').first().locator('button');
    const stress=$('#body table').last().locator('button');
    const count=await board.count();
    assert.equal(count,await p.evaluate(()=>WorkshopRound.length));
    await board.first().click();await ready();
    assert.equal(await $('.trial').first().inputValue(),'old');
    await click('board');
    await $('#factor').selectOption('1.5');
    await stress.nth(1).click();await ready();
    assert.equal(await $('.trial').first().inputValue(),'1-1.5');
    assert.equal(await $('.trial').last().inputValue(),'1+1.5');
    assert.match(await $('#brief').innerText(),/不计分/);
    if(process.argv.includes('--all')){
      for(let i=1;i<count;i++){
        await click('board');await board.nth(i).click();await ready();
        await at(45);
        for(const end of await $('.finish').all())assert.ok(await end.isVisible());
      }
      for(let i=0;i<await p.evaluate(()=>Bay.scenes.length);i++){
        await click('picks');await $('.card').nth(i).click();await ready();
        const chapter=$('#chapters button').last();
        await chapter.click();
        assert.equal(await chapter.getAttribute('aria-pressed'),'true');
        assert.ok((await $('#cue').innerText()).length>8);
      }
    }
    assert.deepEqual(errors,[]);
    console.log(path.basename(file),'offline OK, 8 viewports, two cameras, timeline, highlights, replays, drawing, offset, extra,',
      count,'board entries'+(process.argv.includes('--all')?' and all featured pairings':''));
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});

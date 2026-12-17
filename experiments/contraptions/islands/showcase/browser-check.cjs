'use strict';
// Optional Playwright smoke check. An isolated offline browser, no user profile.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const {output}=require('./build.cjs');
async function main(){
  const dir=path.resolve(__dirname,'../../.local');
  fs.mkdirSync(dir,{recursive:true});
  const dst=path.join(fs.mkdtempSync(path.join(dir,'showcase-test-')),'a file with spaces.html');
  fs.copyFileSync(output,dst);
  const url=pathToFileURL(dst).href;
  const browser=await chromium.launch({headless:true,executablePath:process.env.ISLANDS_BROWSER||undefined,
    args:['--disable-background-networking']});
  try{
    const p=await browser.newPage({viewport:{width:1366,height:768}}),errors=[];
    p.setDefaultTimeout(18000);
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',req=>{
      if(req.url()!==url&&!/^(blob|data):/.test(req.url()))errors.push(req.url());
    });
    await p.context().setOffline(true);
    const $=s=>p.locator('#'+s),click=s=>$(s).click();
    const chapter=i=>p.locator('[data-page="'+i+'"]').click();
    const variant=j=>p.locator('#variants button').nth(j).click();
    const jump=t=>$('seek').evaluate((s,t)=>{
      s.value=String(Math.round(t*60));s.dispatchEvent(new Event('input'));
    },t);
    const label=async(id,re)=>assert.match(await $(id).textContent(),re);
    const end=async re=>{await jump(99);await label('verdict',re)};
    async function layout(width,height){
      await p.setViewportSize({width,height});
      await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
      const spans=await p.evaluate(()=>({
        doc:document.documentElement.scrollWidth<=innerWidth,
        deck:document.getElementById('deck').scrollWidth<=document.getElementById('screen').clientWidth,
        play:document.getElementById('deck').getBoundingClientRect().bottom<=innerHeight+1,
        stage:document.getElementById('stage').clientHeight>=145
      }));
      for(const [key,value] of Object.entries(spans))assert.ok(value,key+' '+width+'x'+height);
    }
    await p.goto(url);
    await p.waitForFunction(()=>document.querySelector('#loader').hidden||/无法/.test(document.querySelector('#loader').textContent));
    assert.equal(await $('loader').isVisible(),false,JSON.stringify(errors));
    await click('help');assert.ok(await $('about').isVisible());await click('close');
    await click('series');
    await p.waitForFunction(()=>Number(document.getElementById('seek').value)>2);
    await p.keyboard.press('Space');
    await label('play',/继续/);assert.equal(await $('series').getAttribute('aria-pressed'),'true');
    await p.keyboard.press('ArrowLeft');assert.equal(await $('series').getAttribute('aria-pressed'),'false');
    assert.equal(await p.locator('#play use').getAttribute('href'),'#i-play');
    await end(/4\.89/);await variant(1);await end(/未达成/);
    await chapter(1);await jump(5.8);await click('slow');assert.ok(await $('speed').isDisabled());
    await end(/9\.72/);await variant(1);await end(/7\.21/);
    await chapter(2);await end(/未达成/);await click('slow');await jump(3.27);
    assert.ok(await $('side').isVisible());await label('other',/2\.60/);
    for(const size of [[320,568],[390,844],[660,375],[812,375],[1280,720],[1366,768],[1440,900]])await layout(...size);
    const other=await $('side').boundingBox();
    await p.mouse.move(other.x+40,other.y+40);await p.mouse.down();
    await p.mouse.move(other.x+120,other.y+70);await p.mouse.up();
    assert.ok(await $('home').isVisible());await click('home');await end(/同步/);
    await click('slow');assert.equal(await $('side').isVisible(),false);
    await variant(1);await end(/4\.28/);await variant(2);await end(/未达成/);
    await click('slow');await jump(4.3);await label('caption',/加固/);
    await chapter(3);await jump(12);assert.ok(await $('pin').isVisible());
    await end(/26\.26/);await click('next');await jump(6.1);await label('readout',/离地/);
    await click('view');await label('readout',/虚线/);await click('home');
    await jump(12);await label('readout',/侧翻/);await jump(20.65);await label('readout',/碰到/);
    await click('full');await p.waitForFunction(()=>document.fullscreenElement||document.querySelector('.large'));
    await click('full');await p.waitForFunction(()=>!document.fullscreenElement&&!document.querySelector('.large'));
    await end(/27\.51/);await click('flight');assert.ok(await $('speed').isDisabled());
    await variant(2);await end(/未达成/);await layout(390,844);
    await variant(1);await jump(20.62);await layout(1280,720);
    if(process.argv.includes('--live')){
      await click('series');
      const wanted=['蜡面托车','橡胶小斗','2.70','2.60','山羊号','帆布甲'];
      for(const text of wanted)await p.waitForFunction(text=>document.querySelector('#label').textContent.includes(text),text,{timeout:60000});
      await p.waitForFunction(()=>document.querySelector('#series').getAttribute('aria-pressed')==='false',null,{timeout:75000});
      await label('verdict',/27\.51/);
    }
    assert.deepEqual(errors,[]);
    console.log('单文件离线复制、10 趟判定、慢放和双画面、连播、键盘、全屏、7 种尺寸均通过');
  }finally{
    await browser.close();
    fs.unlinkSync(dst);fs.rmdirSync(path.dirname(dst));
  }
}
main().catch(e=>{console.error(e);process.exitCode=1});

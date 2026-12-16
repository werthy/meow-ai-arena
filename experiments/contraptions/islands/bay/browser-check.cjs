// Optional, like ../browser-check.cjs. A new offline browser, never a signed-in profile.
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
async function main(){
  const src=process.argv[2]||path.join(__dirname,'index.html');
  const browser=await chromium.launch({headless:true,executablePath:process.env.ISLANDS_BROWSER||undefined,
    args:['--disable-background-networking']});
  try{
    const p=await browser.newPage({viewport:{width:1366,height:768}}),errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))errors.push(r.url())});
    p.setDefaultTimeout(16000);
    await p.context().setOffline(true);
    const $=s=>p.locator('#'+s),click=s=>$(s).click();
    async function ready(){
      await p.waitForFunction(()=>!document.querySelector('#go').disabled||!document.querySelector('#error').hidden);
      assert.equal(await $('error').isVisible(),false,await $('error').textContent());
    }
    async function check(t,s){
      await ready();
      await $('seek').evaluate((slider,t)=>{
        slider.value=Math.round(t*60);slider.dispatchEvent(new Event('input'));
      },t);
      const label=await $('state').textContent();
      assert.ok(label.includes(s),label+' at '+t);
    }
    await p.goto(pathToFileURL(path.resolve(src)).href);await ready();
    for(const [width,height] of [[320,568],[390,844],[812,375],[1280,720],[1440,900]]){
      await p.setViewportSize({width,height});
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    await click('follow');await check(13.2,'倒车');await check(34,'33.10');
    await click('swap');await check(14,'停住');await check(45,'未达成');
    await click('east');await check(7,'6.16');
    await click('south');await check(32,'29.80');
    await click('swap');await check(31,'28.31');
    await click('swap');await check(45,'未达成');
    await click('code');
    assert.ok(await $('tapeWarning').isVisible());
    await $('source').fill('x = 7');await click('try');
    assert.ok(await $('problem').isVisible());
    await p.keyboard.press('Escape');
    await click('north');await ready();await click('edit');
    await click('clear');
    const bounds=await $('world').boundingBox();
    await p.mouse.click(bounds.x+bounds.width*0.43,bounds.y+bounds.height*0.64);
    assert.match(await $('count').innerText(),/^1 /);
    await click('undo');assert.match(await $('count').innerText(),/^0 /);
    await click('undo');assert.match(await $('count').innerText(),/^14 /);
    await click('apply');await check(34,'33.10');
    assert.deepEqual(errors,[]);
    console.log('松湾城 · 离线回放、方案对照、脚本校验、改路与五种窗口尺寸通过');
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});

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
    assert.match(await $('bill').innerText(),/待校验/);
    await p.keyboard.press('Escape');
    await click('north');await ready();await click('edit');
    await click('clear');
    const bounds=await $('world').boundingBox();
    await p.mouse.click(bounds.x+bounds.width*0.43,bounds.y+bounds.height*0.64);
    assert.match(await $('count').innerText(),/^1 /);
    await click('undo');assert.match(await $('count').innerText(),/^0 /);
    await click('undo');assert.match(await $('count').innerText(),/^14 /);
    await click('apply');await check(34,'33.10');
    await click('scout');
    await p.waitForFunction(()=>!document.getElementById('strategies').hidden&&!document.getElementById('open').disabled);
    await check(29,'26.26');
    await click('gentle');await check(29,'27.53');
    await click('short');await check(45,'未达成');
    await click('open');await $('pace').selectOption('2');await click('ref');
    await check(6.6,'离地');await check(7.13,'7.67');
    assert.equal(await $('pace').inputValue(),'0.25');
    assert.ok(await $('pace').isDisabled());
    await click('high');
    assert.equal(await $('pace').inputValue(),'2');
    assert.ok(await $('pace').isEnabled());
    await click('overview');await check(45,'26.26');
    assert.match(await $('ranks').innerText(),/26.26[\s\S]*27.53[\s\S]*未达成/);
    await click('scout');
    await p.waitForFunction(()=>!document.getElementById('examples').hidden&&!document.getElementById('north').disabled);
    await check(14,'倒车');
    await click('clothLink');
    await p.waitForFunction(()=>!document.getElementById('cloths').hidden&&!document.getElementById('clothA').disabled);
    await click('follow');await check(6,'离地');assert.match(await $('distance').innerText(),/距地/);
    await check(12,'侧翻');await check(28,'27.51');
    await click('ref');await ready();
    assert.equal(await $('ref').innerText(),'恢复转轮');
    await check(45,'未达成');
    await click('swap');await ready();
    assert.equal(await $('swap').innerText(),'恢复调速');
    await check(45,'未达成');
    await click('swap');await check(28,'27.51');
    await click('around');await check(27,'26.26');
    await click('code');assert.match(await $('bill').innerText(),/115.*34.*149/);
    await p.keyboard.press('Escape');
    await click('clothB');await check(9,'倒扣');await check(12,'已进城');await check(18,'17.41');
    await click('code');
    const drawing=JSON.parse(await $('design').inputValue());
    assert.match(await $('bill').innerText(),/52.*0.*52/);
    assert.equal(drawing.parts[0].rig,'sail');assert.deepEqual(drawing.fans,[]);
    await $('source').fill((await $('source').inputValue())+'\nif (up < 0.25) {left = 0; right = 0}');
    assert.match(await $('bill').innerText(),/59.*0.*59/);
    await click('try');await check(45,'未达成');
    assert.equal(await $('machine').innerText(),'帆布车');
    assert.deepEqual(errors,[]);
    console.log('松湾城 · 离线回放、方案对照、修改脚本与路线、程序寻路、离地慢放、帆布车与五种窗口尺寸通过');
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});

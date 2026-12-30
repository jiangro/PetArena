/** 逐招加载图鉴中所有图标，播放完整时序。使用无界面浏览器，仅记录本地资源。 */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),url=require('node:url'),path=require('node:path');
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  try{
    const p=await browser.newPage({viewport:{width:900,height:680}}),errors=[];
    p.on('pageerror',e=>errors.push(String(e)));
    p.on('requestfailed',r=>errors.push(r.url()));
    p.setDefaultTimeout(4500);
    await require('./local-review.cjs')(p);
    await p.click('[data-filter=atlas]');
    const skills=await p.locator('[data-id]').evaluateAll(nodes=>nodes.map(e=>e.dataset.id));
    assert.equal(skills.length,64);
    for(const id of skills){
      await p.evaluate(id=>{
        document.querySelector('[data-id="'+id+'"]').click();
        document.querySelector('#play').click();
      },id);
      // 每次等待画布实际绘出粒子，确保无空白、无缺图、无跨系预览报错。
      await p.waitForFunction(()=> {
        const c=document.querySelector('dialog canvas');
        if(!c||!c.width||![...document.querySelectorAll('dialog img')].every(i=>i.complete&&i.naturalWidth))return false;
        const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
        for(let i=3;i<pixels.length;i+=68)if(pixels[i])return true;
        return false;
      });
      // 等待终焉技能及领域技能的残光消散。
      await p.waitForTimeout(2400);
      await p.evaluate(()=>document.querySelector('#close').click());
      await p.waitForTimeout(40);
    }
    assert.deepEqual(errors,[]);
    console.log('通过 64 个图标与特效播放检查');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

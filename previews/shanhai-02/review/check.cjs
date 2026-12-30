/** 本地图鉴验收，仅使用审核稿与原图，离线导出带等级标记的单张审核卡。 */
const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const path = require('node:path'), fs = require('node:fs');
const assert = require('node:assert/strict');
const files = ['kuiniu','jiuweihu','bifang'];
const names = ['夔牛','九尾狐','毕方'];
const keys = ['lv1','lv5','lv10f','lv10d','lv15','lv20','lv30','lv40','lv50'];
const cards = path.join(__dirname,'cards');
fs.mkdirSync(cards,{recursive:true});

/** 核对图源、双分支全部等级和形态选择，避免图表与主图错位。 */
async function check(page,i) {
  const id = files[i];
  await page.click('[data-pet="'+i+'"]');
  await page.click('[data-tab="0"]');
  assert.equal(await page.locator('#title').innerText(),names[i]);
  assert.equal(await page.locator('[data-stage]').count(),9);
  await page.evaluate(async()=>Promise.all(Array.from(document.images,im=>im.decode())));
  // 仅修改测试浏览器内的样式，并将九个真实卡片独立截取到项目预览目录。
  const style=await page.addStyleTag({content:'.card:after{content:"'+names[i]+'  /  山海异兽 · 第二卷";display:block;color:var(--accent);font-size:12px;margin-top:9px;letter-spacing:2px}.card .art{width:94%}.card{border:1px solid var(--line)!important;box-shadow:none!important;color:var(--ink)!important}'});
  await page.locator('#panel .grid').screenshot({path:path.join(__dirname,id+'-grid.png')});
  for (const [j,key] of keys.entries()) {
    const target=page.locator('[data-stage="'+j+'"]');
    await target.screenshot({path:path.join(cards,id+'-'+key+'.png')});
  }
  await style.evaluate(el=>el.remove());
  await page.locator('[data-stage="3"]').click();
  assert.equal(await page.locator('#branch').inputValue(),'armor');
  assert.equal(await page.locator('#level').inputValue(),'10');
  await page.locator('[data-stage="2"]').click();
  assert.equal(await page.locator('#branch').inputValue(),'flame');
  // 逐级对比主图和技能栏，确保10级双图及15级合流。
  await page.evaluate(()=>{
    for(const branch of ['armor','flame']) {
      $('branch').value=branch;
      for(let level=1;level<=50;level++){
        $('level').value=level;
        render();
        const stage = level<5?0:level<10?1:level<15?(branch==='armor'?3:2):level<20?4:level<30?5:level<40?6:level<50?7:8;
        if(+document.querySelector('.card.current').dataset.stage!==stage||document.querySelector('.card.current .art').style.cssText!==$('heroArt').firstChild.style.cssText||$('heroArt').querySelector('img').src!==document.querySelector('.card.current img').src)throw Error('等级绘图错误');
        if($('equipment').children.length!==current().equipped.length||$('equipment').innerText.includes('undefined'))throw Error('技能映射错误');
      }
    }
  });
  await page.check('#mini');
  await page.check('#mirror');
  assert.equal((await page.locator('#heroArt').boundingBox()).width,96);
  await page.uncheck('#mini');await page.uncheck('#mirror');
  for(const [tab,selector,n] of [[1,'[data-action]',12],[2,'#panel [data-skill]',10],[3,'[data-level]',50]]){
    await page.click('[data-tab="'+tab+'"]');
    assert.equal(await page.locator(selector).count(),n);
    await page.evaluate(async()=>Promise.all(Array.from(document.images,im=>im.decode())));
    if(tab<3){
      await page.locator(selector).first().click();
      assert.ok(await page.locator('#zoom').isVisible());
      await page.click('#close');
    }
  }
  console.log(id,'PASS 9 形态 / 100 等级分支 / 12 姿态 / 10 技能');
}

/** 核对桌面和窄屏显示，禁止在线请求和弹出真实窗口。 */
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
   const page=await browser.newPage({viewport:{width:1200,height:800}});
   page.setDefaultTimeout(4000);
   const errors=[];
   page.on('pageerror',e=>errors.push(String(e)));
   page.on('requestfailed',r=>errors.push(r.url()));
   await page.route(/^https?:/,r=>r.abort());
   await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
   await page.screenshot({path:path.join(__dirname,'desktop.png')});
   for(let i=0;i<3;i++)await check(page,i);
   await page.setViewportSize({width:390,height:844});
   for(let i=0;i<4;i++){
     await page.click('[data-tab="'+i+'"]');
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   }
   assert.deepEqual(errors,[]);
   console.log('PASS 手机宽度及全部资源');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});

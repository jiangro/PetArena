/** 以项目现有 Playwright 环境检验独立 HTML 的正常和最小布局。仅使用临时浏览器上下文。 */
const {chromium}=require('playwright');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const out=path.join(__dirname,'output/playwright');
fs.mkdirSync(out,{recursive:true});
async function review(){
  const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--disable-gpu']});
  try{
    const page=await browser.newPage({viewport:{width:1100,height:760},deviceScaleFactor:1});
    const errors=[];
    page.setDefaultTimeout(3500);
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,120));});
    await page.goto(pathToFileURL(path.resolve(__dirname,'index.html')).href);
    // 直接检查每次实际切页的可见按钮和图片，不改动演示数据。
    const click=async val=>page.locator('[data-a="'+val+'"]:visible').first().click();
    const shot=async name=>{
      await page.evaluate(()=>Promise.all([...document.images].map(img=>img.decode())));
      await page.mouse.move(1,1);
      await page.waitForTimeout(180);
      const bad=await page.locator('#game').evaluate(root=>[...root.querySelectorAll('article,.page,.split,aside,.commands,.field,button:not(.modes button),.profile,nav,.lower,.friends,.missions>section')].filter(el=>el.clientWidth>0&&(el.scrollWidth>el.clientWidth+2||el.scrollHeight>el.clientHeight+2)&&!['auto','scroll'].includes(getComputedStyle(el).overflowY)).map(el=>[el.className||el.tagName,el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]));
      if(bad.length)console.log(name,JSON.stringify(bad));
      // 冻结秒表时请求动画帧也会暂停，按当前游戏窗口边界直接截图。
      const clip=await page.locator('#game').boundingBox();
      await page.screenshot({clip,path:path.join(out,name+'.png')});
    };
    // 检查山水图层是否因浏览器属性长度限制回退成纯色。
    assert.ok(await page.evaluate(()=>getComputedStyle(document.querySelector('.painting')).backgroundImage.includes('data:image')));
    await shot('home');
    await page.screenshot({path:path.join(out,'desktop.png')});
    for(const key of ['bag','look','journey','arena','feed','idle','pact','settings']){
      await click('page:'+key);await shot(key);
      if(key==='bag'){
        await page.fill('.search input','苹果');await click('item:4');
        assert.equal(await page.locator('.inventory button:visible').count(),1);
        await page.fill('.search input','');
        await click('group:0');
      }
      if(key==='look'){await click('look:2');await shot('armor');}
    }
    await click('page:pet');await click('loadout');await shot('loadout');await click('dismiss');
    // 通过可控时钟核对临界秒数，缩放、查看战报和出招都不重置本轮截止时间。
    await page.clock.install({time:new Date('2026-12-29T00:00:00Z')});
    await page.clock.pauseAt(new Date('2026-12-29T00:00:02Z'));
    const seconds=()=>page.textContent('.turnClock b');
    await click('fight');assert.equal(await seconds(),'60');
    await page.clock.fastForward(23000);
    assert.equal(await seconds(),'37');await shot('fight');
    await click('log');await page.clock.fastForward(1000);await click('dismiss');
    assert.equal(await seconds(),'36');
    await click('rush');assert.equal(await seconds(),'10');
    await page.clock.fastForward(3000);await shot('urgent');
    await click('mini');assert.equal(await seconds(),'7');await shot('mini-fight');
    await click('default');await click('skill:2');await shot('move');
    assert.match(await page.textContent('#turnHint'),/等待对方/);
    assert.equal(await page.locator('.skills button:disabled').count(),4);
    await page.clock.fastForward(7000);assert.match(await page.textContent('#turnHint'),/我方获胜/);
    // 对手先出招、双方同时超时、真正进入下一轮三个分支独立验证。
    await click('fight');await click('rival');await page.clock.fastForward(60000);
    assert.match(await page.textContent('#turnHint'),/我方超时/);
    await click('fight');await page.clock.fastForward(60000);
    assert.match(await page.textContent('#turnHint'),/流局/);
    await click('fight');await click('skill:1');await click('rival');
    assert.match(await page.textContent('#turnHint'),/结算/);
    await page.clock.fastForward(1500);
    assert.equal(await seconds(),'60');
    assert.match(await page.textContent('.headlabel'),/第 4 回合/);
    await click('back');await click('play:1');await click('practice:7');
    await page.clock.fastForward(65000);
    assert.equal(await page.locator('.turnClock').count(),0);
    assert.equal(await page.locator('.skills button:enabled').count(),4);
    await page.clock.resume();
    await click('mini');await click('back');await shot('mini-arena');
    for(const key of ['bag','feed','idle','look','pact','settings','journey','pet']){
      await click('menu');await click('page:'+key);await shot('mini-'+key);
    }
    await click('default');await click('page:look');await click('look:1');await click('wear');
    assert.ok((await page.textContent('.stageinfo')).includes('异色'));
    await click('page:bag');await click('group:1');await click('item:5');await click('use');await click('eat');
    assert.match(await page.textContent('.pagehead'),/80/);
    assert.deepEqual(errors,[]);
    // 将真实窗口截图用网页并排呈现，方便不打开交互稿时检查各页的一致性。
    const sheet=await browser.newPage({viewport:{width:1850,height:1490}});
    const cards=[['home','宠物总览'],['bag','物品背包'],['arena','对战大厅'],['fight','回合对战']];
    const panels=cards.map(([file,label],i)=>'<section><h2><em>0'+(i+1)+'</em>'+label+'</h2><img src="data:image/png;base64,'+fs.readFileSync(path.join(out,file+'.png')).toString('base64')+'"></section>').join('');
    await sheet.setContent('<style>body{margin:0;background:linear-gradient(145deg,#fbf9f1,#dbe9e4);color:#163c3d;font:24px Microsoft YaHei}header{background:#123538;color:#fbebc5;padding:22px 40px;letter-spacing:3px}span{float:right;color:#c2d7ce;font-size:20px}main{display:grid;grid-template-columns:840px 900px;gap:4px 30px;margin:0 40px}h2{font:700 27px KaiTi;margin:21px 0 13px}em{font:italic 24px Georgia;color:#a67432;margin-right:16px}img{border-radius:15px;box-shadow:0 7px 22px #0e353827}</style><header><span>桌宠擂台　 /　界面审核稿</span>青岚</header><main>'+panels+'</main>');
    await sheet.evaluate(()=>Promise.all([...document.images].map(img=>img.decode())));
    await sheet.screenshot({path:path.join(out,'overview.png')});
    console.log('面板、对战、最小布局与模拟穿戴、喂食验证完成');
  }finally{await browser.close();}
}
review().catch(err=>{console.error(err.message.slice(0,460));process.exitCode=1;});

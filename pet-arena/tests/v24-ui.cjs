/** 本地无头验收。所有资源拦截到 dist，使用内存身份和主进程纯规则，不访问用户档案或真实网络。 */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const rules = require('../electron/authority.cjs');
const dir = path.resolve(__dirname,'../dist');
const shot = name=>path.resolve(__dirname,'../.tmp/v25-'+name+'.png');

/** 用实际发行窗口大小走完新大厅和单机回合，不打开系统窗口。 */
async function checkLobby(page, save) {
  const capture = async name => {
    await page.evaluate(async()=>Promise.all([...document.images].filter(i=>i.src&&i.getClientRects().length).map(i=>i.decode())));
    await page.screenshot({path:shot('ui-'+name)});
    assert.equal(await page.evaluate(()=>[...document.querySelectorAll('.tabpane:not([hidden]),#battleLayer:not([hidden])')]
      .some(e=>e.scrollWidth>e.clientWidth+1)),false,name+' 横向溢出');
  };
  await page.setViewportSize({width:840,height:620});
  await page.evaluate(()=>document.querySelector('[data-act=stats]').click());
  for(const name of ['stats','feed','idle','avatar','settings','arena']){
    await page.click('[data-tab='+name+']');
    await capture(name);
    // 真实点击一份新品，验证图集、数量、掉落说明、用尽禁用与饱食度联动。
    if (name === 'feed') {
      assert.equal(await page.locator('.food-art').count(),12);
      assert.ok(await page.locator('.crest').evaluate(img=>img.naturalWidth===256));
      const fish = page.locator('[data-food="fish"]');
      assert.match(await fish.getAttribute('title'),/攻击 \+1.*速度 \+1.*7%/);
      await fish.click();
      await page.waitForSelector('[data-food="fish"]:disabled');
      assert.equal(await fish.locator('.fcount').textContent(),'×0');
      assert.match(await page.textContent('#tab-feed h3'),/55\/100/);
    }
  }
  await page.click('[data-play=ai]');
  await page.click('[data-rule=fair]');
  await page.click('[data-rival="9"]');
  await page.click('[data-ai=expert]');
  assert.equal(await page.locator('[data-rival]').count(),12);
  await capture('fair');
  await page.click('[data-fslot="0"]');
  await capture('fair-moves');
  await page.click('[data-fmove=guard]');
  await page.click('#beginPractice');
  await page.setViewportSize({width:900,height:620});
  assert.match(await page.textContent('#bName1'),/夔牛.*50/);
  assert.match(await page.textContent('#bClock'),/不限时/);
  assert.match(await page.textContent('[data-slot="0"]'),/防御姿态/);
  await page.click('[data-slot="0"]');
  await page.waitForSelector('[data-slot="1"]:enabled');
  await capture('duel');
  await page.click('#bForfeit');
  await page.click('#bAgain');
  assert.match(await page.textContent('#bTurn'),/第 1 回合/);
  await page.click('#bExit');
  await page.click('[data-rule=shuffle]');
  assert.equal(await page.locator('[data-rival]').count(),0);
  await page.click('#beginPractice');
  await page.waitForSelector('#battleLayer:visible');
  assert.equal(await page.locator('[data-slot]').count(),4);
  await page.click('#bExit');
  await page.click('[data-rule=free]');
  await page.click('[data-ai=normal]');
  await page.click('[data-rival="1"]');
  await page.click('#beginPractice');
  // 不跳过动画与状态结算，直到自然分出胜负。
  for(let n=0;n<30;n++){
    await page.waitForSelector('#bResult:visible, [data-slot]:enabled');
    if(await page.isVisible('#bResult'))break;
    await page.locator('[data-slot]:enabled').first().click();
  }
  assert.ok(await page.isVisible('#bResult'));
  assert.match(await page.textContent('#bResultDesc'),/无经验和掉落/);
  assert.equal(await page.evaluate(()=>window.sent),undefined);
  assert.equal(save.pet.exp,0);
  await capture('result');
  await page.click('#bBack');
  await page.setViewportSize({width:760,height:560});
  await page.click('[data-rule=fair]');
  await capture('narrow');
  await page.click('[data-play=lan]');
  // 模拟本机主进程反馈的临时阵容，检查挑战方在右、应战方在左时的技能栏。
  await page.fill('#joinCode','192.168.1.7:24681');
  // 发起方先看到送达回执，可在开战前撤回并继续使用原有配招。
  await page.evaluate(()=>window.holdOffer=true);
  await page.click('#joinBtn');
  await page.waitForSelector('#inviteCard:visible');
  assert.match(await page.textContent('#inviteHint'),/等待对方确认/);
  assert.equal(await page.isVisible('#inviteYes'),false);
  await page.click('#inviteNo');
  await page.waitForSelector('#inviteCard',{state:'hidden'});
  assert.equal(await page.isVisible('#battleLayer'),false);
  await page.evaluate(()=>window.holdOffer=false);
  await page.click('#joinBtn');
  const request = await page.evaluate(()=>window.lastChallenge);
  assert.equal(request.ip,'192.168.1.7');
  assert.equal(request.mode,'fair');
  assert.equal(request.slots[0],'guard');
  const remote = rules.battlePet({...save.pet,level:1,name:'陪测',templateId:1},'friend');
  const ready = async (mode, match) => {
    const fighters = match.sides.map(f=>f.pet);
    await page.evaluate(msg=>window.eventFromMain(msg),{t:'ready',mode,seed:57,fighters});
    await page.waitForSelector('#battleLayer:visible');
    assert.match(await page.textContent('#bClock'),/60 秒/);
  };
  await page.setViewportSize({width:900,height:620});
  await ready('fair',rules.modeDuel('fair',remote,request.pet,57,['vine','heal','guard','unity'],request.slots));
  assert.match(await page.textContent('#bName1'),/我方.*50/);
  assert.match(await page.textContent('#bName0'),/陪测.*50/);
  assert.match(await page.textContent('[data-slot="0"]'),/防御姿态/);
  await page.click('#bExit');
  await page.evaluate(pet=>window.eventFromMain({t:'hello',inviteId:1,mode:'shuffle',pet}),remote);
  assert.equal(await page.isVisible('#battleLayer'),false);
  assert.equal(await page.evaluate(()=>window.approved),undefined);
  assert.match(await page.textContent('#inviteTitle'),/随机乱斗/);
  await page.click('#inviteYes');
  await page.waitForFunction(()=>window.approved===1);
  assert.equal(await page.isVisible('#battleLayer'),false);
  await ready('shuffle',rules.modeDuel('shuffle',request.pet,remote,57));
  assert.match(await page.textContent('#bName0'),/我方.*50/);
  await page.click('#bExit');
  await page.click('[data-rule=free]');
  console.log('大厅、陪练三模式、竞技换招、重赛及自然结算通过');
}

/** 在隔离页验证原有界面功能和新规则可以连续切换。 */
async function run(browser) {
  const page = await browser.newPage({viewport:{width:760,height:560}});
  // 后台软件渲染两段高阶特效时允许额外绘制时间，不改变游戏倒计时。
  page.setDefaultTimeout(45000);
  const errors = [];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
  await page.route('**/*',route=>{
    const url = new URL(route.request().url());
    const file = path.resolve(dir,url.pathname.slice(1));
    if (url.host!=='test.invalid'||!file.startsWith(dir+path.sep))return route.abort();
    return route.fulfill({path:file});
  });
  let save = rules.createDefaultSave();
  save.pet.level = 50;
  await page.exposeFunction('update',(data,action)=>{
    // 隔离浏览器与 Node 的毫秒时钟有取整差异，使用同一操作时刻作为测试基准。
    save = rules.advance(save,data,action,action==='boot',null,data.pet.lastSeen);
    return true;
  });
  // 渲染器和主进程分别打包，先核对开战快照顺序和属性，避免合法挑战在真实 IPC 被拒。
  await page.exposeFunction('checkPet',pet=>{
    assert.equal(JSON.stringify(pet),JSON.stringify(rules.battlePet(save.pet,'demo')));
    return true;
  });
  await page.addInitScript(initial=>{
    // 阻止测试环境使用浏览器持久存储和真实 IPC。
    Object.defineProperty(window,'localStorage',{value:{getItem:()=> 'demo'}});
    window.petAPI = new Proxy({
      loadSave:async()=>initial, saveData:window.update,
      netStart:async()=>({code:'192.168.1.18:24681',protocol:6,version:'2.6.1'}),
      netState:async()=>({peers:[],listening:true}),
      onMessage:cb=>window.eventFromMain=cb,
      netChallenge:async(ip,pet,mode,slots)=>{
        window.lastChallenge={ip,pet,mode,slots};
        if (!window.holdOffer) return {ok:true,role:'client'};
        window.eventFromMain({t:'waiting'});
        return new Promise(resolve=>{window.withdraw=resolve;});
      },
      netCancelInvite:async()=>{window.withdraw({ok:false,reason:'挑战已取消'});return true;},
      // 只记录显式点击，应战成功后的 ready 由测试单独投递。
      netAccept:async(id,pet)=>{await window.checkPet(pet);window.approved=id;return true;},
      netReject:async id=>{window.rejected=id;window.eventFromMain({t:'inviteClosed',inviteId:id,reason:'decline'});return true;},
      netSend:async m=>{window.sent=m;return true;}
    },{get:(obj,k)=>obj[k]??(async()=>true)});
  },save);
  await page.goto('http://test.invalid/index.html');
  await page.waitForFunction(()=>!!window.eventFromMain);
  await page.waitForSelector('#petLayer:visible');
  // 在切换其他面板前先验证真实桌宠大小下的拒绝流程。
  await page.setViewportSize({width:240,height:240});
  await page.evaluate(pet=>window.eventFromMain({t:'hello',inviteId:8,mode:'free',pet}),
    rules.battlePet({...save.pet,name:'应龙',templateId:6},'friend'));
  await page.locator('#inviteArt').evaluate(i=>i.decode());
  await page.screenshot({path:path.resolve(__dirname,'../../previews/v2.8.9/invite.png'),omitBackground:true});
  await page.click('#inviteNo');
  assert.equal(await page.evaluate(()=>window.rejected),8);
  assert.equal(await page.isVisible('#battleLayer'),false);
  await checkLobby(page, save);
  await page.evaluate(()=>{
    document.querySelector('[data-act=avatar]').click();
    for(const b of document.querySelectorAll('[data-tpl]')){
      b.click();
      if(document.querySelectorAll('#avatarStages img').length!==9 ||
         document.querySelectorAll('#beastPoses img').length!==12 ||
         !document.querySelector('#petImg').src.includes('-lv50.'))throw Error('模板资源错误');
    }
    document.querySelector('[data-tpl="9"]').click();
    document.querySelector('[data-tab=stats]').click();
  });
  await page.click('#training summary');
  await page.waitForSelector('[data-learn=volt]');
  assert.equal(await page.locator('[data-learn]').count(),24);
  assert.equal(await page.locator('[data-learn=water]').count(),0);
  await page.click('[data-learn=volt]');
  await page.waitForFunction(()=>document.querySelector('[data-pos="0"]').textContent.includes('雷电铠甲'));
  await page.click('#autoMoves');
  await page.waitForFunction(()=>document.querySelector('[data-pos="0"]').textContent.includes('太虚雷鼓'));
  await page.locator('#training').evaluate(e=>e.scrollIntoView());
  await page.screenshot({path:shot('moves')});
  const remote=rules.battlePet({...save.pet,name:'对方',templateId:10},'other');
  const event=msg=>page.evaluate(m=>window.eventFromMain(m),msg);
  await page.setViewportSize({width:900,height:620});
  // 拒绝不切走当前面板。再次接受后仍需等待主进程回执才可选招。
  await event({t:'hello',inviteId:2,mode:'fair',pet:remote});
  await page.click('#inviteNo');
  assert.equal(await page.evaluate(()=>window.rejected),2);
  assert.equal(await page.isVisible('#battleLayer'),false);
  const acceptFree=async id=>{
    await event({t:'hello',inviteId:id,mode:'free',pet:remote});
    await page.click('#inviteYes');
    await page.waitForFunction(n=>window.approved===n,id);
    assert.equal(await page.isVisible('#battleLayer'),false);
    await event({t:'ready',mode:'free',seed:57,fighters:[rules.battlePet(save.pet,'demo'),remote]});
  };
  await acceptFree(3);
  assert.match(await page.textContent('#bClock'),/60 秒/);
  // 在最小窗口选招，特效回放期间再次改变窗口，保持实际回合和超时结算。
  await page.setViewportSize({width:320,height:220});
  await page.waitForFunction(()=>document.querySelector('#bSmaller').disabled);
  // 上一页提示即使尚未自动关闭也不能遮住操作区。
  // 等待原有提示的 200 毫秒样式过渡，再核对小窗口里的最终落点。
  await page.evaluate(()=>Promise.all(document.getElementById('toast').getAnimations().map(a=>a.finished.catch(()=>{}))));
  assert.ok(await page.evaluate(()=>document.querySelector('#toast').getBoundingClientRect().bottom<
    document.querySelector('#bSkills').getBoundingClientRect().top));
  await page.screenshot({path:path.resolve(__dirname,'../../previews/v2.8.9/mini-duel.png')});
  await page.click('[data-slot="0"]');
  await page.waitForFunction(()=>window.sent?.turn===1);
  await event({t:'turn',turn:1,picks:[0,0],reward:null});
  await page.setViewportSize({width:450,height:310});
  await page.waitForTimeout(1400);
  await page.screenshot({path:shot('battle')});
  await page.waitForFunction(()=>document.querySelector('#bTurn').textContent.includes('2 回合'));
  await event({t:'cancel',reason:'timeout',loser:1});
  assert.equal(await page.textContent('#bResultTitle'),'胜利');
  assert.match(await page.textContent('#bResultDesc'),/60 秒未出招.*无经验/);
  await page.click('#bBack');
  // 最小桌宠窗也要能看清邀请，在双方未开战时过期或按 Esc 均不触发战斗。
  await page.setViewportSize({width:240,height:240});
  await event({t:'hello',inviteId:4,mode:'free',pet:remote});
  await page.locator('#inviteArt').evaluate(i=>i.decode());
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(()=>window.rejected),4);
  await event({t:'hello',inviteId:5,mode:'fair',pet:remote});
  await event({t:'inviteClosed',inviteId:4,reason:'expired'});
  assert.ok(await page.isVisible('#inviteCard'));
  await event({t:'inviteClosed',inviteId:5,reason:'expired'});
  assert.equal(await page.isVisible('#inviteCard'),false);
  assert.ok(await page.isVisible('#petLayer'));
  await page.setViewportSize({width:900,height:620});
  await acceptFree(6);
  await event({t:'cancel',reason:'disconnect',loser:1});
  assert.match(await page.textContent('#bResultDesc'),/断线/);
  assert.equal(save.pet.exp,0);
  assert.deepEqual(errors,[]);
  console.log('十二模板、六系配招、技能回放、倒计时及离线结果页通过');
}

// 无头测试使用软件渲染，避免后台图形加速排队阻塞战斗回放。
chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-gpu']})
  .then(async b=>{try{await run(b);}finally{await b.close();}})
  .catch(e=>{console.error(e);process.exitCode=1;});

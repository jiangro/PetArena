/** 独立 Chromium 手机视口扫描真实二维码，走本机 HTTP 与 Electron 预加载桥。 */
const {chromium,_electron}=require('playwright');
const assert=require('node:assert/strict'),path=require('node:path');
const jsQR=require('jsqr');
const out=path.resolve(__dirname,'../../previews/v2.11.0');
async function run(app,browser){
  const pc=await app.firstWindow();
  // 额外尺寸也跑完整触摸路径，仅标准尺寸保留给玩家查看的截图。
  const width=Number(process.env.PHONE_WIDTH||390);
  const ctx=await browser.newContext({viewport:{width,height:width===320?568:width===430?932:844},isMobile:true,hasTouch:true});
  const mobile=await ctx.newPage();
  const errors=[];
  for(const page of [pc,mobile]){
    page.setDefaultTimeout(8500);
    page.on('pageerror',e=>{errors.push(e.message);console.log(e.message);});
    page.on('console',m=>{if(m.type()==='error'||m.text().startsWith('慢操作'))console.log(m.text().slice(0,150));});
  }
  const desktop=sel=>pc.locator(sel).evaluate(b=>b.click());
  // 失败时记录双端状态以区别页面错误与网络断开，不记录二维码和令牌。
  const wait=async sel=>{
    try{return await mobile.waitForSelector(sel);}
    catch(e){
      console.log('电脑端',await pc.evaluate(()=>[document.querySelector('#inviteCard').open,document.querySelector('#battleLayer').hidden,document.querySelector('#bMode').innerText]));
      console.log('手机端',await mobile.evaluate(()=>[document.querySelector('#toast').innerText,document.querySelector('#screen').innerText.slice(0,120)]));
      throw e;
    }
  };
  const tap=async a=>{
    await mobile.waitForSelector('#screen:not(.busy) [data-a="'+a+'"]');
    await mobile.locator('[data-a="'+a+'"]').first().tap();
    await mobile.waitForSelector('#screen:not(.busy)');
  };
  const shot=async name=>{
    await mobile.evaluate(()=>Promise.all(Array.from(document.images,i=>i.decode())));
    assert.equal(await mobile.evaluate(()=>document.body.scrollWidth>innerWidth),false);
    if(width===390)await mobile.screenshot({path:path.join(out,name+'.png')});
  };
  await pc.waitForSelector('#petLayer:visible');
  await desktop('[data-act=stats]');await desktop('[data-tab=settings]');await desktop('#phoneStart');
  await pc.waitForSelector('.phoneCode img');
  // 直接解码已绘制的二维码像素，不能从服务端内部读取凭证。
  const pixels=await pc.evaluate(async()=>{
    const img=document.querySelector('.phoneCode img');
    await img.decode();
    const canvas=document.createElement('canvas'),c=canvas.getContext('2d');
    const size=canvas.width=canvas.height=img.naturalWidth;c.drawImage(img,0,0);
    return {size,data:[...c.getImageData(0,0,size,size).data]};
  });
  const code=jsQR(new Uint8ClampedArray(pixels.data),pixels.size,pixels.size);
  assert.ok(code&&code.data.startsWith('http://127.0.0.1:'));
  await mobile.goto(code.data);
  await pc.waitForSelector('#phoneYes');
  await wait('.connect strong');
  assert.equal(await mobile.textContent('.connect strong'),await pc.textContent('#phonePanel strong'));
  assert.equal(await mobile.locator('nav').count(),0);
  assert.equal(new URL(mobile.url()).hash,'');
  await desktop('#phoneYes');
  await wait('.paper');
  await shot(process.env.PHONE_LOW==='yes'?'new-pet':'home');
  console.log('扫码解码、核对数字与电脑授权通过');
  if(process.env.PHONE_LOW==='yes'){
    await tap('idle');await tap('start');
    assert.equal(await app.evaluate(()=>globalThis.testState.read().idle.active),true);
    await tap('idle');await tap('stop');
    assert.equal(await app.evaluate(()=>globalThis.testState.read().idle.active),false);
    await tap('feed');await tap('pick:0');
    await desktop('[data-tab=feed]');
    await app.evaluate(()=>{globalThis.testState.slow=true;});
    await desktop('#serveFood');
    await tap('serve');
    await mobile.waitForFunction(()=>document.querySelector('.foodline')?.innerText.includes('55/100'));
    assert.equal(await app.evaluate(()=>globalThis.testState.read().inventory.apple),2);
    await tap('close');
    await tap('skin');await tap('view:6');await tap('wear');
    await wait('.paper');
    assert.equal(await app.evaluate(()=>globalThis.testState.read().pet.templateId),6);
    await desktop('[data-tab=settings]');await desktop('#phoneStop');
    assert.deepEqual(errors,[]);
    console.log('低等级挂机、跨端同时喂食防重、原色切换通过');
    return;
  }
  // 从派发点击到下一版 DOM 可见计时，包含长轮询、IPC 和页面重绘调度。
  const sample=()=>mobile.evaluate(async()=>{
    const ms=[];
    for(const a of ['bag','pet','journey','pet','skin','pet','feed','close','bag','group:1','pet','fight','pet']){
      const start=performance.now();
      document.querySelector('#screen nav [data-a="'+a+'"], #screen [data-a="'+a+'"]').click();
      while(document.querySelector('#screen.busy')&&performance.now()-start<4000)await new Promise(r=>requestAnimationFrame(r));
      const duration=Math.round(performance.now()-start);
      // 慢操作区分资源等待、服务器响应与浏览器绘制耗时，不记录地址和授权信息。
      if(duration>300)console.log('慢操作',a,duration,JSON.stringify(performance.getEntriesByType('resource').filter(r=>r.startTime>=start&&r.initiatorType==='fetch').map(r=>[r.requestStart-start,r.responseStart-start,r.responseEnd-start])));
      ms.push(duration);
    }
    return ms;
  });
  const times=await sample();
  console.log('双端点击回执毫秒',JSON.stringify(times));
  // 单独测量模拟网络延迟下的交互，避免把本机回环成绩当作 Wi-Fi 真机成绩。
  const cdp=await ctx.newCDPSession(mobile);
  await cdp.send('Network.enable');
  const latency=ms=>cdp.send('Network.emulateNetworkConditions',{offline:false,latency:ms,downloadThroughput:-1,uploadThroughput:-1});
  await latency(60);
  const delayed=await sample();
  await latency(0);await cdp.detach();
  console.log('浏览器增设 60ms 延迟',JSON.stringify(delayed));
  assert.ok([...times,...delayed].every(ms=>ms<4000));
  await mobile.waitForSelector('nav');
  // 保留故障注入前的库存，弹层重复点击不能多扣。
  await tap('feed');await tap('pick:0');await shot('feed');
  await app.evaluate(()=>{globalThis.testState.fail=true;});
  await tap('serve');
  const read=()=>app.evaluate(()=>globalThis.testState.read().inventory.apple);
  assert.equal(await read(),3);
  await mobile.evaluate(()=>{const b=document.querySelector('[data-a=serve]');b.click();b.click();});
  await mobile.waitForSelector('#screen:not(.busy) .paper');
  await mobile.waitForSelector('article',{state:'hidden'});
  assert.equal(await read(),2);
  await desktop('[data-tab=feed]');
  assert.equal(await pc.textContent('[data-food=apple] .fcount'),'×2');
  await desktop('#serveFood');
  await mobile.waitForFunction(()=>document.querySelector('.paper').innerText.includes('70 / 100'));
  assert.equal(await read(),1);
  console.log('写入失败回滚、双击防重、电脑反向喂食通过');
  await tap('skin');await tap('tint:2');await shot('armor');await tap('wear');
  await wait('.paper');
  assert.ok(await app.evaluate(()=>globalThis.testState.read().workshop.beasts[6].active));
  await tap('journey');await shot('journey');await tap('solo');await wait('.war');
  await shot('solo');await tap('exit');await tap('forfeit');await wait('.result');await tap('back');
  await tap('fight');await tap('mode:3');await tap('train');await wait('.bench');
  await tap('switch:1');await wait('[data-a=exit]');await tap('exit');await tap('forfeit');await wait('.result');await tap('back');
  console.log('机铠、秘境撤退结算、三宠人机换宠通过');
  await app.evaluate(()=>globalThis.testState.invite());
  await wait('[data-a=accept]');
  assert.equal(await mobile.locator('[onerror]').count(),0);
  await tap('accept');await wait('.war');
  assert.equal(await mobile.locator('.bench').count(),0,'单挑不能残留上一局的替补');
  await shot('battle');
  await mobile.evaluate(()=>{const b=document.querySelector('[data-a="cast:0"]');b.click();b.click();});
  await mobile.waitForFunction(()=>document.querySelector('.orders')?.innerText.includes('等待对方'));
  assert.equal(await app.evaluate(()=>globalThis.testState.commands.length),1);
  assert.match(await pc.textContent('#bClock'),/等对方/);
  await app.evaluate(()=>globalThis.testState.cancel());await wait('.result');await tap('back');
  // 连续收邀并断线退出，验证每次都能关闭结算界面、恢复导航且不会重复发送上局操作。
  for(let n=1;n<=3;n++){
    await wait('nav');
    await app.evaluate(()=>globalThis.testState.invite());
    await tap('accept');await wait('.war');
    await app.evaluate(()=>globalThis.testState.cancel());
    await wait('.result');await tap('back');await wait('nav');
    assert.equal(await app.evaluate(()=>globalThis.testState.commands.length),1);
    console.log('断线返回复测通过',n);
  }
  console.log('邀请、昵称转义、出招防重、断线结算通过');
  await tap('pet');
  // 断网期间只在电脑上喂食，手机恢复后应展示正确库存，禁止离线指令重放。
  await desktop('[data-act=stats]');await desktop('[data-tab=feed]');
  await ctx.setOffline(true);
  await mobile.waitForFunction(()=>!navigator.onLine);
  await desktop('#serveFood');
  await pc.waitForFunction(()=>document.querySelector('[data-food=apple] .fcount').innerText==='×0');
  await ctx.setOffline(false);
  await mobile.waitForFunction(()=>document.querySelector('.paper')?.innerText.includes('85 / 100'));
  await tap('bag');await shot('bag');
  assert.equal(await read(),0);
  console.log('短时离线、恢复并追平库存通过');
  // 另一浏览器标签不能接管已批准的物理连接，撤销后原标签也不能读取状态。
  const second=await ctx.newPage();
  await second.goto(code.data);
  await second.waitForFunction(()=>document.body.innerText.includes('连接已结束'));
  await second.close();
  await desktop('[data-tab=settings]');await desktop('#phoneStop');
  await mobile.waitForFunction(()=>document.body.innerText.includes('连接已结束'));
  assert.deepEqual(errors,[]);
  console.log('旧二维码重放被拒绝，关闭互联通过');
}
(async()=>{
  const app=await _electron.launch({args:[path.join(__dirname,'phone-window.cjs')],executablePath:require('electron')});
  try{
    const b=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
    try{await run(app,b);}finally{await b.close();}
  }finally{await app.close();}
})().catch(e=>{console.error(e.message.slice(0,460),e.stack.split('\n').filter(l=>l.includes('phone-e2e')).join('\n'));process.exitCode=1;});

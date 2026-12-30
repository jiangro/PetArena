/** 对本地各发行包做黑盒喂食回归。主进程和页面均从原 ASAR 读取，全程只用内存存档和模拟设备。 */
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const asar=require('@electron/asar');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');

/** 保留实际加密、重算、IPC 处理及文件替换逻辑。替身只存取本次测试的内存文本。 */
async function start(read,files=new Map(),lastTick=0,link){
  // 重开内存档时沿用模拟时钟的下限，避免把宿主实际时间与已推进的测试时间混用。
  const state={files,fail:false,at:Math.max(Date.now(),lastTick),elapsed:0};
  const disk={
    mkdirSync(){},existsSync:f=>files.has(f),readFileSync:f=>files.get(f),
    // 用临时路径代替文件描述符，兼容旧版直接写路径与新版独占打开两种流程。
    openSync(f,flag){assert.equal(flag,'wx');assert.ok(!files.has(f));files.set(f,'');return f;},
    fsyncSync(){},closeSync(){},
    writeFileSync(f,body){files.set(f,body);},
    unlinkSync:f=>files.delete(f),
    renameSync(f,out){
      if(state.fail){state.fail=false;throw Error('EBUSY: 模拟文件占用');}
      files.set(out,files.get(f));files.delete(f);
    }
  };
  const handlers={},wc={mainFrame:{},setWindowOpenHandler(){},on(){},session:{setPermissionRequestHandler(){}}};
  const app={isPackaged:true,commandLine:{removeSwitch(){}},on(event,fn){
    // 捕获主进程真实退出回调，只对内存中的加密档执行。
    if(event==='before-quit')state.quit=fn;
  },requestSingleInstanceLock:()=>true,
    getPath:()=>'/memory',getAppPath:()=>'/memory',whenReady:()=>Promise.resolve(),exit:()=>assert.fail('主进程意外退出')};
  // 只在内存模拟屏幕和窗口几何，用原始发行包的 IPC 检查尺寸切换不会触发存档写入。
  const display={workArea:{x:0,y:0,width:1920,height:1080}};
  const electron={app,ipcMain:{handle:(name,fn)=>handlers[name]=fn},screen:{getPrimaryDisplay:()=>display,getDisplayMatching:()=>display},
    dialog:{showErrorBox:(title,message)=>assert.fail(title+message)},
    safeStorage:{isEncryptionAvailable:()=>true,encryptString:key=>Buffer.from(key),decryptString:b=>b.toString()},
    BrowserWindow:class {
      constructor({x,y,width,height}){this.webContents=wc;state.bounds={x,y,width,height};}
      isDestroyed(){return false;}
      getBounds(){return {...state.bounds};}
      setBounds(rect){state.bounds={...rect};}
      setMinimumSize(w,h){state.minimum=[w,h];}
      setSkipTaskbar(){} setResizable(){} isMinimized(){return false;}
      setAlwaysOnTop(){} setMenu(){} loadFile(){} on(){}
    }};
  // 同步模拟主时钟和单调时钟。控制页面领先量，避免依赖实际机器抖动。
  const clock=class extends Date{static now(){return state.at;}};
  const runtime={process:{platform:'test',env:{}},Buffer,console,structuredClone,Date:clock,performance:{now:()=>state.elapsed},
    __dirname:'/memory',clearTimeout,setImmediate,clearInterval,setInterval,
    setTimeout:(fn,ms)=>{state.at+=ms;state.elapsed+=ms;return setTimeout(fn,0);}};
  const deps={electron,'node:fs':disk,net:{},dgram:{},'node:net':{},os:{}};
  // 正式包互联测试只提供内存网卡和模拟监听器，不占用真实网络端口。
  if(link?.phone){
    deps['node:os']=link.os;
    deps['node:http']=link.phone;
    wc.setBackgroundThrottling=enabled=>{state.throttled=enabled;};
  }
  for(const name of ['node:crypto','crypto','node:util','node:child_process','node:perf_hooks','node:path','path'])deps[name]=require(name);
  // 双端回归只替换套接字和事件接收器，邀请、验档与回合均由原包处理。
  if(link){
    const {net,dgram,os}=link;
    Object.assign(deps,{net,'node:net':net,dgram,os});
    runtime.setTimeout=setTimeout;
    wc.send=link.receive;
  }
  if(read('package.json').toString().includes('2.6.2')){
    const mod={exports:{}};
    vm.runInNewContext(read('electron/save-clock.cjs').toString(),{...runtime,module:mod});
    deps['./save-clock.cjs']=mod.exports;
  }
  vm.runInNewContext(read('electron/main.cjs').toString(),{...runtime,require:key=>{
    if(!Object.hasOwn(deps,key))throw Error('未模拟的依赖 '+key);
    return deps[key];
  }});
  await new Promise(resolve=>setImmediate(resolve));
  const event={sender:wc,senderFrame:wc.mainFrame};
  state.invoke=(channel,...args)=>handlers[channel](event,...args);
  state.read=()=>structuredClone(handlers['save:load'](event));
  state.mode=mode=>handlers['win:mode'](event,mode);
  state.resize=op=>handlers['win:battle-size'](event,op);
  // 两种窗口共用进程，但缩放事件不能相互串用。
  state.panelSize=op=>handlers['win:panel-size'](event,op);
  // 正式发行包必须拒绝无效兑换码，未启动时也不能写入进度。
  state.gift=handlers['gift:use']&&(code=>handlers['gift:use'](event,code,true));
  state.commit=async(data,action,lead=0)=>{
    const now=data.pet.lastSeen-lead;
    state.elapsed+=now-state.at;state.at=now;
    return handlers['save:save'](event,structuredClone(data),action);
  };
  return state;
}

/** 确认面板和战斗分别记忆大小，桌宠不允许缩放，切换不会修改存档。 */
function checkBattleSizes(store){
  const pet={...store.bounds};
  const previous=[...store.files.entries()];
  assert.equal(store.resize('smaller'),false);
  assert.equal(store.panelSize('smaller'),false);
  store.mode('panel');
  assert.deepEqual(store.minimum,[320,220]);
  for(const width of [700,560,420,320]){
    assert.ok(store.panelSize('smaller'));
    assert.equal(store.bounds.width,width);
  }
  assert.equal(store.bounds.height,220);
  assert.ok(store.panelSize('larger'));
  assert.equal(store.resize('larger'),false);
  store.mode('battle');
  assert.equal(store.panelSize('smaller'),false);
  assert.deepEqual(store.minimum,[320,220]);
  for(const target of [750,600,450,320]){
    assert.ok(store.resize('smaller'));
    assert.equal(store.bounds.width,target);
  }
  assert.equal(store.resize('smaller'),false);
  store.mode('panel');
  assert.equal(store.bounds.width,420);
  assert.equal(store.bounds.height,310);
  assert.ok(store.panelSize('reset'));
  assert.equal(store.bounds.width,840);
  store.mode('battle');
  assert.equal(store.bounds.width,320);
  assert.equal(store.bounds.height,220);
  assert.ok(store.resize('reset'));
  assert.equal(store.bounds.width,900);
  store.mode('pet');
  assert.deepEqual(store.bounds,pet);
  assert.deepEqual(store.minimum,[0,0]);
  assert.deepEqual([...store.files.entries()],previous);
}

/** 读取指定发行包，测试全程不改写 ASAR 内的代码。 */
function archive(version){
  const file=path.join(root,'release','v'+version,'win-unpacked/resources/app.asar');
  return name=>asar.extractFile(file,path.normalize(name));
}

/** 用旧包写出带一次喂食的独立加密档，升级再喂一次，核对重开后的实际进度。 */
async function upgrade(version,current){
  const old=await start(archive(version));
  const initial=old.read();
  await old.commit(initial,'boot');
  const first=old.read();
  first.pet.exp=20;
  await old.commit(first,{food:'apple'});
  const next=await start(archive(current),old.files,old.at);
  const loaded=next.read();
  assert.deepEqual(loaded.inventory,old.read().inventory);
  assert.deepEqual(loaded.pet,old.read().pet);
  if(old.read().bag)assert.deepEqual(loaded.bag,old.read().bag);
  loaded.pet.lastSeen=next.at;
  await next.commit(loaded,'boot');
  const second=next.read();
  second.pet.exp=40;
  await next.commit(second,{food:'apple'});
  const saved=(await start(archive(current),next.files,next.at)).read();
  assert.equal(saved.pet.exp,40);
  assert.equal(saved.pet.intimacy,2);
  assert.equal(saved.inventory.apple,1);
  assert.ok(saved.bag);
  console.log(version+' → '+current+' 旧档升级、喂食与重开通过');
}

/** 操作原包页面，检查失败的下一次保存是否还能成功。 */
async function run(browser,version,lead,fault,entry='feed'){
  const fixed=version===require('../package.json').version;
  const read=archive(version);
  const store=await start(read);
  if(fixed){
    assert.ok(store.gift);
    assert.throws(()=>store.gift('invalid'),/GIFT_BUSY/);
  }
  const page=await browser.newPage({viewport:{width:840,height:620}});
  // 首帧需要从完整发行包解码立绘，低速机器上预留资源加载时间。
  page.setDefaultTimeout(15000);
  const issues=[],attempts=[];
  page.on('pageerror',error=>issues.push(error.message.split('\n')[0]));
  page.on('console',event=>{if(event.type()==='error')console.error(event.text().slice(0,250));});
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.host!=='test.invalid'||url.pathname.includes('..'))return route.abort();
    const type={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.webp':'image/webp','.png':'image/png'};
    return route.fulfill({body:read('dist'+decodeURIComponent(url.pathname)),contentType:type[path.extname(url.pathname)]});
  });
  await page.exposeFunction('load',store.read);
  await page.exposeFunction('update',async(data,action)=>{
    const food=action?.food;
    const first=food&&attempts.length===0;
    if(first&&fault)store.fail=true;
    try{
      const ok=await store.commit(data,action,first?lead:0);
      if(food)attempts.push('成功');
      return ok;
    }catch(e){
      if(food)attempts.push(e.message);
      throw e;
    }
  });
  await page.addInitScript(()=>{
    Object.defineProperty(window,'localStorage',{value:{getItem:()=> 'test'}});
    window.petAPI=new Proxy({loadSave:window.load,saveData:window.update,
      netStart:async()=>({protocol:6}),netState:async()=>({peers:[],listening:true})},
      {get:(obj,k)=>obj[k]??(async()=>true)});
  });
  try{
    await page.goto('http://test.invalid/index.html');
    await page.waitForSelector('#petLayer:visible, #bootError:visible');
    assert.ok(await page.isVisible('#petLayer'),'发行包启动失败 '+version+' '+entry);
    await page.locator('[data-act=stats]').evaluate(el=>el.click());
    if(entry==='bag'){
      await page.click('[data-tab=bag]');
      // 开箱失败也不能展示灵晶到账，随后可以继续使用食物。
      const unopened=store.read();
      store.fail=true;
      await page.click('[data-use=chest]');
      await page.waitForSelector('#toast.show');
      await page.waitForSelector('[data-use=chest]:enabled');
      assert.match(await page.textContent('#toast'),/存档被占用/);
      assert.deepEqual(store.read(),unopened);
      await page.locator('#bagGroups button').filter({hasText:'食物'}).click();
      await page.click('[data-item=apple]');
    }else if(entry==='menu')await page.click('#closePanel');
    else await page.click('[data-tab=feed]');
    // 青岚版起选择食物与确认分开，回测旧包时应按实际界面定位提交按钮。
    const confirmed=await page.locator('#serveFood').count()>0;
    const button=entry==='menu'?'[data-act=feed]':entry==='bag'?'[data-use=feed]':confirmed?'#serveFood':'[data-food=apple]';
    const before=store.read();
    if(fixed){
      assert.throws(()=>store.gift('PA1.'+'A'.repeat(64)+'.'+'B'.repeat(512)),/GIFT_INVALID/);
      assert.deepEqual(store.read(),before);
      if(entry==='feed'&&!fault)checkBattleSizes(store);
    }
    for(let i=1;i<=2;i++){
      // 两个点击在同一事件循环发出，必须只有一次消费提交。
      if(entry==='double')await page.locator(button).evaluate(el=>{el.click();el.click();});
      else if(entry==='menu')await page.locator(button).evaluate(el=>el.click());
      else await page.click(button);
      await assert.doesNotReject(async()=>{
        for(let j=0;attempts.length<i&&j<100;j++)await page.waitForTimeout(15);
        assert.equal(attempts.length,i);
      });
      if(fixed){
        await page.waitForFunction(()=>!document.getElementById('panelLayer').inert);
        assert.equal(store.files.size,1,'失败不能留下临时文件');
        if(i===1&&fault){
          assert.deepEqual(store.read(),before);
          assert.match(await page.textContent('#toast'),/存档被占用/);
        }
        // 喂食页按需创建。从背包或右键喂食后切到真实页面核对库存，再恢复原入口。
        if(entry==='menu')await page.locator('[data-act=stats]').evaluate(el=>el.click());
        if(entry==='menu'||entry==='bag')await page.click('[data-tab=feed]');
        assert.equal(await page.textContent('[data-food=apple] .fcount'),'×'+store.read().inventory.apple);
        if(entry==='menu')await page.click('#closePanel');
        if(entry==='bag')await page.click('[data-tab=bag]');
      }else await page.waitForTimeout(80);
    }
    const snapshot=store.read();
    const reloaded=(await start(read,store.files,store.at)).read();
    assert.deepEqual(reloaded,snapshot);
    const result={version,entry,lead,fault,attempts:[...attempts],stock:snapshot.inventory.apple,exp:snapshot.pet.exp,errors:issues.length};
    if(fixed && entry==='feed' && !fault){
      // 第三次喂食达到 85。只推进隔离页面的时钟，检查按钮和主进程同时恢复。
      await page.click(button);
      // 新版可以浏览所有食物，饱腹时禁用的是确认按钮。
      await page.click('[data-food=milk]');
      await page.waitForSelector('#serveFood:disabled');
      assert.equal(store.read().pet.satiety,85);
      await page.evaluate(()=>{
        const wall=Date.now;
        Date.now=()=>wall()+3600000;
      });
      await page.waitForSelector('#serveFood:enabled');
      await page.waitForFunction(()=>!document.getElementById('panelLayer').inert);
      assert.equal(store.read().pet.satiety,77);
      // 再在线静置四分钟后正常退出，立刻重开不能凭空获得离线经验。
      store.at+=240000;
      store.elapsed+=240000;
      // 断开网络会安排延时清理，退出基准为触发回调的时刻。
      const exitAt=store.at;
      store.quit();
      const reopened=await start(read,store.files,store.at);
      const boot=reopened.read();
      assert.equal(boot.pet.lastSeen,exitAt);
      boot.pet.lastSeen=reopened.at;
      await reopened.commit(boot,'boot');
      assert.equal(reopened.read().pet.offlineExp,0);
      console.log('在线饱食、喂食解锁和退出时间验收通过');
    }
    console.log(JSON.stringify(result));
    return result;
  }finally{await page.close();}
}

/** 历史版本保留已知失败记录，修复版要求延迟后正常写入、模拟失败后可继续喂食。 */
async function check(){
  const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-gpu']});
  try{
    const current=require('../package.json').version;
    const versions=process.argv.slice(2);
    if(!versions.length)versions.push(current);
    for(const version of versions){
      if(version!==current)await upgrade(version,current);
      const cases=[[10,false],[0,true]];
      // 历史发行包只做同条件复现，修复包额外覆盖两个入口及重复点击。
      if(version===require('../package.json').version)cases.push([0,true,'bag'],[0,true,'menu'],[0,false,'double']);
      for(const [lead,fault,entry] of cases){
        const result=await run(browser,version,lead,fault,entry);
        if(version===require('../package.json').version){
          assert.equal(result.errors,0);
          assert.equal(result.stock,fault?2:1);
          assert.equal(result.exp,fault?20:40);
          assert.equal(result.attempts[1],'成功');
        }
      }
    }
  }finally{await browser.close();}
}
module.exports={start,archive};
if(require.main===module)check().catch(e=>{console.error(e.stack?.slice(0,700));process.exitCode=1;});

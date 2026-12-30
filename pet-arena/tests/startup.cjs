/** 用 Electron 隐藏窗口加载正式 ASAR 的真实页面和预加载脚本。
 * 采用独立临时目录、内存会话及内存进度，禁用持久存储与真实联机。
 */
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const rules = require('../electron/authority.cjs');
const {withSaveClock}=require('../electron/save-clock.cjs');
const root = path.resolve(__dirname, '..');
const profile = fs.mkdtempSync(path.join(root, '.tmp/startup-'));
app.setPath('userData', profile);
app.setPath('sessionData', profile);
app.commandLine.appendSwitch('disable-local-storage');
app.commandLine.appendSwitch('disable-http-cache');
const archive = path.join(root, 'release', process.argv[2] || 'v'+require('../package.json').version, 'win-unpacked/resources/app.asar');
// 版本功能累积，保留旧包原有的启动校验。
// 新版同时走正式包 PA2 的签名预览与领取。
// 2.9.1 需同时显示和领取两种符，保留旧包原有的预览断言。
const withSeals=archive.includes('v2.9.1')||archive.includes('v2.9.2');
const withPacts=withSeals||archive.includes('v2.9.0');
const withScales=withPacts||archive.includes('v2.8.11')||archive.includes('v2.8.12')||archive.includes('v2.8.13');
const panelScale=archive.includes('v2.8.9')||archive.includes('v2.8.10')||withScales;
const scalable=panelScale||archive.includes('v2.8.8');
const withGift=scalable||archive.includes('v2.8.7');
const sizing=require('../electron/battle-window.cjs');
const wait = ms => new Promise(resolve=>setTimeout(resolve, ms));
const log = msg=>fs.appendFileSync(path.join(root,'.tmp/startup.log'),msg+'\n');
const sample = rules.createDefaultSave();
// 以默认新档和终焉形态分别核对，避免隐藏掉破图后又闪现默认宠物。
// 单独构造已完成夔牛试炼的内存档，核对异色首帧，测试不触及用户目录。
const rare = process.argv[3] === 'rare';
// 混沌占用新增模板的上界，验证正式包的首帧及三宠被动。
const third = process.argv[3] === 'third';
const high = rare || third || process.argv[3] === 'high';
if (high) Object.assign(sample.pet,{level:50,templateId:9,branch:'armor',element:'bolt'});
if(third) Object.assign(sample.pet,{templateId:16,element:'dark'});
// 契约版混沌首帧来自已签约并激活的测试档。
// 2.10 系列仍需合法契约才能显示混沌，不能依赖旧版礼包桥接的测试开关。
if((withPacts||archive.includes('v2.10.'))&&third){
  sample.expedition={best:80,floor:0,cleared:[0,0,0,0,0,0,3],boons:[],choices:[]};
  sample.pacts={signed:[16],active:16,changed:sample.pet.lastSeen,earned:3,spent:0,realmDay:0,friendDay:0};
}
if(rare){
  sample.expedition={best:100,floor:0,cleared:Array(7).fill(0),boons:[],choices:[]};
  sample.chroma={earned:1,beasts:{9:{active:true,trial:true}}};
}
const expected = third?'avatars/hundun-lv50.webp':rare?'avatars/chroma/kuiniu-lv50.webp':high ? 'avatars/kuiniu-lv50.webp' : 'avatars/mecha-fire-lv1.webp';
let win;

/** 对照正式入口，记录来源校验和启动写档完成前后的可见内容。 */
async function inspect() {
  win = new BrowserWindow({width:240,height:240,show:false,transparent:true,frame:false,
    webPreferences:{partition:'test-startup',contextIsolation:true,nodeIntegration:false,sandbox:true,
      backgroundThrottling:false,preload:path.join(archive,'electron/preload.cjs')}});
  const wc = win.webContents;
  wc.on('console-message',(_e,level,msg)=>log('网页 '+level+' '+msg));
  wc.on('preload-error',(_e,_p,err)=>log('桥接 '+err.message));
  const handle = (name, fn)=>ipcMain.handle(name, (event,...args)=>{
    if (event.sender!==wc || event.senderFrame!==wc.mainFrame) throw Error('调用来源无效');
    log(name);
    return fn(...args);
  });
  handle('save:load',()=>sample);
  // 仅测试主进程加载一次性公钥。用修改器生成的样本贯通正式页面和预加载桥。
  if(withGift){
    const publicPath=require.resolve('../electron/owner-public.json');
    require(publicPath);
    require.cache[publicPath].exports=require('../.tmp/level-editor/owner-test.json');
    const {useGift}=require('../electron/gift.cjs');
    handle('gift:use',(code,claim)=>useGift({read:()=>sample,write:s=>Object.assign(sample,s)},code,claim,Date.now()));
  }
  // 用真实打包桥接验证本地闯关入口，测试期间只写内存副本。
  const journey=new rules.Expedition(()=>sample,next=>Object.assign(sample,next),rules.battlePet,()=>true);
  handle('pve:play',action=>journey.play(action));
  // 使用真实的透明无边框窗口验证按钮通过正式预加载桥调整大小，全程不显示窗口。
  handle('win:mode',mode=>{
    if(scalable&&mode==='battle'){
      win.setResizable(true);
      win.setMinimumSize(sizing.minimum.width,sizing.minimum.height);
      win.setSize(900,620);
    }
    return mode;
  });
  if(scalable)handle('win:battle-size',direction=>sizing.change(win,
    {x:0,y:0,width:1920,height:1080},direction));
  // 正式预加载脚本与本地窗口规则联调，主进程通道隔离另由发行包模拟验证。
  if(panelScale)handle('win:panel-size',direction=>sizing.change(win,
    {x:0,y:0,width:1920,height:1080},direction,sizing.panel));
  // 维持与主进程一致的时间校验，避免隐藏窗口提前几毫秒提交。
  let booting=true, rejectFood=true;
  const save=withSaveClock(async(_event,data,action)=>{
    const result=rules.advance(sample,data,action,booting,null);
    rules.validateSave(result);
    await wait(400);
    // 检查 Electron 实际传回的错误能被识别，拒绝时不更新内存进度。
    if(action?.food&&rejectFood){
      rejectFood=false;
      throw Error('EBUSY: 模拟替换失败');
    }
    Object.assign(sample,result);
    booting=false;
    return true;
  });
  handle('save:save',(data,action)=>save(null,data,action));
  for (const name of ['win:top','win:opacity','net:profile','net:start','net:state'])
    handle(name,()=>({peers:[],listening:true}));
  await win.loadFile(path.join(archive,'dist/index.html'));
  for(const delay of [10,700]) {
    await wait(delay);
    const frame = await wc.executeJavaScript(`(()=>{
      const img=document.getElementById('petImg');
      return {src:img.getAttribute('src'),w:img.naturalWidth,alt:img.alt,
        visible:!!img.getClientRects().length,ver:document.querySelector('.ver').textContent,
        badge:document.getElementById('formBadge').textContent};
    })()`);
    log(JSON.stringify(frame));
    if(delay<400 && frame.visible) throw Error('存档确认前提前展示了立绘');
    if(delay>400 && (!frame.visible || !frame.w || frame.src!==expected)) throw Error('首帧未正确显示');
  }
  // 通过正式预加载脚本验证失败时不扣物品、无须重启即可重试，兼顾满级与新档。
  if(archive.includes('v2.8.6')||withGift){
    const counts=await wc.executeJavaScript(`(async()=>{
      const read=()=>document.querySelector('[data-food=apple] .fcount').textContent;
      const feed=async()=>{
        document.querySelector('[data-act=feed]').click();
        const pending=read();
        for(let i=0;i<100&&document.getElementById('petLayer').inert;i++)
          await new Promise(resolve=>setTimeout(resolve,25));
        return [pending,read()];
      };
      const failed=await feed();
      const tip=document.getElementById('toast').textContent;
      return [failed,tip,await feed()];
    })()`);
    log(JSON.stringify(counts));
    if(counts[0].join()!=='×3,×3'||!counts[1].includes('存档被占用')||counts[2].join()!=='×3,×2'||
       sample.inventory.apple!==2||sample.pet.exp!==(high?0:20)||sample.pet.intimacy!==1)
      throw Error('正式包喂食失败恢复异常');
  }
  // 通过正式包的预加载脚本投递模拟邀请，未点击时不应向主进程发送任何确认。
  const withBag=withPacts||archive.includes('v2.8.');
  if (archive.includes('v2.6.1')||archive.includes('v2.6.2')||withBag) {
    let accepted=0, rejected=0, own;
    handle('net:accept',(id,pet)=>{accepted=id;own=pet;return true;});
    handle('net:reject',id=>{rejected=id;return true;});
    const pet=rules.battlePet({...sample.pet,name:'应龙',templateId:6},'visitor');
    wc.send('net:message',{t:'hello',inviteId:17,mode:'free',pet});
    await wait(200);
    const open=await wc.executeJavaScript(`document.getElementById('inviteCard').open && document.getElementById('battleLayer').hidden`);
    if (!open || accepted || rejected) throw Error('邀请未经用户确认');
    await wc.executeJavaScript(`document.getElementById('inviteNo').click()`);
    await wait(150);
    if (rejected!==17 || accepted) throw Error('未拒绝正确的邀请');
    wc.send('net:message',{t:'inviteClosed',inviteId:17,reason:'decline'});
    await wait(100);
    if (await wc.executeJavaScript(`document.getElementById('inviteCard').open`)) throw Error('邀请卡未关闭');
    log('正式包邀请等待与拒绝验证通过');
    // 新档另测手动接受，应战接口返回成功但尚未送达 ready 时也必须等待。
    if (!high) {
      wc.send('net:message',{t:'hello',inviteId:18,mode:'free',pet});
      await wait(150);
      await wc.executeJavaScript(`document.getElementById('inviteYes').click()`);
      await wait(150);
      if (accepted!==18 || !own || !await wc.executeJavaScript(`document.getElementById('battleLayer').hidden`))
        throw Error('确认阶段异常');
      wc.send('net:message',{t:'ready',mode:'free',seed:57,fighters:[own,pet]});
      await wait(200);
      if (!await wc.executeJavaScript(`!document.getElementById('battleLayer').hidden && !document.getElementById('inviteCard').open`))
        throw Error('应战后未开局');
      log('正式包确认后开局验证通过');
      if(scalable){
        // 档位变动不应重建倒计时、重置轮次或者遮挡按钮。
        const sequence=[['bSmaller',750,517],['bSmaller',600,413],['bSmaller',450,310],
          ['bSmaller',320,220],['bLarger',450,310],['bResetSize',900,620]];
        for(const [id,w,h] of sequence){
          await wc.executeJavaScript(`document.getElementById('${id}').click()`);
          // 隐藏的透明窗口不会收到前台重绘通知，主动请求一帧，保持窗口不可见。
          await wait(100);
          wc.invalidate();
          await wc.capturePage(undefined,{stayHidden:true,stayAwake:true});
          // 窗口和页面的 resize 分开送达，等待页面绘制到目标尺寸，避免后台机器渲染延迟。
          const synced=await wc.executeJavaScript(`(async()=>{
            for(let i=0;i<80;i++){
              const view=document.getElementById('battleContent').getBoundingClientRect();
              if(Math.abs(innerWidth-${w})<=1&&Math.abs(innerHeight-${h})<=1&&Math.abs(view.bottom-innerHeight+1)<2)return true;
              await new Promise(resolve=>setTimeout(resolve,25));
            }
            return false;
          })()`);
          const size=win.getSize();
          const ready=await wc.executeJavaScript(`(()=>{
            const skill=document.querySelector('[data-slot]:enabled');
            const r=skill.getBoundingClientRect();
            return skill.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))&&
              document.getElementById('bTurn').textContent==='第 1 回合'&&
              document.getElementById('bClock').textContent.includes('秒')&&
              Math.abs(document.getElementById('battleContent').getBoundingClientRect().bottom-innerHeight+1)<2;
          })()`);
          log('对战缩放 '+id+' '+size.join('×')+' '+ready);
          if(!synced||!ready||Math.abs(size[0]-w)>1||Math.abs(size[1]-h)>1){
            const detail=await wc.executeJavaScript(`(()=>{
              const r=document.querySelector('[data-slot]:enabled').getBoundingClientRect();
              return [innerWidth,innerHeight,document.getElementById('bTurn').textContent,document.getElementById('bClock').textContent,
                r.toJSON(),document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.outerHTML.slice(0,150),
                document.getElementById('battleContent').getBoundingClientRect().toJSON()];
            })()`);
            throw Error('原生战斗窗口尺寸异常 '+JSON.stringify([win.getContentSize(),detail]));
          }
        }
      }
    }
  }
  // 在正式包中检查新背包入口与图片路径，测试期间不动用实际库存。
  if (high && withBag) {
    win.setSize(840,620);
    const labels=await wc.executeJavaScript(`(async()=>{
      document.querySelector('[data-act=stats]').click();
      document.querySelector('[data-tab=bag]').click();
      await document.querySelector('#bagDetail img').decode();
      return [...document.querySelectorAll('#bagGroups button')].map(b=>b.firstChild.textContent.trim());
    })()`);
    if(labels.join()!=='全部,食物,装备,材料,宝箱,称号') throw Error('背包分类有误');
    log('正式包背包分类及宝箱图片通过');
    if(panelScale){
      // 通过游戏实际按钮逐档改变隐藏窗口大小，检查最后一个标签和开箱入口的中心点。
      win.setResizable(true);
      win.setMinimumSize(sizing.minimum.width,sizing.minimum.height);
      for(const [id,w,h] of [['pSmaller',700,517],['pSmaller',560,413],['pSmaller',420,310],
        ['pSmaller',320,220],['pLarger',420,310],['pResetSize',840,620]]){
        await wc.executeJavaScript(`document.getElementById('${id}').click()`);
        await wait(120);
        wc.invalidate();
        await wc.capturePage(undefined,{stayHidden:true,stayAwake:true});
        const hit=await wc.executeJavaScript(`(async()=>{
          for(let n=0;n<80;n++){
            const ready=Math.abs(innerWidth-${w})<=1&&Math.abs(innerHeight-${h})<=1;
            if(ready&&['#closePanel','[data-tab=settings]','[data-use=chest]','#pResetSize'].every(selector=>{
              const b=document.querySelector(selector);
              const r=b.getBoundingClientRect();
              return b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
            }))return true;
            await new Promise(resolve=>setTimeout(resolve,25));
          }
          return false;
        })()`);
        const [width,height]=win.getSize();
        log('控制面板缩放 '+id+' '+width+'×'+height+' '+hit);
        if(!hit||Math.abs(width-w)>1||Math.abs(height-h)>1)throw Error('面板尺寸或点击区域异常');
      }
    }
    if(withGift){
      const code=fs.readFileSync(path.join(root,'.tmp/level-editor',withSeals?'gift-seals.txt':withPacts?'gift-pact.txt':withScales?'gift-scales.txt':'gift-test.txt'),'utf8');
      const ok=await wc.executeJavaScript(`(async()=>{
        document.querySelector('[data-page=gift]').click();
        const field=document.getElementById('giftCode');
        field.value=${JSON.stringify(code)};
        field.dispatchEvent(new Event('input'));
        const button=document.getElementById('giftSubmit');
        for(const label of ['可领取','已领取']){
          button.click();
          for(let i=0;i<80&&!document.querySelector('#giftNotice').textContent.includes(label);i++)
            await new Promise(resolve=>setTimeout(resolve,20));
          if(!document.querySelector('#giftNotice').textContent.includes(label))return false;
        }
        return document.querySelectorAll('.gift-item').length===${withSeals?19:withPacts?17:withScales?16:15};
      })()`);
      if(!ok||sample.bag.gifts.ids.length!==1||sample.inventory.apple!==5)throw Error('正式包礼包桥接失败');
      if(withSeals&&(sample.pacts.seals.trial!==2||sample.pacts.seals.royal!==3))throw Error('召唤符未到账');
      if(withPacts&&sample.pacts.earned!==(third?15:12))throw Error('召唤令未到账');
      if(withScales&&sample.bag.gifts.scales!==6)throw Error('逆鳞未到账');
      log('正式包'+(withSeals?'十九':withPacts?'十七':withScales?'十六':'十五')+'项礼包预览、领取及满级跳过经验通过');
    }
    // 发行包默认编队应带当前模板，真实点击换宠时禁止提前解锁下一条指令。
    // 修复版沿用三宠接力大厅，启动时仍需检查该入口。
    if(archive.includes('v2.8.5')||archive.includes('v2.8.6')||withGift){
      handle('net:practice',()=>true);
      handle('net:leave',()=>true);
      const selection=await wc.executeJavaScript(`(async()=>{
        document.querySelector('[data-tab=arena]').click();
        document.querySelector('[data-rule=team]').click();
        document.querySelector('[data-play=ai]').click();
        document.querySelector('#beginPractice').click();
        for(let n=0;n<100&&document.getElementById('bench').hidden;n++)await new Promise(r=>setTimeout(r,40));
        const buttons=document.querySelectorAll('#bench button:enabled');
        const name=document.getElementById('trait0').textContent;
        buttons[0].click();
        const locked=!document.querySelector('#bench button:enabled');
        document.getElementById('bExit').click();
        return [buttons.length,name,locked];
      })()`);
      if(selection.join()!==(third?'2,无相,true':'2,雷鸣反震,true'))throw Error('正式包三宠接力异常 '+selection);
      log('正式包编队、被动和换宠锁定通过');
    }
  }
  // 保留旧包的启动与闯关回归能力。
  if (high && (archive.includes('v2.6.')||withBag)) {
    win.setSize(840,620);
    const boss=await wc.executeJavaScript(`(async()=>{
      document.querySelector('[data-act=stats]').click();
      document.querySelector('[data-tab=expedition]').click();
      document.querySelectorAll('.jstrip button')[4].click();
      const art=document.querySelector('.jhero img');
      await art.decode();
      const banner=new Image();
      banner.src=getComputedStyle(document.querySelector('.jhero')).backgroundImage.split('url("')[1].split('")')[0];
      await banner.decode();
      document.querySelector('.jfoot button').click();
      for(let i=0;i<50 && document.getElementById('intent').hidden;i++) await new Promise(r=>setTimeout(r,30));
      const enemy=document.getElementById('bSprite1');
      await enemy.decode();
      return [enemy.src,document.getElementById('intent').textContent];
    })()`);
    log(JSON.stringify(boss));
    if (!boss[0].includes('baize-boss.webp') || !boss[1].includes('预计出招')) throw Error('白泽预警或立绘未正确显示');
  }
}
app.whenReady().then(inspect).then(()=>app.exit(0)).catch(e=>{log(e.stack);app.exit(1);});
// 打包压缩期间资源加载较慢，给完整窗口测试预留时间。
setTimeout(()=>app.exit(2),75000);

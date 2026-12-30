/** 隐藏的真实 Electron 窗口，使用一次性会话和内存存档，不启动局域网发现。 */
const {app,BrowserWindow,ipcMain}=require('electron');
const path=require('node:path'),fs=require('node:fs');
const root=path.resolve(__dirname,'..');
const profile=fs.mkdtempSync(path.join(root,'.tmp/phone-'));
app.setPath('userData',profile);
app.setPath('sessionData',profile);
app.commandLine.appendSwitch('disable-local-storage');
app.commandLine.appendSwitch('disable-http-cache');
const game=process.env.PET_TEST_ASAR||root;
const rules=require('../electron/authority.cjs');
let save=rules.createDefaultSave();
Object.assign(save.pet,{templateId:6,element:'water',name:'应龙',level:50,branch:'armor'});
save.expedition={best:100,floor:0,cleared:Array(7).fill(0),boons:[],choices:[]};
save.chroma={earned:1,beasts:{6:{active:false,trial:false}}};
save.workshop={wins:3,beasts:{6:{active:false,mastered:false}}};
save.pet.loadouts={6:['surge','bubble','tidal','finalTide']};
// 低等级场景独立验证挂机开关，避免为了调级操作任何真实数据。
if(process.env.PHONE_LOW==='yes')save=rules.createDefaultSave();
const solo=new rules.Expedition(()=>save,next=>{rules.validateSave(next);save=next;},rules.battlePet,()=>true);
let win,me;
const state=globalThis.testState={read:()=>save,commands:[],fail:false};
app.whenReady().then(async()=>{
  win=new BrowserWindow({show:false,frame:false,width:840,height:620,webPreferences:{
    partition:'phone-check',sandbox:true,contextIsolation:true,nodeIntegration:false,
    backgroundThrottling:false,preload:path.join(game,'electron/preload.cjs')}});
  const send=(ch,m)=>win.webContents.send(ch,m);
  const service=require('../electron/phone.cjs').phoneService(path.join(game,'dist'),
    m=>send('phone:event',m),()=>['127.0.0.1']);
  app.on('before-quit',service.stop);
  const handle=(name,fn)=>ipcMain.handle(name,(event,...args)=>{
    if(event.sender!==win.webContents||event.senderFrame!==win.webContents.mainFrame)throw Error('测试来源错误');
    return fn(...args);
  });
  handle('phone:control',m=>service.control(m));
  handle('save:load',()=>save);
  handle('save:save',async(data,action)=>{
    // 人为延长一次确认，以便手机与电脑落在同一笔喂食的提交窗口。
    if(state.slow&&action?.food)await new Promise(ok=>setTimeout(ok,450));
    const next=rules.advance(save,data,action,action==='boot',null,data.pet.lastSeen);
    rules.validateSave(next);
    if(state.fail&&action?.food){state.fail=false;throw Error('EBUSY: 模拟占用');}
    save=next;return true;
  });
  handle('pve:play',m=>solo.play(m));
  for(const ch of ['win:mode','win:top','win:opacity','net:profile','net:practice','net:leave'])handle(ch,()=>true);
  handle('net:start',p=>{me=p;return {protocol:6,version:'2.11.0'};});
  handle('net:state',()=>({peers:[],listening:true}));
  const other=rules.battlePet({...save.pet,name:'<img onerror=x>',templateId:7,element:'fire'},'other');
  // 用模拟好友校验双端的邀请和指令；回合结算不会写入真实网络。
  state.invite=()=>send('net:message',{t:'hello',mode:'free',pet:other,inviteId:83});
  state.cancel=()=>send('net:message',{t:'cancel',loser:1,reason:'disconnect'});
  handle('net:accept',id=>{
    if(id!==83)return false;
    send('net:message',{t:'ready',mode:'free',seed:57,strategy:true,fighters:[rules.battlePet(save.pet,me.id),{...other,name:'朱厌'}]});
    return true;
  });
  handle('net:send',m=>{state.commands.push(m);return true;});
  handle('net:reject',inviteId=>{send('net:message',{t:'inviteClosed',inviteId,reason:'decline'});return true;});
  await win.loadFile(path.join(game,'dist/index.html'));
});

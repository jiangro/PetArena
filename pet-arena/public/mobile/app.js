/** 手机端只展示电脑确认的画面，密钥和游戏信息仅在当前页面内存中保留。 */
'use strict';
const screenEl=document.getElementById('screen'),toast=document.getElementById('toast');
let key='',revision=0,deadline=0,busy=false,offline=false,clockTimer,tipTimer,poll,resync=false;
const sleep=ms=>new Promise(ok=>setTimeout(ok,ms));
function tip(msg,hold=false){
  clearTimeout(tipTimer);
  toast.textContent=msg;
  if(!hold)tipTimer=setTimeout(()=>toast.textContent='',2100);
}
/** 连接中、等待批准和断开后均不显示可操作的旧画面。 */
function status(title,detail,pin=''){
  screenEl.innerHTML='<div class="connect"><img src="/yinglong.png" alt=""><h1></h1><strong></strong><p></p></div>';
  screenEl.querySelector('h1').textContent=title;
  screenEl.querySelector('strong').textContent=pin;
  screenEl.querySelector('p').textContent=detail;
}
function end(){
  key='';clearTimeout(clockTimer);tip('');
  status('连接已结束','请在电脑「设置 → 手机互联」重新生成二维码，使用系统相机扫码。');
}
/** 只在当前秒结束时更新显示，裁决始终由游戏执行。 */
function tick(){
  clearTimeout(clockTimer);
  const c=document.getElementById('clock');
  if(!c||!deadline)return;
  const ms=Math.max(0,deadline-performance.now()),sec=Math.ceil(ms/1000);
  c.style.setProperty('--angle',sec*6+'deg');
  c.classList.toggle('urgent',sec<=10);
  c.querySelector('b').textContent=sec;
  if(sec)clockTimer=setTimeout(tick,ms-(sec-1)*1000+2);
}
/** 同一版本的命令响应与长轮询可能乱序，旧画面不覆盖新状态。 */
function show(data){
  if(!key||data.phase!=='live'||revision>=data.revision)return;
  revision=data.revision;
  // 进入另一页面时移除上次操作提示，避免遮住技能或确认按钮。
  tip('');
  const old=screenEl.querySelector('section'),sheet=screenEl.querySelector('article');
  const prev=old?.dataset.page,scroll=old?.scrollTop,position=sheet?.scrollTop;
  // 仅安装桌面固定模板。玩家昵称与战报在生成时已转义，页面禁止内联脚本。
  // 只更新发生变化的区域，保留已解码的立绘、导航触摸状态和滚动位置。
  const template=document.createElement('template');
  template.innerHTML=data.html;
  const incoming=Array.from(template.content.children);
  incoming.forEach((next,i)=>{
    const existing=screenEl.children[i];
    if(!existing)screenEl.append(next);
    else if(!existing.isEqualNode(next))existing.replaceWith(next);
  });
  while(screenEl.children.length>incoming.length)screenEl.lastElementChild.remove();
  const next=screenEl.querySelector('section'),layer=screenEl.querySelector('article');
  if(next&&next.dataset.page===prev)next.scrollTop=scroll||0;
  if(layer&&layer.ariaLabel===sheet?.ariaLabel)layer.scrollTop=position||0;
  deadline=data.remaining===null?0:performance.now()+data.remaining;
  tick();
  const note=screenEl.querySelector('[data-note]');
  if(note)tip(note.textContent);
}
/** 长轮询断线只补读快照。消费指令即使没有收到响应也绝不自动重发。 */
async function request(url,body,token,ms){
  const controller=new AbortController();
  if(url==='/sync'&&!body.action)poll=controller;
  const timeout=setTimeout(()=>controller.abort(),ms);
  try{
    // 图片仍在载入时，优先送出玩家指令，避免新场景的立绘占满浏览器请求队列。
    const r=await fetch(url,{method:'POST',priority:body.action?'high':'auto',cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal,
      headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)});
    if(r.status===409)return {phase:'stale'};
    if(!r.ok){end();return {};}
    return await r.json();
  }finally{clearTimeout(timeout);}
}
async function follow(){
  let since=0;
  while(key){
    try{
      const data=await request('/sync',{revision},key,7000);
      if(!key)break;
      const resumed=offline;
      offline=false;since=0;
      show(data);
      if(resumed)tip('已恢复连接');
      if(data.phase==='loading')await sleep(120);
      // 点击响应和订阅响应并行，先安装点击结果，再用新版本号续订。
      if(busy&&data.phase==='idle')await sleep(30);
    }catch{
      if(!key)break;
      if(resync){resync=false;continue;}
      since||=Date.now();
      offline=true;tip('连接中断，正在重新同步…',true);
      if(Date.now()-since>90000){end();break;}
      await sleep(1200);
    }
  }
}
screenEl.addEventListener('click',async e=>{
  const b=e.target.closest('button[data-a]');
  if(!b||busy||offline||!key||b.disabled)return;
  const action=b.dataset.a;
  busy=true;screenEl.classList.add('busy');
  try{
    const data=await request('/sync',{revision,action},key,16000);
    if(data.phase==='stale')tip('画面已更新，请重新选择');
    else show(data);
  }catch{
    if(action==='unlink')end();
    else tip('暂未收到回执，请先核对当前状态');
  }finally{busy=false;screenEl.classList.remove('busy');}
});
/** 用一次性片段换取独立会话，清除地址栏中的凭证，刷新后需重新授权。 */
async function pair(){
  const ticket=location.hash.slice(1);
  history.replaceState(null,'','/');
  if(!/^[a-f0-9]{64}$/.test(ticket))return end();
  status('连接电脑','正在验证二维码…');
  try{
    const data=await request('/pair',{},ticket,9000);
    if(!data.key)return end();
    key=data.key;
    status('等待电脑确认','请在电脑端核对上方数字，确认后即可操作宠物。',data.pin);
    await follow();
  }catch{end();}
}
// 系统唤醒和网络恢复后优先重新读状态，不补发离线点击。
function reconnect(){
  tick();
  if(!key||!poll||poll.signal.aborted)return;
  resync=true;
  poll.abort();
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)reconnect();});
window.addEventListener('online',reconnect);
window.addEventListener('offline',()=>{
  if(!key)return;
  offline=true;tip('连接中断，正在重新同步…',true);
  poll?.abort();
});
void pair();

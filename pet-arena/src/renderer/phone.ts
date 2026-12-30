import {PhoneView,type PhoneHooks} from './phone-view';
import './phone.css';

/** 仅由本机主进程推送的配对状态和单次点击。 */
type Phase={phase:'off'}|{phase:'qr';qr:string;host:string;until:number}|
  {phase:'pending';pin:string;peer:string;until:number}|{phase:'live';session:string;peer:string;until:number};
export type PhoneEvent=Phase|{phase:'press';id:string;session:string;revision:number;action:string};
let phase:Phase={phase:'off'},view:PhoneView|undefined,hooks:PhoneHooks;
let revision=0,last='',processing=false,scheduled=0;
let observer:MutationObserver|undefined;
const api=(op:string,options={})=>window.petAPI.phone({op,...options});

/** 写档成功、对战回放或邀请变化时合并同一轮更新，断开时完全停止。 */
export function refreshPhone(){
  if(!view||processing||scheduled)return;
  scheduled=window.setTimeout(()=>{scheduled=0;publish();},16);
}
function publish(id?:string,note=''){
  if(!view||phase.phase!=='live'||processing)return;
  const html=view.render();
  if(!id&&html===last)return;
  last=html;
  const deadline=hooks.arena.handset().deadline;
  const remaining=deadline?Math.max(0,deadline-performance.now()):null;
  // 提示语仅来自此模块定义的固定文案，写档失败绝不回显底层异常。
  void api('frame',{session:phase.session,id,revision:++revision,remaining,
    html:html+(note?`<span hidden data-note>${note}</span>`:'')}).catch(()=>api('stop'));
}
/** 对照重新生成的页面，再次校验当前回合与可用入口；电脑先操作后拒绝过期点击。 */
async function press(e:Extract<PhoneEvent,{phase:'press'}>){
  if(!view||phase.phase!=='live'||e.session!==phase.session||processing)return;
  const target=view;
  processing=true;
  let note='';
  try{
    const fresh=target.render(),active=fresh.includes('<article')?fresh.slice(fresh.indexOf('<article')):fresh;
    if(e.revision!==revision||fresh!==last||!active.includes('data-a="'+e.action+'"'))note='画面已变化，请重新选择';
    else if(hooks.busy())note='电脑正在保存，请稍后重试';
    else if(e.action==='unlink')await api('stop');
    else note=await target.press(e.action)||'';
  }catch{note='操作未完成，请核对电脑提示与当前状态';}
  finally{
    if(view===target){
      processing=false;
      publish(e.id,note);
    }
  }
}
/** 设置页内核对配对数字，不创建额外窗口，隐藏后仍可从此处收回授权。 */
export function phonePanel(){
  const el=document.getElementById('phonePanel');
  if(!el)return;
  const s=phase;
  const stop='<button id="phoneStop" class="btn">关闭互联</button>';
  let text='';
  if(s.phase==='off')text='<p>同一可信局域网内扫码操作宠物和对战。使用 HTTP 明文传输，请勿在公共网络开启。</p><button class="btn primary" id="phoneStart">生成连接二维码</button>';
  if(s.phase==='qr')text=`<div class="phoneCode"><img src="${s.qr}" alt="配对二维码"><div>用手机系统相机扫码，在浏览器中打开。<p>${s.host} · 两分钟内有效</p>${stop}</div></div>`;
  if(s.phase==='pending')text=`<p>${s.peer} 请求连接。请先核对手机上的配对数字。</p><strong>${s.pin}</strong><button class="btn primary" id="phoneYes">允许连接</button> ${stop}`;
  if(s.phase==='live')text=`<p>已授权 ${s.peer} · 最长 8 小时，失联 90 秒自动关闭。</p>${stop}`;
  el.innerHTML='<b>手机互联</b>'+text;
  const start=el.querySelector<HTMLButtonElement>('#phoneStart');
  if(start)start.onclick=async()=>{
    start.disabled=true;
    try{
      const ips=await api('list') as string[];
      if(!ips.length)throw Error();
      el.innerHTML='<b>手机互联</b><p>请选择与手机在同一网络的电脑地址。仅限可信网络。</p>';
      const open=async(ip:string)=>{
        el.querySelectorAll('button').forEach(b=>b.disabled=true);
        try{await api('start',{ip});}
        catch{el.innerHTML='<p>启动失败，请检查局域网或重新打开设置。</p>';}
      };
      if(ips.length===1)return open(ips[0]);
      for(const ip of ips){
        const b=document.createElement('button');
        b.className='btn';b.textContent=ip;b.onclick=()=>open(ip);el.append(b);
      }
    }catch{start.disabled=false;start.textContent='未找到局域网地址，点击重试';}
  };
  const yes=el.querySelector<HTMLButtonElement>('#phoneYes');
  if(yes&&s.phase==='pending')yes.onclick=()=>{yes.disabled=true;void api('approve',{pin:s.pin,peer:s.peer});};
  const off=el.querySelector<HTMLButtonElement>('#phoneStop');
  if(off)off.onclick=()=>void api('stop');
}
/** 配对成功才订阅回合与提示变化。忽略动画画布和桌宠逐帧变换。 */
export function bindPhone(callbacks:PhoneHooks){
  hooks=callbacks;
  window.petAPI.onPhone?.(event=>{
    if(event.phase==='press'){void press(event);return;}
    phase=event;
    phonePanel();
    observer?.disconnect();
    clearTimeout(scheduled);scheduled=0;
    revision=0;last='';processing=false;view=undefined;
    if(event.phase!=='live')return;
    view=new PhoneView(hooks);
    observer=new MutationObserver(refreshPhone);
    for(const id of ['inviteCard','battleLayer','bResult','bSkills','bLog','bHp0','bHp1','bTurn','climate','intent','bArmor','bResultDesc']){
      observer.observe(document.getElementById(id)!,{attributes:true,attributeFilter:['hidden','open','disabled'],
        childList:true,subtree:!['battleLayer','inviteCard'].includes(id)});
    }
    publish();
  });
}

/** 所有点击仅演示本页的视觉状态。无网络、摄像头、存档或设备权限。 */
const $=id=>document.getElementById(id);
// 背景和图标均内嵌在本地稿件中，断网打开也能预览。
for(const [key,file] of Object.entries({land:'land',water:'astral-nexus',fire:'ember-forge'})){
  document.documentElement.style.setProperty('--'+key,'url('+images[file]+')');
}
const paths={
 pet:'M5 12C2 14 0 8 3 8S8 11 5 12ZM9 8C6 8 5 2 8 2S12 8 9 8ZM15 8C12 8 13 2 16 2S18 8 15 8ZM19 12C16 11 18 7 21 8S22 14 19 12ZM5 18Q12 4 19 18Q19 23 12 20Q5 23 5 18Z',
 bag:'M4 10Q4 5 9 5H15Q20 5 20 10V21H4ZM9 5V2H15V5M8 21V14H16V21M9 10H15',
 journey:'M1 20L9 6L17 20ZM14 14L17 9L23 20H17M6 12L9 14L12 12M9 6V2H15L13 5H9',
 fight:'M4 3L8 4L19 15L15 19L4 8ZM13 20L20 13M17 17L22 22M14 7L17 4L21 3L20 7L17 10M4 13L11 20M2 22L10 14',
 skin:'M3 5L8 8L12 4L16 8L21 5L19 17L12 21L5 17ZM7 12L10 14M17 12L14 14M11 17H13',
 pc:'M2 4H22V17H2ZM12 17V21M8 21H16',right:'M9 5L16 12L9 19',back:'M15 5L8 12L15 19',close:'M5 5L19 19M19 5L5 19',
 hp:'M12 21L3 12Q-1 5 6 4Q9 3 12 7Q16 1 21 6Q24 9 20 13Z',atk:'M3 21L9 15M4 12L12 20M7 14L16 4L21 3L20 8L10 17',def:'M12 2L21 6V12Q20 19 12 22Q4 19 3 12V6ZM12 6V18',spd:'M14 2L4 14H11L10 22L20 9H13Z',
 food:'M2 11H22Q21 20 12 20Q3 20 2 11ZM8 22H16M7 8Q3 6 8 3M13 8Q9 6 14 2M18 8Q15 6 19 4',
 book:'M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21',
 idle:'M20 15A9 9 0 0 1 9 3A9 9 0 1 0 20 15ZM17 2L18 6L22 7L18 8L17 12L16 8L12 7L16 6Z',
 rain:'M6 15C0 15 1 7 6 7C9 0 17 2 18 8C24 9 23 15 19 15ZM8 18L7 21M13 18L12 21M18 18L17 21',
 scan:'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15M5 12H19',spark:'M12 2L15 9L22 12L15 15L12 22L9 15L2 12L9 9Z',
 swap:'M3 8H20L15 3M21 16H4L9 21',check:'M4 13L10 19L21 5'
};
const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
const img=k=>`<img src="${images[k]}" alt="">`;
const btn=(a,label,c='')=>`<button data-a="${a}" class="${c}">${label}</button>`;
const tabs=[['pet','宠物'],['bag','背包'],['journey','闯关'],['fight','对战'],['skin','形象']];
const demos=[['pair','扫码连接'],['pet','宠物首页'],['feed','喂食确认'],['bag','分类背包'],['journey','独自闯关'],['fight','对战邀请'],['duel','回合选招'],['skin','形象图鉴']];
const inventory=[foods.map((f,i)=>[f.id,f.name,[8,5,4,2,3,1,6,4,3,2,5,2][i]]),
 [['crystal','灵晶',128],['reverseScale','烛龙逆鳞',2],['part0','齿轮组',3],['part1','灵能炉心',1],['part2','合金甲片',4]],
 [['jade','九尾灵玉',1],['plate','朱厌战甲',1],['antler','白泽灵佩',1]],[['chest','山海灵宝箱',5]],[['buddy','朝夕相伴',1],['summit','百层之巅',1]]];
let page='pet',active=0,skin=0,view=0,tint=0,group=0,choice=8,hunger=56,love=128,realm=0,rank=0;
let timer,delay,toastTimer,clock=60,waiting=false,round=1,other='zhuyan0',enemy='朱厌',source='fight',last='',peerHp=82,historyLog=[];
const art=(i=active,t=skin)=>list[i].key+t;
const head=(title='桌宠擂台')=>`<header>${img('crest')}<h2>${title}</h2>${btn('device','<i></i>青岚的电脑 '+icon('right'),'device')}</header>`;
const title=(t,r='')=>`<h3><i></i>${t}<small>${r}</small></h3>`;
const seg=(names,sel,a)=>`<div class="seg">${names.map((n,i)=>btn(a+':'+i,n,i===sel?'sel':'')).join('')}</div>`;
/** 宠物首页使用游戏中的立绘、天赋、技能和形态数值。 */
function home(){
  const p=list[active],s=p.stats[skin];
  return `<div class="hero"><div class="name"><h1>${p.forms[skin]}</h1><span class="type">${p.type}系</span> Lv.50
    <p>终焉形态 · ${['铁壁型','异色 +5%','机铠 +10%'][skin]}</p></div>
    <div class="beast">${img(art())}</div>${btn('skin',icon('swap')+' 切换','switch')}
    ${btn('trait',icon('spark')+p.trait[0]+icon('right'),'trait')}</div>
    <div class="paper"><div class="stats">${['hp','atk','def','spd'].map((k,i)=>`<div>${icon(k)}${['生命','攻击','防御','速度'][i]}<b>${s[k]}</b></div>`).join('')}</div>
    ${title('日常养成','亲密度　'+love)}
    <div class="inline">饱食度 <strong>${hunger} / 100</strong></div><div class="track"><i style="width:${hunger}%"></i></div>
    <div class="pair">${btn('feed',icon('food')+'喂食','primary')}${btn('idle',icon('idle')+'挂机')}</div>
    ${title('出战技能','点按查看详情')}<div class="skillrow">${p.moves.map((m,i)=>btn('skill:'+i,img(m.id)+m.name)).join('')}</div></div>`;
}
/** 物品缩略图保留数量角标，选择与使用分开。 */
function grid(items,a,selected=-1){
  return `<div class="grid">${items.map(([k,name,n],i)=>btn(a+':'+i,`<div>${img(k)}<small>×${n}</small></div>${name}`,selected===i?'on':'')).join('')}</div>`;
}
function bag(){
  return `<div class="pad"><div class="banner">${img('chest')}<small>山海行囊</small><h1>我的背包</h1>${img('crystal')} 灵晶　<b>128</b></div>
    ${seg(['食物','材料','装备','宝箱','称号'],group,'group')}
    ${title(['食物','进化材料','秘境装备','宝箱','称号'][group],inventory[group].length+' 种')}
    ${grid(inventory[group],'item')}</div>`;
}
function wardrobe(){
  const p=list[view];
  return `<div class="pad">${seg(['原色','异色 +5%','机铠 +10%'],tint,'tint')}
    <div class="portrait">${img(art(view,tint))}<h2>${p.forms[tint]}</h2><small>${p.type}系　·　Lv.50　·　${p.trait[0]}</small></div>
    ${title('山海异兽','已解锁形象示例')}<div class="roster">${list.map((q,i)=>btn('view:'+i,img(art(i,tint))+q.name,i===view?'on':'')).join('')}</div>
    ${btn('wear',view===active&&tint===skin?icon('check')+' 当前出战':'切换为'+p.forms[tint],'primary full')}</div>`;
}
/** 选关只展示示例进度，战斗页由样例回合切换。 */
const stages=['jiuweihu','bifang','kuiniu','zhuyan','baize','yinglong','zhulong'];
function journey(){
  const r=realms[realm];
  return `<div class="pad">${seg(['山海秘境','挑战塔','机关城'],0,'route')}
    <div class="scene" style="--scene:url(${images[['ember-forge','verdant-grove','astral-nexus'][r.scene]]})">
    ${img(stages[realm]+'0')}<small>秘境　0${realm+1}　/　07</small><h1>${r.title}</h1><b>${r.name} · ${r.trait}</b><p>${r.tip}</p></div>
    <div class="strip">${stages.map((s,i)=>btn('realm:'+i,img(s+'0'),i===realm?'on':'').replace('<button','<button aria-label="'+realms[i].title+'"')).join('')}</div>
    ${title('选择难度','普通推荐 Lv.'+r.level)}${seg(['普通','困难','噩梦'],rank,'rank')}
    <div class="reward">${img(r.food)}<div><b>首通奖励</b><p>${foods.find(f=>f.id===r.food).name} · 灵宝箱 · 装备</p></div>${img('chest')}</div>
    ${btn('solo',icon('fight')+' 挑战首领','primary full')}</div>`;
}
function lobby(){
  return `<div class="pad">${title('收到挑战','好友邀请')}<div class="invite">${img('zhuyan0')}<h2>赤焰</h2><p>朱厌 Lv.50 · 自由对战</p><div class="pair">${btn('reject','婉拒')}${btn('duel','接受挑战','primary')}</div></div>
    ${title('我的出战') }<div class="reward">${img(art())}<div><b>${list[active].forms[skin]}　Lv.50</b><p>${list[active].type}系 · ${list[active].trait[0]}</p></div>${btn('skin','更换'+icon('right'))}</div>
    ${title('对战模式')}<div class="modes">${['自由对战','公平竞技','随机乱斗','三宠接力'].map((n,i)=>btn('mode:'+i,img(['zhuyan0','yinglong0','jiuweihu0','kuiniu0'][i])+n)).join('')}</div></div>`;
}
/** 用演示计时和模拟回执比较选招前、等待及下一回合。 */
function duel(){
  const p=list[active],online=source==='fight';
  const hud=(name,hp,r)=>`<div class="hud ${r?'foe':''}"><b>${name}</b> <small>Lv.${r&&!online?realms[realm].level:50}</small><div class="track"><i style="width:${hp}%"></i></div>${hp}%</div>`;
  // 秘境的对战背景与选关图保持一致。
  const background=online?'astral-nexus':['ember-forge','verdant-grove','astral-nexus'][realms[realm].scene];
  return `<div class="war" style="--battle:url(${images[background]})">
    <header>${btn('exit',icon('back')+' 返回')}<b>${online?'自由对战':realms[realm].title}</b>${btn('log',icon('book')+' 战报')}</header>
    <div class="arena"><div class="hudline">${hud(p.name,89,false)}<div id="clock"></div>${hud(enemy,peerHp,true)}</div>
    <div class="weather">第 ${round} 回合${online&&active===0?'　·　'+icon('rain')+' 暴雨　水系 +20%':''}</div>
    <div class="combatants">${img(art())}<b>VS</b>${img(other)}</div></div>
    <div class="orders"><div class="inline"><b>${waiting?'已出招，等待对方…':last||'请选择本回合的招式'}</b>${btn('exit',online?'认输':'撤退')}</div>
    <div class="skills">${p.moves.map((m,i)=>btn('cast:'+i,img(m.id)+`<span><b>${m.name}</b><small>${m.power?'威力 '+m.power:'辅助'}　PP ${m.pp}</small></span>`,last===m.name&&waiting?'on':'')).join('')}</div>
    <footer>${icon('pc')} 青岚的电脑　·　模拟对战</footer></div></div>`;
}
function tick(){
  const c=$('clock');
  if(!c)return;
  c.style.setProperty('--angle',clock*6+'deg');
  c.className=clock<=10?'urgent':'';
  c.innerHTML=source==='fight'?`<b>${clock}</b>${waiting?'等待':'出招'}`:'<b>∞</b>不限时';
}
function render(){
  const index=tabs.findIndex(t=>t[0]===page);
  $('screen').innerHTML=page==='duel'?duel():head(index>0?['','我的背包','独自闯关','对战大厅','形象图鉴'][index]:'桌宠擂台')+
    '<section>'+({pet:home,bag,journey,fight:lobby,skin:wardrobe})[page]()+'</section><nav>'+
    tabs.map(([id,n])=>btn(id,icon(id)+n,id===page?'sel':'')).join('')+'</nav>';
  if(page==='duel')tick();
  mark(page);
}
function mark(key){
  document.querySelectorAll('#guide button').forEach(b=>b.classList.toggle('sel',b.dataset.a===key));
}
function closeSheet(){ $('overlay').innerHTML='';mark(page); }
function sheet(name,body){
  $('overlay').innerHTML=`<div class="shade"><article role="dialog" aria-label="${name}"><div class="handle"></div><div class="inline"><h2>${name}</h2>${btn('close',icon('close'),'x').replace('<button','<button aria-label="关闭"')}</div>${body}</article></div>`;
}
function toast(s){
  clearTimeout(toastTimer);
  $('toast').textContent=s;
  toastTimer=setTimeout(()=>$('toast').textContent='',1800);
}
function food(){
  const f=foods[choice];
  sheet('喂食',`<div class="foodline">${img(f.id)}<div><h2>${f.name}</h2><p>饱食度 +15　亲密度 +1</p><small>${f.note} · 满级不再获得经验</small></div></div>
    ${grid(inventory[0],'pick',choice)}${btn('serve',hunger>=80?'已经吃饱了':'喂食一份　·　剩余 '+inventory[0][choice][2]+' 份','primary full')}`);
  mark('feed');
}
/** 扫码后的授权状态单独预览，不生成任何有效凭证。 */
function pairing(){
  sheet('连接电脑',`<div class="link">${icon('scan')}<h2>青岚的电脑</h2><p>已扫描桌宠擂台二维码<br>请核对电脑上的配对数字</p><strong>6 8 2 5</strong><p>允许操作宠物、背包和战斗<br>可随时在电脑端断开连接</p></div>${btn('approve','模拟电脑确认','primary full')}<footer>界面预览 · 未连接真实设备</footer>`);
  mark('pair');
}
function start(online){
  source=online?'fight':'journey';page='duel';round=online?3:1;
  clock=60;last='';peerHp=online?82:100;waiting=false;
  other=online?'zhuyan0':stages[realm]+'0';enemy=online?'朱厌':realms[realm].name;
  historyLog=[online?'已接受赤焰的挑战，双方进入擂台。':'进入'+realms[realm].title+'。'];
  render();
  if(online)timer=setInterval(()=>{
    clock--;tick();
    if(clock<=0){clearInterval(timer);sheet('本回合结束','<p>演示倒计时已结束。</p>'+btn('duel','重新预览','primary full'));}
  },1000);
}
/** 导航及弹层演示只修改内存变量，刷新页面恢复初始值。 */
function act(a){
  const [key,value]=a.split(':'),i=Number(value),p=list[active];
  if(tabs.some(t=>t[0]===a)||['duel','solo','pair','feed'].includes(a)){
    clearInterval(timer);clearTimeout(delay);closeSheet();$('toast').textContent='';
    page=a==='feed'||a==='pair'?'pet':a;
    if(page==='skin'){view=active;tint=skin;}
    if(a==='duel'||a==='solo')return start(a==='duel');
    render();
    if(a==='feed')food();
    if(a==='pair')pairing();
    return;
  }
  switch(key){
    case 'close':return closeSheet();
    case 'device':return sheet('设备连接',`<div class="foodline">${icon('pc')}<div><h2>青岚的电脑</h2><p>模拟连接中 · 手机预览</p></div></div>${btn('pair','查看扫码配对流程','primary full')}${btn('pair','断开并重新配对','full')}`);
    case 'approve':closeSheet();return toast('已连接 · 演示模式');
    case 'trait':return sheet(p.trait[0],'<p>'+p.trait[1]+'</p>');
    case 'idle':return sheet('挂机修炼','<p>Lv.50　已达终焉形态</p><p>当前宠物已满级，挂机修炼已结束。</p>'+btn('journey','前往闯关','primary full'));
    case 'skill':{const m=p.moves[i];return sheet(m.name,img(m.id)+'<p>'+m.desc+'</p><p>威力 '+(m.power||'—')+'　·　命中 '+m.accuracy+'　·　PP '+m.pp+'</p>');}
    case 'group':group=i;break;
    case 'item':if(!group){choice=i;return food();}return sheet(inventory[group][i][1],img(inventory[group][i][0])+'<p>持有数量　× '+inventory[group][i][2]+'</p><p>本次预览仅展示物品详情。</p>');
    case 'pick':choice=i;return food();
    case 'serve':if(hunger>=80||!inventory[0][choice][2])return toast('暂时无法喂食');
      inventory[0][choice][2]--;hunger=Math.min(100,hunger+15);love++;closeSheet();render();return toast('饱食度 +15　亲密度 +1');
    case 'view':view=i;break;
    case 'tint':tint=i;break;
    case 'wear':active=view;skin=tint;return act('pet');
    case 'realm':realm=i;break;
    case 'rank':rank=i;break;
    case 'route':if(i)return sheet(i===1?'挑战塔':'机关城','<p>本次预览以山海秘境展示选关与出招流程。</p>'+btn('journey','查看山海秘境','primary full'));break;
    case 'reject':return sheet('已婉拒挑战','<p>邀请已结束，双方不计胜负。</p>'+btn('pet','返回宠物首页','primary full'));
    case 'mode':return sheet(['自由对战','公平竞技','随机乱斗','三宠接力'][i],'<p>本次演示采用自由对战的回合选招界面。</p>'+btn('duel','预览自由对战','primary full'));
    case 'exit':return sheet('退出战斗预览','<p>此次演示不记录胜负，也不发放奖励。</p>'+btn(source,'确认退出','primary full'));
    case 'log':return sheet('战报',historyLog.map(m=>'<p>'+m+'</p>').join(''));
    case 'cast':if(waiting||clock<=0)return;waiting=true;last=p.moves[i].name;
      historyLog.unshift('第 '+round+' 回合　我方使用「'+last+'」。');render();
      delay=setTimeout(()=>{if(clock<=0)return;round++;clock=60;peerHp=Math.max(1,peerHp-12);waiting=false;last='请出招';render();},1600);break;
  }
  render();
}
$('guide').innerHTML=`<small>桌宠擂台　/　青岚</small><h1>掌上擂台</h1><p>手机端交互设计稿</p>${demos.map(([id,n],i)=>btn(id,'<span>0'+(i+1)+'</span>'+n+icon('right'))).join('')}<p>模拟数据 · 不连接设备<br>不会修改游戏存档</p>`;
document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(b)act(b.dataset.a);
  else if(e.target.classList.contains('shade'))closeSheet();
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeSheet();});
act(location.hash.slice(1)&&demos.some(d=>'#'+d[0]===location.hash)?location.hash.slice(1):'pet');

/** 本地技能审核页。无浏览器存储、网络请求或游戏 IPC。 */
import { moves,pets,byId,types,strong,label,color,available,legal,recommend,equipped,example,multiplier,expToNext,struggle,
  type Loadouts,type Move } from './catalog';
import { duel,options,round,names,type Match,type Fighter } from './duel';
import { Theater } from './effects';
const el=(id:string)=>document.getElementById(id)!;
const main=el('main'),overlay=el('overlay') as HTMLDialogElement;
let id=9,level=50,branch:'flame'|'armor'='flame',selected='boltLv45',filter='all',page='learn',slot=0,opponent=10;
const book:Loadouts={};
let match:Match|undefined,fx:Theater|undefined,locked=false,notice=0;
const slots=()=>equipped(id,level,book);
const player=()=>example(id,level,branch,slots());
const stageNames={lv1:'幼年',lv5:'成长',lv10f:'烈焰型',lv10d:'铁壁型',lv15:'强化',lv20:'完全体',lv30:'觉醒',lv40:'极相',lv50:'终焉'};
function toast(t:string) {
  clearTimeout(notice);el('notice').textContent=t;
  notice=window.setTimeout(()=>el('notice').textContent='',2400);
}
/** 旧图标读取游戏 WebP，两批未接入的图标按原始图集区域取景。 */
function icon(s:Move) {
  if(!s.icon)return '<span class="symbol">搏</span>';
  if(!s.icon.includes(':'))return `<img class="symbol" src="${s.icon}" alt="">`;
  const [key,num]=s.icon.split(':'),n=+num,isNew=key==='new';
  const src=isNew?'new-skills.png':'../shanhai-02/review/skills.png';
  const width=isNew?1536:1774,height=isNew?1024:887,cell=isNew?242:274;
  const x=isNew?7+n%6*256:13+n%6*295,y=isNew?7+Math.floor(n/6)*256:[13,306,601][Math.floor(n/6)];
  return `<span class="symbol" style="background-image:url('${src}');background-size:${width*100/cell}% ${height*100/cell}%;background-position:${x*100/(width-cell)}% ${y*100/(height-cell)}%"></span>`;
}
const badge=(k:Move['element'])=>`<span class="kind" style="--tone:${color[k]}">${label[k]}${k==='normal'?'':'系'}</span>`;
const power=(s:Move)=>s.id==='double'?'25×2':s.power||'—';
const chooser=(active:number)=>pets.map(p=>`<option value="${p.id}" ${active===p.id?'selected':''}>${p.name} · ${label[p.kind]}</option>`).join('');
/** 同一套等级与分支可在 12 个模板间切换。 */
function controls() {
  return `<div class="controls"><label>宠物 <select id="pet">${chooser(id)}</select></label>
    <label>等级 <input id="level" min="1" max="50" type="range" value="${level}"><output>Lv.${level}</output></label>
    <label>进化 <select id="branch" ${level<10?'disabled':''}><option value="flame">烈焰型</option><option value="armor" ${branch==='armor'?'selected':''}>铁壁型</option></select></label>
    <small>仅供试配 · 不读写游戏存档</small></div>`;
}
/** 四个出战槽可自由指定替换位置，保留最后一招避免空指令。 */
function loadout(){
  const ids=slots();
  return `<div class="heading"><h2>出战技能 <em>${ids.length} / 4</em></h2><button class="outline" id="auto">✧ 一键推荐</button></div>
    <div class="slots">${[0,1,2,3].map(i=>{
      const s=byId.get(ids[i]);return `<button class="slot ${i===slot?'active':''}" data-slot="${i}"><small>0${i+1}</small>
      ${s?icon(s)+`<b>${s.name}</b>`:'<span class="plus">＋</span><b>空位</b>'}</button>`;
    }).join('')}</div><p class="hint">选择出战位，再从下方技能库选招。当前编辑第 ${slot+1} 位。</p>`;
}
function detail(s:Move){
  const idx=slots().indexOf(s.id),can=legal(id,level,[s.id]);
  const text=idx>=0?'卸下技能':s.element!=='normal'&&s.element!==pets[id].kind?'仅'+label[s.element]+'系可学':!can?'Lv.'+s.unlock+' 解锁':slots()[slot]?'替换第 '+(slot+1)+' 位':'装备技能';
  return `<section class="detail"><div class="item">${icon(s)}<div><h2>${s.name}</h2>${badge(s.element)} <small>Lv.${s.unlock} · ${s.target==='self'?'自身':'对手'} · 先制 +${s.priority}</small></div></div>
  <div class="metrics"><span>威力<b>${power(s)}</b></span><span>命中<b>${s.target==='self'?'—':s.accuracy+'%'}</b></span><span>PP<b>${s.pp}</b></span></div>
  <p>${s.desc}</p><div class="rowbtn"><button class="outline" id="play">▷ 特效预览</button><button class="primary" id="equip" ${!can||idx>=0&&slots().length===1?'disabled':''}>${text}</button></div>
  <small class="code">特效 ID　${s.fx}</small></section>`;
}
function library(){
  const kind=pets[id].kind,ids=slots();
  const list=moves.filter(s=>filter==='atlas'||((s.element==='normal'||s.element===kind)&&(
    filter==='all'||filter==='locked'&&s.unlock>level||filter===s.element)));
  return `<div class="heading"><h2>技能库 <em>已学 ${available(id,level).length} / 24</em></h2><span class="hint">选中查看详情</span></div>
    <div class="filters">${[['all','可学全部'],['normal','通用'],[kind,label[kind]+'系'],['locked','未解锁'],['atlas','全图鉴 · 64']].map(([k,n])=>`<button data-filter="${k}" class="${k===filter?'active':''}">${n}</button>`).join('')}</div>
    <div class="library">${list.map(s=>`<button class="tile ${s.id===selected?'active':''} ${legal(id,level,[s.id])?'':'locked'}" data-id="${s.id}">
      ${icon(s)}<span><b>${s.name}</b><small>${badge(s.element)} Lv.${s.unlock}</small></span>${ids.includes(s.id)?'<i>✓</i>':''}</button>`).join('')||'<p>该等级已学会全部可用技能。</p>'}</div>`;
}
function learn(){
  const p=player(),s=byId.get(selected)!;
  return controls()+`<div class="columns"><aside class="panel"><div class="portrait"><div class="title"><h1>${p.name}</h1>${badge(p.kind)} <span>Lv.${level} · ${stageNames[p.form]}</span></div>
  <img class="pet" src="${p.image}" alt="${p.name}"><div class="numbers">${['生命','攻击','防御','速度'].map((n,i)=>`<span>${n}<b>${[p.hp,p.atk,p.def,p.spd][i]}</b></span>`).join('')}</div></div>
  ${detail(s)}</aside><article class="panel">${loadout()}${library()}</article></div>`;
}
/** 审核舞台绑定真实阶段图。左侧朝右，右侧朝左。 */
function arena(a:ReturnType<typeof example>,b:ReturnType<typeof example>){
  return `<div id="stage"><div class="actors"><div><img class="actor0" src="${a.image}" alt="${a.name}"></div><div><img class="actor1" src="${b.image}" alt="${b.name}"></div></div>
    <div class="classic"></div><canvas></canvas><canvas class="spiritLayer"></canvas><div id="caption"></div></div>`;
}
// 只在预览中切换示范角色，每系对应一只山海异兽。
const beasts=pets.filter(p=>p.id>=6);
// 选择示范异兽后，切换同系技能沿用该异兽，不回退到同属性的机甲或萌宠。
let demoPet:number;
const ultimate=(k:typeof pets[number]['kind'])=>moves.find(s=>s.element===k&&s.unlock===45)!.id;
/** 未解锁或跨系招式允许用对应系示范，不写入当前宠物的四个槽。 */
async function preview(key=selected,preferred=id){
  fx?.clear();
  const s=byId.get(key)!;
  // 支持跨系直接看演出，不改变玩家正在编辑的技能或配招。
  const strip=s.element!=='normal'?`<div class="thunder-strip" aria-label="本系招式切换">${moves.filter(k=>k.element===s.element).map(k=>
    `<button data-fxkey="${k.id}" ${s.element==='bolt'?`data-thunder="${k.id}"`:''} aria-pressed="${key===k.id}" title="Lv.${k.unlock} ${k.name}">${icon(k)}<span>${k.name}</span></button>`).join('')}</div>`:'';
  const caster=s.element==='normal'||s.element===pets[preferred]?.kind?preferred:beasts.find(p=>p.kind===s.element)!.id;
  demoPet=caster;
  const lv=Math.max(level,s.unlock),a=example(caster,lv,branch),b=example(opponent===caster?(caster===6?9:6):opponent,lv,branch);
  el('popup').innerHTML=`<div class="heading"><div class="item">${icon(s)}<div><h2>${s.name}</h2><small>${a.name} Lv.${lv} · ${s.target==='self'?'对自身施放':'对 '+b.name+' 施放'}</small></div></div>
    ${strip?`<select id="performer" aria-label="查看其他异兽">${caster<6?`<option value="" disabled selected>${a.name} · ${label[a.kind]}系</option>`:''}${beasts.map(p=>`<option value="${ultimate(p.kind)}" ${p.id===caster?'selected':''}>${p.name} · ${label[p.kind]}系</option>`).join('')}</select>`:''}
    <button id="close" class="outline">关闭 ×</button></div>${arena(a,b)}${strip}<div class="heading"><p>${s.desc}</p><button id="replay" data-replay="${s.id}" class="primary">重新播放</button></div>`;
  if(!overlay.open)overlay.showModal();
  const scene=fx=new Theater(el('stage'));
  await Promise.all([...overlay.querySelectorAll('img')].map(img=>img.decode().catch(()=>{})));
  if(overlay.open&&fx===scene)void scene.play(s,0);
}
function status(f:Fighter){
  return Object.entries(f.effects).map(([k,v])=>names[k as keyof typeof names]+(k==='shield'?' '+f.barrier:k==='focus'?'':' '+v)).join(' · ')||'状态正常';
}
function test(){
  return controls()+`<section class="panel demo"><div class="heading"><label>陪练 <select id="enemy">${chooser(opponent)}</select></label>
    <small>同等级 · 对手使用推荐配招</small><button id="begin" class="primary">开始试打</button></div>
    <div id="meters"></div>${arena(player(),example(opponent,level,branch))}<div id="commands"></div><div id="history" aria-live="polite">选择陪练后开始。对战期间锁定等级、形象和配招。</div></section>`;
}
function meters(hp?:number[]){
  if(!match)return;
  el('meters').innerHTML=match.sides.map((f,i)=>{
    const n=hp?.[i]??f.hp;
    return `<div><b>${f.pet.name} ${badge(f.pet.kind)}</b><span>${n} / ${f.pet.hp}</span>
      <meter value="${n}" max="${f.pet.hp}"></meter><small>${status(f)}</small></div>`;
  }).join('');
}
function commands(){
  if(!match)return;
  const f=match.sides[0];
  const over=match.winner!==null;
  el('commands').innerHTML=over?'':(options(f)[0]===-1?[struggle]:f.pet.skills).map((s,i)=>
    `<button class="tile" data-cmd="${s===struggle?-1:i}" ${s!==struggle&&!f.pp[i]?'disabled':''}>${icon(s)}<span><b>${s.name}</b><small>威力 ${power(s)} · ${s===struggle?'无限':('PP '+f.pp[i]+'/'+s.pp)}</small></span></button>`).join('');
  el('caption').textContent=over?match.sides[match.winner!].pet.name+' 获胜':'第 '+match.turn+' 回合 · 选择招式';
  el('begin').textContent=over?'重新试打':'退出试打';
  if(over)lock(false);
}
/** 只在对战结束或主动退出后开放换宠、学习和试配。 */
function lock(value:boolean){
  locked=value;
  document.querySelectorAll<HTMLButtonElement>('nav button, .controls select,.controls input,#enemy').forEach(n=>n.disabled=value||n.id==='branch'&&level<10);
}
async function fight(i:number){
  if(!match||!fx||match.winner!==null)return;
  const enemy=options(match.sides[1]);
  const turn=match.turn;
  const steps=round(match,[i,enemy[Math.floor(Math.random()*enemy.length)]]);
  el('commands').innerHTML='';(el('begin') as HTMLButtonElement).disabled=true;
  for(const step of steps){
    el('caption').textContent=step.log;
    if(step.skill)await fx.play(step.skill,step.side,step.missed);
    meters(step.hp);
    const log=document.createElement('div');log.textContent='第 '+turn+' 回合　'+step.log;el('history').prepend(log);
  }
  (el('begin') as HTMLButtonElement).disabled=false;
  commands();
}
/** 自查六系矩阵、每一级成长和技能解锁，避免把推荐替换误写为强制换招。 */
function rules(){
  return controls()+`<section class="panel rules"><h2>属性相克 <em>行是攻击方，列是防守方</em></h2>
  <table><thead><tr><th>攻击 ↓</th>${types.map(k=>'<th>'+badge(k)+'</th>').join('')}</tr></thead>
  <tbody>${types.map(k=>`<tr><th>${badge(k)}</th>${types.map(t=>`<td class="${strong[k].includes(t)?'up':strong[t].includes(k)?'down':''}">×${multiplier(k,t)}</td>`).join('')}</tr>`).join('')}</tbody></table>
  <p>通用技能不受克制。每只宠物可学 16 个通用技能和 8 个本系技能。出战可选 1–4 个不同技能，允许全部使用通用技能。PP 全空时开放「挣扎」。</p>
  <h2>试算参数 <em>待审核</em></h2><p>沿用游戏伤害公式、通用暴击率 15% 和属性暴击率 5%。雷、冰、风分别沿用图鉴的火、水、草成长曲线。护盾吸收 20% 最大生命，舍身反伤 25%，破甲冲忽略 20% 防御，挣扎威力 35。控制与持续效果的数值见各技能详情。</p>
  <p>同名状态刷新时长，不叠加。防御姿态和反击优先级 +2，先制爪 +1。冰冻只跳过一次行动，解冻后免疫 2 回合。模拟对战不结算经验与物品。</p>
  <h2>${pets[id].name} · 逐级成长 <em>零倾向 · ${branch==='flame'?'烈焰型':'铁壁型'}</em></h2>
  <div class="scroll"><table><thead><tr>${['等级','阶段','升级经验','生命','攻击','防御','速度','新学会','默认推荐'].map(t=>'<th>'+t+'</th>').join('')}</tr></thead>
  <tbody>${Array.from({length:50},(_,n)=>{
    const p=example(id,n+1,branch);
    return `<tr class="${p.level===level?'current':''}">${[p.level,stageNames[p.form],n===49?'满级':expToNext(p.level),p.hp,p.atk,p.def,p.spd,
      available(id,p.level).filter(s=>s.unlock===p.level).map(s=>s.name).join('、')||'—',p.skills.map(s=>s.name).join('、')].map(t=>'<td>'+t+'</td>').join('')}</tr>`;
  }).join('')}</tbody></table></div></section>`;
}
/** 保留技能库滚动位置，重绘后仍能连续选择同一排招式。 */
function render(reset=false){
  const top=reset?0:document.querySelector('.library')?.scrollTop||0;
  document.querySelectorAll<HTMLElement>('[data-page]').forEach(b=>b.classList.toggle('active',b.dataset.page===page));
  main.innerHTML=page==='learn'?learn():page==='test'?test():rules();
  const list=document.querySelector('.library');if(list)list.scrollTop=top;
}
function choosePet(){
  filter='all';slot=0;selected=slots()[0];
  if(id===opponent)opponent=id===10?9:10;
}
document.addEventListener('input',e=>{
  const t=e.target as HTMLInputElement;
  if(t.id==='level')t.nextElementSibling!.textContent='Lv.'+t.value;
});
document.addEventListener('change',e=>{
  if(locked)return;
  const t=e.target as HTMLInputElement;
  switch(t.id){
    case 'pet':id=+t.value;choosePet();break;
    case 'level':level=+t.value;choosePet();break;
    case 'branch':branch=t.value as typeof branch;break;
    case 'enemy':opponent=+t.value;break;
    case 'performer':return void preview(t.value,beasts.find(p=>ultimate(p.kind)===t.value)!.id);
    default:return;
  }
  render(true);
});
overlay.onclose=()=>{fx?.clear();fx=undefined;el('popup').innerHTML='';};
/** 从公用的合法性检查出发，演示战斗外的选装和替换流程。 */
document.addEventListener('click',e=>{
  const t=(e.target as HTMLElement).closest('button');if(!t||t.disabled)return;
  const d=t.dataset;
  if(t.id==='close')return overlay.close();
  if(d.fxkey)return void preview(d.fxkey,demoPet);
  if(d.replay)return void fx?.play(byId.get(d.replay)!,0);
  if(t.id==='play')return void preview();
  if(d.cmd!==undefined)return void fight(+d.cmd);
  if(t.id==='begin'){
    if(locked){lock(false);fx?.clear();match=undefined;render();return;}
    match=duel(player(),example(opponent,level,branch),Date.now());
    fx?.clear();fx=new Theater(el('stage'));el('history').innerHTML='';
    lock(true);meters();commands();return;
  }
  if(locked)return;
  if(d.page){page=d.page;match=undefined;fx?.clear();render(true);return;}
  if(d.filter){
    filter=d.filter;
    const first=moves.find(s=>s.element===filter||filter==='locked'&&s.unlock>level&&['normal',pets[id].kind].includes(s.element));
    if(first)selected=first.id;
    render(true);return;
  }
  const ids=slots();
  if(d.slot!==undefined){slot=Math.min(+d.slot,ids.length);selected=ids[slot]||selected;}
  if(d.id)selected=d.id;
  if(t.id==='auto'){delete book[id];choosePet();toast('已按当前等级推荐技能');}
  if(t.id==='equip'){
    const at=ids.indexOf(selected);
    if(at>=0)ids.splice(at,1);else ids[Math.min(slot,ids.length)]=selected;
    if(!legal(id,level,ids))return toast('请选择本系或通用技能，至少保留一招');
    book[id]=ids;slot=Math.min(at>=0?at:slot+1,ids.length,3);toast(at>=0?'已卸下技能':'已更新 '+pets[id].name+' 的配招');
  }
  render();
});
render();
// 直达链接只打开审核页内的预览，不触发游戏进程或网络。
const direct=beasts.find(p=>location.hash==='#'+p.kind||p.kind==='bolt'&&location.hash==='#thunder');
if(direct)void preview(ultimate(direct.kind));

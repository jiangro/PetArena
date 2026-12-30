import { daily, isRoyal, normalizePacts, pacts, summon, usable, useSeal, type SealKind } from '../core/pacts';
import { PactView } from './pacts';
import { traits, invokes, climates } from '../core/strategy';
import { FOODS, DROP_WEIGHTS, normalizeInventory } from '../core/foods';
import { AVATAR_TEMPLATES, BEAST_POSES, FORMS, STAGE_KEYS, frameAvatar, stageAvatar } from '../core/forms';
import { version } from '../../package.json';
import { skillsFor, moves, pets, label, legal, types, strong } from '../core/catalog';
import {
  applyOffline, settleSatiety, battleReward, createDefaultSave, evolve, expToNext, feed, formOf,
  gainExp, stats, ELEMENT_NAMES, MAX_LEVEL
} from '../core/pet';
import {
  IDLE_EXP_PER_MIN, IDLE_MIN_SATIETY, fmtDuration, fmtMinutes, idleEtaMinutes,
  normalizeIdle, settleIdle, startIdle, stopIdle
} from '../core/idle';
import * as anim from './anim';
import { rig } from './rig';
import { Backpack, tendencyText } from './backpack';
import { skins, skinAt, boost, evolveSkin, type ArmorAction } from '../core/mecha';
import { renderMecha } from './mecha';
import { bookOf, chromas, colorsOf, type ChromaAction } from '../core/chroma';
import { renderChroma, ceremony } from './chroma';
import { bagOf, honors, recordResult, useItem } from '../core/bag';
import { symbolFor } from './panel-icons';
import {bindPhone,phonePanel,refreshPhone} from './phone';
import { Arena } from './arena';
import { bindWindowSizes } from './battle-window';
import type { Peer, Pet, Save } from '../core/types';
import type { GiftResult } from '../core/gift';

const $ = (id: string) => document.getElementById(id) as HTMLElement;
let save: Save;
let pet: Pet;
let arena: Arena;
let backpack: Backpack;
let dragActive = false;
let dragFrom = { x: 0, y: 0 };
let suppressPetClick = false;

let toastTimer=0;
function toast(msg: string): void {
  // 新提示保留完整阅读时间，避免前一次提示提前关闭保存失败信息。
  window.clearTimeout(toastTimer);
  const t = $('toast'); t.textContent = msg; t.classList.add('show');
  toastTimer=window.setTimeout(() => t.classList.remove('show'), 2600);
}
// 写档串行化：快速连点形象/大小滑块时不会并发写同一个加密存档
let persistChain: Promise<unknown> = Promise.resolve();
// 闯关、消费和失败恢复期间延后挂机结算，下一次按真实经过时间补齐。
let pactView:PactView;
let soloPending = false;
let itemPending=false, recovering=false, generation=0;

/** 只显示可操作的原因，不将文件路径或加密细节放进提示。 */
function saveWarning(error:unknown):string {
  const message=String(error);
  if(message.includes('外部修改'))return '存档已被替换，请退出后重新打开游戏';
  if(message.includes('系统时间异常'))return '系统时间异常，请校准后重启';
  if(message.includes('ENOSPC'))return '磁盘空间不足，本次操作未保存';
  if(/EBUSY|EPERM|EACCES/.test(message))return '存档被占用或无法写入，请稍后重试';
  if(message.includes('规则不符'))return '进度不同步，已恢复上次保存，请重试';
  return '本次操作未保存，已恢复上次进度';
}

/** 失败后以主进程最后一次成功落盘的快照为准，丢弃排队中依赖失败结果的操作。 */
async function recover(error:unknown):Promise<void> {
  recovering=true;
  generation++;
  try {
    const last=await window.petAPI.loadSave();
    if(!last?.pet)throw Error('缺少已保存进度');
    save=last;pet=last.pet;syncSound();
    renderAll();
    if(tabVisible('bag'))backpack.render();
    if(tabVisible('arena'))arena.lobby.render();
    if(tabVisible('expedition'))arena.journey.render();
    syncNetProfile();
    toast(saveWarning(error));
    recovering=false;
  } catch {
    // 连最后快照都无法读取时禁止继续用旧数据写入，保留原加密文件。
    $('bootError').hidden=false;
    $('bootExit').onclick=()=>void window.petAPI.quit();
  }
}

/** 保留操作发生时刻。喂食和背包使用独立草稿，确认成功前不公布库存和成长变化。 */
function persist(action: import('../core/authority').SaveAction | null = null, at=Date.now(), draft?:Save):Promise<boolean> {
  if(recovering)return Promise.resolve(false);
  const ticket=generation;
  const state=draft??save;
  // 与主进程使用相同的计时起点，改名、切宠等操作也不能抹掉零散时间。
  if(!draft) {
    const previous=pet.satiety;
    state.pet=pet=settleSatiety(pet,at);
    if(previous!==pet.satiety) refreshHunger();
  } else state.pet=settleSatiety(state.pet,at);
  state.pet.lastSeen=at;
  const snapshot=structuredClone(state);
  const next=persistChain.then(async()=>{
    if(ticket!==generation||recovering)return false;
    try {
      if(!await window.petAPI.saveData(snapshot,action))throw Error('保存未确认');
    } catch(error) {
      // 首次启动未确认前不能进入游戏，也不能按新档覆盖原存档。
      if(action==='boot')throw error;
      await recover(error);
      return false;
    }
    if(draft){save=snapshot;pet=save.pet;}
    syncNetProfile();
    refreshPhone();
    return true;
  });
  persistChain=next;
  return next;
}

/** 广播给邻居的宠物状态：等级、形态、属性、挂机状态（供对方「刷新」时读取） */
function netProfile(): Partial<Peer> {
  return {
    skins:skins(save), colors:colorsOf(save), honors: honors(save), name: pet.name, level: pet.level, templateId: pet.templateId,
    form: formOf(pet), element: ELEMENT_NAMES[pet.element],
    status: save.idle?.active
      ? (pet.satiety < IDLE_MIN_SATIETY ? '挂机暂停' : '挂机修炼中')
      : '在线'
  };
}
let lastProfileJson = '';
/** 只在状态真的变化时才广播，避免挂机每 5 秒结算一次就多发一轮 UDP */
function syncNetProfile(): void {
  const p = netProfile();
  const j = JSON.stringify(p);
  if (j === lastProfileJson) return;
  lastProfileJson = j;
  void window.petAPI.netProfile(p);
}

function renderPet(): void {
  const element = pet.element === 'normal' ? 'fire' : pet.element;
  const skin=save.chroma?.beasts[pet.templateId];
  // 形态与属性共用一个开关，机铠精通和桌面底座互相独立。
  const mode=skinAt(skins(save),pet.templateId);
  rig().setStage(pet.templateId, formOf(pet), element, mode);
  $('petImg').classList.toggle('machine-idle',mode===4);
  $('pet').classList.toggle('forge-base',Object.values(save.workshop?.beasts??{}).filter(r=>r?.mastered).length===11);
  // 光环只属于当前已完成试炼并正在展示异色的宠物。
  $('petImg').classList.toggle('rare-aura',!!skin?.active&&skin.trial);
  $('petImg').style.setProperty('--glow',chromas.find(c=>c.id===pet.templateId)?.color??'transparent');
  $('petImg').setAttribute('alt', pet.name);
  const p = $('pet');
  p.classList.toggle('tone-warm', pet.tone === 'warm');
  p.classList.toggle('tone-cool', pet.tone === 'cool');
  p.classList.toggle('mirror', pet.mirror);
  $('formBadge').textContent = FORMS[formOf(pet)].label;
  anim.setForm(formOf(pet), pet.size);
  // 头顶展示遵循原有名牌开关，未佩戴时不占空间。
  const title=honors(save).title;
  // 集齐契约后佩戴限定称号，桌宠光环和文字样式同步变化。
  $('petLayer').classList.toggle('sovereign',title==='山海之主');
  $('petTitle').textContent=title;
  $('petTitle').hidden=!title||!pet.showName;
}

/** 面板收起时，最后选中的标签本身仍是可见状态，必须同时检查父层。 */
function tabVisible(name:string):boolean {
  return !$('panelLayer').hidden && !$('tab-'+name).hidden;
}

/** 只更新桌宠与可见内容，其余标签在打开时读取最新存档。 */
function renderAll(): void {
  refreshPhone();
  renderPet(); renderStats(); renderFeed(); renderIdle(); renderAvatar(); renderSettings();
}

/* ---------- 属性 ---------- */
function renderStats(): void {
  // 名字、等级和属性也展示在其他标签的页头，卡片仅在属性页构建。
  if ($('panelLayer').hidden) return;
  $('profileMini').textContent = pet.name + '   ·   Lv.' + pet.level + '   /   ' + ELEMENT_NAMES[pet.element] + '系';
  if (!tabVisible('stats')) return;
  const base=stats(pet),mode=skinAt(skins(save),pet.templateId);
  const s = boost(base,mode), f = FORMS[formOf(pet)];
  const el = $('tab-stats');
  // 每次结算仅在宠物、立绘、配招或倾向变化时重建页面，普通挂机只刷新数字。
  const equipped=skillsFor(pet),kind=pets[pet.templateId].kind;
  const key=JSON.stringify([pet.name,pet.templateId,pet.level,pet.branch,pet.tendency,mode,equipped.map(m=>m.id),!!pet.loadouts?.[pet.templateId]]);
  if(el.dataset.key===key){
    updateVitals();
    return;
  }
  el.dataset.key=key;
  const attributes = [['hp','生命'], ['atk','攻击'], ['def','防御'], ['spd','速度']] as const;
  const branch=pet.branch==='flame'?'烈焰型':pet.branch==='armor'?'铁壁型':'';
  const typeInfo=`克制 ×1.5　${strong[kind].map(k=>label[k]).join('、')}　·　被克制于　${types.filter(k=>strong[k].includes(kind)).map(k=>label[k]).join('、')}`;
  const trainingOpen=studyId===pet.templateId;
  el.innerHTML=`<div class="hero">
    <div class="portrait"> <img class="heroart profile-art" src="${stageAvatar(pet.templateId,formOf(pet),mode)}" alt="">
    <button class="switch" data-open="avatar">${symbolFor('swap')}切换形象</button></div>
    <div class="profile">
      <div class="identity"><h1 title="${escapeHtml(pet.name)}">${escapeHtml(pet.name)}</h1>
        <button class="element" id="typeInfo" title="${typeInfo}">${label[kind]}系</button><strong>Lv.${pet.level}</strong></div>
      <div class="stageinfo">${pets[pet.templateId].name} · ${mode>=3?'机铠 +10%':mode?'异色 +5%':f.label.split(' ')[1]+'形态'}${branch?' · '+branch:''}
        ${pet.level>=10&&!branch?'<button id="evolveLink">选择进化</button>':''}</div>
      <div class="stats">${attributes.map(([k,name])=>`<div title="${name}倾向 ${pet.tendency[k]}">${symbolFor(k==='hp'?'heart':k)}${name}<b>${s[k]}${mode?`<em class="skin-plus">+${s[k]-base[k]}</em>`:''}</b></div>`).join('')}</div>
      <div class="trait">${symbolFor('star')}<b>${traits[pet.templateId][0]}</b><span>天赋</span></div><p>${traits[pet.templateId][1]}</p>
    </div></div>
    <div class="lower"><section><div class="qtitle"><h2>日常养成</h2><i></i></div>
      <div class="gauge">${symbolFor('feed')}饱食度<b id="satietyText"></b></div>
      <div class="track"><i id="satietyFill"></i></div>
      <div class="gauge love">${symbolFor('heart')}亲密度<b id="loveText"></b></div>
      <div class="pair"><button class="btn primary" data-open="feed">${symbolFor('feed')}喂食</button><button class="btn" data-open="bag">${symbolFor('bag')}背包</button></div></section>
      <section><div class="qtitle"><h2>出战技能</h2><i></i><button id="studyBtn">配招 ${symbolFor('right')}</button></div>
      <div class="moves">${equipped.map((m,i)=>`<button class="move" data-study="${i}" title="命中 ${m.accuracy}% · ${m.desc}"><img src="${m.icon}" alt=""><span><b>${m.name}</b><small>${m.power?'威力 '+(m.id==='double'?'25×2':m.power):'辅助'}</small></span><em>PP ${m.pp}</em></button>`).join('')}</div></section></div>
    <div class="quick">${([['feed','feed','喂食'],['bag','bag','背包'],['expedition','journey','闯关'],['arena','arena','对战']] as const).map(([id,icon,title])=>`<button data-open="${id}">${symbolFor(icon)}${title}</button>`).join('')}<button id="miniStudy">配招</button></div>
    <section class="sheet" id="training" hidden><div><div class="qtitle"><h2>学习与配招</h2><i></i><button data-close>关闭 ×</button></div><div id="learn"></div></div></section>
    <section class="sheet" id="infoSheet" hidden><div><div class="qtitle"><h2>成长详情</h2><i></i><button data-close>关闭 ×</button></div><p>${typeInfo}</p>
    <p>成长倾向　${attributes.map(([k,name])=>name+' '+pet.tendency[k]).join('　')}</p><div id="evolveBox"></div></div></section>`;
  // 经验条紧邻等级，不用把永久满级显示为仍需积累经验。
  el.querySelector('.stageinfo')!.insertAdjacentHTML('afterend',`<button id="moreStats"><span id="xpText"></span><span>成长详情 ›</span></button>`);
  updateVitals();
  el.querySelectorAll<HTMLButtonElement>('[data-open]').forEach(b=>b.onclick=()=>{
    // 首页的切换形象直接定位原色图鉴，避免跳回上一次浏览的进化分栏。
    if(b.dataset.open==='avatar')galleryMode='original';
    switchTab(b.dataset.open!);
  });
  const study=()=>{
    studyId=pet.templateId;
    $('training').hidden=false;
    renderMoves();
  };
  $('studyBtn').onclick=$('miniStudy').onclick=study;
  el.querySelectorAll<HTMLButtonElement>('[data-study]').forEach(b=>b.onclick=()=>{slot=Number(b.dataset.study);study();});
  el.querySelectorAll<HTMLButtonElement>('[data-close]').forEach(b=>b.onclick=()=>{b.closest<HTMLElement>('.sheet')!.hidden=true;studyId=-1;});
  const details=()=>{ $('infoSheet').hidden=false; };
  $('typeInfo').onclick=$('moreStats').onclick=details;
  if($('evolveLink'))$('evolveLink').onclick=details;
  if(trainingOpen)study();
  const box = $('evolveBox');
  if (pet.level >= 10 && !pet.branch) {
    box.innerHTML = `<h4>Lv.10 进化 · 二选一（不可逆，外观也会变）</h4>
      <div class="card"><p class="desc">烈焰型提升攻击和速度，铁壁型提升防御和生命。两种外观在 Lv.15 合流，属性加成继续保留。</p>
      <button class="btn primary" data-evolve="flame">进化为烈焰型</button>
      <button class="btn" data-evolve="armor">进化为铁壁型</button></div>`;
    box.querySelectorAll<HTMLButtonElement>('[data-evolve]').forEach(b => b.onclick = () => {
      pet = evolve(pet, b.dataset.evolve as 'flame' | 'armor');
      anim.morph('进化！'); anim.bubble('我变样了！');
      persist('evolve'); renderAll();
    });
  } else if (pet.branch) {
    box.innerHTML = `<div class="card"><p class="desc">进化分支　<b>${pet.branch === 'flame' ? '烈焰型' : '铁壁型'}</b>，分支属性加成已生效。</p></div>`;
  }
}

/* ---------- 喂食 ---------- */

/** 只在主页可见时同步数值，不刷新立绘和正在选择的招式。 */
function updateVitals(){
  const need=expToNext(pet.level);
  $('xpText').textContent=Number.isFinite(need)?`经验 ${pet.exp} / ${need}`:'已满级';
  $('loveText').textContent=String(pet.intimacy);
  $('satietyText').textContent=Math.round(pet.satiety)+' / 100';
  $('satietyFill').style.width=pet.satiety+'%';
}

let foodIndex=0;
/** 左侧选择只更新详情，点击右侧按钮才提交喂食，失败后保留当前选择。 */
function renderFeed(): void {
  if (!tabVisible('feed')) return;
  const el = $('tab-feed');
  // 仅经验变化时无需重建食物格，也不会把正在浏览的清单滚回顶部。
  const key=JSON.stringify([pet.satiety,pet.offlineExp,pet.level===MAX_LEVEL,save.inventory]);
  if(el.dataset.key===key)return;
  el.dataset.key=key;
  const offline = pet.offlineExp > 0 ? `<div class="card"><p class="desc">桌宠在你不在的时候攒了 <b>${pet.offlineExp}</b> 点经验（最多 8 小时）。</p><button class="btn primary" id="claimOffline">领取经验</button></div>` : '';
  const inv = save.inventory!;
  el.innerHTML = `<h3>喂食 <span class="tag">饱食度 ${Math.round(pet.satiety)} / 100</span></h3>
    ${offline}<div class="qnotice">每份补充 15 点饱食度，达到 80 后暂停喂食。每累计 10 点倾向，对应属性每级成长 +1。</div>
    <div class="qsplit"><div class="inventory">${FOODS.map((f,i)=>`<button data-food="${f.id}" aria-pressed="${i===foodIndex}">
        <img src="foods/${f.id}.webp" alt="">${f.name}<small class="fcount">×${inv[f.id]||0}</small></button>`).join('')}</div><aside id="foodDetail"></aside></div>`;
  // 展示本次会获得的实际经验与倾向，满级仍可喂食。
  const detail=()=>{
    const f=FOODS[foodIndex],n=inv[f.id]||0;
    $('foodDetail').innerHTML=`<div class="qart"><img src="foods/${f.id}.webp" alt=""></div><h2>${f.name}</h2>
      <small>食物 · 拥有 ${n}</small><p>${tendencyText(f)}<br>${f.note}</p>
      <small>${pet.level===MAX_LEVEL?'满级不再获得经验':'经验 +'+f.exp}　·　胜利掉率 ${DROP_WEIGHTS[f.id]}%</small>
      <button id="serveFood" class="btn primary" ${pet.satiety>=80||!n?'disabled':''}>${pet.satiety>=80?'已吃饱':!n?'库存不足':'喂食一份'}</button>`;
    el.querySelectorAll('[data-food]').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===foodIndex)));
    $('serveFood').onclick=()=>void doFeed(f.id);
  };
  el.querySelectorAll<HTMLButtonElement>('[data-food]').forEach((b,i)=>b.onclick=()=>{foodIndex=i;detail();});
  detail();
  const claim = $('claimOffline');
  if (claim) claim.onclick = () => {
    const n = pet.offlineExp;
    const r = gainExp(pet, n);
    // 非挂机来源的升级同样要立即结束满级挂机，与主进程保持一致。
    if (r.levels && r.pet.level === MAX_LEVEL) save.idle = stopIdle(save.idle!);
    pet = r.pet; pet.offlineExp = 0;
    if (r.formChanged) anim.morph('进化！'); else if (r.levels) anim.celebrate('LEVEL UP!');
    toast(`领取 ${n} 经验`); persist('claim'); renderAll();
  };
}

/** 物品写入期间只处理一次点击，挂机下一次按实际经过时间补算。 */
async function itemAction(change:()=>Promise<boolean>):Promise<boolean>{
  if(itemPending||recovering||soloPending)return false;
  itemPending=true;
  const layers=[$('petLayer'),$('ctxMenu'),$('panelLayer')];
  for(const layer of layers)layer.inert=true;
  try {
    const ticket=generation;
    await persistChain;
    if(ticket!==generation||recovering)return false;
    return await change();
  }finally{
    for(const layer of layers)layer.inert=false;
    itemPending=false;
  }
}

/** 等候普通写档结束后领取，主进程返回已落盘的完整快照，禁止再用普通写档重复结算。 */
async function claimGift(code:string):Promise<GiftResult> {
  let result:GiftResult|undefined;
  await itemAction(async()=>{
    result=await window.petAPI.gift(code,true);
    if(!result.save)throw Error('GIFT_INVALID');
    save=result.save;
    pet=save.pet;
    renderAll();
    syncNetProfile();
    // 升级结果由背包回执展示，避免在隐藏桌宠的坐标上播放粒子。
    return true;
  });
  if(!result)throw Error('GIFT_BUSY');
  return result;
}

/** 右键苹果、喂食页及背包复用一次结算。动画、升级提示和扣库存均等待保存成功。 */
function doFeed(foodId:string):Promise<boolean>{
  return itemAction(()=>commitFood(foodId));
}

/** 低饱食恢复挂机时以同一个时间戳重置计时，失败不会消耗暂停期间的进度。 */
async function commitFood(foodId: string): Promise<boolean> {
  const food = FOODS.find(f => f.id === foodId)!;
  const inv = save.inventory!;
  if ((inv[foodId] || 0) <= 0) { toast(`没有${food.name}了，去对战赢取`); return false; }
  // 正好跨过喂食门槛时，先扣自然消耗，再增加食物的饱食度。
  const at = Date.now();
  const current = settleSatiety(pet, at);
  const r = feed(current, foodId);
  if (!r.ok) { toast(r.reason || '喂不了'); return false; }
  const full=pet.level===MAX_LEVEL;
  const draft:Save={...save,pet:r.pet,inventory:{...inv,[foodId]:inv[foodId]-1}};
  if (save.idle?.active && current.satiety < IDLE_MIN_SATIETY) draft.idle={...save.idle,at};
  if (r.levelsGained && r.pet.level === MAX_LEVEL) draft.idle = stopIdle(draft.idle!);
  if(!await persist({food:foodId},at,draft))return false;
  renderAll();
  anim.playAction('eat');
  anim.bubble(full?'好吃！ 亲密 +1':`好吃！ +${food.exp} 经验`);
  if (r.formChanged) anim.morph('进化！');
  else if (r.levelsGained > 0) anim.celebrate('LEVEL UP!');
  return true;
}

// 升级刷新属性时保留正在查看的形象与槽位。
let studyId = -1, slot = 0;
/** 手选配招按模板独立记忆，恢复自动后随等级推荐。 */
function renderMoves(): void {
  const active = skillsFor(pet);
  slot = Math.min(slot, active.length, 3);
  const choices = moves.filter(s => s.element === 'normal' || s.element === pet.element);
  const box = $('learn');
  box.innerHTML = `<p class="desc">先选槽位，再点招式替换。通用技和本系技能按等级解锁，每只宠物单独保存。</p>
    <div class="slots">${Array.from({length: Math.min(4, active.length+1)}, (_,i) =>
      `<button class="btn ${slot===i?'primary':''}" data-pos="${i}">${i+1} · ${active[i]?.name??'添加'}</button>`).join('')}
      <button id="unlearn" class="btn" ${active.length===1||!active[slot]?'disabled':''}>卸下</button>
      <button id="autoMoves" class="btn">恢复自动</button></div>
    <div class="skill-list">${choices.map(s=>{
      const selected = active.findIndex(k=>k.id===s.id);
      const locked = s.unlock>pet.level;
      return `<button class="card learn" data-learn="${s.id}" ${locked||selected>=0?'disabled':''}>
        <img src="${s.icon}" alt=""><div><b>${s.name}</b> · ${label[s.element]} · ${locked?'Lv.'+s.unlock+' 解锁':selected>=0?'已装备 '+(selected+1):'可学习'}
        <small>威力 ${s.id==='double'?'25×2':s.power||'—'} · 命中 ${s.accuracy}% · PP ${s.pp} · 优先 ${s.priority}</small>
        <small>${s.desc}${invokes(s)?' · 新版对战召来'+climates[invokes(s)!]+' 3 回合':''}</small></div></button>`;
    }).join('')}</div>`;
  // 只提交技能标识，等级、属性和招式参数由主进程复核。
  function equip(ids: string[] | null) {
    if (ids && !legal(pet.templateId,pet.level,ids)) return;
    const book = pet.loadouts ??= {};
    if (ids) book[pet.templateId] = ids;
    else delete book[pet.templateId];
    void persist({equip:ids});
    renderStats();
  }
  box.querySelectorAll<HTMLButtonElement>('[data-pos]').forEach(b=>b.onclick=()=>{slot=Number(b.dataset.pos);renderMoves();});
  box.querySelectorAll<HTMLButtonElement>('[data-learn]').forEach(b=>b.onclick=()=>{
    const ids=active.map(s=>s.id);
    ids[slot]=b.dataset.learn!;
    equip(ids);
  });
  $('unlearn').onclick=()=>equip(active.filter((_,i)=>i!==slot).map(s=>s.id));
  $('autoMoves').onclick=()=>equip(null);
}

/* ---------- 挂机（放置养成） ---------- */
let idlePausedNotified = false;

function renderIdle(): void {
  // 即使面板关闭，桌宠的挂机标志和右键菜单仍需跟随存档。
  if (!tabVisible('idle')) return syncIdle();
  const el = $('tab-idle');
  if (el.dataset.built !== '1') {
    el.innerHTML = `<h3>挂机修炼 <span class="tag">放置养成</span></h3>
      <p class="desc">开启后桌宠进入修炼状态，按真实时间慢慢积累经验，自动升级、自动换形态。关掉程序期间也会继续补算，但单次最多折算 2 小时。</p>
      <div class="idle-hero" id="idleHero">
        <img id="beastStatus" alt="" hidden>
        <div class="st" id="idleState">未挂机</div>
        <div class="sub" id="idleStateSub"></div>
        <div class="idle-kv">
          <div><span>本次挂机</span><b id="idleDur">—</b></div>
          <div><span>累计挂机经验</span><b id="idleEarned">0 EXP</b></div>
          <div><span>当前速率</span><b id="idleRate">—</b></div>
          <div><span>距下一级</span><b id="idleEta">—</b></div>
        </div>
      </div>
      <div class="card">
        <div class="row"><span class="lb">当前经验</span><div class="bar exp"><i id="idleExpBar" style="width:0%"></i></div><span class="vl" id="idleExpText"></span></div>
        <div class="row"><span class="lb">饱食度</span><div class="bar sat"><i id="idleSatBar" style="width:0%"></i></div><span class="vl" id="idleSat"></span></div>
        <p class="desc" id="idleHint" style="margin:12px 0 0"></p>
        <div style="margin-top:12px"><button class="btn primary" id="idleToggle">开始挂机</button></div>
      </div>
      <h4>规则</h4>
      <div class="card"><p class="desc" id="idleRules"></p></div>`;
    el.dataset.built = '1';
    $('idleRules').textContent =
      `经验：每 5 秒 +1（${IDLE_EXP_PER_MIN}/分钟、720/小时），自动入账，不需要手动领取；升级与跨形态会播放对应动画。` +
      `饱食度：挂机额外消耗 12/小时，低于 ${IDLE_MIN_SATIETY} 时暂停（喂食后自动继续）。` +
      `离线：关机期间照常按时间补算，单次上限 2 小时；重新打开时自动结算并提示。` +
      `与原有「离线经验（20/小时，最多 8 小时，需手动领取）」互不冲突，是两条独立来源。`;
    $('idleToggle').onclick = () => toggleIdle();
  }
  syncIdle();
}

/** 只同步文本，不重建骨架（避免每秒重建 DOM 造成闪烁） */
function syncIdle(): void {
  const st = save.idle!;
  const now = Date.now();
  const hungry = pet.satiety < IDLE_MIN_SATIETY;
  anim.setIdleVisual(st.active, hungry);
  const ctx = $('ctxIdle');
  const label = st.active ? '结束挂机' : '开始挂机';
  if (ctx && ctx.textContent !== label) ctx.textContent = label;
  const el = $('tab-idle');
  if (!tabVisible('idle') || el.dataset.built !== '1') return;
  const need = expToNext(pet.level);
  const remain = Number.isFinite(need) ? Math.max(0, need - pet.exp) : Infinity;
  const eta = idleEtaMinutes(remain);
  const running = st.active && !hungry;
  // 状态小图只在挂机面板显示，不替换桌面上的高阶形态。
  const status = $('beastStatus') as HTMLImageElement;
  const template = AVATAR_TEMPLATES[pet.templateId];
  status.hidden = !template;
  if (!status.hidden) {
    const pose = !st.active ? 'online' : running ? 'train' : 'hungry';
    const src = frameAvatar(template, pose,skinAt(skins(save),pet.templateId));
    if (status.getAttribute('src') !== src) status.src = src;
    status.alt = BEAST_POSES[pose];
  }
  $('idleHero').classList.toggle('on', running);
  $('idleState').textContent = running ? '挂机修炼中' : st.active ? '挂机暂停中' : '未挂机';
  $('idleStateSub').textContent = running
    ? `${pet.name} 正在自行修炼，经验持续累积中…`
    : st.active ? '肚子饿了，喂点东西就能继续修炼。' : '点击下面按钮开始放置养成，或右键桌宠直接开关。';
  $('idleDur').textContent = st.active ? fmtDuration(now - st.since) : '—';
  $('idleEarned').textContent = st.earned + ' EXP';
  $('idleRate').textContent = running ? `+${IDLE_EXP_PER_MIN} / 分` : '暂停';
  $('idleEta').textContent = st.active ? fmtMinutes(eta) : '—';
  $('idleExpBar').style.width = (Number.isFinite(need) ? Math.min(100, pet.exp / need * 100) : 100) + '%';
  $('idleExpText').textContent = Number.isFinite(need) ? `${pet.exp} / ${need}` : '已满级';
  $('idleSatBar').style.width = Math.min(100, pet.satiety) + '%';
  $('idleSat').textContent = Math.round(pet.satiety) + ' / 100';
  $('idleHint').textContent = hungry
    ? `饱食度低于 ${IDLE_MIN_SATIETY}，挂机暂停中，去「喂食」页喂点东西即可继续。`
    : st.active ? `每 5 秒 +1 经验，预计 ${fmtMinutes(eta)} 后升级；挂机会慢慢消耗饱食度。` : '开启后无需任何操作，桌宠会自己修炼涨经验。';
  const btn = $('idleToggle') as HTMLButtonElement;
  btn.textContent = st.active ? '结束挂机' : '开始挂机';
  // 满级状态不再显示可以通过修炼继续升级的引导。授权档仍可手动结束挂机。
  btn.disabled = !st.active && pet.level >= MAX_LEVEL;
  if (btn.disabled) {
    btn.textContent = '已满级';
    $('idleState').textContent = '修炼圆满';
    $('idleStateSub').textContent = '已达到 Lv.50 终焉形态。';
    $('idleHint').textContent = '可以前往对战大厅尝试新配招。';
  }
  btn.classList.toggle('primary', !st.active);
}

function toggleIdle(): void {
  const st = save.idle!;
  if (st.active) {
    tickIdle(); // 结束前把已积累的余量结清
    save.idle = stopIdle(save.idle!);
    anim.bubble('修炼结束～'); toast('挂机已结束');
  } else {
    if (pet.level >= MAX_LEVEL) { toast('已经达到 Lv.50 终焉，不用挂机啦'); return; }
    const at=Date.now();
    if (settleSatiety(pet,at).satiety < IDLE_MIN_SATIETY) { toast('太饿了，先喂点东西再挂机'); return; }
    save.idle = startIdle(save.idle!, at);
    anim.playAction('stretch'); anim.bubble('开始修炼！'); toast('挂机开始，慢慢涨经验');
  }
  void persist(st.active ? 'stop' : 'start', st.active ? Date.now() : save.idle!.at); renderAll();
}

/** 即使未挂机，饱食变化也要同步到喂食面板和已打开的背包。 */
function refreshHunger(): void {
  renderStats();
  renderFeed();
  if (tabVisible('bag')) backpack.render();
}

/** 每秒 tick 只做「按时间结算」，频率变化不影响经验总量 */
function tickIdle(): void {
  if (soloPending||itemPending||recovering) return;
  const before = save.idle!;
  const at = Date.now();
  const wasFull = pet.satiety >= 80;
  const current = settleSatiety(pet,at);
  const decayed = current.satiety !== pet.satiety;
  if (decayed) save.pet = pet = current;
  const r = settleIdle(before, at, pet.satiety);
  save.idle = r.state;
  if (r.paused) {
    if (!idlePausedNotified) {
      idlePausedNotified = true;
      toast('肚子饿了，喂点东西再继续挂机'); anim.bubble('肚子饿了…');
    }
  } else idlePausedNotified = false;
  if (r.exp > 0) {
    // 挂机消耗使饱食跌破喂食门槛时，即使没有升级也要恢复背包按钮。
    const g = gainExp(pet, r.exp);
    pet = g.pet;
    pet.satiety = Math.max(0, pet.satiety - r.drain);
    // 挂机跨阶段时同步桌面与形象页，避免仍显示升级前的立绘。
    if (g.formChanged) { renderPet(); renderAvatar(); anim.morph('进化！'); }
    else if (g.levels) anim.celebrate('LEVEL UP!');
    anim.idleExp(r.exp);
    // 只同步当前页与页头，切页时按最新经验和库存绘制。
    renderStats(); renderFeed();
    if (tabVisible('expedition') && g.levels) arena.journey.render();
    // 升级时同步编队等级与新解锁技能，沿用本次运行的选宠顺序。
    if (tabVisible('arena') && g.levels) arena.lobby.render();
    if (tabVisible('bag') && (g.levels || (wasFull && pet.satiety < 80) ||
        (before.earned < 720 && r.state.earned >= 720))) backpack.render();
    if (pet.level >= MAX_LEVEL) {
      save.idle = stopIdle(save.idle!);
      toast('已达 Lv.50 终焉，挂机自动结束'); anim.bubble('终焉形态达成！');
    }
    void persist('idle', at);
  } else if (decayed) {
    // 只有实际扣点才额外保存，和同一秒的挂机结算合并，避免反复写盘。
    refreshHunger();
    void persist(null,at);
  }
  syncIdle();
}

/* ---------- 形象 ---------- */
let avatarStageKey = '';
/** 主进程确认扣符和写盘后再展示试炼资格或签约动画。 */
async function spendSeal(kind:SealKind,id:number){
  try{
    await itemAction(async()=>{
      const draft={...save,pet:{...pet},pacts:useSeal(save,kind,id)};
      if(!await persist({seal:kind,target:id},Date.now(),draft))return false;
      if(kind==='royal')pactView.signed();
      renderAll();
      toast(pets[id].name+(kind==='royal'?' 已永久签约 · 召唤令 +3':' 试炼已开启 · 可免费重试'));
      return true;
    });
  }catch(error){
    toast(error instanceof Error?error.message:'召唤符使用失败');
  }
  pactView.open(id);
}

/** 召唤以独立草稿提交，失败前不换图、不扣令。当前激活的神兽可免费重新出战。 */
async function activateLegend(id:number){
  await itemAction(async()=>{
    const at=Date.now(), active=save.pacts?.active===id;
    const book=active?pacts(save):summon(save,id,at);
    const draft={...save,pacts:book,pet:{...pet,templateId:id,element:pets[id].kind}};
    if(!await persist(active?null:{summon:id},at,draft))return false;
    studyId=-1;slot=0;
    renderAll();
    toast(pets[id].name+' 已出战');
    return true;
  }).catch(e=>toast(String(e.message)));
  pactView.open(id);
}

// 仅保存当前浏览的标签和预览模板，不能用浏览操作发放任何形态。
let galleryMode='original',viewed=-1;

/** 三个图鉴统一使用原有切宠流程，未满足契约条件时引导签约。 */
function changeTemplate(id:number){
  if(pet.templateId===id)return;
  if(!usable(save,id)){
    if(save.pacts&&isRoyal(save.pacts,id))void activateLegend(id);
    else {switchTab('pacts');pactView.open(id);}
    return;
  }
  pet.templateId=id;
  pet.element=pets[id].kind;
  studyId=-1;slot=0;viewed=id;
  void persist(); renderPet(); renderStats(); renderAvatar(); syncIdle(); toast('已换形象');
}

/** 把浏览与穿戴分开，详情页明确说明切回原色的效果。 */
function previewOriginal(el:HTMLElement){
  const id=viewed,active=id===pet.templateId,mode=skinAt(skins(save),id);
  const status=active?(mode?'切回原色':'当前出战'):usable(save,id)?'切换出战':save.pacts&&isRoyal(save.pacts,id)?'至尊免费切换':'前往契约';
  $('originalInfo').innerHTML=`<div class="qart"><img src="${stageAvatar(id,formOf(pet))}" alt=""></div><h2>${pets[id].name}</h2>
    <small>${label[pets[id].kind]}系 · ${FORMS[formOf(pet)].label}</small><p><b>${traits[id][0]}</b>　${traits[id][1]}</p>
    <small>${mode?'当前穿戴'+(mode>=3?'机铠':'异色')+'，切回原色取消加成。':AVATAR_TEMPLATES[id].note}</small>
    <button class="btn primary" id="choosePet" ${active&&!mode?'disabled':''}>${status}</button>`;
  $('choosePet').onclick=()=>{
    if(!active)changeTemplate(id);
    else if(mode)void applyColor(mode>=3?{target:id,mecha:'original'}:{target:id,chroma:'original'});
  };
  el.querySelectorAll<HTMLButtonElement>('[data-tpl]').forEach(b=>{
    const i=Number(b.dataset.tpl),img=b.querySelector('img')!,src=stageAvatar(i,formOf(pet));
    if(img.getAttribute('src')!==src)img.src=src;
    b.setAttribute('aria-pressed',String(i===id));
    b.querySelector('small')!.textContent=i===pet.templateId?'出战':usable(save,i)?'':'契约';
  });
}

/** 三种形态和显示设置分开浏览，按需构建可见图鉴。 */
function renderAvatar(): void {
  if (!tabVisible('avatar')) return;
  const el = $('tab-avatar');
  if (el.dataset.built !== '1') {
    el.innerHTML=`<div class="galleryHead"><h3>形象图鉴</h3><div class="galleryTabs">
      <button data-look="original">原色</button><button id="jumpChroma" data-look="chroma">异色</button>
      <button id="jumpArmor" data-look="workshop">机铠</button><button data-look="display">显示设置</button></div></div>
      <section id="chroma" hidden></section><section id="workshop" hidden></section>
      <section id="original" class="qsplit"><div class="inventory creatures">${AVATAR_TEMPLATES.map((t,i)=>[t,i] as const).sort(([a],[b])=>Number(b.style==='shanhai')-Number(a.style==='shanhai')).map(([t,i])=>`<button data-tpl="${i}" title="${t.note}">
        <img loading="lazy" src="${stageAvatar(i,formOf(pet))}" alt="">${pets[i].name}<small></small></button>`).join('')}</div>
        <aside id="originalInfo"></aside></section>
      <section id="display" hidden>
      <details id="beastGallery" hidden><summary>成长形态的动作与状态</summary><div class="grid stages" id="beastPoses"></div></details>
      <h4>当前形象的阶段变化</h4><div class="grid stages" id="avatarStages"></div>
      <h4>显示设置</h4>
      <div class="card">
        <div class="row"><span class="lb">名字</span><input type="text" id="petName" maxlength="8"><button class="btn" id="saveName">保存</button></div>
        <div class="row"><span class="lb">大小</span><input type="range" id="petSize" min="60" max="160"><span class="vl" id="sizeVal"></span></div>
        <div class="row"><span class="lb">色调</span><select id="petTone"><option value="none">原色</option><option value="warm">暖色</option><option value="cool">冷色</option></select></div>
        <label class="ck"><input type="checkbox" id="petMirror"> 水平镜像（朝左）</label>
        <label class="ck"><input type="checkbox" id="petShowName"> 显示佩戴的称号</label>
      </div></section>`;
    el.dataset.built = '1';
    el.querySelectorAll<HTMLButtonElement>('[data-look]').forEach(b=>b.onclick=()=>{
      if(galleryMode!==b.dataset.look){
        // 离开确认框后必须再次确认，不能跨图鉴复用消耗按钮。
        delete $('chroma').dataset.key;
        delete $('workshop').dataset.key;
      }
      galleryMode=b.dataset.look!;
      viewed=pet.templateId;
      renderAvatar();
    });
    el.querySelectorAll<HTMLButtonElement>('[data-tpl]').forEach(b=>b.onclick=()=>{
      viewed=Number(b.dataset.tpl);previewOriginal(el);
    });
    $('saveName').onclick = () => {
      const v = ($('petName') as HTMLInputElement).value.trim();
      pet.name = v || '炽核'; void persist(); renderPet(); renderStats(); toast('名字已保存');
    };
    ($('petSize') as HTMLInputElement).oninput = e => {
      pet.size = Number((e.target as HTMLInputElement).value);
      $('sizeVal').textContent = pet.size + '%'; renderPet();
    };
    ($('petSize') as HTMLInputElement).onchange = () => { void persist(); };
    ($('petTone') as HTMLSelectElement).onchange = e => {
      pet.tone = (e.target as HTMLSelectElement).value as Pet['tone']; void persist(); renderPet();
    };
    ($('petMirror') as HTMLInputElement).onchange = e => {
      pet.mirror = (e.target as HTMLInputElement).checked; void persist(); renderPet();
    };
    ($('petShowName') as HTMLInputElement).onchange = e => {
      pet.showName = (e.target as HTMLInputElement).checked;
      renderPet(); void persist();
    };
  }
  el.querySelectorAll<HTMLButtonElement>('[data-look]').forEach(b=>{
    const on=galleryMode===b.dataset.look;
    b.setAttribute('aria-pressed',String(on));
    $(b.dataset.look!).hidden=!on;
  });
  if(viewed<0)viewed=pet.templateId;
  if(galleryMode==='original')previewOriginal(el);
  if(galleryMode==='chroma')renderChroma($('chroma'),{...save,pet},action=>void applyColor(action),changeTemplate,
    id=>void arena.beginJourney({type:'trial',target:id}));
  if(galleryMode==='workshop')renderMecha($('workshop'),{...save,pet},a=>void applyColor(a),changeTemplate,
    ()=>{arena.journey.openCity();switchTab('expedition');},()=>void arena.beginJourney({type:'master',target:pet.templateId}));
  if(galleryMode!=='display')return;
  const rare=skinAt(skins(save),pet.templateId);
  const stageKey = `${pet.templateId}|${formOf(pet)}|${rare}`;
  if (stageKey !== avatarStageKey) {
    avatarStageKey = stageKey;
    // 保留原有模板编号，只加载当前形象的姿态图。
    const template = AVATAR_TEMPLATES[pet.templateId];
    const gallery = $('beastGallery') as HTMLDetailsElement;
    gallery.hidden = !template||rare>=3;
    if (!gallery.hidden && gallery.dataset.template !== stageKey) {
      gallery.dataset.template = stageKey;
      $('beastPoses').innerHTML = (Object.keys(BEAST_POSES) as (keyof typeof BEAST_POSES)[]).map(key =>
        `<div class="stagecard"><img loading="lazy" src="${frameAvatar(template, key, rare)}" alt="${BEAST_POSES[key]}"><span>${BEAST_POSES[key]}</span></div>`).join('');
    }
    $('avatarStages').innerHTML = STAGE_KEYS.map(k =>
      `<div class="stagecard ${formOf(pet) === k ? 'on' : ''}"><img src="${stageAvatar(pet.templateId, k, rare)}" alt="${k}"><span>${FORMS[k].label}</span></div>`).join('');
  }
  ($('petName') as HTMLInputElement).value = pet.name;
  ($('petSize') as HTMLInputElement).value = String(pet.size);
  $('sizeVal').textContent = pet.size + '%';
  ($('petTone') as HTMLSelectElement).value = pet.tone;
  ($('petMirror') as HTMLInputElement).checked = pet.mirror;
  ($('petShowName') as HTMLInputElement).checked = pet.showName;
}

/* ---------- 设置 ---------- */
function renderSettings(): void {
  if (!tabVisible('settings')) return;
  const el = $('tab-settings');
  el.innerHTML = `<h3>设置</h3><div class="card" id="phonePanel"></div><div class="card">
    <label class="ck"><input type="checkbox" id="setTop" ${save.settings.alwaysOnTop ? 'checked' : ''}> 窗口置顶</label>
    <div class="row"><span class="lb">不透明度</span><input type="range" id="setOpacity" min="30" max="100" value="${Math.round(save.settings.opacity * 100)}"><span class="vl" id="opVal">${Math.round(save.settings.opacity * 100)}%</span></div>
    <label class="ck"><input type="checkbox" id="setSound" ${save.settings.sound ? 'checked' : ''}> 音效偏好（预留）</label>
    </div>
    <div class="card"><p class="desc"><b>桌宠擂台　v${version} · 青岚</b><br>面板和对战台都能用右上角的 − 和 + 调整大小，点击百分比还原。<br>好友对战每回合限时 60 秒，点「战报」查看近期记录。<br>人机练习和闯关可离线进行，进度保存在当前 Windows 账户下。</p></div>
    <button class="btn" id="quitBtn">退出程序</button>`;
  phonePanel();
  ($('setTop') as HTMLInputElement).onchange = e => {
    save.settings.alwaysOnTop = (e.target as HTMLInputElement).checked;
    window.petAPI.setAlwaysOnTop(save.settings.alwaysOnTop); persist();
  };
  ($('setOpacity') as HTMLInputElement).oninput = e => {
    const v = Number((e.target as HTMLInputElement).value) / 100;
    save.settings.opacity = v; $('opVal').textContent = Math.round(v * 100) + '%';
    window.petAPI.setOpacity(v);
  };
  ($('setOpacity') as HTMLInputElement).onchange = () => persist();
  ($('setSound') as HTMLInputElement).onchange = e => {
    save.settings.sound = (e.target as HTMLInputElement).checked; syncSound(); void persist();
  };
  $('quitBtn').onclick = () => window.petAPI.quit();
}

/* ---------- 面板 / 菜单 ---------- */
function switchTab(name: string): void {
  // 切页后关闭紧凑导航与浮层，返回主页默认展示当前宠物。
  setNav(false);
  if(name!=='stats'){
    studyId=-1;
    document.querySelectorAll<HTMLElement>('#tab-stats .sheet').forEach(layer=>layer.hidden=true);
  }
  // 先切换显隐，再按需构建当前页，避免打开一次面板就请求全部立绘。
  document.querySelectorAll<HTMLButtonElement>('.tab').forEach(t => t.classList.toggle('on', t.dataset.tab === name));
  document.querySelectorAll<HTMLElement>('.tabpane').forEach(p => p.hidden = p.id !== 'tab-' + name);
  renderStats();
  if (name === 'feed') renderFeed();
  if (name === 'idle') renderIdle();
  if (name === 'settings') renderSettings();
  // 配招页换招后重新判断试炼所需技能，不必再次切宠或重启。
  if (name === 'avatar') {viewed=pet.templateId;renderAvatar();}
  // 换形象后再打开大厅时切换到对应预设。
  if (name === 'arena') { arena.lobby.render(); arena.renderNeighbors(); }
  if (name === 'expedition') arena.journey.render();
  if (name === 'bag') backpack.render();
  if (name === 'pacts') pactView.open();
}
function openPanel(tab = 'stats'): void {
  $('petLayer').hidden = true; $('panelLayer').hidden = false;
  window.petAPI.setMode('panel'); switchTab(tab);
}
function backToPanel(tab: string): void {
  $('battleLayer').hidden = true;
  $('petLayer').hidden = true;
  $('panelLayer').hidden = false;
  window.petAPI.setMode('panel');
  switchTab(tab);
}
function closePanel(): void {
  $('panelLayer').hidden = true; $('petLayer').hidden = false;
  window.petAPI.setMode('pet'); renderPet();
}

function escapeHtml(s: string): string {
  const map: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return s.replace(/[&<>"']/g, c => map[c]);
}

/** 收起后恢复页面键鼠操作，禁止隔着菜单误点喂食或挑战。 */
function setNav(open:boolean){
  $('panelLayer').classList.toggle('navOpen',open);
  $('navToggle').setAttribute('aria-expanded',String(open));
}

/** 标题快捷开关与设置共用同一个偏好，不新增存档字段。 */
function syncSound(){
  $('soundToggle').setAttribute('aria-pressed',String(save.settings.sound));
  $('soundToggle').title=save.settings.sound?'音效偏好已开启':'音效偏好已关闭';
  const field=$('setSound') as HTMLInputElement|null;
  if(field)field.checked=save.settings.sound;
}

/** 绑定一次标题栏与键盘操作，切页后继续沿用同一组监听。 */
function bindShell(): void {
  syncSound();
  $('soundToggle').onclick=()=>{save.settings.sound=!save.settings.sound;syncSound();void persist();};
  $('navToggle').onclick=()=>setNav(!$('panelLayer').classList.contains('navOpen'));
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||$('panelLayer').hidden||($('inviteCard') as HTMLDialogElement).open)return;
    setNav(false);
    document.querySelectorAll<HTMLElement>('.sheet:not([hidden]) [data-close]').forEach(b=>b.click());
  });
  // 控制面板和战斗台分别观察可用空间，切换时保留两边原有布局。
  bindWindowSizes();
  // 保留原来的桌宠操作入口。
  $('closePanel').onclick = closePanel;
  document.querySelectorAll<HTMLButtonElement>('.tab').forEach(t => t.onclick = () => switchTab(t.dataset.tab!));
  const menu = $('ctxMenu');
  // 只在桌宠本体上弹菜单；空白区域是 drag 区，事件被系统吞掉，不会走到这里
  $('pet').addEventListener('contextmenu', e => {
    e.preventDefault();
    menu.hidden = false;
    const w = menu.offsetWidth || 150, h = menu.offsetHeight || 220;
    menu.style.left = Math.max(0, Math.min(e.clientX, window.innerWidth - w - 4)) + 'px';
    menu.style.top = Math.max(0, Math.min(e.clientY, window.innerHeight - h - 4)) + 'px';
  });
  // 桌宠本体 no-drag 后，用主进程光标跟随补回"抓住桌宠拖窗口"；空白处由原生 drag 负责
  $('pet').addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    suppressPetClick = false;
    dragActive = true; dragFrom = { x: e.screenX, y: e.screenY };
    void window.petAPI.dragWindow();
  });
  document.addEventListener('mouseup', e => {
    if (!dragActive) return;
    dragActive = false;
    void window.petAPI.dragEnd();
    suppressPetClick = Math.hypot(e.screenX - dragFrom.x, e.screenY - dragFrom.y) > 4;
  });
  window.addEventListener('blur', () => {
    if (dragActive) { dragActive = false; void window.petAPI.dragEnd(); }
  });
  document.addEventListener('click', () => { menu.hidden = true; });
  menu.querySelectorAll<HTMLButtonElement>('[data-act]').forEach(b => b.onclick = e => {
    e.stopPropagation(); menu.hidden = true;
    switch (b.dataset.act) {
      case 'feed': void doFeed('apple'); break;
      case 'idle': toggleIdle(); break;
      case 'stats': openPanel('stats'); break;
      case 'arena': openPanel('arena'); break;
      case 'avatar': openPanel('avatar'); break;
      case 'panel': openPanel('settings'); break;
      case 'hide': $('petLayer').hidden = true; toast('10 秒后自动显示'); window.setTimeout(() => { if ($('battleLayer').hidden && $('panelLayer').hidden) $('petLayer').hidden = false; }, 10000); break;
      case 'quit': window.petAPI.quit(); break;
    }
  });
  $('pet').addEventListener('click', () => {
    if (suppressPetClick) { suppressPetClick = false; return; }
    pet.intimacy += 1; anim.playAction('jump'); anim.bubble('摸摸～'); void persist('touch');
  });
  $('pet').addEventListener('dblclick', () => openPanel('stats'));
}

/** 与喂食共用互斥写档，界面只在加密提交成功后更新余量和播放动画。 */
async function applyColor(action:ChromaAction|ArmorAction) {
  await itemAction(async()=>{
    if(action.target!==pet.templateId)return false;
    const draft={...save,pet:{...pet},...evolveSkin(save,action)};
    if(!await persist(action,Date.now(),draft))return false;
    renderAll();
    if('mecha' in action){
      if(action.mecha==='build')$('workshop').querySelector('.forge-preview')?.animate(
        [{filter:'brightness(3)',transform:'scale(.85)'},{filter:'none',transform:'scale(1)'}],{duration:820});
      toast(action.mecha==='original'?'已恢复原色和基础属性':'机铠已穿戴 · 四项属性 +10%');
    }else if(action.chroma==='devour'){
      ceremony($('chroma'));
      toast('已永久解锁'+chromas.find(c=>c.id===action.target)!.name);
    }
    return true;
  });
}

async function boot(): Promise<void> {
  // 与联机广播统一使用打包版本，便于双方判断是否具备相同的形象库。
  document.querySelector('.ver')!.textContent = 'v' + version;
  const loaded = await window.petAPI.loadSave();
  // 主进程只读取正式版加密存档，首次启动由主进程创建 1 级初始状态。
  save = loaded && loaded.version === 1 && loaded.pet ? loaded : createDefaultSave();
  save.settings = { ...createDefaultSave().settings, ...save.settings };
  // 旧档没有库存字段：只补发一份起始库存，等级/经验/形态/倾向一律原样保留
  save.inventory = normalizeInventory(save.inventory);
  // 旧档没有挂机状态：只补一个「未挂机」，等级/经验/形态/倾向一律原样保留
  save.idle = normalizeIdle(save.idle);
  const at = Date.now();
  save.bag=bagOf(save);
  save.chroma=bookOf(save);
  normalizePacts(save);
  pet = applyOffline(save.pet, at);
  // 旧档按当前模板映射九系，经验和进化选择不变。
  pet.element = pets[pet.templateId].kind;
  // 关机期间的挂机补算：一次性结清（单次封顶 2 小时），自动升级 / 换形态
  const bootIdle = settleIdle(save.idle, at, pet.satiety);
  save.idle = bootIdle.state;
  let bootExp = 0, bootLevels = 0, bootForm = false;
  if (bootIdle.exp > 0) {
    const g = gainExp(pet, bootIdle.exp);
    pet = g.pet;
    pet.satiety = Math.max(0, pet.satiety - bootIdle.drain);
    bootExp = bootIdle.exp; bootLevels = g.levels; bootForm = g.formChanged;
  }
  if (bootIdle.exp && pet.level >= MAX_LEVEL) save.idle = stopIdle(save.idle);
  // 按离线结算后的形态优先加载首帧，与首次加密保存并行，避免排在整套图鉴之后。
  renderPet();
  const sprite = $('petImg') as HTMLImageElement;
  await Promise.all([persist('boot', at), sprite.decode()]);
  window.petAPI.setAlwaysOnTop(save.settings.alwaysOnTop);
  window.petAPI.setOpacity(save.settings.opacity);
  // 首帧已在解码前设置，首次打开面板时再构建图鉴、食物和配招列表。
  syncIdle();
  // 就绪后同时显示立绘、名牌和挂机状态，避免无图时出现浏览器默认占位符。
  $('petLayer').hidden = false;
  anim.startIdle();
  window.setInterval(tickIdle, 1000);
  // 与喂食页共享数量。一次操作占用一次写档，写入失败不展示未生效的奖励。
  backpack = new Backpack(()=>save,(key,feeding)=>feeding?doFeed(key):itemAction(async()=>{
    const draft=useItem(save,key);
    draft.pet={...pet};
    if(!await persist({bag:key},Date.now(),draft))return false;
    renderAll();
    return true;
  }),()=>arena.neighbors(),toast,claimGift,(armor=false)=>{
    switchTab('avatar');
    $('tab-avatar').scrollTop=0;
    $(armor?'jumpArmor':'jumpChroma').click();
  },kind=>{
    switchTab('pacts');
    if(kind)pactView.pick(kind);
  });
  pactView=new PactView($('tab-pacts'),()=>save,
    id=>void arena.beginJourney({type:'pact',target:id}),
    id=>void activateLegend(id),switchTab,(kind,id)=>void spendSeal(kind,id));
  // 非契约页无须每秒重算冷却，打开时会按当前时间更新。
  window.setInterval(()=>{ if(tabVisible('pacts')) pactView.tick(); },1000);
  arena = new Arena({
    changed:refreshPhone,
    refreshBoard:()=>{ refreshPhone(); if(tabVisible('bag')) backpack.renderBoard(); },
    getSave: () => save,
    // 等待前序喂食、换装、挂机落盘后再发指令，结算快照直接替换，避免二次发奖。
    playSolo: async action => {
      soloPending = true;
      $('panelLayer').inert = true;
      try {
        await persistChain;
        const result = await window.petAPI.playSolo(action);
        if (result.save) {
          if((result.save.pacts?.signed.length??0)>(save.pacts?.signed.length??0))pactView.signed();
          save = result.save;
          pet = save.pet;
          renderAll(); syncNetProfile();
        }
        return result;
      } finally {
        soloPending = false;
        $('panelLayer').inert = false;
      }
    },
    getPet: () => pet,
    getProfile: netProfile,
    reward: reward => {
      // 与主进程使用同一份实际结算结果，不随回放或重复点击计分。
      const {win,drops}=reward;
      save.bag=recordResult(save,reward);
      const at=Date.now();
      const first=daily(save.pacts=pacts(save),'friendDay',at);
      const n = battleReward(pet.level, win);
      const r = gainExp(pet, n);
      // 奖励升满后立即停止计时，避免再结算一次无效挂机。
      if (r.levels && r.pet.level === MAX_LEVEL) save.idle = stopIdle(save.idle!);
      pet = r.pet;
      const inv = save.inventory!;
      drops.forEach(id => { inv[id] = (inv[id] || 0) + 1; });
      if (r.formChanged) anim.morph('进化！');
      else if (r.levels) anim.celebrate('LEVEL UP!');
      void persist({ win, drops },at).then(ok=>{
        if(ok&&first)toast('今日好友完赛 · 山海召唤令 +1');
      }); renderAll();
      toast(`${win ? '胜利' : '虽败犹荣'}！ +${n} 经验`);
    },
    toast,
    backToPanel,
    backToDesktop: closePanel
  });
  // 双端都经过同一套写入队列。手机只能穿戴已解锁的形态，禁止代为吞噬或装配。
  bindPhone({
    read:()=>({...save,pet}),arena,feed:doFeed,
    busy:()=>itemPending||recovering||soloPending,
    idle:async()=>{
      const before=save.idle!.active;
      toggleIdle();
      await persistChain;
      return save.idle!.active!==before;
    },
    wear:async(id,mode)=>{
      if(!usable(save,id))return false;
      if(pet.templateId!==id){
        changeTemplate(id);
        await persistChain;
        if(pet.templateId!==id)return false;
      }
      const current=()=>[0,1,1,3,3][skinAt(skins(save),id)];
      if(mode!==current()){
        if(mode===3||!mode&&current()===3)await applyColor({target:id,mecha:mode?'wear':'original'});
        else await applyColor({target:id,chroma:mode?'wear':'original'});
      }
      return pet.templateId===id&&current()===mode;
    }
  });
  void arena.start();
  bindShell();
  if (bootExp > 0) {
    anim.bubble(`挂机补算 +${bootExp} 经验${bootIdle.capped ? '（已封顶 2 小时）' : ''}`, 3200);
    if (bootForm) anim.morph('进化！');
    else if (bootLevels) anim.celebrate('LEVEL UP!');
  } else if (pet.offlineExp > 0) anim.bubble(`攒了 ${pet.offlineExp} 点经验，去喂食面板领取`);
  if (pet.level >= MAX_LEVEL) anim.bubble('已达 Lv.50 终焉形态');
}

void boot().catch(error => {
  // 读取或解码失败时不展示错误形态，不用初始进度覆盖原存档。
  console.error('桌宠初始化失败', error);
  $('petLayer').hidden = true;
  $('bootError').hidden = false;
  $('bootExit').onclick = () => void window.petAPI.quit();
});

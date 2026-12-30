/** 在主进程复用养成规则。界面只能请求操作，不能指定要增加的经验或等级。 */
import { createDefaultSave, expToNext, applyOffline, settleSatiety, gainExp, feed, evolve, battleReward, MAX_LEVEL, formOf, stats, ELEMENT_NAMES } from './pet';
import { daily, pacts, summon, usable, useSeal, validPacts, type SealKind } from './pacts';
export { usable, normalizePacts } from './pacts';
import { startIdle, stopIdle, settleIdle, IDLE_MIN_SATIETY } from './idle';
import { AVATAR_TEMPLATES } from './forms';
import { skillsFor, legal, pets } from './catalog';
import { FOODS } from './foods';
import { bagOf, honors, recordResult, useItem, validBag } from './bag';
import { evolveSkin, skins, validWorkshop, validSkins, type ArmorAction } from './mecha';
import { bookOf, colorsOf, validChroma, type ChromaAction } from './chroma';
export { bagOf, useItem, feats, readHonors, achievements, honors } from './bag';
export { duel, round, options } from './battle';
// 单机闯关由主进程裁决，复用陪练的选招逻辑。
import { validProgress } from './expedition';
export { Expedition } from './expedition';
export { modeDuel, validPreset, checkedLineup, lineup } from './modes';
export { swaps, activate } from './strategy';
export { stepDuration } from './timing';
export { rollDrops, upgradeInventory } from './foods';
import type { Pet, Save } from './types';
import type { BattlePet } from './battle';
export { createDefaultSave };
// 仅用于主进程的签名礼包入口，普通保存指令不能增加礼包余额。
export { grantGift } from './gift';

// 存档、局域网发现和对手校验共用形象表，新增模板后无需分别维护上限。
export const templateCount = AVATAR_TEMPLATES.length;

/** 每个会改变成长的动作都在主进程重算，战利品数量受胜负和掉落表约束。 */
export type SaveAction = 'boot' | 'claim' | 'idle' | 'start' | 'stop' | 'evolve' | 'touch' |
  { food: string } | { bag: string } | { equip: string[] | null } | { win: boolean; drops: string[] } | ChromaAction | ArmorAction | {summon:number} | {seal:SealKind;target:number};

/** 奖励仅由本机主进程在实际分出胜负后生成。 */
export interface Reward { win: boolean; drops: string[]; upset?: boolean; clutch?: boolean }

/** 拒绝不符合游戏规则的变更，禁止以非法快照覆盖原存档。 */
function check(condition: unknown): asserts condition {
  if (!condition) throw new Error('存档操作与游戏规则不符');
}

/** 解密后先校验养成字段，避免无效数据参与加成和离线计算。旧档允许保留原三系属性。 */
export function validateSave(save: Save): void {
  if (save.expedition !== undefined) check(validProgress(save.expedition));
  check(validChroma(save) && validBag(save) && validPacts(save) && validWorkshop(save));
  const {pet:p, idle, inventory, settings} = save;
  const natural = (x:number) => Number.isSafeInteger(x) && x >= 0;
  check(save.version === 1 && p && natural(p.level) && p.level >= 1 && p.level <= MAX_LEVEL);
  // 旧版无独立饱食时钟，兼容读取。新档的结算时间不得超过最近保存时刻。
  check(p.satietyAt === undefined || (natural(p.satietyAt) && p.satietyAt <= p.lastSeen));
  // 授权修改器保留原经验和分支，降级后的经验可能超过新等级的单级门槛。
  check(natural(p.exp) && p.exp < expToNext(MAX_LEVEL - 1) && natural(p.intimacy) &&
    natural(p.offlineExp) && p.offlineExp <= 160 && Number.isFinite(p.satiety) && p.satiety >= 0 && p.satiety <= 100);
  check(natural(p.templateId) && p.templateId < templateCount && Object.hasOwnProperty.call(ELEMENT_NAMES,p.element) &&
    [null,'armor','flame'].includes(p.branch) && natural(p.lastSeen) && typeof p.name === 'string' && p.name.length > 0 && p.name.length <= 8);
  check(['hp','atk','def','spd'].every(k=>{
    const v = p.tendency[k as keyof Pet['tendency']];
    return Number.isSafeInteger(v) && v >= -20;
  }));
  check(idle && typeof idle.active === 'boolean' && [idle.at,idle.since,idle.earned].every(natural) &&
    idle.since <= idle.at && inventory && FOODS.every(f=>natural(inventory[f.id])));
  check(settings && [settings.alwaysOnTop,settings.sound,p.showName,p.mirror].every(v=>typeof v==='boolean') &&
    Number.isFinite(settings.opacity) && settings.opacity >= .3 && settings.opacity <= 1 &&
    natural(p.size) && p.size >= 60 && p.size <= 160 && ['none','warm','cool'].includes(p.tone));
  if (p.loadouts !== undefined) {
    check(p.loadouts && typeof p.loadouts === 'object' && !Array.isArray(p.loadouts));
    for (const [key,ids] of Object.entries(p.loadouts)) check(String(Number(key))===key && legal(Number(key),MAX_LEVEL,ids));
  }
}

/** 仅在首次启动时允许离线补算。挂机时间由本机时钟约束，不采信界面提交的累计经验。 */
export function advance(old: Save, input: Save, action: SaveAction | null, boot: boolean, reward: Reward | null, now = Date.now()): Save {
  const p = input.pet, at = p.lastSeen;
  check(boot === (action === 'boot') && Number.isSafeInteger(at) && at <= now && at >= old.pet.lastSeen);
  // 一个请求只能对应一种操作，杜绝复合指令绕过奖励消费或配招校验。
  if (action && typeof action === 'object') {
    const keys = Object.keys(action).sort().join(',');
    check(!Array.isArray(action) && ['food','equip','drops,win','bag','chroma,target','mecha,target','seal,target','summon'].includes(keys));
  }
  // 所有入口均从可信快照先扣自然消耗，喂食和挂机不能使用客户端自报的饱食值。
  let pet = action === 'boot' ? applyOffline(old.pet, at) : settleSatiety(old.pet, at);
  let idle = old.idle!;
  // 客户端上传的数量、称号和穿戴全部忽略，只在旧快照上重算。
  let inventory = { ...old.inventory }, bag = bagOf(old);
  // 只信任主进程旧账。界面上传的库存和解锁状态不能覆盖进度。
  let chroma=bookOf(old), workshop=old.workshop;
  // 只信任旧档契约。召唤、扣令和换形象在同一份快照内生效。
  let book=pacts(old);
  if (action === 'boot' || action === 'idle') {
    const tick = settleIdle(idle, at, pet.satiety);
    idle = tick.state;
    if (tick.exp) {
      pet = gainExp(pet, tick.exp).pet;
      pet.satiety = Math.max(0, pet.satiety - tick.drain);
      if (pet.level === MAX_LEVEL) idle = stopIdle(idle);
    }
  } else if (action && typeof action==='object' && 'seal' in action) {
    // 使用召唤符不能夹带换宠，持有量和资格一律从可信旧档重算。
    check(p.templateId===pet.templateId);
    book=useSeal(old,action.seal,action.target);
  } else if (action && typeof action==='object' && 'summon' in action) {
    check(action.summon===p.templateId);
    book=summon(old,action.summon,at);
  } else if (action === 'start') {
    check(!idle.active && pet.level < MAX_LEVEL && pet.satiety >= IDLE_MIN_SATIETY);
    idle = startIdle(idle, at);
  } else if (action === 'stop') idle = stopIdle(idle);
  else if (action === 'touch') pet = { ...pet, intimacy: pet.intimacy + 1 };
  else if (action === 'claim') {
    check(pet.offlineExp > 0);
    pet = { ...gainExp(pet, pet.offlineExp).pet, offlineExp: 0 };
  } else if (action === 'evolve') {
    check(p.branch === 'flame' || p.branch === 'armor');
    pet = evolve(pet, p.branch);
  } else if (action && typeof action === 'object' && 'food' in action) {
    const r = feed(pet, action.food);
    check(r.ok && inventory[action.food] > 0);
    // 饥饿暂停期间不能累积挂机经验。
    if (idle.active && pet.satiety < IDLE_MIN_SATIETY) idle = { ...idle, at };
    inventory[action.food]--;
    pet = r.pet;
  } else if (action && typeof action === 'object' && ('chroma' in action||'mecha' in action)) {
    check(p.templateId===pet.templateId);
    // 当前形态互斥，客户端上传的工坊胜场和解锁状态一律忽略。
    ({chroma,workshop}=evolveSkin(old,action));
  } else if (action && typeof action === 'object' && 'bag' in action) {
    const result=useItem(old,action.bag);
    bag=result.bag!;
    inventory=result.inventory!;
  } else if (action && typeof action === 'object' && 'equip' in action) {
    check(p.templateId === pet.templateId);
    const loadouts = { ...pet.loadouts };
    if (action.equip === null) delete loadouts[pet.templateId];
    else {
      check(legal(pet.templateId, pet.level, action.equip));
      loadouts[pet.templateId] = [...action.equip];
    }
    pet = { ...pet, loadouts };
  } else if (action && typeof action === 'object' && 'win' in action) {
    check(reward && action.win === reward.win && Array.isArray(action.drops) &&
      JSON.stringify(action.drops) === JSON.stringify(reward.drops));
    for (const id of reward.drops) {
      check(typeof id === 'string' && Object.prototype.hasOwnProperty.call(inventory, id));
      inventory[id]++;
    }
    pet = gainExp(pet, battleReward(pet.level, reward.win)).pet;
    bag=recordResult(old,reward);
    // 只有主进程生成的击倒回执可领，断线、认输和超时没有回执。
    daily(book,'friendDay',at);
  } else check(action === null);
  // 喂食、领取离线经验和战斗奖励也可能升满，不能再消耗一轮挂机饱食。
  if (idle.active && old.pet.level < MAX_LEVEL && pet.level === MAX_LEVEL) idle = stopIdle(idle);
  // 只接收界面允许设置的展示字段，所有战斗属性、物品和挂机时间取自重算结果。
  check(p.level === pet.level && p.exp === pet.exp && p.branch === pet.branch && p.element === pets[p.templateId]?.kind);
  check(typeof p.name === 'string' && p.name.length > 0 && p.name.length <= 8 &&
    Number.isInteger(p.templateId) && p.templateId >= 0 && p.templateId < templateCount &&
    Number.isInteger(p.size) && p.size >= 60 && p.size <= 160 && ['none', 'warm', 'cool'].includes(p.tone));
  check(usable({...old,pacts:book},p.templateId));
  const { name, templateId, size, tone, mirror, showName } = p;
  const { alwaysOnTop, sound, opacity } = input.settings;
  check([mirror, showName, alwaysOnTop, sound].every(v => typeof v === 'boolean') &&
    Number.isFinite(opacity) && opacity >= 0.3 && opacity <= 1);
  return { ...old, pet: { ...pet, name, templateId, element: pets[templateId].kind, size, tone, mirror, showName, lastSeen: at },
    inventory, bag, chroma, ...(workshop?{workshop}:{}), pacts:book, idle, settings: { alwaysOnTop, sound, opacity } };
}

/** 广播信息由主进程生成，不允许界面用自填等级冒充高等级玩家。 */
export function profileOf(save: Save) {
  const p = save.pet;
  return { skins:skins(save), colors:colorsOf(save), honors: honors(save), name: p.name, level: p.level, templateId: p.templateId, form: formOf(p), element: ELEMENT_NAMES[pets[p.templateId].kind],
    status: save.idle?.active ? (p.satiety < IDLE_MIN_SATIETY ? '挂机暂停' : '挂机修炼中') : '在线' };
}

/** 本地与对手的属性、技能统一从成长数据计算。 */
export function battlePet(p: Pet, id: string): BattlePet {
  const element = pets[p.templateId].kind;
  return { id, name: p.name, level: p.level, element, templateId: p.templateId, form: formOf(p),
    ...stats({ ...p, element }), skills: skillsFor(p) };
}

/** 只接受按现行技能和成长规则可生成的快照，不接受超限数值或额外技能。 */
export function validOpponent(b: BattlePet, profile: ReturnType<typeof profileOf> & { id: string }): boolean {
  if (!b || !profile || !Number.isInteger(b.level) || b.level < 1 || b.level > MAX_LEVEL ||
      !Number.isInteger(b.templateId) || b.templateId < 0 || b.templateId >= templateCount ||
      typeof b.name !== 'string' || !b.name.length || b.name.length > 8 ||
      typeof b.id !== 'string' || !b.id || b.id !== profile.id || b.level !== profile.level ||
      b.name !== profile.name || b.templateId !== profile.templateId || b.form !== profile.form ||
      b.element !== pets[b.templateId].kind || profile.element !== ELEMENT_NAMES[b.element] ||
      !Array.isArray(b.skills) || b.skills.length > 4) return false;
  // 旧端没有机铠字段，握手仍按未增幅的原始属性逐项核验。
  if(profile.skins!==undefined&&!validSkins(profile.skins,profile.colors,b.level))return false;
  const ids = b.skills.map(s => s?.id);
  if (!legal(b.templateId, b.level, ids)) return false;
  const p: Pet = { ...createDefaultSave().pet, templateId: b.templateId, element: b.element, level: b.level,
    loadouts: { [b.templateId]: ids } };
  if (JSON.stringify(b.skills) !== JSON.stringify(battlePet(p, b.id).skills)) return false;
  // 逐项枚举已有倾向加成，不把未公开的完整养成存档发给对手。
  for (const branch of [null, 'armor', 'flame'] as const) {
    p.branch = branch;
    if (formOf(p) !== b.form) continue;
    const possible = [-20, -10, 0, 10, 20, 30].map(v =>
      stats({ ...p, tendency: { hp: v, atk: v, def: v, spd: v } }));
    if ((['hp','atk','def','spd'] as const).every(k => possible.some(s => s[k] === b[k]))) return true;
  }
  return false;
}

import { FOODS, START_INVENTORY } from './foods';
import { createIdleState } from './idle';
import type { Element, FeedResult, FormKey, Pet, Save, Settings, Tendency } from './types';

export const MAX_LEVEL = 50;
export const ELEMENT_NAMES: Record<Element, string> = {
  normal: '普通', fire: '火', grass: '草', water: '水', bolt: '雷', ice: '冰', wind: '风', dark: '暗', light: '光', metal: '金'
};

interface Base { hp: number; atk: number; def: number; spd: number }
const BASE: Record<'fire'|'water'|'grass', Base> = {
  fire:  { hp: 45, atk: 12, def: 8,  spd: 10 },
  grass: { hp: 52, atk: 9,  def: 12, spd: 8  },
  water: { hp: 48, atk: 10, def: 10, spd: 9  }
};
const GROWTH: Base = { hp: 5, atk: 2, def: 1, spd: 1 };

export const DEFAULT_SETTINGS: Settings = { alwaysOnTop: true, opacity: 1, sound: true };

export function createDefaultPet(): Pet {
  return {
    name: '炽核', level: 1, exp: 0, element: 'fire',
    satiety: 40, intimacy: 0, branch: null,
    tendency: { hp: 0, atk: 0, def: 0, spd: 0 },
    size: 100, tone: 'none', mirror: false, showName: true,
    avatar: null, templateId: 0,
    lastSeen: Date.now(), offlineExp: 0
  };
}

export function createDefaultSave(): Save {
  return {
    version: 1, pet: createDefaultPet(),
    settings: { ...DEFAULT_SETTINGS }, inventory: { ...START_INVENTORY },
    idle: createIdleState()
  };
}

/**
 * 升级所需经验（v2.0 分段）：
 *  Lv.1–19  100 × 1.18^(Lv-1)      与旧版完全一致，旧存档等级/经验不受影响
 *  Lv.20–29 2000 + (Lv-20) × 250
 *  Lv.30–39 4500 + (Lv-30) × 550
 *  Lv.40–49 8000 + (Lv-40) × 900
 * 20 级后不用指数（会涨到 38 万/级不可完成），改「每 10 级一档的线性阶梯」，
 * 与每 10 级进化一次的节奏对齐。Lv.1→50 累计 233,842 EXP。
 */
export function expToNext(level: number): number {
  if (level >= MAX_LEVEL) return Infinity;
  if (level <= 19) return Math.round(100 * Math.pow(1.18, level - 1));
  if (level <= 29) return 2000 + (level - 20) * 250;
  if (level <= 39) return 4500 + (level - 30) * 550;
  return 8000 + (level - 40) * 900;
}

/** 战斗结算经验：随自己等级缩放，避免 50 级长线曲线下后期对战失去意义 */
export function battleReward(level: number, win: boolean): number {
  return win ? 80 + level * 10 : 25 + level * 3;
}

function tendencyBonus(v: number): number {
  return Math.max(-2, Math.min(3, Math.floor(v / 10)));
}

/** 计算实际战斗属性（含种族值、成长、倾向加成、进化分支、性格） */
export function stats(pet: Pet): Base {
  // 新三系沿用已确认的成长曲线，克制关系由九系表独立计算。
  const base = { normal:'fire', dark:'fire', light:'grass', metal:'water', bolt:'fire', ice:'water', wind:'grass', fire:'fire', water:'water', grass:'grass' } as const;
  const b = BASE[base[pet.element]];
  const t = (k: keyof Tendency) => tendencyBonus(pet.tendency[k]);
  const lv = pet.level - 1;
  let hp = b.hp + (GROWTH.hp + t('hp')) * lv;
  let atk = b.atk + (GROWTH.atk + t('atk')) * lv;
  let def = b.def + (GROWTH.def + t('def')) * lv;
  let spd = b.spd + (GROWTH.spd + t('spd')) * lv;
  if (pet.level >= 10 && pet.branch === 'flame') { atk = Math.round(atk * 1.35); spd += 4; }
  if (pet.level >= 10 && pet.branch === 'armor') { def = Math.round(def * 1.6); hp = Math.round(hp * 1.2); }
  return { hp: Math.round(hp), atk: Math.round(atk), def: Math.round(def), spd: Math.round(spd) };
}

/** 等级形态：升级后外观变化的唯一依据 */
export function formOf(pet: Pet): FormKey {
  if (pet.level >= 50) return 'lv50';
  if (pet.level >= 40) return 'lv40';
  if (pet.level >= 30) return 'lv30';
  if (pet.level >= 20) return 'lv20';
  if (pet.level >= 15) return 'lv15';
  if (pet.level >= 10) return pet.branch === 'armor' ? 'lv10d' : 'lv10f';
  if (pet.level >= 5) return 'lv5';
  return 'lv1';
}

export function gainExp(pet: Pet, amount: number): { pet: Pet; levels: number; formChanged: boolean } {
  const before = formOf(pet);
  const next = { ...pet, exp: pet.exp + amount, tendency: { ...pet.tendency } };
  let levels = 0;
  while (next.level < MAX_LEVEL && next.exp >= expToNext(next.level)) {
    next.exp -= expToNext(next.level);
    next.level += 1;
    levels += 1;
  }
  if (next.level >= MAX_LEVEL) next.exp = 0;
  return { pet: next, levels, formChanged: formOf(next) !== before };
}

/** 每小时自然消耗 8 点，结算整点并保留不足 1 点的时间。频繁保存不重置计时。 */
export function settleSatiety(pet: Pet, now: number): Pet {
  const from = pet.satietyAt ?? pet.lastSeen;
  const interval = 3600000 / 8;
  const ticks = Math.floor((now - from) / interval);
  if (ticks <= 0) {
    return pet.satietyAt === undefined && now > from ? { ...pet, satietyAt: from } : pet;
  }
  return { ...pet, satiety: Math.max(0, pet.satiety - ticks), satietyAt: from + ticks * interval };
}

/** 待领离线经验跨重启保留，上次未领取的部分与新收益共用 8 小时上限。 */
export function applyOffline(pet: Pet, now = Date.now()): Pet {
  const hours = Math.max(0, (now - pet.lastSeen) / 3600000);
  const next = { ...settleSatiety(pet, now), tendency: { ...pet.tendency }, lastSeen: now };
  const earned = Math.min(8, hours) * 20;
  next.offlineExp = Math.min(160, pet.offlineExp + (earned >= 1 ? Math.round(earned) : 0));
  return next;
}

export function feed(pet: Pet, foodId: string): FeedResult {
  const food = FOODS.find(f => f.id === foodId);
  const failure = (reason: string): FeedResult => ({ ok: false, reason, pet, levelsGained: 0, formChanged: false });
  if (!food) return failure('没有这个食物');
  if (pet.satiety >= 80) return failure('吃撑了，等一会儿再喂');

  const tendency = { ...pet.tendency };
  (Object.keys(food.tendency) as (keyof Tendency)[]).forEach(k => {
    tendency[k] = Math.max(-20, tendency[k] + (food.tendency[k] || 0));
  });
  const base: Pet = {
    ...pet, tendency,
    satiety: Math.min(100, pet.satiety + 15),
    intimacy: pet.intimacy + 1
  };
  const r = gainExp(base, food.exp);
  return { ok: true, pet: r.pet, levelsGained: r.levels, formChanged: r.formChanged };
}

export function evolve(pet: Pet, branch: 'flame' | 'armor'): Pet {
  if (pet.level < 10 || pet.branch) return pet;
  return { ...pet, branch };
}

/** 伤害公式（战斗引擎用，M1 先只做单元测试） */
export function damage(atk: number, def: number, level: number, power: number, typeMul: number, crit = false, rand = 1): number {
  const raw = ((2 * level / 5 + 2) * power * atk / def) / 50 + 2;
  return Math.max(1, Math.round(raw * typeMul * rand * (crit ? 1.5 : 1)));
}

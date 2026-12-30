import type { Element, Pet } from './types';

export interface Skill {
  id: string;
  name: string;
  element: Element;
  power: number;
  accuracy: number;
  pp: number;
  priority: number;
  unlock: number;
  fx: string;
  desc: string;
}

/**
 * 技能表（v2.0）：8 → 22 个。
 * fx 是特效 id：前 8 个是 v3 已确认的专属动画；v2.0 新增的 4 个大招有独立特效
 * （finalFlame / finalBloom / finalTide / meteor），其余 10 个复用本属性视觉族，
 * 由 fx.ts 的 SKILL_FX_META 按技能名给主题色与强度倍率，做到「越后期越华丽」。
 */
export const SKILLS: Skill[] = [
  { id: 'tackle', name: '冲撞',   element: 'normal', power: 40, accuracy: 100, pp: 20, priority: 0, unlock: 1,  fx: 'tackle', desc: '普通属性基础攻击，稳定但威力一般' },
  { id: 'spark',  name: '火花',   element: 'fire',   power: 40, accuracy: 100, pp: 15, priority: 0, unlock: 1,  fx: 'spark',  desc: '火属性弹丸，克制草属性' },
  { id: 'vine',   name: '藤鞭',   element: 'grass',  power: 40, accuracy: 100, pp: 15, priority: 0, unlock: 1,  fx: 'vine',   desc: '草属性鞭击，克制水属性' },
  { id: 'water',  name: '水弹',   element: 'water',  power: 40, accuracy: 100, pp: 15, priority: 0, unlock: 1,  fx: 'water',  desc: '水属性弹丸，克制火属性' },
  { id: 'flame',  name: '烈焰突', element: 'fire',   power: 75, accuracy: 85,  pp: 8,  priority: 0, unlock: 5,  fx: 'flame',  desc: 'Lv.5 解锁，高威力突进，命中略低' },
  { id: 'hammer', name: '木槌',   element: 'grass',  power: 70, accuracy: 90,  pp: 8,  priority: 0, unlock: 5,  fx: 'hammer', desc: 'Lv.5 解锁，重锤砸落' },
  { id: 'surge',  name: '激流',   element: 'water',  power: 70, accuracy: 90,  pp: 8,  priority: 0, unlock: 5,  fx: 'surge',  desc: 'Lv.5 解锁，大浪冲击' },
  { id: 'claw',   name: '先制爪', element: 'normal', power: 30, accuracy: 100, pp: 10, priority: 1, unlock: 10, fx: 'claw',   desc: 'Lv.10 解锁，优先度 +1，必定先手' },

  /* ---- v2.0 新增：Lv.15 中阶（复用属性族，强度 ×1.0） ---- */
  { id: 'burst',   name: '炎爆',   element: 'fire',   power: 95, accuracy: 90, pp: 6, priority: 0, unlock: 15, fx: 'spark',  desc: 'Lv.15 解锁，爆裂火弹群' },
  { id: 'thorn',   name: '荆棘锁', element: 'grass',  power: 95, accuracy: 90, pp: 6, priority: 0, unlock: 15, fx: 'vine',   desc: 'Lv.15 解锁，荆棘缠绕锁击' },
  { id: 'whirl',   name: '漩涡',   element: 'water',  power: 95, accuracy: 90, pp: 6, priority: 0, unlock: 15, fx: 'water',  desc: 'Lv.15 解锁，水涡卷击' },
  /* ---- Lv.20 / Lv.25 ---- */
  { id: 'break',   name: '破甲冲', element: 'normal', power: 100, accuracy: 95, pp: 6, priority: 0, unlock: 20, fx: 'claw',   desc: 'Lv.20 解锁，通用稳定破甲' },
  { id: 'core',    name: '熔核冲', element: 'fire',   power: 120, accuracy: 85, pp: 5, priority: 0, unlock: 25, fx: 'flame',  desc: 'Lv.25 解锁，熔核全开突进' },
  { id: 'maul',    name: '巨木槌', element: 'grass',  power: 120, accuracy: 85, pp: 5, priority: 0, unlock: 25, fx: 'hammer', desc: 'Lv.25 解锁，巨木重砸' },
  { id: 'tidal',   name: '海啸',   element: 'water',  power: 120, accuracy: 85, pp: 5, priority: 0, unlock: 25, fx: 'surge',  desc: 'Lv.25 解锁，滔天巨浪' },
  /* ---- Lv.35 大招（复用属性族，强度 ×1.8） ---- */
  { id: 'purgatory', name: '炼狱', element: 'fire',  power: 140, accuracy: 80, pp: 3, priority: 0, unlock: 35, fx: 'flame',  desc: 'Lv.35 解锁，炼狱火海' },
  { id: 'canopy',    name: '森罗', element: 'grass', power: 140, accuracy: 80, pp: 3, priority: 0, unlock: 35, fx: 'hammer', desc: 'Lv.35 解锁，森罗万象' },
  { id: 'chasm',     name: '深渊', element: 'water', power: 140, accuracy: 80, pp: 3, priority: 0, unlock: 35, fx: 'surge',  desc: 'Lv.35 解锁，深渊吞没' },
  /* ---- Lv.40 / Lv.45：4 个专属大招特效 ---- */
  { id: 'meteor',     name: '星陨',     element: 'normal', power: 135, accuracy: 85, pp: 4, priority: 0, unlock: 40, fx: 'meteor',      desc: 'Lv.40 解锁，陨星坠落 · 专属大招特效' },
  { id: 'finalFlame', name: '终焉·炎', element: 'fire',   power: 160, accuracy: 75, pp: 2, priority: 0, unlock: 45, fx: 'finalFlame', desc: 'Lv.45 解锁，终焉熔炉 · 专属大招特效' },
  { id: 'finalBloom', name: '终焉·芽', element: 'grass',  power: 160, accuracy: 75, pp: 2, priority: 0, unlock: 45, fx: 'finalBloom', desc: 'Lv.45 解锁，终焉绽放 · 专属大招特效' },
  { id: 'finalTide',  name: '终焉·潮', element: 'water',  power: 160, accuracy: 75, pp: 2, priority: 0, unlock: 45, fx: 'finalTide',  desc: 'Lv.45 解锁，终焉潮灭 · 专属大招特效' }
];

const CHAIN: Partial<Record<Element, Element>> = { fire: 'grass', grass: 'water', water: 'fire' };

/** 四属性闭环：克制 ×1.5，被克 ×0.75，普通全 1.0 */
export function typeMultiplier(atk: Element, def: Element): number {
  if (CHAIN[atk] === def) return 1.5;
  if (CHAIN[def] === atk) return 0.75;
  return 1;
}

/**
 * 每宠固定 4 槽（战斗 UI 不变）：「本属性最新的 2 个 + 最新 1 个通用技 + 冲撞保底」。
 * v2.0 之前死取本属性前 2 个，导致 Lv.10 后高级招永远上不了场；现在每解锁一档，
 * 最低阶的本属性招会被新招顶替，保证 Lv.15/20/25/35/40/45 都有可感知的战力变化。
 */
export function skillsFor(pet: Pet): Skill[] {
  const own = SKILLS.filter(s => s.element === pet.element && s.unlock <= pet.level);
  const commons = SKILLS.filter(s => s.element === 'normal' && s.id !== 'tackle' && s.unlock <= pet.level);
  const list: Skill[] = own.slice(-2);
  if (commons.length) list.push(commons[commons.length - 1]);
  if (list.length < 4) list.unshift(SKILLS.find(s => s.id === 'tackle')!);
  return list.slice(0, 4);
}

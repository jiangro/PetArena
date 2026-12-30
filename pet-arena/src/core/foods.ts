import type { Tendency } from './types';

export interface Food {
  id: string;
  name: string;
  exp: number;
  tendency: Partial<Tendency>;
  color: string;
  note: string;
}

/** 食物决定成长流派：累计每 10 点倾向，对应属性每级成长 +1（上限 +3） */
export const FOODS: Food[] = [
  { id: 'apple',  name: '苹果',   exp: 20, tendency: { hp: 1 },            color: '#e0564f', note: '稳妥，偏生命' },
  { id: 'jerky',  name: '肉干',   exp: 25, tendency: { atk: 2 },           color: '#b8763f', note: '偏攻击' },
  { id: 'milk',   name: '牛奶',   exp: 20, tendency: { hp: 2 },            color: '#e8e2d2', note: '偏血量' },
  { id: 'nut',    name: '铁核桃', exp: 20, tendency: { def: 2 },           color: '#8a7a5c', note: '偏防御' },
  { id: 'spicy',  name: '辣条',   exp: 30, tendency: { spd: 2, hp: -1 },   color: '#e07a3c', note: '速攻流，牺牲血量' },
  { id: 'candy',  name: '星光糖', exp: 80, tendency: { hp: 1, atk: 1, def: 1, spd: 1 }, color: '#f0c060', note: '稀有，全属性' },
  // 六种新食物覆盖四项成长倾向的全部两两组合，每次共增加两点。
  { id: 'rice', name: '海苔饭团', exp: 25, tendency: { hp: 1, def: 1 }, color: '#50957a', note: '稳健耐久' },
  { id: 'fish', name: '炭烤灵鱼', exp: 30, tendency: { atk: 1, spd: 1 }, color: '#d88d3b', note: '快速进攻' },
  { id: 'peach', name: '瑶池仙桃', exp: 30, tendency: { hp: 1, spd: 1 }, color: '#e56483', note: '轻盈续航' },
  { id: 'mushroom', name: '山珍花菇', exp: 25, tendency: { def: 1, spd: 1 }, color: '#a97950', note: '灵活防守' },
  { id: 'bao', name: '鲜肉蒸包', exp: 30, tendency: { hp: 1, atk: 1 }, color: '#d19057', note: '强健进攻' },
  { id: 'honey', name: '百花灵蜜', exp: 30, tendency: { atk: 1, def: 1 }, color: '#efa51f', note: '攻防兼备' }
];

// 首次获得每种新品各一份，库存消耗为零后不再补发。
const tasting = { rice: 1, fish: 1, peach: 1, mushroom: 1, bao: 1, honey: 1 };

/** 起始库存不含星光糖，可通过好友胜利掉落或混沌深渊首通获得。 */
export const START_INVENTORY: Record<string, number> = {
  apple: 3, jerky: 3, milk: 3, nut: 3, spicy: 2, candy: 0, ...tasting
};

/** 只在已解密的旧六种库存上做兼容。缺少部分新字段或旧字段仍交给严格校验拒绝。 */
export function upgradeInventory(inventory?: Record<string,number>): void {
  if (!inventory || typeof inventory !== 'object' || Array.isArray(inventory)) return;
  const ids = Object.keys(inventory);
  if (ids.length === 6 && ids.every(id => ['apple','jerky','milk','nut','spicy','candy'].includes(id)))
    Object.assign(inventory, tasting);
}

/** 胜利掉落权重（总和 100）：普通食物常见，星光糖 4% 真稀有 */
export const DROP_WEIGHTS: Record<string, number> = {
  apple: 14, jerky: 12, milk: 12, nut: 10, spicy: 8, candy: 4,
  rice: 8, fish: 7, peach: 7, mushroom: 6, bao: 6, honey: 6
};

/** 每场胜利掉 2–4 个食物；失败不掉。返回可重复的 food id 列表 */
export function rollDrops(win: boolean): string[] {
  if (!win) return [];
  const pool = FOODS.filter(f => (DROP_WEIGHTS[f.id] || 0) > 0);
  const total = pool.reduce((s, f) => s + DROP_WEIGHTS[f.id], 0);
  const n = 2 + Math.floor(Math.random() * 3);
  const out: string[] = [];
  for (let k = 0; k < n; k++) {
    let r = Math.random() * total;
    for (const f of pool) {
      r -= DROP_WEIGHTS[f.id];
      if (r <= 0) { out.push(f.id); break; }
    }
    if (out.length <= k) out.push(pool[0].id);  // 浮点兜底
  }
  return out;
}

/** 把掉落列表聚合成「苹果×2、星光糖×1」 */
export function describeDrops(ids: string[]): string {
  const m = new Map<string, number>();
  ids.forEach(id => m.set(id, (m.get(id) || 0) + 1));
  return [...m].map(([id, n]) => `${FOODS.find(f => f.id === id)?.name ?? id}×${n}`).join('、');
}

/** 旧存档没有 inventory 时补发起始库存，只新增字段、不动任何已有养成数据 */
export function normalizeInventory(raw: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  FOODS.forEach(f => { out[f.id] = 0; });
  if (raw && typeof raw === 'object') {
    FOODS.forEach(f => {
      const v = (raw as Record<string, unknown>)[f.id];
      if (typeof v === 'number' && Number.isFinite(v)) out[f.id] = Math.max(0, Math.floor(v));
    });
    const hasAny = FOODS.some(f => typeof (raw as Record<string, unknown>)[f.id] === 'number');
    if (!hasAny) Object.assign(out, START_INVENTORY);
  } else {
    Object.assign(out, START_INVENTORY);
  }
  return out;
}

export const MAX_INPUT_BYTES = 10 * 1024 * 1024;
export const AVATAR_MAX_KB = 120;
export const AVATAR_HEIGHT = 256;

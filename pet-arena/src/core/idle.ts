/**
 * 挂机（放置）系统 v1.5
 *
 * 设计要点：
 * - 按「真实时间」结算，不按 setInterval 次数累加。窗口隐藏、系统休眠、rAF 节流都不会少算或多算。
 * - at 记录上次结算时刻，并把「不足 1 点经验」的时间余量留在 at 里（不额外存 carry 字段）。
 * - 挂机是主动开启的状态，写进存档；关机后重开按同速率补算，但封顶 2 小时，避免睡一觉直接满级。
 * - 挂机额外消耗饱食度，饱食度过低时暂停，让「喂食 / 胜利掉落」仍然是养成闭环的一部分。
 * - 本模块只产出「该加多少经验」，升级 / 换形态 / 动画 / 写档由 main.ts 统一处理。
 */
export interface IdleState {
  /** 是否挂机中 */
  active: boolean;
  /** 上次结算时间戳（保留不足 1 点经验的时间余量） */
  at: number;
  /** 本次挂机开始时间戳，0 表示未在挂机 */
  since: number;
  /** 累计通过挂机获得的经验（展示用） */
  earned: number;
}

/** 每 5 秒 +1 经验 = 12/分钟 = 720/小时 */
export const IDLE_EXP_MS = 5000;
/** 挂机时额外饱食度消耗：12/小时 */
export const IDLE_SATIETY_PER_HOUR = 12;
/** 单次结算（含关机后补算）最多折算 2 小时 */
export const IDLE_OFFLINE_CAP_MS = 2 * 3600000;
/** 饱食度低于此值暂停挂机 */
export const IDLE_MIN_SATIETY = 10;

export const IDLE_EXP_PER_MIN = 60000 / IDLE_EXP_MS;

export function createIdleState(now = Date.now()): IdleState {
  return { active: false, at: now, since: 0, earned: 0 };
}

/** 旧存档 / 损坏字段兼容：只补挂机状态，不动任何养成数据 */
export function normalizeIdle(v: unknown, now = Date.now()): IdleState {
  if (!v || typeof v !== 'object') return createIdleState(now);
  const o = v as Partial<IdleState>;
  const num = (x: unknown, fallback: number, min = 0): number =>
    typeof x === 'number' && Number.isFinite(x) && x >= min ? x : fallback;
  const active = !!o.active;
  const at = num(o.at, now, 1);
  return {
    active,
    at,
    since: active ? num(o.since, at, 1) : 0,
    earned: Math.floor(num(o.earned, 0))
  };
}

export function startIdle(st: IdleState, now = Date.now()): IdleState {
  return { ...st, active: true, at: now, since: now };
}

export function stopIdle(st: IdleState): IdleState {
  return { ...st, active: false, since: 0 };
}

export interface IdleSettle {
  state: IdleState;
  /** 本次应入账的经验 */
  exp: number;
  /** 饱食度消耗（浮点，调用方直接相减即可） */
  drain: number;
  /** 是否触发离线补算上限 */
  capped: boolean;
  /** 是否因饥饿暂停 */
  paused: boolean;
}

export function settleIdle(st: IdleState, now: number, satiety: number): IdleSettle {
  const none: IdleSettle = { state: st, exp: 0, drain: 0, capped: false, paused: false };
  if (!st.active) return none;
  const elapsed = Math.max(0, now - st.at);
  if (elapsed <= 0) return none;

  const capped = elapsed > IDLE_OFFLINE_CAP_MS;
  const eff = Math.min(elapsed, IDLE_OFFLINE_CAP_MS);
  const state: IdleState = { ...st, at: now };

  // 饿肚子：不产经验、不耗饱食度，同时把 at 推到 now，避免喂食后一次性爆发补算
  if (satiety < IDLE_MIN_SATIETY) {
    return { state, exp: 0, drain: 0, capped, paused: true };
  }

  const ticks = Math.floor(eff / IDLE_EXP_MS);
  const rest = eff - ticks * IDLE_EXP_MS;
  state.at = now - rest; // 未消费的时间余量留下，超出 cap 的部分丢弃
  state.earned = st.earned + ticks;
  return {
    state,
    exp: ticks,
    drain: ticks * (IDLE_SATIETY_PER_HOUR * IDLE_EXP_MS / 3600000),
    capped,
    paused: false
  };
}

/** 距下一级预计分钟数（满级返回 null） */
export function idleEtaMinutes(remainExp: number): number | null {
  if (!Number.isFinite(remainExp)) return null;
  return remainExp / IDLE_EXP_PER_MIN;
}

/** 毫秒 → 「2 小时 13 分」「3 分 20 秒」「12 秒」 */
export function fmtDuration(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  if (h) return `${h} 小时 ${m} 分`;
  if (m) return `${m} 分 ${sec} 秒`;
  return `${sec} 秒`;
}

/** 分钟 → 易读时长 */
export function fmtMinutes(min: number | null): string {
  if (min === null) return '已满级';
  if (min < 1) return '不到 1 分钟';
  if (min < 60) return `约 ${Math.ceil(min)} 分钟`;
  const h = Math.floor(min / 60), m = Math.ceil(min % 60);
  return m ? `约 ${h} 小时 ${m} 分` : `约 ${h} 小时`;
}

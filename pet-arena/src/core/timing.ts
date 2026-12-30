/** 动画节拍与主进程计时共享，以免长招式挤占下一回合的选招时间。 */
import type { Step } from './battle';
import type { Move } from './catalog';
export const castTime:Record<number,number> = {
  1:1100, 5:1270, 10:1470, 15:1420, 20:1560, 25:1670, 35:1900, 45:2260
};
export const thunderTime: Record<string, number> = {
  boltLv1: 1160, boltLv5: 1350, volt: 1420, boltLv15: 1440,
  shock: 1410, boltLv25: 1640, boltLv35: 1850, boltLv45: 2200
};

/** 覆盖九系招式、通用招式和耗尽后的挣扎。 */
export function castDuration(s: Move): number {
  return thunderTime[s.id] ?? (s.element==='normal' ? (s.unlock>=40 ? 1420 : 1060) : castTime[s.unlock]);
}

/** 非出招事件也需要短暂停留，以便显示持续伤害、冰冻和治疗。 */
export function stepDuration(e: Step): number {
  return e.skill ? castDuration(e.skill) + 240 : 420;
}

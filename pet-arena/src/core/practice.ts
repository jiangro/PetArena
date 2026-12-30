/** 单机陪练仅依赖当前场面，不接收玩家本回合的选招或真实战斗随机序列。 */
import { options, round, type Fighter, type Match } from './battle';
import { multiplier } from './catalog';
import { swaps } from './strategy';

export type Difficulty = 'easy' | 'normal' | 'expert';
export const difficulties = { easy: '入门', normal: '进阶', expert: '高手' };

/** 推演时只复制可变数据，招式定义只读，绝不扣减真实 PP。 */
function copy(f: Fighter): Fighter {
  return { ...f, pp: [...f.pp], effects: { ...f.effects } };
}

/** 以生命、护盾和下一回合状态评估优势，防止只按招式面板威力选招。 */
function value(f: Fighter): number {
  const e = f.effects;
  return (f.hp + f.barrier * .65) / f.pet.hp + (e.regen ?? 0) * .06 -
    (e.burn ?? 0) * .05 - (e.poison ?? 0) * .06 + (e.rage ? .12 : 0) +
    (e.focus ? .16 : 0) + (e.fort ? .08 : 0) - (e.frozen ? .32 : 0) -
    (e.broken ? .12 : 0) - (e.weak ? .08 : 0) + (e.haste ? .06 : 0) - (e.slow ? .08 : 0);
}

/** 高手对所有合法的对方指令等权推演，综合平均收益和最坏结果。 */
function forecast(m: Match, slot: number): number {
  const scores = options(m.sides[0]).map(other => {
    let total = 0;
    for (let n = 0; n < 12; n++) {
      // 三宠阵容含共享引用，深拷贝保留场上和后备的关联，推演不改写实际天气与次数。
      const sim: Match = m.field?.teams?structuredClone(m):{...m,field:m.field&&{...m.field},sides:[copy(m.sides[0]),copy(m.sides[1])]};
      sim.seed=(Math.imul(m.turn,2654435761)+Math.imul(n,1597334677))>>>0;
      round(sim, [other, slot]);
      const score=(side:number)=>sim.field?.teams?sim.field.teams[side].reduce((v,f)=>v+(f.hp?value(f):0),0):value(sim.sides[side]);
      total += sim.winner === null ? score(1)-score(0) : sim.winner === 1 ? 4 : -4;
    }
    return total / 12;
  });
  return scores.reduce((a, b) => a + b, 0) / scores.length * .8 + Math.min(...scores) * .2;
}

/** 入门随机，进阶考虑克制、命中与恢复，高手进一步模拟出手顺序和状态。 */
export function botSlot(m: Match, difficulty: Difficulty): number {
  const [enemy, bot] = m.sides;
  // 陪练只在明显逆属性时考虑换入更有利的队友，不读取玩家当轮的选择。
  if(difficulty!=='easy'&&multiplier(enemy.pet.element,bot.pet.element)>1){
    const next=swaps(m,1).find(x=>multiplier(m.field!.teams![1][x-4].pet.element,enemy.pet.element)>1);
    if(next!==undefined)return next;
  }
  const slots = options(bot);
  if (slots.length === 1) return slots[0];
  if (difficulty === 'easy') return slots[Math.floor(Math.random() * slots.length)];
  const scores = slots.map(slot => {
    if (difficulty === 'expert') return forecast(m, slot);
    const s = bot.pet.skills[slot];
    // 光系露华与甘霖、自然复苏同为持续回复，低血量时采用一致的判断。
    if (['heal', 'renew', 'rain', 'lightLv10'].includes(s.id) && bot.hp < bot.pet.hp * .5 && !bot.effects.regen) return 165;
    if (s.id === 'freeze' && !enemy.effects.immune && !enemy.effects.frozen) return 130;
    const power = s.id === 'double' ? 50 : s.id === 'last' && bot.hp < bot.pet.hp * .3 ? 180 : s.power;
    return power * multiplier(s.element, enemy.pet.element) * s.accuracy / 100;
  });
  return slots[scores.indexOf(Math.max(...scores))];
}

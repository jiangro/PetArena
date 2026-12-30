/** 天气与天赋只作用于双方已协商的对战。旧版和闯关保留原来的数值与随机序列。 */
import type { Fighter, Match, BattlePet } from './battle';
import type { Kind, Move } from './catalog';

/** 以模板编号为唯一索引，图鉴、编队和战场提示复用同一份说明。 */
export const traits=[
  ['熔芯','火系攻击伤害提高 12%'],
  ['苔甲','首次上场获得 15% 生命护盾，持续 2 回合'],
  ['卸流','首次受到直接攻击时整招减伤 30%'],
  ['逐火','对半血及以下的目标伤害提高 18%'],
  ['净芽','回合末首次清除自身全部负面状态'],
  ['水息','辅助招式命中后恢复 6% 生命'],
  ['行云布雨','首次上场召来 3 回合暴雨'],
  ['怒焰','半血及以下攻击提高 25%'],
  ['长生','在场回合末恢复 4% 生命，最多 4 次'],
  ['雷鸣反震','反弹实际受伤的 15%，可与反击叠加'],
  ['九命','每局首次受到致命伤保留 1 点生命'],
  ['连翎','每次出招提速 10%，最多 3 层，换下或冰冻中断'],
  ['烛照','首次上场召来 3 回合幽夜'],
  ['洞察','每局首次抵消一个负面状态，仍承受直接伤害'],
  ['吞川','半血及以下首次直接攻击造成失血后恢复 12% 最大生命'],
  ['踏瑞','首次使用辅助招式后速度提高 30%，持续 2 回合'],
  ['无相','首次上场清除天气，无天气也消耗机会']
] as const;

/** 天气用受益属性标识，新天气覆盖旧天气，重复触发刷新持续回合。 */
export const climates={fire:'烈日',water:'暴雨',grass:'灵气复苏',bolt:'雷暴',ice:'暴雪',wind:'狂风',dark:'幽夜',light:'晨曦',metal:'金鸣'};
export const weatherTurns=3;
export const weatherBonus=20;
export type Pair<T>=[T,T];
export interface Field {
  weather?:Kind;
  remaining:number;
  teams?:Pair<Fighter[]>;
  active:Pair<number>;
}

/** 九系各有三种唤天气的招式，沿用老版本的技能快照，避免资料校验产生分歧。 */
export function invokes(move:Move):Kind|undefined {
  return move.element!=='normal'&&[10,20,35].includes(move.unlock)?move.element:undefined;
}

/** 只在首次登场触发入场技，防止反复换宠刷新护盾或天气。 */
function arrive(field:Field,f:Fighter){
  if(f.entered)return '';
  f.entered=true;
  if(f.pet.templateId===1){
    f.barrier=Math.ceil(f.pet.hp*.15);
    f.effects.shield=2;
    return ' · 苔甲 +'+f.barrier;
  }
  if(f.pet.templateId===16){
    delete field.weather;
    field.remaining=0;
    return ' · 无相';
  }
  if(f.pet.templateId===12){
    field.weather='dark';field.remaining=weatherTurns;
    return ' · 烛照';
  }
  if(f.pet.templateId===6){
    field.weather='water';field.remaining=weatherTurns;
    return ' · 行云布雨';
  }
  return '';
}

/** 独立构建每名队员的生命、PP 和状态。场上引用与编队对应位置始终指向同一对象。 */
export function fighter(pet:BattlePet):Fighter {
  return {pet,hp:pet.hp,pp:pet.skills.map(s=>s.pp),effects:{},barrier:0};
}

/** 技能与出战名单由主进程核对，双方再从相同模板表构建本局状态。 */
export function activate(m:Match,teams?:Pair<BattlePet[]>):Match {
  const field:Field=m.field={active:[0,0],remaining:0};
  if(teams){
    field.teams=[teams[0].map(fighter),teams[1].map(fighter)];
    m.sides=[field.teams[0][0],field.teams[1][0]];
  }
  // 同时登场时先结算天气，再由首次上场的混沌清场。
  for(const side of entryOrder(m.sides[0]))arrive(field,m.sides[side]);
  return m;
}

/** 双方同阶段进场时，只有左侧新入场的混沌需要延后处理。 */
export function entryOrder(left?:Fighter):Pair<0|1>{
  return left?.pet.templateId===16&&!left.entered?[1,0]:[0,1];
}

/** 4–6 对应队内位置 0–2，无法借用技能指令跳过换宠规则。 */
export function swaps(m:Match,side:number):number[] {
  const field=m.field;
  if(!field?.teams)return [];
  return field.teams[side].flatMap((f,i)=>f.hp>0&&field.active[side]!==i?[i+4]:[]);
}

/** 换下暂停状态和护盾倒计时，换上后继续。连续出招层数在离场时清零。 */
export function replace(m:Match,side:0|1,slot:number){
  const field=m.field!;
  // 仅毕方的连翎在换下时中断，其他队员的全部状态原样保留。
  if(m.sides[side].pet.templateId===11)m.sides[side].streak=0;
  field.active[side]=slot-4;
  const next=m.sides[side]=field.teams![side][slot-4];
  return next.pet.name+' 上场'+arrive(field,next);
}

/** 每次扣血都单独判定免死，连击第二段、反伤与回合末伤害也遵循同一规则。 */
export function lose(f:Fighter,amount:number,enabled:boolean,lines:string[]){
  let actual=Math.min(f.hp,amount);
  if(enabled&&f.pet.templateId===10&&!f.spent&&f.hp>0&&actual===f.hp){
    actual--;f.spent=true;lines.push('九命 · 免死');
  }
  f.hp-=actual;
  return actual;
}

/** 结算当回合持续伤害前触发净芽，正面状态与免疫不受影响。 */
export function cleanse(f:Fighter){
  let removed=false;
  for(const k of ['weak','broken','slow','burn','poison','frozen'] as const){
    if(f.effects[k])removed=true;
    delete f.effects[k];
  }
  return removed;
}

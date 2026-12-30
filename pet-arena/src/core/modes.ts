/** 对局规则只生成战斗快照。主进程和练习场使用相同算法，不改动养成档。 */
import { boost, skinAt } from './mecha';
import { duel, type BattlePet, type Match } from './battle';
import { available, byId, equipped, legal, pets, recommend } from './catalog';
import { activate } from './strategy';
import type { Pet } from './types';
import { createDefaultPet, formOf, MAX_LEVEL, stats } from './pet';

export type Rule = 'free' | 'fair' | 'shuffle' | 'team';
export const ruleNames = { free: '自由对战', fair: '公平竞技', shuffle: '随机乱斗',team:'三宠接力' };
/** 只交换模板编号和技能 ID，禁止指定队员等级、生命或面板数值。 */
export interface Member { templateId:number; skills:string[] }
export type Preset=string[]|Member[];

/** 编队沿用已保存的模板配招，降级后自动过滤未解锁技能。 */
export function lineup(p:Pet,ids:number[]):Member[]{
  return ids.map(templateId=>({templateId,skills:equipped(templateId,p.level,p.loadouts??{})}));
}

/** 本机编队还要与当前加密存档逐项匹配，远端仅按共同目录和等级检验。 */
export function checkedLineup(p:Pet,plan:Member[]){
  if(!validPreset('team',p.templateId,plan,p.level))throw Error('无效的三宠阵容');
  const expected=lineup(p,plan.map(x=>x.templateId));
  if(expected.some((x,i)=>x.skills.join()!==plan[i].skills.join()))throw Error('宠物状态已变化，请重试');
  return expected;
}

/** 公平预设固定四槽，至少留一招输出。其他模式不能夹带指定招式。 */
export function validPreset(mode: Rule, template: number, ids?: Preset,level?:number): boolean {
  if(mode==='team')return Array.isArray(ids)&&ids.length===3&&ids.every(x=>
    x&&typeof x==='object'&&Object.keys(x).sort().join()==='skills,templateId'&&legal(x.templateId,level!,x.skills))&&
    new Set((ids as Member[]).map(x=>x.templateId)).size===3;
  if (mode === 'fair') return legal(template, MAX_LEVEL, ids) && ids.length === 4 &&
    ids.some(id => byId.get(id)!.power > 0);
  return (mode === 'free' || mode === 'shuffle') && ids === undefined;
}

/** 按模板的基础成长生成无分支、无喂食加成的临时宠物，亦用于同级陪练。 */
export function standardPet(id: string, templateId: number, level: number, name: string,
  slots = recommend(templateId, level)): BattlePet {
  const element = pets[templateId].kind;
  const p = { ...createDefaultPet(), templateId, level, element };
  return { id, name, templateId, level, element, form: formOf(p), ...stats(p),
    skills: slots.map(key => ({ ...byId.get(key)! })) };
}

/** 单独的抽签序列不消耗战斗随机数。按应战方、挑战方顺序无放回抽取。 */
function draft(seed: number) {
  let state = seed ^ 0x3b41c9d5;
  function take<T>(items: T[]): T {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return items.splice(Math.floor(state / 4294967296 * items.length), 1)[0];
  }
  const pool = [...pets];
  return (owner: BattlePet) => {
    // 双端仅依据已核验的当前模板重建抽签池，未出战的神兽不会被随机借用。
    const pet = take(pool.filter(p=>p.id<12||p.id===owner.templateId));
    pool.splice(pool.indexOf(pet),1);
    const list = available(pet.id, MAX_LEVEL);
    // 保底本系输出、通用输出和一招辅助，最后一个槽从其他合法技能中抽取。
    const selected = [take(list.filter(s => s.element !== 'normal' && s.power)),
      take(list.filter(s => s.element === 'normal' && s.power)), take(list.filter(s => !s.power))];
    selected.push(take(list.filter(s => !selected.includes(s))));
    return standardPet(owner.id, pet.id, MAX_LEVEL, pet.name, selected.map(s => s.id));
  };
}

/** 真实档案先通过原握手校验，满级属性和技能再由两端分别重建。 */
export function modeDuel(mode: Rule, a: BattlePet, b: BattlePet, seed: number,
  left?: Preset, right?: Preset, strategy=false, skins?:[string,string]): Match {
  // 新端双方以相同的形态表重算自由和接力属性。公平竞技及抽签仍使用标准宠物。
  const evolved=(p:BattlePet,i:number)=>boost(p,skinAt(skins?.[i],p.templateId));
  if (!validPreset(mode, a.templateId, left,a.level) || !validPreset(mode, b.templateId, right,b.level))
    throw Error('模式或竞技配招无效');
  if(mode==='team'){
    // 全队使用各自主人的实际等级与模板基础值，不将桌宠的进化、喂食或装备复制给队友。
    const build=(owner:BattlePet,plan:Member[],side:number)=>plan.map(x=>
      evolved(standardPet(owner.id,x.templateId,owner.level,pets[x.templateId].name,x.skills),side));
    return activate(duel(a,b,seed),[build(a,left as Member[],0),build(b,right as Member[],1)]);
  }
  const start=(x:BattlePet,y:BattlePet)=>{
    const match=duel(x,y,seed);
    return strategy?activate(match):match;
  };
  if (mode === 'free') return start(evolved(a,0),evolved(b,1));
  if (mode === 'shuffle') {
    const draw = draft(seed);
    return start(draw(a),draw(b));
  }
  return start(standardPet(a.id,a.templateId,MAX_LEVEL,a.name,left as string[]),
    standardPet(b.id,b.templateId,MAX_LEVEL,b.name,right as string[]));
}

/** 异色沿用模板编号，战斗增幅由当前穿戴形态计算。试炼目标绑定固定首领，不允许由界面指定对手或奖励。 */
import type { Save } from './types';

export const chromas = [
  { id:6, name:'黑金应龙', color:'#ffcc5c', boss:5, trial:'逆流破晓', goal:'击破应龙觉醒时的护盾', hint:'保留强攻招式，在应龙生命降至六成后破盾。' },
  { id:7, name:'幽冥朱厌', color:'#be79ff', boss:3, trial:'冥焰回响', goal:'防住狂暴朱厌的攻击', hint:'装备防御姿态，在朱厌半血狂暴时抵挡一次攻击。' },
  { id:8, name:'星月鹿蜀', color:'#849eff', boss:4, trial:'逐星踏月', goal:'对轮转的白泽打出克制', hint:'白泽转为水或雷系时，使用草系攻击命中。' },
  { id:9, name:'赤金夔牛', color:'#ff5730', boss:2, trial:'金鼓震天', goal:'防住夔牛的蓄力攻击', hint:'装备防御姿态，看到雷暴蓄力预警时防御。' },
  { id:10, name:'樱雪九尾', color:'#ff93c0', boss:0, trial:'樱落无痕', goal:'击破幻象后再命中本体', hint:'主动击破九尾狐的护盾，再用攻击招式命中无盾的本体。' },
  { id:11, name:'流光毕方', color:'#49efdb', boss:1, trial:'流光净羽', goal:'净化毕方施加的灼烧', hint:'装备净化，在灼烧仍然生效时使用。' }
] as const;

/** earned 只记录挑战塔和历史补发。礼包来源独立，已解锁模板数就是两种来源的总消耗。 */
export interface ChromaBook {
  earned:number;
  beasts:Partial<Record<number,{ active:boolean; trial:boolean }>>;
}

/** 旧端可能保留零收入的空账后首次登顶。累计收入永不因消费减少，故仅在尚无收入时补一次。 */
export function bookOf(s:Save):ChromaBook {
  if(s.chroma?.earned===0 && s.expedition?.best===100)return {...s.chroma,earned:1};
  return s.chroma ?? { earned:Number(s.expedition?.best===100), beasts:{} };
}

/** 未使用的逆鳞，包含升级前已经登顶的一次补发。 */
export function scales(s:Save) {
  const b=bookOf(s);
  return b.earned+(s.bag?.gifts?.scales??0)-Object.keys(b.beasts).length;
}

/** 未登顶可以领取授权礼包，但不能凭空获得挑战塔收入或透支逆鳞。 */
export function validChroma(s:Save):boolean {
  const b=s.chroma;
  if(b===undefined)return true;
  if(!b || !Number.isSafeInteger(b.earned)||b.earned<0 || (b.earned>0 && s.expedition?.best!==100) ||
    !b.beasts||typeof b.beasts!=='object'||Array.isArray(b.beasts))return false;
  const total=b.earned+(s.bag?.gifts?.scales??0);
  if(!Number.isSafeInteger(total)||Object.keys(b.beasts).length>total)return false;
  return Object.entries(b.beasts).every(([id,r])=>chromas.some(c=>String(c.id)===id) &&
    !!r && typeof r.active==='boolean' && typeof r.trial==='boolean');
}

/** 每条指令锁定目标和意图，重复提交吞噬不能变成切色或重复扣费。 */
export type ChromaAction = { chroma:'devour'|'original'|'wear'; target:number };
export function changeChroma(s:Save,action:ChromaAction):ChromaBook {
  const {target, chroma}=action;
  const b=bookOf(s), old=b.beasts[target];
  if(target!==s.pet.templateId || !chromas.some(c=>c.id===target) ||
    !(chroma==='devour' ? !old&&scales(s)>0 : old&&(chroma==='original'||chroma==='wear')))
    throw Error('存档操作与游戏规则不符');
  return {...b, beasts:{...b.beasts,[target]:{active:chroma!=='original',trial:old?.trial??false}}};
}

/** 广播只提供各模板的展示效果。0 原色，1 异色，2 异色带试炼特效。 */
export function colorsOf(s:Save):string {
  const book=bookOf(s);
  return chromas.map(c=>{
    const item=book.beasts[c.id];
    return !item?.active?'0':item.trial?'2':'1';
  }).join('');
}

/** 旧端、未知模板和异常字段统一回退原画。 */
export function colorFor(colors:unknown,id:number):number {
  const i=chromas.findIndex(c=>c.id===id);
  return i>=0 && typeof colors==='string' && /^[012]{6}$/.test(colors) ? Number(colors[i]) : 0;
}

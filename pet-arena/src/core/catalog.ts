/** 九系与通用技能共用同一份准入规则，界面、存档和对手审核均调用这里。 */
import { SKILLS } from './skills';
import { AVATAR_TEMPLATES } from './forms';
import type { Pet } from './types';

export const types = ['fire','water','grass','bolt','ice','wind','dark','light','metal'] as const;
export type Kind = typeof types[number];
export const label = {normal:'通用',fire:'火',water:'水',grass:'草',bolt:'雷',ice:'冰',wind:'风',dark:'暗',light:'光',metal:'金'};
export const strong: Record<Kind,Kind[]> = {
  fire:['grass','ice','dark'],water:['fire','wind','dark'],grass:['water','bolt','metal'],
  bolt:['water','ice','light'],ice:['grass','wind','metal'],wind:['fire','bolt','light'],
  dark:['light','grass','wind'],light:['metal','fire','ice'],metal:['dark','water','bolt']
};
export const color = {normal:'#796346',fire:'#c23f21',water:'#2061bc',grass:'#31732a',bolt:'#7842b3',ice:'#087b9f',wind:'#00796b',dark:'#7731a0',light:'#287969',metal:'#a55309'};

export const pets = AVATAR_TEMPLATES.map((p,id)=>{
  const kind = types.find(k=>label[k]===p.element);
  if (!kind) throw Error('缺少模板属性 '+p.id);
  return {id,kind,name:p.name.split(' ·')[0]};
});
/** 通用伤害保持中性，每种属性都分别有三个优势和三个劣势对手。 */
export function multiplier(a:Kind|'normal',b:Kind) {
  return a==='normal'?1:strong[a].includes(b)?1.5:strong[b].includes(a)?0.75:1;
}
/** 技能条目同时驱动图鉴、选装、战斗和特效。图集坐标不进入存档。 */
export interface Move {
  id:string; name:string; element:Kind|'normal'; unlock:number; power:number; accuracy:number;
  priority:number; pp:number; desc:string; target:'self'|'enemy'; icon:string; fx:string;
}
export const moves: Move[] = SKILLS.map(s=>({...s, target:'enemy',icon:'skills/'+s.id+'.webp',fx:s.id,
  desc: s.id==='break'?'本次攻击忽略 20% 防御。':s.id==='claw'?'先制 +1，同优先级比速度。':s.desc}));
/** 顺序对应新图集前两行，PP 和可选装等级沿用确认表。 */
const universal:[string,string,number,number,number,number,string,number?][] = [
  ['guard','防御姿态',3,0,100,8,'本回合受到的直接伤害降低 50%。',2],
  ['focus','蓄力',5,0,100,5,'下次直接攻击伤害提升 50%，不可叠加。'],
  ['double','连击',7,25,95,10,'判定一次命中，连续攻击两次。'],
  ['heal','自愈',12,0,100,3,'恢复最大生命的 20%。'],
  ['awe','威慑',15,0,90,5,'对手攻击降低 20%，持续 2 回合。'],
  ['fort','铁壁',18,0,100,5,'自身防御提升 30%，持续 2 回合。'],
  ['counter','反击',23,0,100,4,'本回合反弹实际所受直接伤害的 60%。',2],
  ['purge','净化',25,0,100,4,'清除自身负面状态，保留增益和冰冻免疫。'],
  ['rage','狂暴',28,0,100,4,'攻击提升 40%，防御下降 20%，持续 2 回合。'],
  ['ram','舍身撞击',30,130,90,5,'自身承受实际伤害的 25% 反伤。'],
  ['last','绝境爆发',35,90,95,4,'生命低于 30% 时，本次威力翻倍。'],
  ['unity','万象归一',50,150,90,2,'无视目标防御强化，护盾仍然有效。']
];
universal.forEach(([id,name,unlock,power,accuracy,pp,desc,priority=0],i)=>{
  moves.push({id,fx:id,name,unlock,power,accuracy,pp,priority,desc,element:'normal',
    icon:'skills/'+id+'.webp',target:power||id==='awe'?'enemy':'self'});
});
/** 新图集第三行和第四行分别是各系 10 级和 20 级招式，数值与审核版一致。 */
const utility:[string,string,string,number,number,number][] = [
  ['brand','灼热烙印','施加灼烧，每回合损失 5% 最大生命，共 3 回合。',45,95,6],
  ['bubble','水之护盾','获得最大生命 20% 的护盾，持续 2 回合。',0,100,4],
  ['seed','寄生种子','使目标中毒，每回合损失 6% 最大生命，共 3 回合。',35,95,6],
  ['volt','雷电铠甲','获得最大生命 20% 的护盾，持续 2 回合。',0,100,4],
  ['chill','寒霜领域','令目标破甲，防御降低 25%，持续 2 回合。',40,95,6],
  ['swift','疾风步','速度提升 30%，持续 2 回合。',0,100,5],
  ['blaze','烈火焚身','直接攻击并灼烧，目标每回合损失 5% 最大生命，共 3 回合。',80,85,4],
  ['rain','甘霖','连续 3 回合恢复 8% 最大生命。',0,100,3],
  ['renew','自然复苏','连续 3 回合恢复 8% 最大生命。',0,100,3],
  ['shock','雷霆麻痹','目标速度降低 40%，持续 2 回合。',80,90,4],
  ['freeze','冰封','阻止下一次行动，解冻后免疫 2 回合。',0,80,3],
  ['breeze','风之屏障','获得最大生命 20% 的护盾，持续 2 回合。',0,100,4]
];
utility.forEach(([id,name,desc,power,accuracy,pp],i)=>{
  moves.push({id,fx:id,name,desc,power,accuracy,pp,element:types[i%6],unlock:i<6?10:20,
    target:power||id==='freeze'?'enemy':'self',priority:0,icon:'skills/'+id+'.webp'});
});
/** 图鉴中的冰、雷、风沿用原先对应水、火、草的招式数值。 */
const additions = [
  ['ice','water','冰棱 霜华 寒爪 冰川突刺 雪涡 终焉·九尾蚀月'],
  ['bolt','fire','电芒 落雷 奔雷角 震天鼓 万钧霆 终焉·太虚雷鼓'],
  ['wind','grass','青羽 风刃 赤翎飞芒 旋岚 分云翼 终焉·天风引'],
  // 六个直接攻击沿用基础曲线，10、20 级战术招式单独登记。
  ['dark','fire','夜珠 裂影爪 双月刃 暗星坠 永夜轮 终焉·吞天'],
  ['light','grass','明珠 曙光 光弧 流羽 天门开 终焉·瑞兽降临'],
  ['metal','water','碎金 钺击 断岳斩 千锋 洪钟震 终焉·万鼎归炉']
] as const;
additions.forEach(([element,source,names],row)=>{
  SKILLS.filter(s=>s.element===source).forEach((s,j)=>{
    const id=element+'Lv'+s.unlock;
    moves.push({...s,id,fx:id,name:names.split(' ')[j],element,target:'enemy',icon:'skills/'+id+'.webp',
      desc:label[element]+'系直接攻击，克制'+strong[element].map(k=>label[k]).join('、')+'系。'});
  });
});
// 每项显式绑定属性，不按九系总长度反推旧版六系技能的归属。
const tactics:[Kind,number,string,number,number,number,string][] = [
  ['dark',10,'蚀日',40,95,6,'命中后目标防御降低 25%，持续 2 回合。'],
  ['dark',20,'归墟涡',80,90,4,'命中后目标速度降低 40%，持续 2 回合。'],
  ['light',10,'露华',0,100,3,'自身连续 3 回合恢复最大生命的 8%。'],
  ['light',20,'凝辉',0,100,4,'自身获得最大生命 20% 的护盾，持续 2 回合。'],
  ['metal',10,'铜甲',0,100,4,'自身获得最大生命 20% 的护盾，持续 2 回合。'],
  ['metal',20,'锁魂齿',80,90,4,'命中后目标攻击降低 20%，持续 2 回合。']
];
for(const [element,unlock,name,power,accuracy,pp,desc] of tactics){
  const id=element+'Lv'+unlock;
  moves.push({id,element,unlock,name,power,accuracy,pp,desc,priority:0,target:power?'enemy':'self',
    fx:id,icon:'skills/'+id+'.webp'});
}
moves.sort((a,b)=>a.unlock-b.unlock);
export const byId = new Map(moves.map(s=>[s.id,s]));
// 兜底招式不参加学习、配招和技能总数统计。
export const struggle:Move={id:'struggle',name:'挣扎',fx:'struggle',element:'normal',unlock:1,power:35,accuracy:100,
  priority:0,pp:0,desc:'所有招式耗尽后可用，不消耗 PP。',target:'enemy',icon:''};
/** 旧存档没有配招时直接从共享等级计算，不向旧档回写任何值。 */
export function available(id:number,level:number) {
  return moves.filter(s=>s.unlock<=level&&(s.element==='normal'||s.element===pets[id].kind));
}
/** 默认推荐优先留两个本系输出，再选一招通用攻击与一招续航或辅助。 */
export function recommend(id:number,level:number) {
  const known=available(id,level).reverse();
  const own=known.filter(s=>s.element!=='normal'&&s.power);
  const common=known.filter(s=>s.element==='normal'&&s.power);
  const support=known.filter(s=>!s.power);
  return [...new Set([...own.slice(0,2),...common.slice(0,1),...support.slice(0,1),...known])].slice(0,4).map(s=>s.id);
}
/** 每个模板单独记录手选顺序。模拟调级后，高于当前等级的槽不生效。 */
export type Loadouts = Partial<Record<number,string[]>>;
export function legal(id:number,level:number,ids:unknown): ids is string[] {
  if (!Number.isInteger(id)||!pets[id]||!Number.isInteger(level)||level<1||level>50||
      !Array.isArray(ids)||!ids.length||ids.length>4||new Set(ids).size!==ids.length) return false;
  const known=available(id,level);
  return ids.every(k=>known.some(s=>s.id===k));
}
/** 保留低等级可用的手选招式，不修改原记录，恢复等级后可恢复整套。 */
export function equipped(id:number,level:number,book:Loadouts) {
  const valid=book[id]?.filter(k=>legal(id,level,[k]));
  return legal(id,level,valid)?valid:recommend(id,level);
}

/** 主进程与属性页使用相同顺序。每个技能作浅复制，防止回合状态污染全局表。 */
export function skillsFor(p:Pet):Move[] {
  return equipped(p.templateId,p.level,p.loadouts??{}).map(id=>({...byId.get(id)!}));
}

/** 单机闯关共用关卡表。白泽、烛龙借用同系配招，专属立绘只用于首领。 */
import { duel, round, type BattlePet, type Match, type Step } from './battle';
import { daily, canTrial, pacts, sign, usable } from './pacts';
import { activate, climates } from './strategy';
import { label, pets, strong, struggle, types } from './catalog';
import { standardPet } from './modes';
import { botSlot } from './practice';
import { gainExp, MAX_LEVEL } from './pet';
import { stopIdle } from './idle';
import { FOODS } from './foods';
import { bagOf, equippedHero, gear, grades } from './bag';
import type { Save } from './types';
import { gates, workshop, skins, skinAt, boost } from './mecha';
import { buildEngine, engineHint, machineTurn, type Engine } from './machineBattle';
import { bookOf, chromas } from './chroma';

export const realms = [
  { title:'青丘之山', name:'九尾狐', level:5, id:10, scene:1, food:'rice', trait:'幻象分身', tip:'每三回合召唤幻象挡伤，破盾后集中输出。' },
  { title:'丹穴山', name:'毕方', level:10, id:11, scene:0, food:'fish', trait:'不灭之火', tip:'每三回合点燃我方两回合，可用净化解除。' },
  { title:'流波山', name:'夔牛', level:20, id:9, scene:2, food:'bao', trait:'雷暴蓄力', tip:'第二回合起每三回合蓄力，留好防御招式。' },
  { title:'荒芜之谷', name:'朱厌', level:30, id:7, scene:0, food:'mushroom', trait:'背水狂暴', tip:'半血后攻击提升、防御下降，建议先手收割。' },
  { title:'昆仑神域', name:'白泽', level:40, id:8, scene:1, food:'peach', trait:'六相轮转', tip:'每回合变换自身属性，观察技能旁的克制倍率。' },
  { title:'天之尽头', name:'应龙', level:50, id:6, scene:2, food:'honey', trait:'龙魂觉醒', tip:'生命降至六成后化龙，获得护盾并强化攻击。' },
  { title:'混沌深渊', name:'烛龙', level:50, id:7, scene:0, food:'candy', trait:'昼夜交替', tip:'白昼强化攻击，夜晚获得护盾，交替攻守。' }
];
export const ranks = ['普通','困难','噩梦'];
export const blessings = {
  force:['破军','攻击 +10%','rage'], life:['长生','生命 +14%','heal'],
  armor:['玄甲','防御 +12%','fort'], speed:['逐风','速度 +12% · 攻击 +5%','swift'],
  drain:['汲灵','回合末回复敌方本回合失血的 8%','renew'],
  bolt:['引雷','偶数回合追加敌方生命上限 4% 的伤害','shock'],
  revive:['涅槃','每层首次倒下时以 30% 生命复活','blaze']
};
type Blessing = keyof typeof blessings;
/** floor 为已过层数。七处秘境各存已通关档数，首通资格由此唯一确定。 */
export interface Progress {
  cleared:number[]; best:number; floor:number; boons:Blessing[]; choices:Blessing[];
}
/** 旧档缺少该字段时延迟初始化，读档时不直接写文件。 */
export function emptyProgress():Progress {
  return { cleared:realms.map(()=>0), best:0, floor:0, boons:[], choices:[] };
}
/** 强化与楼层绑定，待选三项随胜层保存，防止重启重抽和重复领取。 */
export function validProgress(p:Progress):boolean {
  if (!p || !Number.isInteger(p.floor) || !Number.isInteger(p.best) || p.floor<0 || p.floor>p.best || p.best>100) return false;
  const pool = Object.keys(blessings);
  const pending = p.floor>0 && p.floor%3===0 && p.boons?.length===p.floor/3-1;
  return Array.isArray(p.cleared) && p.cleared.length===7 && p.cleared.every(n=>Number.isInteger(n)&&n>=0&&n<=3) &&
    Array.isArray(p.boons) && Array.isArray(p.choices) && p.boons.length===Math.floor(p.floor/3)-Number(pending) &&
    p.choices.length===(pending?3:0) && new Set(p.choices).size===p.choices.length &&
    [...p.boons,...p.choices].every(b=>pool.includes(b)) && [...p.boons,...p.choices].filter(b=>b==='revive').length<=1;
}

// 白泽的首领技能仍按首发六系轮转，扩容图鉴不会改变出招顺序。
const bossTypes = types.slice(0,6);
/** 普通层轮换十二只宠物，每十层挑战秘境首领，百层固定烛龙。 */
export function towerEnemy(n:number, level:number) {
  const boss = n%10===0 ? (n===100?6:(n/10-1)%7) : -1;
  const id = boss<0 ? (n*5+2)%12 : realms[boss].id;
  return { boss, id, name:boss<0?pets[id].name:realms[boss].name, level:Math.max(level,Math.ceil(n/2)),
    tag:boss>=0?'首领':n%5===0?'精英':'守卫', scene:boss>=0?realms[boss].scene:Math.floor((n-1)/10)%3 };
}
/** 奖励预览与结算共用。满级停止发经验，仍可获得食物、宝箱与装备。 */
export function prize(index:number, rank:number, level:number) {
  const r=realms[index], count=rank+1, exp=level===MAX_LEVEL?0:(r.level*4+40)*count;
  const food=FOODS.find(f=>f.id===r.food)!;
  const loot=grades[count]+gear[index].name+' · 灵宝箱 ×1';
  return { exp,count,food,loot,text:(exp?'经验 +'+exp+' · ':'满级 · ')+food.name+' ×'+count };
}

/** 界面只提交目标、技能槽或强化，不接受客户端提供的楼层、胜负和奖励。 */
export type Start = {type:'forge'}|{type:'master';target:number}|{type:'realm';index:number;rank:number}|{type:'tower'}|{type:'trial';target:number}|{type:'pact';target:number};
export type SoloAction = Start | {type:'cast';turn:number;slot:number;armor?:boolean} | {type:'retreat'} |
  {type:'bless';key:Blessing} | {type:'restart'};
/** 战斗快照只用于显示。存档仅在结算或更换塔状态后返回。 */
export interface SoloReply { match?:Match; warning?:string; steps?:Step[]; save?:Save; message?:string }
/** 单场状态留在主进程，禁止界面重选敌方指令。 */
interface Encounter {
  engine?:Engine;
  start:Start; boss:number; match:Match; pick:number; revived:boolean; boons:Blessing[];
  /** 仅本场生效，重试时清空，九尾需要先破盾再打中本体。 */
  broken?:boolean; achieved?:boolean;
}

/** 一切强化只写入临时战斗快照，离塔后不影响养成和联机。 */
function encounter(start:Start,p:Progress,hero:BattlePet,save:Save):Encounter {
  // 关卡和形态由入场时的可信存档决定。
  if(start.type==='forge'||start.type==='master'){
    const id=hero.templateId,armored=skinAt(skins(save),id)>=3;
    if(start.type==='master'&&(start.target!==id||!armored))throw Error('请先穿戴当前异兽的机铠');
    const gate=start.type==='master'?-1:workshop(save).wins%3;
    return {start,boss:-1,boons:[],pick:0,revived:false,...buildEngine(hero,gate,armored)};
  }
  // 契约试炼独立于秘境首领。双方同级，保留玩家装备，启用被动与天气。
  if(start.type==='pact'){
    const foe=standardPet('guardian',start.target,hero.level,pets[start.target].name);
    foe.hp=Math.ceil(foe.hp*1.25);
    const match=activate(duel(hero,foe,Math.floor(Math.random()*4294967296)));
    return {start,boss:-1,boons:[],match,pick:0,revived:false};
  }
  const tower=start.type==='tower', n=p.floor+1;
  // 专属试炼复用首领机制，敌方等级跟随出战宠物，不借用塔内强化。
  const index=start.type==='realm'?start.index:start.type==='trial'?chromas.find(c=>c.id===start.target)!.boss:-1;
  const foe=tower?towerEnemy(n,hero.level):{...realms[index],boss:index};
  const boss=foe.boss;
  const enemy=standardPet('guardian',foe.id,start.type==='trial'?hero.level:foe.level,foe.name);
  const boons=tower?p.boons:[];
  const count=(key:Blessing)=>boons.filter(k=>k===key).length;
  hero.atk=Math.round(hero.atk*(1+.10*count('force')+.05*count('speed')));
  hero.hp=Math.round(hero.hp*(1+.14*count('life')));
  hero.def=Math.round(hero.def*(1+.12*count('armor')));
  hero.spd=Math.round(hero.spd*(1+.12*count('speed')));
  // 塔内难度随层数增长，让满级玩家从第一层就能遇到同级对手。
  const bonus=tower ? (boss>=0 ? .25 : n%5===0 ? .14 : 0) :
    [0,.32,.75][start.type==='realm'?start.rank:0]+(boss===6 ? .15 : 0);
  // 后半程加速成长，给前期收集强化留出空间。噩梦高阶首领对标已喂养的满级宠物。
  const climb=n*(.25+.75*n/100);
  const elite=start.type==='realm' && start.rank===2 ? (foe.level/50)**2 : 0;
  enemy.hp=Math.round(enemy.hp*(tower ? .65+climb*.045+bonus : 1.10+bonus+elite*.7));
  enemy.atk=Math.round(enemy.atk*(tower ? .48+climb*.055+bonus*.5 : .76+bonus*.6+elite*1.2));
  enemy.def=Math.round(enemy.def*(tower ? .77+climb*.031 : 1+bonus*.25+elite));
  if (boss===5) enemy.form='lv40';
  return { start,boss,boons,match:duel(hero,enemy,Math.floor(Math.random()*4294967296)),pick:0,revived:false };
}

/** 每回合只触发一次机制，先锁定意图再接受选招。护盾取较高值，不能无限叠加。 */
function prepare(e:Encounter):SoloReply {
  const m=e.match, t=m.turn, [hero,foe]=m.sides;
  if(e.engine)return {match:m,warning:engineHint(m,e.engine)};
  const shield=(ratio:number)=>{
    foe.barrier=Math.max(foe.barrier,Math.ceil(foe.pet.hp*ratio));
    foe.effects.shield=Math.max(foe.effects.shield||0,1);
  };
  let hint='';
  // 预警只在进入新回合时生成一次，写档失败重试不会重复施加。
  if(e.start.type==='pact'){
    switch(e.start.target){
      case 14:
        hint=t%3===0?'回合末吞噬生命 10%':'距离吞噬还有 '+(3-t%3)+' 回合';break;
      case 13:
        foe.pet.element=types.find(k=>strong[k].includes(hero.pet.element))!;
        hint='通晓万物 · 变为克制你的'+label[foe.pet.element]+'系';break;
      case 15:
        if(t%3===1){
          shield(.12);
          foe.hp=Math.min(foe.pet.hp,foe.hp+Math.ceil(foe.pet.hp*.08));
        }
        hint=t%3===1?'瑞兽降临 · 护盾 12% 并回复 8%':'每三回合唤起护盾';break;
      case 16:{
        const field=m.field!;
        if(t%3===1){
          const list=types.filter(k=>k!==field.weather);
          field.weather=list[Math.floor(Math.random()*list.length)];
          field.remaining=3;
        }
        hint=field.weather?'无序空间 · '+climates[field.weather]:'无序空间 · 天气已消散';break;
      }
      case 12:
        if(!e.achieved&&foe.hp<=foe.pet.hp*.5){
          e.achieved=true;
          foe.pet.atk=Math.round(foe.pet.atk*1.25);
        }
        if(t%2)foe.effects.focus=1;else shield(.12);
        hint=(e.achieved?'第二阶段 · 攻击 +25% · ':'')+(t%2?'白昼蓄力':'黑夜护盾');break;
    }
  }
  switch (e.boss) {
    case 0:
      if (t%3===1) shield(.16);
      hint=t%3===1?'幻象挡伤 · 护盾 '+foe.barrier:'幻象消散 · 趁机进攻'; break;
    case 1:
      if (t%3===1) hero.effects.burn=Math.max(hero.effects.burn||0,2);
      hint=hero.effects.burn?'灼烧中 · 净化可解除':'余火将至 · 尽快击倒'; break;
    case 2:
      if (t%3===2) foe.effects.focus=1;
      hint=foe.effects.focus?'雷暴蓄力 ×1.5 · 注意减伤':t%3===1?'下回合雷暴 · 预留防御':'雷暴间歇 · 反攻'; break;
    case 3:
      if (foe.hp<=foe.pet.hp*.5) foe.effects.rage=1;
      hint=foe.effects.rage?'狂暴 · 攻高防低，抢先手':'半血后狂暴 · 保留爆发'; break;
    case 4:
      foe.pet.element=bossTypes[(t+1)%bossTypes.length];
      hint='当前'+label[foe.pet.element]+'系 · 下回合转'+label[bossTypes[(t+2)%bossTypes.length]]+'系'; break;
    case 5:
      if (foe.pet.form==='lv40' && foe.hp<=foe.pet.hp*.6) {
        foe.pet.form='lv50'; shield(.15); foe.pet.atk=Math.round(foe.pet.atk*1.2);
      }
      hint=foe.pet.form==='lv40'?'六成血觉醒 · 预留破盾招式':'龙魂觉醒 · 攻击提升 20%'; break;
    case 6:
      if (t%2) foe.effects.focus=1; else shield(.12);
      hint=t%2?'白昼 · 蓄力强攻，注意防御':'黑夜 · 护盾 '+foe.barrier+'，准备迎击'; break;
  }
  e.pick=botSlot(m,'normal');
  // 蓄力、狂暴预警必须给玩家一次可以防守的攻击机会，避免首领持续使用辅助招式。
  if(e.start.type==='trial' && !e.achieved && (foe.effects.rage||foe.effects.focus)){
    const strike=foe.pet.skills.findIndex((s,i)=>s.power>0&&foe.pp[i]>0);
    if(strike>=0)e.pick=strike;
  }
  const move=foe.pet.skills[e.pick]??struggle;
  const trial=e.start.type==='trial'?chromas.find(c=>c.id===hero.pet.templateId):undefined;
  const goal=trial?(e.achieved?'目标已达成，请取胜':e.broken&&e.boss===0?'再命中无盾本体':trial.goal):'';
  return {match:m,warning:[goal,hint,'预计出招  '+move.name].filter(Boolean).join('　｜　')};
}

/** 回合末先处理复活，再汲灵和落雷。改写胜负时同步替换回放末尾的胜利记录。 */
function resolve(e:Encounter,slot:number) {
  const m=e.match, [a,b]=m.sides, hp=b.hp, turn=m.turn;
  // 主进程在出招时判定实际效果，不解析本地化战报，也不接受外部完成标记。
  const steps=round(m,[slot,e.pick],e.start.type!=='trial'?undefined:event=>{
    if(event==='break' && (e.boss===0 || (e.boss===5 && b.pet.form==='lv50')))e.broken=true;
    e.achieved ||= (e.boss===5 && !!e.broken) || (e.boss===0 && !!e.broken && event==='direct') ||
      (e.boss===3 && event==='guardRage') || (e.boss===2 && event==='guardFocus') ||
      (e.boss===4 && event==='strong') || (e.boss===1 && event==='purge');
  });
  const record=(log:string)=>steps.push({side:0,log,hp:[a.hp,b.hp]});
  // 饕餮仅在双方均存活的回合末吞噬，回复量不超过目标实际失血。
  if(m.winner===null&&e.start.type==='pact'&&e.start.target===14&&turn%3===0){
    const amount=Math.min(a.hp,Math.ceil(a.pet.hp*.1));
    a.hp-=amount;
    b.hp=Math.min(b.pet.hp,b.hp+amount);
    record('万物皆食 · 吞噬 '+amount+' 生命');
    if(!a.hp){m.winner=1;m.turn=turn;record('饕餮 获胜');}
  }
  if (!a.hp && e.boons.includes('revive') && !e.revived) {
    e.revived=true;
    steps.pop();
    a.hp=Math.ceil(a.pet.hp*.3);
    record('涅槃 · 复活 +'+a.hp);
    m.winner=b.hp?null:0;
    if (b.hp) m.turn++; else record(a.pet.name+' 获胜');
  }
  if (m.winner===null) {
    const heal=Math.min(a.pet.hp-a.hp,Math.round(Math.max(0,hp-b.hp)*.08*e.boons.filter(k=>k==='drain').length));
    if (heal) { a.hp+=heal; record('汲灵 +'+heal); }
    if (turn%2===0 && e.boons.includes('bolt')) {
      const hit=Math.min(b.hp,Math.ceil(b.pet.hp*.04*e.boons.filter(k=>k==='bolt').length));
      b.hp-=hit; record('引雷 −'+hit);
      if (!b.hp) { m.winner=0; m.turn=turn; record(a.pet.name+' 获胜'); }
    }
  }
  return steps;
}

/** 结算与首通标记同一次写档。塔内只记录楼层和强化，重复爬塔不能刷经验。 */
function settle(save:Save,e:Encounter) {
  const p=save.expedition!, won=e.match.winner===0;
  // 机关城只在取胜时推进，试炼既不发零件也不影响挑战塔。
  if(e.engine){
    if(!won)return '挑战未通过 · 进度与零件已保留';
    const w=save.workshop=workshop(save);
    if(e.start.type==='master'){
      const r=w.beasts[e.start.target]!;
      if(!e.engine.achieved)return '已取胜，未达成精通目标 · 可重试';
      if(r.mastered)return '已精通 · 无重复奖励';
      r.mastered=true;
      return '精通完成 · 已解锁机铠入场与待机特效';
    }
    if(w.wins%3!==e.engine.gate)throw Error('机关城进度已变化');
    w.wins++;
    return gates[e.engine.gate].part+' +1'+(w.wins%3===0?' · 已集齐一套零件':'');
  }
  // 胜利才写永久契约，不自动消耗召唤令或替换已激活神兽。
  if(e.start.type==='pact'){
    if(!won)return '契约未达成 · 信物保留，可免费重试';
    sign(save,e.start.target);
    return '契约成立 · '+pets[e.start.target].name+' · 山海召唤令 +3';
  }
  // 试炼单独结算，失败不扣材料、不重置挑战塔，成功也不触发秘境首通。
  if(e.start.type==='trial'){
    if(!won)return '试炼未通过 · 可免费重试';
    if(!e.achieved)return '已取胜，但未达成试炼目标 · 可免费重试';
    const id=e.start.target, record=save.chroma!.beasts[id]!;
    if(record.trial)return '试炼已完成 · 无重复奖励';
    record.trial=true;
    return '试炼完成 · 已解锁专属光环和入场动画';
  }
  if (e.start.type==='realm') {
    if (!won) return '挑战未通过 · 无奖励';
    const {index,rank}=e.start;
    const book=save.pacts=pacts(save);
    const bonus=daily(book,'realmDay',Date.now())?' · 今日首胜召唤令 +1':'';
    if (p.cleared[index]>rank) return '本档已首通'+(bonus||' · 重复挑战无奖励');
    const {food,count,exp,text,loot}=prize(index,rank,save.pet.level);
    p.cleared[index]++;
    // 宝箱发放和首通标记在同一加密快照落盘，避免中途退出重复领取。
    save.bag=bagOf(save);
    save.inventory![food.id]+=count;
    if (exp) {
      save.pet=gainExp(save.pet,exp).pet;
      if (save.pet.level===MAX_LEVEL && save.idle?.active) save.idle=stopIdle(save.idle);
    }
    return '首次通关 · '+text+' · '+loot+bonus;
  }
  if (!won) {
    p.floor=0; p.boons=[]; p.choices=[];
    return '本轮结束 · 最高纪录 '+p.best+' 层';
  }
  // 建账必须发生在最高纪录变为 100 之前。本轮奖励与胜层在同一副本中提交。
  save.chroma=bookOf(save);
  p.floor++;
  if(p.floor===100){
    save.chroma.earned++;
    save.pacts=pacts(save);
    save.pacts.earned+=3;
  }
  p.best=Math.max(p.best,p.floor);
  if (p.floor%3===0) {
    const pool=(Object.keys(blessings) as Blessing[]).filter(k=>k!=='revive'||!p.boons.includes(k));
    while (p.choices.length<3) p.choices.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0]);
  }
  return p.floor===100?'百层登顶 · 烛龙逆鳞 +1 · 召唤令 +3':'第 '+p.floor+' 层已保存'+(p.choices.length?' · 请选择强化':'');
}

/** 主进程持有唯一场次。用副本处理请求，写档失败时可重试原回合。 */
export class Expedition {
  private current?:Encounter;
  /** 读写使用现有加密存档，战斗席位和好友、陪练互斥。 */
  constructor(private read:()=>Save,private write:(s:Save)=>void,
    private fighter:(p:Save['pet'],id:string)=>BattlePet,private reserve:()=>boolean) {}

  /** 未结算的战斗须先撤退，不能通过普通离场接口跳过败退结算。 */
  get active() { return !!this.current; }

  /** 请求只允许在对应状态执行，重复回合、跳层、越级与伪造强化都会被拒绝。 */
  play(action:SoloAction):SoloReply {
    const save=structuredClone(this.read());
    const p=save.expedition??=emptyProgress();
    if (this.current) {
      const e=structuredClone(this.current), m=e.match;
      let steps:Step[]=[];
      if (action.type==='retreat') m.winner=1;
      else if (action.type==='cast' && action.turn===m.turn) {
        if(action.armor!==undefined&&(!e.engine||typeof action.armor!=='boolean'))throw Error('机铠指令无效');
        steps=e.engine?machineTurn(m,e.engine,action.slot,action.armor===true):resolve(e,action.slot);
      }
      else throw Error('请完成当前回合');
      if (m.winner===null) {
        const reply=prepare(e);
        this.current=e;
        return {...reply,steps};
      }
      const message=settle(save,e);
      this.write(save);
      this.current=undefined;
      return {match:m,steps,save,message};
    }
    if (action.type==='forge'||action.type==='master'||action.type==='realm'||action.type==='tower'||action.type==='trial'||action.type==='pact') {
      if(!usable(save,save.pet.templateId))throw Error('请先激活神兽');
      if(action.type==='pact'){
        if(!canTrial(save,action.target)||save.pacts?.signed.includes(action.target))throw Error('契约条件不符');
      } else if(action.type==='trial'){
        // 绑定当前已进化模板，即使中途切换显示偏好，结算仍只归该宠。
        if(action.target!==save.pet.templateId || !chromas.some(c=>c.id===action.target) ||
          !save.chroma?.beasts[action.target])throw Error('请先为当前宠物吞噬逆鳞');
      } else if (action.type==='realm') {
        const {index,rank}=action;
        if (!Number.isInteger(index)||!realms[index]||!Number.isInteger(rank)||!ranks[rank]||rank>p.cleared[index])
          throw Error('请先通过上一难度');
      } else if (action.type==='tower'&&(p.floor===100||p.choices.length)) throw Error('请先选择强化或重开');
      // 本体增幅后再计算独立装备和塔内祝福。
      const hero=boost(this.fighter(save.pet,'hero'),skinAt(skins(save),save.pet.templateId));
      const e=encounter(action,p,action.type==='trial'?hero:equippedHero(save,hero),save);
      const reply=prepare(e);
      if (!this.reserve()) throw Error('对战席位正忙');
      this.current=e;
      return reply;
    }
    if (action.type==='bless' && p.choices.includes(action.key)) {
      p.boons.push(action.key); p.choices=[];
    } else if (action.type==='restart' && p.floor===100) {
      p.floor=0; p.boons=[];
    } else throw Error('闯关指令无效');
    this.write(save);
    return {save};
  }
}

/** 机关城和精通试炼独立结算，不向好友对战发送额外指令。 */
import { duel, round, type BattlePet, type MachineRound, type Match, type Step } from './battle';
import { activate } from './strategy';
import { standardPet } from './modes';
import { gates, machines } from './mecha';
import { struggle } from './catalog';

/** gate 为 -1 时挑战专属试炼，临时能力和目标进度仅留在当前场次。 */
export interface Engine {
  gate:number; armored:boolean; used?:number; achieved?:boolean; counter?:boolean; heals?:number;
}
/** 演武机采用命中稳定的物理招式，确保每只宠物都有预告的触发时机。 */
export function buildEngine(hero:BattlePet,gate:number,armored:boolean){
  const stage=gates[gate],trial=gate<0;
  const foe=standardPet('guardian',stage?.id??0,hero.level,trial?'天工演武机':stage.enemy);
  foe.hp=Math.ceil(foe.hp*(trial?1.28:1.12));
  foe.atk=Math.ceil(foe.atk*.75);
  foe.skills=[{...struggle,id:'strike',name:'齿轮冲击',pp:99,power:45}];
  const match=activate(duel(hero,foe,Math.floor(Math.random()*4294967296)));
  const engine:Engine={gate,armored};
  return {match,engine};
}

/** 每三回合出现一次专属演示。错过首次机会仍可等到下一轮。 */
export function engineHint(m:Match,e:Engine){
  const [a,b]=m.sides,t=m.turn,id=a.pet.templateId,trial=e.gate<0,window=t%3===0;
  const skill=b.pet.skills[0]={...b.pet.skills[0],id:'strike',name:'齿轮冲击',power:trial?38:50,priority:0};
  const shield=()=>{b.barrier=Math.ceil(b.pet.hp*.18);b.effects.shield=1;};
  const sun=()=>{m.field!.weather='fire';m.field!.remaining=2;};
  if(!trial){
    if(e.gate===0){
      if(window){skill.power=115;skill.name='破城重击';}
      return window?'⚠ 破城重击 · 建议减伤':t%3===2?'⚠ 下回合重击':'齿轮冲击';
    }
    if(e.gate===1)return t%2?'齿轮冲击 · 下回合蓄热':'♨ 蓄热 · 守卫受伤 +30%';
    if(t%2){shield();return '◆ 巨像开盾 '+b.barrier;}
    return '◇ 散热 · 护盾解除';
  }
  // 鹿蜀的长生会先恢复 4%，第三、四回合需持续施压，避免正常治疗被被动完全抵消。
  if(id===8&&(window||e.heals===1)){
    skill.name='破藤冲击';skill.priority=2;
    skill.power=Math.ceil(a.pet.hp*.12*a.pet.def/(.46*b.pet.atk));
  }
  if(e.achieved)return '✓ 目标完成，击败演武机';
  if(e.used)return e.counter?'⚡ 本回合反攻命中':e.heals===1?'✚ 等待第二次治疗':'目标未达成，可撤退重试';
  const goal=machines[id-6][3];
  if(!window)return (t%3===2?'⚠ 下回合开甲 · ':'试炼目标 · ')+goal;
  // 提供每个目标真实的触发条件，不根据玩家点击直接判定成功。
  switch(id){
    case 6:case 9:skill.power=80;skill.name='重击';break;
    case 10:skill.id='awe';skill.name='威慑';break;
    case 11:b.pet.spd=Math.ceil(a.pet.spd*3);break;
    case 12:sun();break;
    case 13:b.effects.fort=1;break;
    case 14:shield();break;
    case 15:skill.power=10000;skill.name='终极重锤';skill.priority=3;break;
    case 16:sun();b.effects.fort=1;break;
  }
  return '⚙ 现在开甲 · '+goal;
}

/** 装甲能力和技能同回合提交。额外效果写入回放，无需第五个技能槽。 */
export function machineTurn(m:Match,e:Engine,slot:number,fire:boolean){
  const [a,b]=m.sides,t=m.turn,trial=e.gate<0,window=t%3===0;
  if(fire&&(!e.armored||e.used||t<3))throw Error('机铠能量不足或已使用');
  const id=fire?a.pet.templateId:0, boosted=!!b.effects.fort;
  const gear:MachineRound={id,counter:!!e.counter,hot:e.gate===1&&t%2===0||trial&&window&&a.pet.templateId===7,
    absorbed:0,protect:trial&&t<=3};
  const steps:Step[]=[];
  const note=(log:string)=>steps.push({side:0,log,hp:[a.hp,b.hp]});
  const heal=(amount:number)=>{
    const n=Math.min(a.pet.hp-a.hp,Math.round(amount));a.hp+=n;
    if(n)note('机铠回复 +'+n);
    return n;
  };
  const shield=(ratio:number)=>{
    a.barrier=Math.max(a.barrier,Math.ceil(a.pet.hp*ratio));
    a.effects.shield=Math.max(a.effects.shield??0,1);
  };
  if(fire){
    e.used=t;
    note('机铠启动 · '+machines[id-6][1]);
    const field=m.field!;
    switch(id){
      case 6:shield(.2);break;
      case 8:e.heals=0;break;
      case 12:
        e.achieved=field.weather==='fire';
        if(field.weather&&field.weather!=='dark')shield(.1);
        field.weather='dark';field.remaining=2;break;
      case 14:
        e.achieved=b.barrier>0;
        heal(Math.min(b.barrier*.3,a.pet.hp*.15));
        b.barrier=0;delete b.effects.shield;break;
      case 16:{
        let removed=false;
        for(const f of [a,b])for(const k of ['haste','fort','rage','focus'] as const){
          if(f===b&&f.effects[k])removed=true;
          delete f.effects[k];
        }
        e.achieved=!!field.weather&&removed;
        delete field.weather;field.remaining=0;break;
      }
    }
  }
  const log=round(m,[slot,b.pp[0]?0:-1],undefined,gear);
  // 额外恢复和反击先于最终胜负文案，保持回放生命与结算一致。
  const end=m.winner===null?undefined:log.pop();
  steps.push(...log);
  if(gear.counter&&gear.hit)e.achieved=true;
  e.counter=id===9&&gear.struck;
  if(id===6&&gear.absorbed&&a.hp&&b.hp){
    // 精通目标必须接到预告重击，前两回合的普通攻击只触发能力本身。
    const n=Math.min(b.hp-Number(gear.protect),Math.ceil(gear.absorbed/2));
    e.achieved=window;
    b.hp-=n;note('回潮壁 · 反击 −'+n);
    if(!b.hp){m.winner=0;m.turn=t;}
  }
  if(id===7&&gear.hot&&gear.hit||gear.mirrored||gear.overtook&&gear.hit||
    id===13&&boosted&&gear.hit||gear.rescued)e.achieved=true;
  if(a.hp&&e.heals!==undefined&&e.heals<2&&e.used!==undefined&&t<e.used+2){
    if(heal(a.pet.hp*.1)>0)e.heals++;
    if(e.heals===2)e.achieved=true;
  }
  if(gear.rescued)heal(a.pet.hp*.15);
  if(m.winner!==null)steps.push({side:m.winner,log:end?.log??a.pet.name+' 获胜',hp:[a.hp,b.hp]});
  return steps;
}

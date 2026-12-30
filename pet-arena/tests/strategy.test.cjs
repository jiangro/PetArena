/** 纯内存策略对战回归，使用发行版打包的规则，不读写玩家存档。 */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const r=require('../electron/authority.cjs');

/** 固定等级与触发条件，按实际模板生成技能。 */
function unit(templateId,skills=['guard','tackle','focus','counter']){
  const pet={...r.createDefaultSave().pet,level:50,templateId,loadouts:{[templateId]:skills}};
  return r.battlePet(pet,'p'+templateId);
}

/** 直接复用两端相同的开局流程。 */
function start(a,b,seed=1){
  return r.activate(r.duel(a,b,seed));
}

test('三宠按真实等级校验独立配招，禁止重复、越级、跨系与伪造面板',()=>{
  const p={...r.createDefaultSave().pet,level:6,loadouts:{6:['water','rain'],7:['spark']}};
  const team=r.lineup(p,[6,7,9]);
  assert.deepEqual(team[0].skills,['water']);
  assert.deepEqual(r.checkedLineup(p,team),team);
  for(const bad of [team.slice(1),[team[0],team[0],team[2]],...[
    {skills:['rain']},{templateId:44},{skills:['spark']},{hp:999},{skills:['water','water']}
  ].map(change=>[{...team[0],...change},...team.slice(1)])]){
    assert.throws(()=>r.checkedLineup(p,bad));
    assert.equal(r.validPreset('team',6,bad,p.level),false);
  }
  assert.throws(()=>r.checkedLineup(p,[{templateId:6,skills:['tackle']},...team.slice(1)]));
});

test('六种天气命中即生效、覆盖、剩余时间、过期和未命中',()=>{
  for(const [id,move,kind] of [[0,'brand','fire'],[1,'seed','grass'],[2,'bubble','water'],[9,'volt','bolt'],[10,'chill','ice'],[11,'swift','wind']]){
    const a=unit(id,[move,'guard']),b=unit(6);
    const m=start(a,b);
    assert.equal(m.field.weather,'water');
    r.round(m,[0,0]);
    assert.equal(m.field.weather,kind);
    assert.equal(m.field.remaining,2);
    r.round(m,[1,0]);r.round(m,[1,0]);
    assert.equal(m.field.weather,undefined);
    assert.equal(m.field.remaining,0);
    a.skills[0].accuracy=0;
    const missed=start(a,b);
    r.round(missed,[0,0]);
    assert.equal(missed.field.remaining,2);
    assert.equal(missed.field.weather,'water');
  }
  // 相同种子下只改变天气，确认真实伤害随天气变化。
  const run=active=>{
    const m=start(unit(6,['water']),unit(5));
    if(!active)delete m.field.weather;
    r.round(m,[0,2]);
    return m.sides[1].hp;
  };
  assert.ok(run(true)<run(false));
});

test('九命可挡夔牛反震或持续伤害，连击第二段仍能击倒',()=>{
  const m=start(unit(10),unit(9));
  m.sides[0].hp=1;
  const steps=r.round(m,[1,3]);
  assert.ok(steps.some(x=>x.log.includes('九命')));
  assert.equal(m.sides[0].hp,1);
  r.round(m,[1,3]);
  assert.equal(m.winner,1);
  const dual=start(unit(0,['double']),unit(10));
  dual.sides[1].hp=2;
  r.round(dual,[0,0]);
  assert.equal(dual.winner,0);
  const poison=start(unit(10),unit(5));
  poison.sides[0].hp=1;
  poison.sides[0].effects.poison=2;
  r.round(poison,[0,0]);
  assert.equal(poison.sides[0].hp,1);
  assert.equal(poison.sides[0].spent,true);
});

test('换宠优先且占一整回合，保留 PP、生命与状态，拒绝同位和倒下队友',()=>{
  const a=unit(0),b=unit(1);
  const m=r.modeDuel('team',a,b,13,r.lineup(a,[0,6,1]),r.lineup(b,[3,2,5]));
  const old=m.sides[0],foe=m.sides[1];
  old.hp-=15;old.pp[0]--;old.effects.poison=2;
  const frozen=structuredClone(old);
  const before=structuredClone(m);
  assert.throws(()=>r.round(m,[4,0]));
  assert.deepEqual(m,before);
  const events=r.round(m,[5,0]);
  assert.equal(events[0].entrant,1);
  assert.deepEqual(old,frozen);
  assert.equal(foe.pp[0],foe.pet.skills[0].pp-1);
  assert.equal(m.field.weather,'water');
  assert.equal(m.sides[0].pp[0],m.sides[0].pet.skills[0].pp);
  r.round(m,[4,5]);
  assert.equal(m.sides[0],old);
  assert.equal(old.effects.poison,1);
  m.field.teams[0][1].hp=0;
  assert.throws(()=>r.round(m,[5,1]));
  assert.deepEqual(r.swaps(m,0),[6]);
});

test('同时倒下按队序各自补位，最后一只倒下才结算',()=>{
  const team=[unit(0),unit(3),unit(5)];
  const m=r.activate(r.duel(team[0],team[0],7),[team,team]);
  for(let step=1;step<=2;step++){
    for(const f of m.sides){f.hp=1;f.effects.poison=1;}
    const events=r.round(m,[0,0]);
    assert.equal(m.winner,null);
    assert.equal(events.filter(e=>e.entrant===step).length,2);
    assert.deepEqual(m.field.active,[step,step]);
  }
  m.sides[0].hp=1;
  r.round(m,[0,1]);
  assert.equal(m.winner,1);
});

test('护盾、净化、持续回复、连续提速与冰冻中断各有独立次数',()=>{
  const m=start(unit(1),unit(4));
  assert.equal(m.sides[0].barrier,Math.ceil(m.sides[0].pet.hp*.15));
  const f=m.sides[1];
  f.effects.burn=3;
  r.round(m,[0,0]);
  assert.equal(f.hp,f.pet.hp);
  f.effects.burn=3;
  r.round(m,[0,0]);
  assert.ok(f.hp<f.pet.hp);
  assert.equal(m.sides[0].barrier,0);
  const n=start(unit(8),unit(11));
  n.sides[0].hp=10;
  for(let i=0;i<4;i++)r.round(n,[0,0]);
  assert.equal(n.sides[1].streak,3);
  const hp=n.sides[0].hp;
  n.sides[1].effects.frozen=1;
  r.round(n,[0,0]);
  assert.equal(n.sides[0].hp,hp);
  assert.equal(n.sides[1].streak,0);
});

test('原六宠和朱厌的攻击、减伤及辅助回复按各自阈值触发',()=>{
  for(const [id,move,name] of [[0,'spark','熔芯'],[3,'tackle','逐火'],[7,'tackle','怒焰']]){
    const m=start(unit(id,[move]),unit(2));
    m.sides.forEach(f=>f.hp=Math.floor(f.hp/2));
    const hits=r.round(m,[0,0]);
    assert.ok(hits.some(e=>e.log.includes(name)&&e.log.includes('卸流')));
    assert.equal(m.sides[1].spent,true);
  }
  const m=start(unit(5),unit(2));
  m.sides[0].hp=1;
  r.round(m,[0,0]);
  assert.equal(m.sides[0].hp,1+Math.round(m.sides[0].pet.hp*.06));
});

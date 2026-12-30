/** 纯内存打包陪练算法，以发行构建的主进程规则验证全部阵容。 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');
const { buildSync } = require('esbuild');
const rules = require('../electron/authority.cjs');
const bundle = buildSync({ entryPoints:[path.resolve(__dirname,'../src/core/practice.ts')],
  bundle:true, write:false, platform:'node', format:'cjs' });
const mod = { exports:{} };
vm.runInNewContext(bundle.outputFiles[0].text,{ module:mod,structuredClone });
const { botSlot } = mod.exports;
const pet = rules.createDefaultSave().pet;
const a = rules.battlePet(pet,'a');
const b = rules.battlePet({...pet,level:50,templateId:7,branch:'flame'},'b');

// 光系露华低血量时和其他持续恢复技能一致，已有恢复效果时不重复使用。
test('进阶光系陪练会在残血时使用露华',()=>{
  const bot=rules.battlePet({...pet,level:10,templateId:13,element:'light'},'b');
  const m=rules.modeDuel('free',a,bot,57);
  const slot=bot.skills.findIndex(s=>s.id==='lightLv10');
  assert.ok(slot>=0);
  m.sides[1].hp=1;
  assert.equal(botSlot(m,'normal'),slot);
  m.sides[1].effects.regen=2;
  assert.notEqual(botSlot(m,'normal'),slot);
});

test('高手陪练推演不修改场上、替补、天气、PP 或真实种子',()=>{
  const m=rules.modeDuel('team',b,b,57,rules.lineup(b,[6,1,4]),rules.lineup(b,[10,9,11]));
  const old=structuredClone(m);
  const pick=botSlot(m,'expert');
  assert.ok([...rules.options(m.sides[1]),...rules.swaps(m,1)].includes(pick));
  assert.deepEqual(m,old);
});

test('乱斗按种子确定抽签，未激活时只抽普通宠物，双方不同且各有输出和辅助',()=>{
  const seen = new Set();
  for (let seed=0;seed<500;seed++) {
    const match = rules.modeDuel('shuffle', a, b, seed);
    assert.deepEqual(match,rules.modeDuel('shuffle', a, b, seed));
    const [x,y] = match.sides;
    assert.notEqual(x.pet.templateId,y.pet.templateId);
    for(const {pet:p} of match.sides) {
      seen.add(p.templateId);
      assert.equal(p.form,'lv50');
      assert.equal(p.level,50);
      assert.ok(rules.validPreset('fair',p.templateId,p.skills.map(s=>s.id)));
      assert.ok(p.skills.some(s=>s.element===p.element&&s.power));
      assert.ok(p.skills.some(s=>s.element==='normal'&&s.power));
      assert.ok(p.skills.some(s=>!s.power));
    }
  }
  assert.deepEqual([...seen].sort((a,b)=>a-b),Array.from({length:12},(_,i)=>i));
});

test('公平模式排除分支和倾向，真实等级及配招不变，普通模式沿用原数值',()=>{
  const ids = ['spark','guard','heal','unity'];
  const high = rules.battlePet({...pet, level:50,branch:'armor',tendency:{hp:30,atk:30,def:30,spd:30}},'b');
  const before = JSON.stringify([a,high]);
  const [x,y] = rules.modeDuel('fair',a,high,0,ids,ids).sides;
  assert.deepEqual({...x.pet,id:'b'},y.pet);
  assert.deepEqual(rules.modeDuel('free',a,high,0),rules.duel(a,high,0));
  assert.equal(JSON.stringify([a,high]),before);
});

for(const level of ['easy','normal','expert']) {
  test(level+' 陪练不改变当前回合，PP 约束和自然结算有效',()=>{
    for(let seed=0;seed<40;seed++){
      const match = rules.modeDuel('shuffle',a,b,seed);
      while(match.winner===null && match.turn<180){
        const before = JSON.stringify(match);
        const slot = botSlot(match,level);
        assert.ok(rules.options(match.sides[1]).includes(slot));
        assert.equal(JSON.stringify(match),before);
        rules.round(match,[rules.options(match.sides[0])[0],slot]);
      }
      assert.notEqual(match.winner,null);
    }
    const spent = rules.duel(a,b,1);
    spent.sides[1].pp.fill(0);
    assert.equal(botSlot(spent,level),-1);
  });
}

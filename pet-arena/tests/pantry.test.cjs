/** 新品验收使用临时内存存档和测试封装器，不读取用户存档。 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const rules = require('../electron/authority.cjs');
const { seal, unseal } = require('../electron/save.cjs');
const storage = { encryptString: s => Buffer.from(s), decryptString: b => b.toString() };
const expected = {
  rice:[25,'hp','def'], fish:[30,'atk','spd'], peach:[30,'hp','spd'],
  mushroom:[25,'def','spd'], bao:[30,'hp','atk'], honey:[30,'atk','def']
};

// 满级喂食仍可增长亲密度，但不能再领经验或引入多余的挂机消耗。
test('十二种食物均可喂到满级并停止挂机，满级再喂只扣一份',()=>{
  for (const food of Object.keys(rules.createDefaultSave().inventory)) {
    const s=rules.createDefaultSave();
    Object.assign(s.pet,{level:49,exp:16099});
    s.idle.active=true;
    s.idle.since=s.idle.at;
    s.inventory[food]=2;
    const input=structuredClone(s);
    Object.assign(input.pet,{level:50,exp:0});
    const max=rules.advance(s,input,{food},false,null);
    assert.equal(max.idle.active,false);
    assert.equal(max.inventory[food],1);
    const again=rules.advance(max,max,{food},false,null);
    assert.equal(again.inventory[food],0);
    assert.equal(again.pet.exp,0);
    assert.equal(again.pet.intimacy,2);
    assert.equal(again.pet.satiety,70);
    assert.deepEqual(unseal(seal(again,storage),storage),again);
  }
});

test('旧六种库存补齐新品一次，旧零库存与既有数量不变，残缺档拒绝',()=>{
  const s = rules.createDefaultSave();
  const previous = { apple:0, jerky:1, milk:11, nut:4, spicy:2, candy:9 };
  s.inventory = {...previous};
  rules.upgradeInventory(s.inventory);
  rules.validateSave(s);
  for (const [k,n] of Object.entries(previous)) assert.equal(s.inventory[k],n);
  for (const key of Object.keys(expected)) assert.equal(s.inventory[key],1);
  s.inventory.rice = 0;
  assert.equal(unseal(seal(s,storage),storage).inventory.rice,0);
  delete s.inventory.bao;
  rules.upgradeInventory(s.inventory);
  assert.throws(()=>rules.validateSave(s));
  s.inventory = {...previous, candy:-1};
  rules.upgradeInventory(s.inventory);
  assert.throws(()=>rules.validateSave(s));
});

test('六种双属性食物实际结算、消耗和缺货保护',()=>{
  for (const [food,[exp,x,y]] of Object.entries(expected)) {
    const s = rules.createDefaultSave();
    const input = structuredClone(s);
    input.pet.exp = exp;
    input.inventory[food]=999;
    const next = rules.advance(s,input,{food},false,null);
    assert.equal(next.inventory[food],0);
    assert.equal(next.pet.satiety,55);
    assert.equal(next.pet.intimacy,1);
    assert.equal(next.pet.exp,exp);
    assert.deepEqual(next.pet.tendency,{...s.pet.tendency,[x]:1,[y]:1});
    assert.throws(()=>rules.advance(next,input,{food},false,null));
    assert.deepEqual(unseal(seal(next,storage),storage),next);
  }
});

test('遍历百个等距抽取点核对十二种食物概率，失败不发放，胜利可发放新品',t=>{
  // 分别命中百分位区间中点，不依赖随机抽样的误差。
  let value=0;
  t.mock.method(Math,'random',()=>value);
  const count = {};
  for(let i=0;i<100;i++) {
    value=(i+.5)/100;
    const drops = rules.rollDrops(true);
    assert.ok(drops.length>=2&&drops.length<=4);
    count[drops[0]]=(count[drops[0]]||0)+1;
  }
  assert.deepEqual(count,{apple:14,jerky:12,milk:12,nut:10,spicy:8,candy:4,
    rice:8,fish:7,peach:7,mushroom:6,bao:6,honey:6});
  assert.deepEqual(rules.rollDrops(false),[]);
  const s = rules.createDefaultSave();
  const input = structuredClone(s);
  input.pet.exp = 90;
  const reward = {win:true,drops:['peach','honey','peach']};
  const next = rules.advance(s,input,reward,false,reward);
  assert.equal(next.inventory.peach,3);
  assert.equal(next.inventory.honey,2);
  assert.throws(()=>rules.advance(s,input,reward,false,null));
});

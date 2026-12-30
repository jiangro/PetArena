/** 使用进程内快照和临时密钥替身，验证挑战不触碰玩家档案。 */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const rules=require('../electron/authority.cjs');
const {seal,unseal}=require('../electron/save.cjs');

/** 固定随机序列以重现招式、暴击、选项和百层通关路径。 */
function fixture(t,level=50) {
  let seed=1;
  t.mock.method(Math,'random',()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296));
  const save=rules.createDefaultSave();
  Object.assign(save.pet,{level,element:'water',templateId:6,branch:'flame',tendency:{hp:30,atk:30,def:30,spd:30}});
  const f={save,busy:false,fail:false};
  // 重开主进程时只从加密载荷恢复进度，不沿用内存场次。
  const storage={encryptString:key=>Buffer.from(key),decryptString:bytes=>bytes.toString()};
  f.reload=()=>{
    f.save=unseal(seal(f.save,storage),storage);
    f.game=new rules.Expedition(()=>f.save,s=>{
      rules.validateSave(s);
      if (f.fail) throw Error('模拟写入失败');
      f.save=s;
    },rules.battlePet,()=>!f.busy);
  };
  f.reload();
  f.play=action=>structuredClone(f.game.play(action));
  return f;
}

/** 通过正常出招结算，模拟按威力和命中率选招，不能提交胜负。 */
function finish(f,r) {
  while (r.match.winner===null) {
    const {turn,sides:[me]}=r.match;
    assert.ok(turn<160);
    const score=i=>me.pet.skills[i].power*me.pet.skills[i].accuracy;
    const slot=rules.options(me).sort((a,b)=>score(b)-score(a))[0];
    r=f.play({type:'cast',turn,slot});
  }
  return r;
}

test('旧档、席位互斥、非法档位、回合重放与首通原子性',t=>{
  const f=fixture(t,20), start={type:'realm',index:0,rank:0};
  assert.equal(f.save.expedition,undefined);
  f.busy=true;
  assert.throws(()=>f.play(start),/忙/);
  f.busy=false;
  assert.throws(()=>f.play({...start,rank:1}));
  const r=f.play(start);
  assert.throws(()=>f.play({type:'cast',turn:2,slot:0}));
  assert.throws(()=>f.play({type:'cast',turn:1,slot:-1}));
  assert.throws(()=>f.play(start));
  const old=structuredClone(f.save);
  f.fail=true;
  assert.throws(()=>finish(f,r),/模拟/);
  assert.deepEqual(f.save,old);
  f.fail=false;
  const won=finish(f,r);
  assert.equal(won.match.winner,0);
  assert.equal(f.save.pet.exp,60);
  assert.equal(f.save.inventory.rice,old.inventory.rice+1);
  assert.equal(f.save.bag.stock.chest,2);
  assert.match(won.message,/九尾灵玉.*灵宝箱/);
  assert.throws(()=>f.play({type:'cast',turn:1,slot:0}));
  const input=structuredClone(f.save);
  input.expedition.cleared.fill(3);
  assert.deepEqual(rules.advance(f.save,input,null,false,null).expedition.cleared,[1,0,0,0,0,0,0]);
  f.reload();
  assert.match(finish(f,f.play(start)).message,/重复/);
  assert.equal(f.save.bag.stock.chest,2);
  assert.equal(f.save.pet.exp,60);
  assert.equal(f.save.inventory.rice,old.inventory.rice+1);
});

test('七处首领的三档首通各一次，满级仍可获得食物、装备与宝箱',t=>{
  const f=fixture(t);
  const initial=structuredClone(f.save);
  const foods=['rice','fish','bao','mushroom','peach','honey','candy'];
  for (const [index,name] of ['九尾狐','毕方','夔牛','朱厌','白泽','应龙','烛龙'].entries()) {
    for (let rank=0;rank<3;rank++) {
      let result;
      // 每次只有首通才增加一箱，重试失败不能重复发放。
      const previous=rules.bagOf(f.save).stock.chest;
      for (let attempt=0;attempt<50;attempt++) {
        const r=f.play({type:'realm',index,rank});
        assert.equal(r.match.sides[1].pet.name,name);
        assert.match(r.warning,/预计出招/);
        result=finish(f,r);
        if (result.match.winner===0) break;
      }
      assert.equal(f.save.bag.stock.chest,previous+1);
      assert.match(result.message,/首次通关/);
      assert.equal(f.save.expedition.cleared[index],rank+1);
    }
    assert.equal(f.save.inventory[foods[index]],initial.inventory[foods[index]]+6);
  }
  assert.deepEqual(f.save.pet,initial.pet);
});

test('预告对应实际护盾、灼烧、蓄力、属性轮转和昼夜切换',t=>{
  const f=fixture(t);
  f.save.pet.loadouts={6:['guard','tackle']};
  for(const index of [0,1,2,4,6]) {
    const first=f.play({type:'realm',index,rank:0});
    const next=f.play({type:'cast',turn:1,slot:0});
    const [a,b]=first.match.sides, enemy=next.match.sides[1];
    if(index===0) assert.ok(b.barrier>0 && enemy.barrier===0);
    if(index===1) assert.equal(a.effects.burn,2);
    if(index===2) assert.equal(enemy.effects.focus,1);
    if(index===4) {
      assert.equal(b.pet.element,'grass');
      assert.equal(enemy.pet.element,'bolt');
      assert.match(first.warning,/下回合转雷系/);
    }
    if(index===6) assert.ok(b.effects.focus && enemy.barrier>0);
    assert.throws(()=>f.play({type:'cast',turn:1,slot:0}),/当前回合/);
    f.play({type:'retreat'});
  }
});

test('连战千场覆盖十二只满级宠物，全部结算且不影响等级、分支和配招',t=>{
  const f=fixture(t);
  for(let n=0;n<1000;n++) {
    f.save.pet.templateId=n%12;
    f.save.pet.branch=n%2?'flame':'armor';
    f.save.pet.element=rules.battlePet(f.save.pet,'hero').element;
    const before=structuredClone(f.save.pet);
    const r=finish(f,f.play({type:'realm',index:n%7,rank:0}));
    assert.ok([0,1].includes(r.match.winner));
    assert.deepEqual(f.save.pet,before);
  }
});

test('百层逐层实战，三选一、续档、登顶与重开均不污染养成快照',t=>{
  const f=fixture(t), old=structuredClone(f.save);
  for(let n=1;n<=100;n++) {
    const r=f.play({type:'tower'});
    if(n===10) assert.equal(r.match.sides[1].pet.name,'九尾狐');
    if(n===100) assert.equal(r.match.sides[1].pet.name,'烛龙');
    const result=finish(f,r);
    assert.equal(result.match.winner,0,'第 '+n+' 层');
    assert.equal(f.save.expedition.floor,n);
    assert.equal(f.save.expedition.best,n);
    // 最高纪录首次到达百层只入账一枚，不能同时触发历史补发。
    assert.equal(f.save.chroma.earned,Number(n===100));
    assert.equal(f.save.pacts?.earned??0,n===100?3:0);
    if(n%3===0) {
      const choices=[...f.save.expedition.choices];
      assert.equal(new Set(choices).size,3);
      f.reload();
      assert.deepEqual(f.save.expedition.choices,choices);
      assert.throws(()=>f.play({type:'tower'}));
      assert.throws(()=>f.play({type:'bless',key:'伪造'}));
      const key=['revive','force','life','armor','speed','bolt','drain'].find(k=>choices.includes(k));
      f.play({type:'bless',key});
      assert.throws(()=>f.play({type:'bless',key}));
    }
  }
  assert.throws(()=>f.play({type:'tower'}));
  f.play({type:'restart'});
  assert.equal(f.save.chroma.earned,1);
  assert.equal(f.save.expedition.best,100);
  assert.deepEqual(f.save.expedition.boons,[]);
  assert.equal(f.save.expedition.floor,0);
  assert.deepEqual(f.save.pet,old.pet);
  assert.deepEqual(f.save.inventory,old.inventory);
});

test('撤退和战败归零，仅保留最高纪录与秘境首通，拒绝不合法的强化组合',t=>{
  const f=fixture(t,1);
  const p=f.save.expedition={cleared:[1,0,0,0,0,0,0],best:99,floor:99,boons:Array(33).fill('force'),choices:[]};
  for(const invalid of [{best:98},{floor:101},{choices:['life']},{boons:Array(33).fill('revive')}])
    assert.throws(()=>rules.validateSave({...f.save,expedition:{...p,...invalid}}));
  f.play({type:'tower'});
  f.play({type:'retreat'});
  const expected={...p,floor:0,boons:[]};
  assert.deepEqual(f.save.expedition,expected);
  f.save.expedition=p;
  assert.equal(finish(f,f.play({type:'tower'})).match.winner,1);
  assert.deepEqual(f.save.expedition,expected);
});

// 使用真实回合和已有高等级样本逐场验证契约，不直接注入胜负。
test('五份信物独立判定，失败、撤退、写盘失败不消耗，签约后永久保留',t=>{
  const f=fixture(t);
  const start=target=>({type:'pact',target});
  for(const id of [11,12,13,14,15,16,17])assert.throws(()=>f.play(start(id)),/契约条件/);
  const p=f.save.expedition={best:29,floor:0,boons:[],choices:[],cleared:[1,1,1,1,1,1,2]};
  f.save.pet.intimacy=299;
  for(const id of [12,13,14,15,16])assert.throws(()=>f.play(start(id)),/契约条件/);
  p.best=30;
  f.play(start(14));
  f.play({type:'retreat'});
  assert.equal(f.save.pacts,undefined);
  f.save.pet.intimacy=300;
  f.save.expedition.best=100;
  f.save.expedition.cleared.fill(3);
  const original=structuredClone(f.save.expedition);
  let count=0;
  for(const id of [14,13,15,16,12]){
    const first=f.play(start(id));
    assert.equal(first.match.sides[1].pet.templateId,id);
    assert.ok(first.match.field);
    if(id===13)assert.ok(['grass','bolt','metal'].includes(first.match.sides[1].pet.element));
    if(id===16)assert.ok(first.match.field.weather);
    if(id===14){
      f.fail=true;
      assert.throws(()=>f.play({type:'retreat'}),/写入失败/);
      assert.equal(f.save.pacts,undefined);
      f.fail=false;
    }
    let result=finish(f,first);
    for(let attempt=0;attempt<25&&result.match.winner!==0;attempt++)result=finish(f,f.play(start(id)));
    assert.equal(result.match.winner,0,id+' 应可通过');
    f.reload();
    assert.equal(f.save.pacts.earned,++count*3);
    assert.equal(f.save.pacts.active,null);
    assert.throws(()=>f.play(start(id)),/契约条件/);
    assert.equal(rules.achievements(f.save).find(x=>x.id==='sovereign').done,count===5);
    assert.deepEqual(f.save.expedition,original);
  }
});

// 推进虚拟日期，只在真正获胜时发放，重试不重置已领状态。
test('秘境每日首胜允许复刷旧秘境，跨日才恢复，异常回拨不能再领',t=>{
  const f=fixture(t), start={type:'realm',index:0,rank:0};
  const base=new Date(2026,11,25,12).getTime();
  let at=base;
  t.mock.method(Date,'now',()=>at);
  const win=()=>assert.equal(finish(f,f.play(start)).match.winner,0);
  win(); win();
  assert.equal(f.save.pacts.earned,1);
  at+=86400000;
  f.play(start);
  f.play({type:'retreat'});
  assert.equal(f.save.pacts.earned,1);
  win();
  at=base;
  win();
  assert.equal(f.save.pacts.earned,2);
  assert.equal(f.save.expedition.cleared[0],1);
});

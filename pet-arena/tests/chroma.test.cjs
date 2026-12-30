/** 使用内存档和独立密钥替身，所有回合走正式裁决器，禁止访问真实玩家目录。 */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const rules=require('../electron/authority.cjs');
const {seal,unseal}=require('../electron/save.cjs');
const storage={encryptString:s=>Buffer.from(s),decryptString:b=>b.toString()};

/** 构造已重开塔的旧档，选择英雄时从游戏目录计算元素。 */
function legacy(id=6){
  const s=rules.createDefaultSave();
  s.expedition={best:100,floor:0,boons:[],choices:[],cleared:Array(7).fill(0)};
  Object.assign(s.pet,{templateId:id,level:50,branch:'armor'});
  s.pet.element=rules.battlePet(s.pet,'p').element;
  return s;
}
/** 保存请求通过正式校验再加解密，验证重启后的实际持久化内容。 */
function persist(s,action,update={}){
  const next=rules.advance(s,{...s,...update},action,action==='boot',null);
  return unseal(seal(next,storage),storage);
}
test('旧档补领一次、同宠永久解锁、切色不扣款、切宠不共享、禁止伪造和复合操作',()=>{
  const old=legacy(), before=rules.battlePet(old.pet,'p');
  const s=persist(old,'boot'), action={chroma:'devour',target:6};
  assert.equal(s.chroma.earned,1);
  // 新版零收入后回旧端登顶，旧端保留空账，回到新版仍应且只应补一次。
  const empty=persist({...old,chroma:{earned:0,beasts:{}}},'boot');
  assert.deepEqual(persist(empty,'boot').chroma,s.chroma);
  const v=persist(s,action);
  assert.equal(rules.profileOf(v).colors,'100000');
  assert.deepEqual(rules.battlePet(v.pet,'p'),before);
  assert.deepEqual(persist(v,'boot').chroma,v.chroma);
  assert.throws(()=>persist(v,action));
  assert.throws(()=>persist(s,{...action,target:7}));
  assert.throws(()=>persist(s,action,{pet:legacy(7).pet}));
  assert.throws(()=>persist(s,{...action,food:'rice'}));
  const swapped=persist(v,null,{pet:{...v.pet,templateId:7,element:'fire'}});
  assert.throws(()=>persist(swapped,{chroma:'devour',target:7}));
  assert.throws(()=>persist(swapped,{chroma:'wear',target:7}));
  const returned=persist(swapped,null,{pet:{...swapped.pet,templateId:6,element:'water'}});
  const plain=persist(returned,{chroma:'original',target:6});
  assert.equal(rules.profileOf(plain).colors,'000000');
  assert.deepEqual(persist(plain,{chroma:'wear',target:6}).chroma,v.chroma);
  assert.deepEqual(persist(v,null,{chroma:{earned:99,beasts:{}}}).chroma,v.chroma);
  for(const bad of [null,{earned:0,beasts:v.chroma.beasts},{earned:1,beasts:{0:v.chroma.beasts[6]}},
    {earned:1,beasts:{6:{active:true,trial:1}}},{earned:1,beasts:{6:v.chroma.beasts[6],7:v.chroma.beasts[6]}}])
    assert.throws(()=>rules.validateSave({...s,chroma:bad}));
  assert.throws(()=>persist(legacy(1),{chroma:'devour',target:1}));
  assert.throws(()=>persist(s,{bag:'reverseScale'}));
  const low=legacy();low.expedition.best=99;
  assert.equal(persist(low,'boot').chroma.earned,0);
  assert.throws(()=>persist(low,action));
});
test('六只分别消费，回原色不取消称号，无需完成试炼',()=>{
  let s=legacy();s.chroma={earned:6,beasts:{}};
  for(let target=6;target<=11;target++){
    const pet={...s.pet,templateId:target,element:legacy(target).pet.element};
    s=persist(s,null,{pet});
    s=persist(s,{chroma:'devour',target});
    if(target<11)assert.throws(()=>persist(s,{bag:'spectrum'}));
  }
  s=persist(s,{bag:'spectrum'});
  assert.equal(rules.honors(persist(s,{chroma:'original',target:11})).title,'六相归一');
});
test('百层结算写失败后重试只发一枚，已登顶旧档可以再次领取本轮奖励',t=>{
  t.mock.method(Math,'random',()=>.2);
  let s=persist(legacy(),'boot'),fail=true;
  // 使用已充分喂养的满级应龙，保证测试走胜利写入路径。
  Object.assign(s.pet,{branch:'flame',tendency:{atk:30,hp:30,def:30,spd:30}});
  s.expedition.floor=99;
  s.expedition.boons=[...Array(18).fill('force'),...Array(7).fill('life'),...Array(7).fill('armor'),'revive'];
  const g=new rules.Expedition(()=>s,next=>{
    if(fail)throw Error('模拟写入失败');
    rules.validateSave(next);s=next;
  },rules.battlePet,()=>true);
  let r=g.play({type:'tower'});
  for(let i=0;i<30;i++){
    const cmd={type:'cast',turn:r.match.turn,slot:rules.options(r.match.sides[0])[0]};
    try{r=g.play(cmd);}
    catch(e){
      assert.match(e.message,/模拟写入失败/);
      assert.equal(s.chroma.earned,1);assert.equal(s.expedition.floor,99);
      fail=false;r=g.play(cmd);
      assert.throws(()=>g.play(cmd));
      break;
    }
  }
  assert.equal(s.expedition.floor,100);
  assert.equal(s.chroma.earned,2);
  assert.equal(persist(s,'boot').chroma.earned,2);
});

/** 六场均实际使用可学习招式完成，避免目标只在文案上成立。 */
for(let id=6;id<=11;id++)test('专属试炼 '+id+' 绑定模板，胜利解锁，不影响塔与秘境',t=>{
  let seed=17;
  t.mock.method(Math,'random',()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296));
  let s=persist(legacy(id),'boot');
  const g=new rules.Expedition(()=>s,next=>{rules.validateSave(next);s=next;},rules.battlePet,()=>true);
  const start={type:'trial',target:id};
  assert.throws(()=>g.play(start));
  s=persist(s,{chroma:'devour',target:id});
  assert.throws(()=>g.play({...start,target:id===6?7:6}));
  const moves=rules.battlePet(s.pet,'hero').skills.slice(0,2).map(m=>m.id);
  s=persist(s,{equip:[...moves,'guard',id===11?'purge':'tackle']});
  const original=structuredClone(s);
  g.play(start);g.play({type:'retreat'});
  assert.deepEqual(s,original);
  for(let attempt=0;attempt<35&&!s.chroma.beasts[id].trial;attempt++){
    let r=g.play(start);
    for(let turn=1;turn<60 && r.match.winner===null;turn++){
      const [me,foe]=r.match.sides;
      const need=!r.warning.includes('目标已达成');
      let slot=rules.options(me).find(k=>k===0||k===1)??rules.options(me)[0];
      if(need && id===11 && me.effects.burn)slot=3;
      if(need && ((id===7&&foe.effects.rage)||(id===9&&foe.effects.focus)||
        (id===8&&!['water','bolt'].includes(foe.pet.element))))slot=2;
      if(!rules.options(me).includes(slot))slot=rules.options(me)[0];
      r=g.play({type:'cast',turn,slot});
    }
  }
  assert.equal(s.chroma.beasts[id].trial,true);
  assert.equal(rules.profileOf(s).colors[id-6],'2');
  original.chroma.beasts[id].trial=true;
  assert.deepEqual(s,original);
});

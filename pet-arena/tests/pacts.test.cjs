/** 受保护的旧档、召唤令、冷却和乱斗资格测试，全程只在内存验证。 */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const r=require('../electron/authority.cjs');
const {seal,unseal}=require('../electron/save.cjs');
const storage={encryptString:key=>Buffer.from(key),decryptString:b=>b.toString()};

/** 模拟界面切宠，提交的契约簿不能改变主进程已确认的结果。 */
function choose(s,id,at,action=null){
  const input=structuredClone(s);
  Object.assign(input.pet,{templateId:id,lastSeen:at,element:id===0?'fire':id===14?'metal':id===12?'dark':'light'});
  input.pacts={...input.pacts,active:id,earned:999,signed:[14,15]};
  const result=r.advance(s,input,action,false,null,at);
  r.validateSave(result);
  return result;
}

test('旧档未签约回到炽核，保留各模板配招及原有塔记录，不因满级获得资格',()=>{
  const s=r.createDefaultSave();
  Object.assign(s.pet,{level:50,templateId:14,element:'metal',loadouts:{14:['metalLv1']}});
  s.expedition={best:30,floor:0,boons:[],choices:[],cleared:Array(7).fill(0)};
  const view=unseal(seal(s,storage),storage);
  r.normalizePacts(view);
  const next=r.advance(s,view,'boot',true,null);
  assert.equal(next.pet.templateId,0);
  assert.equal(next.pet.level,50);
  assert.deepEqual(next.pet.loadouts,s.pet.loadouts);
  assert.equal(next.expedition.best,30);
  assert.throws(()=>choose(next,14,s.pet.lastSeen));
  assert.throws(()=>choose(next,14,s.pet.lastSeen,{summon:14}),/尚未签订/);
});

test('首次免费、切普通保留、重启不能跳过冷却，令牌耗尽后拒绝切换',()=>{
  let s=r.createDefaultSave();
  let at=s.pet.lastSeen;
  s.pet.intimacy=300;
  s.expedition={best:30,floor:0,boons:[],choices:[],cleared:Array(7).fill(1)};
  s.pacts={signed:[14,15],active:null,changed:0,earned:6,spent:0,realmDay:0,friendDay:0};
  s=choose(s,14,at,{summon:14});
  assert.equal(s.pacts.spent,0);
  s=choose(s,0,at+1);
  s=unseal(seal(s,storage),storage);
  assert.equal(s.pacts.active,14);
  assert.throws(()=>choose(s,15,at+1799999,{summon:15}),/冷却/);
  s=choose(s,14,at+1799999);
  for(let i=0;i<6;i++){
    const id=i%2?14:15;
    at+=1800000;
    s=choose(s,id,at,{summon:id});
    assert.equal(s.pacts.earned,6);
    assert.equal(s.pacts.spent,i+1);
  }
  assert.throws(()=>choose(s,15,at+1800000,{summon:15}),/不足/);
  assert.throws(()=>choose(s,15,at+1800000));
  assert.throws(()=>choose(s,14,at+1800000,{summon:15}));
});

test('好友正常结算每日限一令，未收到实际奖励不能领取',()=>{
  let s=r.createDefaultSave();
  s.pet.level=50;
  const reward={win:false,drops:[]};
  const result=at=>r.advance(s,{...s,pet:{...s.pet,lastSeen:at}},reward,false,reward,at);
  const at=s.pet.lastSeen;
  assert.throws(()=>r.advance(s,s,reward,false,null));
  s=result(at);s=result(at);
  assert.equal(s.pacts.earned,1);
  s=result(at+86400000);
  assert.equal(s.pacts.earned,2);
});

test('乱斗双方只能抽到普通宠或自己的出战神兽',()=>{
  const p=r.createDefaultSave().pet;
  const pair=[14,16].map(id=>r.battlePet({...p,templateId:id,level:50},String(id)));
  const seen=new Set();
  for(let i=0;i<400;i++){
    const m=r.modeDuel('shuffle',pair[0],pair[1],i*1234567);
    m.sides.forEach(({pet},side)=>{
      if(pet.templateId>=12){
        assert.equal(pet.templateId,pair[side].templateId);
        seen.add(pet.templateId);
      }
    });
  }
  assert.equal(seen.size,2);
});

// 用接口文档中的真实回合复现最后一次落盘失败，确认原回合可重试且契约只发一次。
test('获胜回合写盘失败后重试只得三枚，样例与主进程的结果一致',t=>{
  const sample=require('../../docs/api/pact-examples.json');
  const s=sample.saveData.data;
  let save=r.createDefaultSave();
  const {branch,level,tendency,name}=s.pet;
  Object.assign(save.pet,{templateId:8,element:'grass',branch,level,tendency,name,lastSeen:1798444800000});
  // 与接口样本使用同一初始挂机时刻，避免运行日期影响比较。
  save.idle.at=save.pet.lastSeen;
  save.expedition=structuredClone(s.expedition);
  r.normalizePacts(save);
  let seed=1,fail=false;
  t.mock.method(Math,'random',()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296));
  const game=new r.Expedition(()=>save,next=>{
    r.validateSave(next);
    if(fail)throw Error('模拟文件占用');
    save=next;
  },r.battlePet,()=>true);
  for(const {action,result} of sample.playSolo){
    if(result.save){
      fail=true;
      assert.throws(()=>game.play(action),/模拟文件占用/);
      assert.equal(save.pacts.earned,0);
      assert.deepEqual(save.pacts.signed,[]);
      fail=false;
    }
    assert.deepEqual(JSON.parse(JSON.stringify(game.play(action))),result);
  }
  assert.equal(save.pacts.earned,3);
  assert.deepEqual(save.pacts.signed,[14]);
  assert.throws(()=>game.play(sample.playSolo.at(-1).action));
  const activated=r.advance(save,s,sample.saveData.action,false,null,s.pet.lastSeen);
  assert.deepEqual(JSON.parse(JSON.stringify(activated)),sample.loadSave);
});

// 模拟已有两只至尊神兽和两只普通契约的 2.9.1 存档，签约来源来自授权礼包。
function mixedPacts(){
  let s=rulesForPacts();
  const rewards=[...Array(18).fill(0),2];
  s=r.grantGift(s,'a'.repeat(32),rewards,true,s.pet.lastSeen).save;
  for(const target of [12,13])s=r.advance(s,s,{seal:'royal',target},false,null);
  return unseal(seal(s,storage),storage);
}

/** 真实秘境和塔进度满足两只普通神兽的签约条件。 */
function rulesForPacts(){
  const s=r.createDefaultSave();
  s.pet.intimacy=300;
  s.expedition={best:30,floor:0,boons:[],choices:[],cleared:Array(7).fill(1)};
  s.pacts={signed:[14,15],active:null,changed:0,earned:6,spent:0,realmDay:0,friendDay:0};
  return s;
}

test('剩余令牌为零时可以在普通冷却内切入至尊并来回切换，不能同时出战',()=>{
  let s=mixedPacts();
  const at=s.pet.lastSeen;
  s=choose(s,14,at,{summon:14});
  s.pacts.spent=s.pacts.earned;
  const before=structuredClone(s.pacts);
  for(const id of [12,13,12,13]){
    s=choose(s,id,at+100,{summon:id});
    s=unseal(seal(s,storage),storage);
    assert.equal(s.pacts.spent,before.spent);
    assert.equal(s.pacts.regularAt,at);
    assert.deepEqual(s.pacts.seals,before.seals);
    assert.equal(r.usable(s,id),true);
    assert.equal(r.usable(s,id===12?13:12),false);
  }
  assert.throws(()=>choose(s,15,at+1799999,{summon:15}),/冷却/);
  assert.throws(()=>choose(s,15,at+1800000,{summon:15}),/不足/);
});

test('至尊切入不延长普通冷却，普通目标仍在原时间到点扣一令',()=>{
  let s=mixedPacts();
  const at=s.pet.lastSeen;
  s=choose(s,14,at,{summon:14});
  s=choose(s,12,at+1799900,{summon:12});
  s=choose(s,0,at+1799998);
  assert.throws(()=>choose(s,15,at+1799999,{summon:15}),/冷却/);
  s=choose(s,15,at+1800000,{summon:15});
  assert.equal(s.pacts.spent,1);
  assert.equal(s.pacts.regularAt,undefined);
  assert.throws(()=>choose(s,14,at+1800001,{summon:14}),/冷却/);
});

test('已激活至尊的旧档无需重新兑换，页面伪造至尊名单不能免单',()=>{
  let s=mixedPacts();
  const at=s.pet.lastSeen;
  Object.assign(s.pet,{templateId:12,element:'dark'});
  Object.assign(s.pacts,{active:12,changed:at,spent:1});
  s=unseal(seal(s,storage),storage);
  s=choose(s,13,at+1,{summon:13});
  assert.equal(s.pacts.spent,1);
  s=choose(s,14,at+2,{summon:14});
  assert.equal(s.pacts.spent,2);
  const forged=structuredClone(s);
  forged.pacts.seals.direct.push(15);
  Object.assign(forged.pet,{templateId:15,element:'light'});
  assert.throws(()=>r.advance(s,forged,{summon:15},false,null,at+3),/冷却/);
  assert.throws(()=>r.validateSave({...s,pacts:{...s.pacts,regularAt:at+100}}));
});

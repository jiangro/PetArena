/** 使用虚拟时间和内存快照验证自然消耗与离线经验，不访问玩家文件或系统时钟。 */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const rules=require('../electron/authority.cjs');
const hour=3600000;

/** 与渲染端一样提交操作时间，主进程负责从旧档重算经验和饱食度。 */
function saveAt(old,at,action=null,changes={}){
  const input={...old,pet:{...old.pet,...changes,lastSeen:at}};
  const next=rules.advance(old,input,action,action==='boot',null,at);
  rules.validateSave(next);
  return next;
}

test('旧档每分钟保存仍每小时扣 8 点，跨启动保留不足一点的时间',()=>{
  let s=rules.createDefaultSave();
  const t=s.pet.lastSeen;
  s.pet.satiety=85;
  for(let i=1;i<=60;i++)s=saveAt(s,t+i*60000);
  assert.equal(s.pet.satiety,77);
  assert.equal(s.pet.satietyAt,t+hour);
  s=saveAt(s,t+hour+449999,'boot');
  assert.equal(s.pet.satiety,77);
  s=saveAt(s,t+hour+450000,null,{satiety:99,satietyAt:t+hour+450000});
  assert.equal(s.pet.satiety,76);
  s.pet.satietyAt=s.pet.lastSeen+1;
  assert.throws(()=>rules.validateSave(s));
});

test('离线经验重启保留，领取后不重复发放，累计不超过 160',()=>{
  let s=rules.createDefaultSave();
  const t=s.pet.lastSeen;
  s=saveAt(s,t+hour,'boot');
  assert.equal(s.pet.offlineExp,20);
  s=saveAt(s,t+hour+1,'boot');
  assert.equal(s.pet.offlineExp,20);
  s=saveAt(s,t+hour+2,'claim',{exp:20});
  assert.equal(s.pet.offlineExp,0);
  assert.throws(()=>saveAt(s,t+hour+3,'claim'));
  s=saveAt(s,t+6*hour,'boot');
  assert.equal(s.pet.offlineExp,100);
  s=saveAt(s,t+11*hour,'boot');
  assert.equal(s.pet.offlineExp,160);
  assert.equal(s.pet.satiety,0);
});

test('恰好降到 79 点允许喂食，降到 9 点禁止开启挂机',()=>{
  const s=rules.createDefaultSave();
  const at=s.pet.lastSeen+hour/8;
  s.pet.satiety=80;
  assert.throws(()=>saveAt(s,at-1,{food:'apple'},{exp:20}));
  assert.equal(saveAt(s,at,{food:'apple'},{exp:20}).pet.satiety,94);
  s.pet.satiety=10;
  assert.throws(()=>saveAt(s,at,'start'));
});

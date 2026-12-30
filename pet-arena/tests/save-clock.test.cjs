/** 使用内存存档和可控时钟模拟 Windows 两个进程之间的时间差，不访问玩家数据。 */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const rules=require('../electron/authority.cjs');
const {withSaveClock}=require('../electron/save-clock.cjs');

test('启动快照领先主进程时等待到点，按原时间只结算一次挂机经验',async t=>{
  const s=rules.createDefaultSave();
  const start=s.pet.lastSeen;
  s.idle={active:true,at:start,since:start,earned:0};
  let now=start;
  t.mock.method(Date,'now',()=>now);
  // 模拟计时器提前醒来一次，第二次跨过下一点经验的边界。
  const delays=[];
  t.mock.method(global,'setTimeout',(callback,ms)=>{
    delays.push(ms);
    now+=delays.length===1?ms-1:ms+5;
    callback();
  });
  for(const lead of [1,2,6,10,16,32]){
    let calls=0;
    const input=structuredClone(s);
    input.pet.lastSeen=start+9999;
    input.pet.exp=1;
    now=input.pet.lastSeen-lead;
    assert.throws(()=>rules.advance(s,input,'boot',true,null));
    const commit=withSaveClock((_,data,action)=>{
      calls++;
      return rules.advance(s,data,action,true,null);
    });
    delays.length=0;
    const next=await commit(null,input,'boot');
    assert.deepEqual(delays,[lead,1]);
    assert.equal(calls,1);
    assert.equal(next.pet.lastSeen,input.pet.lastSeen);
    assert.equal(next.idle.earned,1);
    assert.equal(next.pet.exp,1);
  }
});

test('时钟停滞、超界、倒退及伪造等级仍被拒绝，失败不会重复写档',async t=>{
  const s=rules.createDefaultSave();
  const now=s.pet.lastSeen;
  t.mock.method(Date,'now',()=>now);
  let waits=0;
  t.mock.method(global,'setTimeout',callback=>{waits++;callback();});
  const commit=withSaveClock((_,data,a)=>rules.advance(s,data,a,false,null));
  for(const delta of [-1,33,5001]){
    const changed=structuredClone(s);
    changed.pet.lastSeen=now+delta;
    await assert.rejects(commit(null,changed,null),/规则不符/);
  }
  assert.equal(waits,0);
  const fast=structuredClone(s);
  fast.pet.lastSeen++;
  await assert.rejects(commit(null,fast,null),/规则不符/);
  assert.equal(waits,3);
  const fake=structuredClone(s);
  fake.pet.level++;
  await assert.rejects(commit(null,fake,null),/规则不符/);
  assert.equal((await commit(null,s,'touch')).pet.intimacy,1);
  let calls=0;
  const fail=withSaveClock(()=>{calls++;throw Error('磁盘异常');});
  await assert.rejects(fail(null,s,null),/磁盘异常/);
  assert.equal(calls,1);
});

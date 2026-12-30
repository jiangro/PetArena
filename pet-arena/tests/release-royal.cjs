/** 用两个正式发行包复测老档升级。所有读写都指向内存，模拟 Windows 密钥封装。 */
const assert=require('node:assert/strict');
const {start,archive}=require('./release-feeding.cjs');
const rules=require('../electron/authority.cjs');
const {seal}=require('../electron/save.cjs');

/** 旧档已有至尊签约，两只神兽共用一个激活位，模拟此前已用完召唤令。 */
async function check(){
  const before=archive('2.9.1'),after=archive(require('../package.json').version);
  const sample=await start(before);
  await sample.commit(sample.read(),'boot');
  const files=new Map(sample.files);
  const save=rules.grantGift(sample.read(),'a'.repeat(32),[...Array(18).fill(0),2],true,sample.at).save;
  Object.assign(save.pet,{templateId:12,element:'dark'});
  Object.assign(save.pacts,{signed:[12,13],active:12,earned:6,spent:6,changed:sample.at});
  save.pacts.seals.direct=[12,13];
  files.set([...files.keys()][0],seal(save,{encryptString:key=>Buffer.from(key)}));

  /** 两个版本使用相同的、只带模板编号的召唤操作，不能靠伪造余额切换。 */
  async function switchTo(app,id){
    const data=app.read();
    Object.assign(data.pet,{templateId:id,element:id===12?'dark':'light',lastSeen:app.at+1});
    return app.commit(data,{summon:id});
  }
  const old=await start(before,files,sample.at);
  const data=old.read();
  data.pet.lastSeen=old.at;
  await old.commit(data,'boot');
  await assert.rejects(switchTo(old,13),/冷却/);
  const next=await start(after,files,old.at);
  const boot=next.read();
  boot.pet.lastSeen=next.at;
  await next.commit(boot,'boot');
  next.fail=true;
  await assert.rejects(switchTo(next,13),/EBUSY/);
  assert.equal(next.read().pacts.active,12);
  await switchTo(next,13);
  const reopened=await start(after,files,next.at);
  const again=reopened.read();
  assert.equal(again.pet.templateId,13);
  again.pet.lastSeen=reopened.at;
  await reopened.commit(again,'boot');
  await switchTo(reopened,12);
  assert.equal(reopened.read().pacts.spent,6);
  assert.deepEqual(reopened.read().pacts.seals,save.pacts.seals);
  console.log('正式包升级验证通过：旧版冷却拦截，新版在零余额下可重试、重启并无消耗往返切换');
}
check().catch(error=>{console.error(error);process.exitCode=1;});

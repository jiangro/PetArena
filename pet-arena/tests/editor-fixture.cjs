/** 在隔离目录验证 Node 与 .NET 的调级签名互通，测试替身不依赖真实 Windows 存档密钥。 */
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const folder = path.join(__dirname, '../.tmp/level-editor');
// 每轮生成一次性身份，模拟旧 XML 授权文件。测试期间不访问正式私钥。
const testPublic = path.join(folder, 'owner-test.json');
if (process.argv[2] === 'make') {
  const { privateKey, publicKey } = require('node:crypto').generateKeyPairSync('rsa', { modulusLength: 3072 });
  fs.writeFileSync(testPublic, JSON.stringify(publicKey.export({ format: 'jwk' })));
  const jwk = privateKey.export({ format: 'jwk' });
  const fields = { Modulus: 'n', Exponent: 'e', P: 'p', Q: 'q', DP: 'dp', DQ: 'dq', InverseQ: 'qi', D: 'd' };
  const xml = Object.entries(fields).map(([tag, key]) =>
    `<${tag}>${Buffer.from(jwk[key], 'base64url').toString('base64')}</${tag}>`).join('');
  fs.writeFileSync(path.join(folder, 'disposable.key'), `<RSAKeyValue>${xml}</RSAKeyValue>`);
}
// 只替换当前测试进程的公钥，始终调用游戏原有的封装和验签代码。
const ownerPath = require.resolve('../electron/owner-public.json');
require(ownerPath);
require.cache[ownerPath].exports = JSON.parse(fs.readFileSync(testPublic, 'utf8'));
const { seal, unseal } = require('../electron/save.cjs');
const { createDefaultSave } = require('../electron/authority.cjs');
const storage = { encryptString: text => Buffer.from(text), decryptString: bytes => bytes.toString() };
const sample = createDefaultSave();
Object.assign(sample.pet, { level: 30, name: '团子', branch: 'armor', exp: 4111 });
sample.idle.active = true;
// 模拟调低等级后保留已精通的机铠，调回满级应自动恢复显示。
sample.workshop={wins:4,beasts:{6:{active:true,mastered:true}}};
const fixture = path.join(folder, 'sample.pa3');
if (process.argv[2] === 'make') {
  fs.writeFileSync(fixture, seal(sample, storage));
} else {
  const original = unseal(fs.readFileSync(fixture, 'utf8'), storage);
  const signed = fs.readFileSync(path.join(folder, 'signed.pa3'), 'utf8');
  const modified = unseal(signed, storage);
  assert.equal(modified.pet.level, 50);
  const rules=require('../electron/authority.cjs');
  assert.equal(rules.profileOf(original).skins[0],'0');
  assert.equal(rules.profileOf(modified).skins[0],'4');
  modified.pet.level = original.pet.level;
  assert.deepEqual(modified, original);
  assert.throws(() => unseal(signed.replace('\n50\n', '\n49\n'), storage));
  const command = signed.split('\n').slice(5);
  assert.throws(() => unseal([seal(sample, storage), ...command].join('\n'), storage));
  console.log('PASS 正式游戏验签、篡改拒绝、跨档重放拒绝');
  // 使用 C# 离屏界面签发的测试码验证大小端、奖励顺序、原子保存及同档防重。
  const {useGift}=require('../electron/gift.cjs');
  const code=fs.readFileSync(path.join(folder,'gift-test.txt'),'utf8');
  let snapshot=original;
  const store={read:()=>snapshot,write:next=>{snapshot=unseal(seal(next,storage),storage);}};
  assert.deepEqual(useGift(store,code,false,Date.now()).rewards,[500,1,2,3,4,5,6,7,8,9,10,11,12,13,14]);
  assert.equal(snapshot,original);
  useGift(store,code,true,Date.now());
  assert.equal(snapshot.inventory.apple,original.inventory.apple+3);
  assert.equal(snapshot.inventory.honey,original.inventory.honey+14);
  assert.equal(snapshot.pet.level,31);
  assert.equal(snapshot.pet.exp,111);
  assert.throws(()=>useGift(store,code,true,Date.now()),/GIFT_USED/);
  // 用真实修改器界面签发的混合码和纯材料码，验证未登顶也可领取且不伪造塔纪录。
  const mixed=fs.readFileSync(path.join(folder,'gift-scales.txt'),'utf8');
  const scales=fs.readFileSync(path.join(folder,'gift-only-scale.txt'),'utf8');
  assert.deepEqual(useGift(store,mixed,false,Date.now()).rewards,[500,1,2,3,4,5,6,7,8,9,10,11,12,13,14,6]);
  useGift(store,mixed,true,Date.now());
  assert.equal(snapshot.bag.gifts.scales,6);
  const before=snapshot.pet.exp;
  useGift(store,scales,true,Date.now());
  assert.equal(snapshot.bag.gifts.scales,7);
  assert.equal(snapshot.pet.exp,before);
  assert.deepEqual(snapshot.expedition,original.expedition);
  assert.throws(()=>useGift(store,mixed,true,Date.now()),/GIFT_USED/);
  // 验证修改器签发的召唤令不能代替签约和试炼。
  const pact=fs.readFileSync(path.join(folder,'gift-pact.txt'),'utf8');
  assert.equal(useGift(store,pact,false,Date.now()).rewards[16],12);
  useGift(store,pact,true,Date.now());
  assert.equal(snapshot.pacts.earned,12);
  assert.deepEqual(snapshot.pacts.signed,[]);
  assert.throws(()=>useGift(store,pact,true,Date.now()),/GIFT_USED/);
  // 与修改器跨语言验签，检查两种符的顺序、去重及旧版数量。
  const seals=fs.readFileSync(path.join(folder,'gift-seals.txt'),'utf8');
  const royal=fs.readFileSync(path.join(folder,'gift-only-royal.txt'),'utf8');
  assert.deepEqual(useGift(store,seals,false,Date.now()).rewards.slice(15),[6,12,2,3]);
  useGift(store,seals,true,Date.now());
  assert.throws(()=>useGift(store,seals,true,Date.now()),/GIFT_USED/);
  assert.deepEqual(useGift(store,royal,true,Date.now()).rewards,[...Array(18).fill(0),1]);
  assert.deepEqual(snapshot.pacts.seals,{trial:2,royal:4,opened:[],direct:[]});
  assert.deepEqual(snapshot.pacts.signed,[]);
  // 实际 C# 签发 → 游戏验签并回读，不能凭礼包增加机关城胜场或精通。
  const parts=fs.readFileSync(path.join(folder,'gift-parts.txt'),'utf8');
  const preview=useGift(store,parts,false,Date.now());
  assert.deepEqual(preview.rewards.slice(15),[6,12,2,3,1,2,3]);
  assert.equal(snapshot.bag.gifts.parts,undefined);
  useGift(store,parts,true,Date.now());
  assert.deepEqual(snapshot.bag.gifts.parts,[1,2,3]);
  assert.equal(snapshot.pacts.seals.trial,4);
  assert.equal(snapshot.pacts.seals.royal,7);
  assert.throws(()=>useGift(store,parts,true,Date.now()),/GIFT_USED/);
  for(let i=19;i<=21;i++){
    const code=fs.readFileSync(path.join(folder,'gift-only-part'+i+'.txt'),'utf8');
    const result=useGift(store,code,true,Date.now());
    assert.deepEqual(result.rewards,Array.from({length:22},(_,j)=>j===i?65535:0));
  }
  assert.deepEqual(snapshot.bag.gifts.parts,[65536,65537,65538]);
  assert.deepEqual(snapshot.workshop,original.workshop);
  console.log('PASS PA5 三种零件单发、混发、预览、加密回读、重复领取与工坊进度隔离');
  console.log('PASS 召唤符礼包与单独至尊符签发、预览、去重和入账');
  console.log('PASS 纯逆鳞码与十六项混合码均可入账，挑战塔进度未变');
  console.log('PASS 修改器签发多奖励、游戏验签升级、重读后拒绝重复领取');
}

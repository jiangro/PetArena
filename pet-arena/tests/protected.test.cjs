/** 在一次性目录用密钥封装替身模拟不同 Windows 账户，绝不读写玩家目录。 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const { openSave, seal, unseal } = require('../electron/save.cjs');
const rules = require('../electron/authority.cjs');

// 加密快照只保留显式批准的技能顺序，旧模板的选择不因换宠而丢失。
test('配招按模板回读，拒绝跨系、越级、重复和夹带调级', () => {
  const user = storage();
  const s = rules.createDefaultSave();
  const input = structuredClone(s);
  input.pet.loadouts = {0:['finalFlame']};
  assert.equal(rules.advance(s,input,null,false,null).pet.loadouts,undefined);
  for (const equip of [[],['spark','spark'],['finalFlame'],['water'],['invalid']])
    assert.throws(()=>rules.advance(s,s,{equip},false,null));
  const first = rules.advance(s,s,{equip:['spark']},false,null);
  const target = structuredClone(first);
  Object.assign(target.pet,{templateId:9,element:'bolt'});
  const second = rules.advance(first,target,null,false,null);
  const ready = rules.advance(second,second,{equip:['boltLv1']},false,null);
  const restored = unseal(seal(ready,user),user);
  assert.deepEqual(restored.pet.loadouts,{0:['spark'],9:['boltLv1']});
  assert.equal(rules.battlePet(restored.pet,'test').skills[0].id,'boltLv1');
  target.pet.level = 50;
  assert.throws(()=>rules.advance(second,target,{equip:['boltLv45']},false,null));
});

// 旧版不会引入新字段，这里用纯内存快照覆盖升级和拒绝回拨。
test('启动按模板映射属性，拒绝时钟回拨、非法库存和伪造掉落', () => {
  const s = rules.createDefaultSave();
  s.pet.templateId=10;
  const input = structuredClone(s);
  input.pet.element='ice';
  const current = rules.advance(s,input,'boot',true,null);
  assert.equal(current.pet.element,'ice');
  input.pet.lastSeen--;
  assert.throws(()=>rules.advance(s,input,'boot',true,null));
  input.pet.lastSeen++;
  const bad = structuredClone(current);
  bad.inventory.apple=-1;
  assert.throws(()=>seal(bad,storage()));
  const reward={win:true,drops:['apple','nut']};
  input.pet.exp=90;
  assert.throws(()=>rules.advance(current,input,{win:true,drops:['candy','candy']},false,reward));
  assert.throws(()=>rules.advance(current,input,{...reward,food:'apple'},false,reward));
  assert.throws(()=>rules.advance(current,input,reward,false,null));
  const valid=rules.advance(current,input,reward,false,reward);
  assert.equal(valid.inventory.nut,4);
  assert.equal(valid.pet.exp,90);
});

/** 两个模拟用户只持有各自的密钥索引，不能解开对方的存档密钥。 */
function storage() {
  const keys = new Map();
  return {
    isEncryptionAvailable: () => true,
    encryptString(key) {
      const id = crypto.randomBytes(32);
      keys.set(id.toString('hex'), key);
      return id;
    },
    decryptString(id) { return keys.get(id.toString('hex')); }
  };
}

// 只在项目内一次性目录注入写盘错误，确认失败后旧档仍可解密，并可手动再次提交。
test('写入、刷盘和替换失败均保留原文件并清理自己的临时文件', t => {
  fs.mkdirSync(path.resolve(__dirname,'../.tmp'),{recursive:true});
  const root=fs.mkdtempSync(path.resolve(__dirname,'../.tmp/food-'));
  const user=storage();
  const store=openSave(root,user,rules.createDefaultSave);
  const old=store.read();
  store.write(old);
  const data=structuredClone(old);
  data.pet.exp=20;
  const next=rules.advance(old,data,{food:'apple'},false,null);
  for(const stage of ['writeFileSync','fsyncSync','renameSync']){
    const fault=t.mock.method(fs,stage,()=>{throw Error('写盘故障');},{times:1});
    assert.throws(()=>store.write(next),/写盘故障/);
    fault.mock.restore();
    assert.deepEqual(fs.readdirSync(root),['save.pa3']);
    assert.deepEqual(store.read(),old);
    assert.deepEqual(openSave(root,user,rules.createDefaultSave).read(),old);
  }
  store.write(next);
  assert.deepEqual(openSave(root,user,rules.createDefaultSave).read(),next);
});

test('旧档不导入，跨账户、明文、破损、摘要重算和运行中换档均拒绝', () => {
  fs.mkdirSync(path.resolve(__dirname, '../.tmp'), { recursive: true });
  const root = fs.mkdtempSync(path.resolve(__dirname, '../.tmp/protected-'));
  const legacy = path.join(root, 'save.json'), current = path.join(root, 'save.pa3');
  const user = storage();
  fs.writeFileSync(legacy, '{"pet":{"level":50}}');
  const store = openSave(root, user, rules.createDefaultSave);
  assert.equal(store.read().pet.level, 1);
  store.write(store.read());
  const text = fs.readFileSync(current, 'utf8');
  assert.doesNotMatch(text, /炽核|level|exp":/);
  assert.deepEqual(unseal(text, user), store.read());
  assert.notEqual(seal(store.read(), user), text);
  assert.throws(() => unseal(text, storage()));
  const fields = text.split('\n');
  const bytes = Buffer.from(fields[3], 'base64');
  bytes[14] ^= 1;
  fields[3] = bytes.toString('base64');
  fields[4] = crypto.createHash('sha256').update(fields.slice(0,4).join('\n')).digest('base64');
  assert.throws(() => unseal(fields.join('\n'), user));
  for (const bad of ['', text.slice(1), fs.readFileSync(legacy, 'utf8')]) {
    fs.writeFileSync(current, bad);
    assert.throws(() => openSave(root, user, rules.createDefaultSave));
    assert.throws(() => store.write(store.read()));
    assert.equal(fs.readFileSync(current, 'utf8'), bad);
  }
  assert.equal(fs.readFileSync(legacy, 'utf8'), '{"pet":{"level":50}}');
});

test('主进程拒绝伪造等级、经验和奖励，正常喂食及挂机可跨级', () => {
  const save = rules.createDefaultSave();
  const now = save.pet.lastSeen;
  const edited = structuredClone(save);
  edited.pet.level = 50;
  assert.throws(() => rules.advance(save, edited, null, false, null));
  edited.pet.level = 1;
  edited.pet.exp = 90;
  assert.throws(() => rules.advance(save, edited, { win: true, drops: ['milk','nut'] }, false, null));
  assert.throws(() => rules.advance(save, edited, 'boot', false, null));
  edited.pet.exp = 20;
  edited.pet.tendency.hp = 888;
  edited.inventory.apple = 5000;
  const fed = rules.advance(save, edited, { food: 'apple' }, false, null);
  assert.equal(fed.pet.tendency.hp, 1);
  assert.equal(fed.inventory.apple, 2);
  const start = rules.advance(fed, fed, 'start', false, null);
  const next = structuredClone(start);
  Object.assign(next.pet, { lastSeen: now + 400000, level: 2, exp: 0 });
  assert.throws(() => rules.advance(start, next, 'idle', false, null, now));
  const grown = rules.advance(start, next, 'idle', false, null, now + 400000);
  assert.equal(grown.pet.level, 2);
  assert.equal(grown.idle.earned, 80);
});

test('逐级验证合法战斗数据，拒绝更改等级、攻击力或技能威力', () => {
  for (const level of Array.from({ length: 50 }, (_, n) => n + 1)) {
    const save = rules.createDefaultSave();
    Object.assign(save.pet, { level, branch: level >= 10 ? 'armor' : null });
    const profile = { id: 'p1', ...rules.profileOf(save) };
    const pet = rules.battlePet(save.pet, 'p1');
    assert.ok(rules.validOpponent(pet, profile));
    assert.ok(!rules.validOpponent({ ...pet, level: 51 }, profile));
    assert.ok(!rules.validOpponent({ ...pet, atk: 99999 }, profile));
    pet.skills[0].power++;
    assert.ok(!rules.validOpponent(pet, profile));
  }
});

// 使用独立临时密钥，验证随意替换授权文件无法签发被正式版认可的等级指令。
test('非授权密钥签发的调级请求被拒绝', () => {
  const user = storage();
  const text = seal(rules.createDefaultSave(), user);
  const hash = text.split('\n')[4];
  const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const sig = crypto.sign('sha256', Buffer.from('PetArena.Level.v1\n' + hash + '\n50'), privateKey);
  assert.throws(() => unseal(text + '\n50\n' + sig.toString('base64'), user), /签名无效/);
});

test('旧版加密进度换装后可重开，越界编号和附带调级均被拒绝', () => {
  const user = storage();
  const save = rules.createDefaultSave();
  Object.assign(save.pet, { templateId: 7, level: 10, exp: 28, branch: 'armor', element: 'water' });
  let current = unseal(seal(save, user), user);
  for (const templateId of [9, 10, 11, 7]) {
    const next = structuredClone(current);
    next.pet.templateId = templateId;
    // 模板改变战斗系别，既有成长字段应保持不变。
    next.pet.element = ({9:'bolt',10:'ice',11:'wind',7:'fire'})[templateId];
    const approved = rules.advance(current, next, null, false, null);
    current = unseal(seal(approved, user), user);
    assert.deepEqual(current.pet, { ...save.pet, templateId, element:next.pet.element });
    next.pet.level++;
    assert.throws(() => rules.advance(current, next, null, false, null));
  }
  for (const templateId of [-1, 17, 9.5]) {
    const next = structuredClone(current);
    next.pet.templateId = templateId;
    assert.throws(() => rules.advance(current, next, null, false, null));
  }
});

test('第二批异兽两条分支逐级校验形态、出战数据及联机广播', () => {
  for (const templateId of [9, 10, 11]) {
    for (const branch of ['flame', 'armor']) {
      for (let level = 1; level <= 50; level++) {
        const save = rules.createDefaultSave();
        Object.assign(save.pet, { templateId, level, branch: level >= 10 ? branch : null });
        const profile = { id: 'p2', ...rules.profileOf(save) };
        const pet = rules.battlePet(save.pet, profile.id);
        assert.equal(pet.templateId, templateId);
        assert.ok(rules.validOpponent(pet, profile));
        assert.equal(rules.validOpponent({ ...pet, templateId: 17 }, { ...profile, templateId: 17 }), false);
        if (level === 10) assert.equal(pet.form, branch === 'armor' ? 'lv10d' : 'lv10f');
      }
    }
  }
});

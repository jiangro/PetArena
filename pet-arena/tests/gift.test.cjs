/** 使用独立测试身份，不读取正式授权文件。每个测试在内存中创建自己的加密快照。 */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const rules=require('../electron/authority.cjs');
const {publicKey,privateKey}=crypto.generateKeyPairSync('rsa',{modulusLength:3072});
const publicPath=require.resolve('../electron/owner-public.json');
require(publicPath);
require.cache[publicPath].exports=publicKey.export({format:'jwk'});
const {useGift}=require('../electron/gift.cjs');
const {seal,unseal}=require('../electron/save.cjs');
const storage={encryptString:s=>Buffer.from(s),decryptString:b=>b.toString()};

/** 仅签发当前测试进程承认的固定槽位样本。 */
function sample(values,key=privateKey){
  // 五个版本共用 16 字节标识和 4 字节经验，后续槽位均占两字节。
  // 原 PA1 用例允许省略末尾的零数量，序列化时仍补足十五项。
  if(values.length<15)values=values.concat(Array(15-values.length).fill(0));
  const prefix={15:'PA1.',16:'PA2.',17:'PA3.',19:'PA4.',22:'PA5.'}[values.length];
  const data=Buffer.alloc(20+2*(values.length-1));
  crypto.randomFillSync(data,0,16);
  data.writeUInt32LE(values[0],16);
  values.slice(1).forEach((v,i)=>data.writeUInt16LE(v,20+i*2));
  const body=prefix+data.toString('base64url');
  return body+'.'+crypto.sign('sha256',Buffer.from(body),key).toString('base64url');
}

/** 模拟从相同存档启动后逐次读取，确认每次提交都能通过正式校验。 */
function memory(initial=rules.createDefaultSave()){
  let save=initial;
  return {read:()=>save,write:next=>{save=unseal(seal(next,storage),storage);}};
}

// 只有实际拥有的三类零件都足够时才允许装配，礼包不伪造机关城胜利。
test('PA5 零件和关卡掉落合并装配，切换形态、旧码和重读后不重复消费',()=>{
  const s=rules.createDefaultSave();
  Object.assign(s.pet,{templateId:6,element:'water',level:50});
  s.workshop={wins:1,beasts:{}};
  const store=memory(s),now=Date.now();
  const apply=action=>store.write(rules.advance(store.read(),store.read(),action,false,null));
  const core=sample([...Array(20).fill(0),2,0]);
  const plate=sample([100,...Array(20).fill(0),1]);
  const build={mecha:'build',target:6};
  assert.equal(useGift(store,plate,false,now).exp,0);
  assert.equal(store.read().bag,undefined);
  useGift(store,core,true,now);
  assert.throws(()=>apply(build));
  assert.throws(()=>useGift({...store,write:()=>{throw Error('ENOSPC');}},plate,true,now),/ENOSPC/);
  assert.deepEqual(store.read().bag.gifts.parts,[0,2,0]);
  assert.throws(()=>apply(build));
  useGift(store,plate,true,now);
  apply(build);
  apply({mecha:'original',target:6});
  apply({mecha:'wear',target:6});
  assert.deepEqual(store.read().workshop,{wins:1,beasts:{6:{active:true,mastered:false}}});
  assert.throws(()=>apply(build));
  const next=store.read();
  useGift(store,sample([0,1]),true,next.pet.lastSeen);
  apply({bag:'chest'});
  assert.deepEqual(store.read().bag.gifts.parts,[0,2,1]);
  assert.throws(()=>useGift(store,plate,true,Date.now()),/GIFT_USED/);
  assert.equal(new rules.Expedition(store.read,store.write,rules.battlePet,()=>true)
    .play({type:'forge'}).match.sides[1].pet.name,'熔炉守卫');
});

// 新版礼包仍受满级、契约和库存校验约束，客户端不能提交伪造的零件收入。
test('PA5 拒绝空零件、篡改、越权装配及无效累计值',()=>{
  const s=rules.createDefaultSave();
  Object.assign(s.pet,{templateId:6,element:'water',level:49});
  const store=memory(s),now=Date.now();
  const code=sample([...Array(19).fill(0),1,1,1]);
  for(const bad of [sample([1,...Array(21).fill(0)]),code.replace('PA5','PA4'),code.slice(0,-2)]){
    assert.throws(()=>useGift(store,bad,true,now),/GIFT_INVALID/);
  }
  useGift(store,code,true,now);
  const v=store.read();
  assert.equal(v.workshop,undefined);
  assert.deepEqual(v.pacts.signed,[]);
  assert.throws(()=>rules.advance(v,v,{mecha:'build',target:6},false,null));
  const locked=structuredClone(v);
  Object.assign(locked.pet,{level:50,templateId:12,element:'dark'});
  assert.throws(()=>rules.advance(locked,locked,{mecha:'build',target:12},false,null));
  for(const parts of [[1,2],[1,2,3,4],[1,-1,3],[1,0.5,2],[1,2,65536],null,'123']){
    const fake=structuredClone(v);
    fake.bag.gifts.parts=parts;
    assert.throws(()=>rules.validateSave(fake));
    assert.deepEqual(rules.advance(v,fake,null,false,null).bag.gifts.parts,[1,1,1]);
  }
});

test('未登顶领取逆鳞只增加材料，单宠消耗、重启与旧礼包增量互不影响',()=>{
  const s=rules.createDefaultSave();
  Object.assign(s.pet,{templateId:6,element:'water',level:50});
  const store=memory(s);
  const code=sample([...Array(15).fill(0),1]);
  const apply=action=>store.write(rules.advance(store.read(),store.read(),action,false,null));
  assert.equal(useGift(store,code,false,Date.now()).rewards[15],1);
  assert.equal(store.read().bag,undefined);
  useGift(store,code,true,Date.now());
  assert.equal(store.read().expedition,undefined);
  assert.equal(rules.profileOf(store.read()).colors,'000000');
  apply({chroma:'devour',target:6});
  assert.equal(store.read().chroma.earned,0);
  assert.equal(rules.profileOf(store.read()).colors,'100000');
  useGift(store,sample([0,1]),true,Date.now());
  assert.equal(store.read().bag.gifts.scales,1);
  const next=structuredClone(store.read());
  Object.assign(next.pet,{templateId:7,element:'fire'});
  store.write(rules.advance(store.read(),next,null,false,null));
  assert.throws(()=>apply({chroma:'devour',target:7}));
  assert.throws(()=>useGift(store,code,true,Date.now()),/GIFT_USED/);
  assert.throws(()=>apply({bag:'summit'}));
});

test('逆鳞礼包不影响百层补发，拒绝篡改、错误版本、越界库存和普通写档伪造',()=>{
  const s=rules.createDefaultSave();
  s.expedition={best:100,floor:0,boons:[],choices:[],cleared:Array(7).fill(0)};
  const store=memory(s);
  const code=sample([...Array(15).fill(0),65535]);
  const parts=code.split('.');
  const bytes=Buffer.from(parts[1],'base64url');
  bytes.writeUInt16LE(1,48);
  for(const bad of [code.replace('PA2','PA1'),'PA2.'+bytes.toString('base64url')+'.'+parts[2],
    sample([1,...Array(15).fill(0)])])assert.throws(()=>useGift(store,bad,true,Date.now()),/GIFT_INVALID/);
  const broken={read:store.read,write:()=>{throw Error('EBUSY');}};
  assert.throws(()=>useGift(broken,code,true,Date.now()),/EBUSY/);
  assert.equal(store.read(),s);
  useGift(store,code,true,Date.now());
  const now=store.read();
  const fake=structuredClone(now);
  fake.bag.gifts.scales=65536;
  assert.throws(()=>rules.validateSave(fake));
  const current=rules.advance(now,fake,'boot',true,null);
  assert.equal(current.chroma.earned,1);
  assert.equal(current.bag.gifts.scales,65535);
  assert.equal(rules.advance(current,current,'boot',true,null).chroma.earned,1);
});

test('通用码支持不同档案，预览无写入，重开或重复预览均不能重领',()=>{
  const code=sample([500,1,2,3]);
  for(const store of [memory(),memory()]){
    const before=store.read();
    const preview=useGift(store,code,false,Date.now());
    assert.equal(preview.save,undefined);
    assert.equal(store.read(),before);
    const wrapped=code.slice(0,44)+'\r\n '+code.slice(44);
    const result=useGift(store,wrapped,true,Date.now());
    assert.deepEqual(result.save,store.read());
    assert.equal(store.read().pet.level,4);
    assert.equal(store.read().pet.exp,143);
    assert.equal(store.read().inventory.apple,6);
    assert.equal(before.inventory.apple,3);
    for(const claim of [false,true])assert.throws(()=>useGift(store,code,claim,Date.now()),/GIFT_USED/);
  }
});

test('拒绝改动的奖励、无效签名、错误类型和普通存档伪造的领取记录',()=>{
  const code=sample([100]);
  const store=memory();
  const before=store.read();
  const forged=structuredClone(before);
  const other=crypto.generateKeyPairSync('rsa',{modulusLength:2048});
  for(const bad of [null,{},'',code.slice(0,-1),code+'.',code.slice(0,28)+(code[28]==='B'?'C':'B')+code.slice(29),
      code.replace('PA1','PA2'),sample([0]),sample([100],other.privateKey),' '.repeat(2049)+code]){
    assert.throws(()=>useGift(store,bad,true,Date.now()),/GIFT_INVALID/);
  }
  assert.throws(()=>useGift(store,code,'true',Date.now()),/GIFT_INVALID/);
  assert.throws(()=>useGift(store,code,true,0),/系统时间/);
  forged.bag=rules.bagOf(before);
  forged.bag.gifts={ids:['a'.repeat(32)],chest:100,crystal:200};
  assert.equal(rules.advance(before,forged,null,false,null).bag.gifts,undefined);
  assert.throws(()=>rules.advance(before,forged,{gift:code},false,null));
  assert.equal(store.read(),before);
});

test('单次写入异常后原库存和经验不变，重试一次性到账，守住安全整数上限',()=>{
  const store=memory();
  const first=structuredClone(store.read());
  const code=sample([110,1,2,1]);
  const fail={read:store.read,write:()=>{throw Error('EBUSY');}};
  assert.throws(()=>useGift(fail,code,true,Date.now()),/EBUSY/);
  assert.deepEqual(store.read(),first);
  useGift(store,code,true,Date.now());
  assert.equal(store.read().pet.level,2);
  assert.equal(store.read().bag.gifts.ids.length,1);
  first.inventory.apple=Number.MAX_SAFE_INTEGER;
  assert.throws(()=>useGift(memory(first),code,true,Date.now()),/GIFT_LIMIT/);
});

test('升满只结算剩余经验、立即结束挂机，满级纯经验码不作废',()=>{
  const s=rules.createDefaultSave();
  Object.assign(s.pet,{level:49,branch:'armor',exp:16090});
  s.idle.active=true;
  const store=memory(s);
  const r=useGift(store,sample([4294967295,2]),true,Date.now());
  assert.equal(r.exp,10);
  assert.equal(r.save.pet.level,50);
  assert.equal(r.save.pet.exp,0);
  assert.equal(r.save.idle.active,false);
  assert.equal(r.save.pet.branch,'armor');
  const xp=sample([10]);
  assert.throws(()=>useGift(store,xp,true,Date.now()),/GIFT_FULL/);
  assert.equal(useGift(store,xp,false,Date.now()).exp,0);
  const mixed=useGift(store,sample([101,0,5]),true,Date.now());
  assert.equal(mixed.exp,0);
  assert.equal(mixed.save.bag.gifts.crystal,5);
  assert.equal(mixed.save.bag.gifts.ids.length,2);
});

test('礼包箱与首通箱分别计账，跨来源合并灵晶，普通保存不能清除领取记录',()=>{
  const store=memory();
  const code=sample([0,1,1]);
  useGift(store,code,true,Date.now());
  // 走正式背包操作，覆盖两种来源的开箱、跨余额扣款及存档校验。
  const use=key=>{
    const s=store.read();
    store.write(rules.advance(s,s,{bag:key},false,null));
  };
  use('chest');
  assert.deepEqual(store.read().bag.stock,{chest:1,crystal:0});
  assert.equal(store.read().bag.gifts.crystal,4);
  use('chest');use('candy');use('candy');
  assert.equal(store.read().inventory.candy,2);
  assert.equal(store.read().bag.gifts.crystal,0);
  assert.equal(store.read().bag.stock.crystal,1);
  const forged=structuredClone(store.read());
  delete forged.bag.gifts;
  store.write(rules.advance(store.read(),forged,null,false,null));
  assert.throws(()=>useGift(store,code,true,Date.now()),/GIFT_USED/);
  const damaged=structuredClone(store.read());
  damaged.bag.gifts.ids.push(damaged.bag.gifts.ids[0]);
  assert.throws(()=>rules.validateSave(damaged));
});

// 低等级、零秘境档在直接签约后仍要保留所有原始养成进度。
test('至尊符自选烛龙并永久签约，不重写塔、称号进度或激活位',()=>{
  const store=memory();
  const give=sample([...Array(18).fill(0),2]);
  assert.equal(give.length,592);
  assert.equal(useGift(store,give,false,Date.now()).rewards[18],2);
  assert.equal(store.read().pacts,undefined);
  useGift(store,give,true,Date.now());
  assert.throws(()=>useGift(store,give,true,Date.now()),/GIFT_USED/);
  const apply=action=>store.write(rules.advance(store.read(),store.read(),action,false,null));
  apply({seal:'royal',target:12});
  const one=store.read();
  assert.deepEqual(one.pacts.signed,[12]);
  assert.deepEqual(one.pacts.seals.direct,[12]);
  assert.equal(one.pacts.active,null);
  assert.equal(one.pacts.earned,3);
  assert.equal(one.pet.level,1);
  assert.equal(one.expedition,undefined);
  assert.throws(()=>apply({seal:'royal',target:12}));
  assert.throws(()=>apply({seal:'royal',target:11}));
  const input=structuredClone(one);
  Object.assign(input.pet,{templateId:12,element:'dark'});
  store.write(rules.advance(one,input,{summon:12},false,null));
  apply({seal:'royal',target:15});
  assert.equal(store.read().pacts.active,12);
  assert.equal(store.read().pet.templateId,12);
  assert.throws(()=>apply({seal:'royal',target:16}),/不足/);
  assert.throws(()=>apply({seal:'trial',target:16}),/不足/);
});

// 试炼资格必须仅对使用目标生效，撤退后仍能重试。
test('普通符可重试、拒绝重复开通、不能越过试炼或使用已满足条件的信物',()=>{
  const store=memory();
  useGift(store,sample([...Array(17).fill(0),2,0]),true,Date.now());
  const apply=action=>store.write(rules.advance(store.read(),store.read(),action,false,null));
  const game=new rules.Expedition(store.read,store.write,rules.battlePet,()=>true);
  const play=target=>game.play({type:'pact',target});
  assert.throws(()=>play(13));
  apply({seal:'trial',target:13});
  assert.throws(()=>apply({seal:'trial',target:13}));
  assert.throws(()=>play(12));
  for(let i=0;i<2;i++){
    assert.equal(play(13).match.sides[1].pet.templateId,13);
    game.play({type:'retreat'});
  }
  assert.deepEqual(store.read().pacts.signed,[]);
  assert.deepEqual(store.read().pacts.seals.opened,[13]);
  store.read().expedition.best=30;
  assert.throws(()=>apply({seal:'trial',target:14}),/免费/);
});

// 未授权数据不得借普通存档覆盖合法记录，使用后必须能重新通过加密验档。
test('伪造库存、无效名单或混合指令不能签约，PA4 拒绝空符',()=>{
  const store=memory();
  const s=store.read(),input=structuredClone(s);
  input.pacts={seals:{trial:1,royal:1,opened:[],direct:[]}};
  assert.throws(()=>rules.advance(s,input,{seal:'royal',target:12},false,null),/不足/);
  assert.throws(()=>rules.advance(s,input,{seal:'royal',target:12,summon:12},false,null));
  assert.throws(()=>useGift(store,sample([1,...Array(18).fill(0)]),true,Date.now()),/GIFT_INVALID/);
  useGift(store,sample([...Array(18).fill(0),1]),true,Date.now());
  const copy=structuredClone(store.read());
  copy.pacts.seals.direct.push(12);
  assert.throws(()=>rules.validateSave(copy));
  copy.pacts.signed=[12];copy.pacts.earned=3;
  copy.pacts.seals.direct.push(12);
  assert.throws(()=>rules.validateSave(copy));
});

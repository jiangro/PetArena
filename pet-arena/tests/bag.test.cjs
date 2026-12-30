/** 用内存密钥替身验证背包与旧版存档，不访问玩家目录。 */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const rules=require('../electron/authority.cjs');
const {seal,unseal}=require('../electron/save.cjs');
const storage={encryptString:s=>Buffer.from(s),decryptString:b=>b.toString()};

/** 构造没有背包但有通关记录的旧存档。 */
function legacy(){
  const s=rules.createDefaultSave();
  s.expedition={best:9,floor:0,boons:[],choices:[],cleared:[1,2,3,1,1,3,0]};
  s.inventory.rice=0;
  s.inventory.apple=78;
  return s;
}

/** 所有使用操作都经过正式保存校验，不能指定消耗数量。 */
function use(s,bag){
  const next=rules.advance(s,s,{bag},false,null);
  rules.validateSave(next);
  return next;
}

test('旧进度按档补箱一次，开箱和食物库存跨重启保留',()=>{
  const old=legacy();
  let s=rules.advance(old,old,'boot',true,null);
  assert.deepEqual(s.bag.stock,{chest:12,crystal:0});
  assert.deepEqual(s.inventory,old.inventory);
  s=use(s,'chest');
  s=use(s,'rice');
  assert.deepEqual(s.bag.stock,{chest:11,crystal:2});
  assert.equal(s.inventory.rice,1);
  assert.equal(s.inventory.apple,78);
  const restored=unseal(seal(s,storage),storage);
  assert.deepEqual(rules.advance(restored,restored,'boot',true,null).bag,s.bag);
  assert.equal(old.bag,undefined);
});

test('库存耗尽、伪造余额、未解锁装备、重复槽位均受主进程限制',()=>{
  const s=rules.createDefaultSave();
  const fake={...s,bag:{stock:{crystal:999},wins:100},inventory:{candy:999}};
  const opened=rules.advance(s,fake,{bag:'chest'},false,null);
  assert.equal(opened.bag.wins,0);
  assert.deepEqual(opened.bag.stock,{chest:0,crystal:3});
  const spent=use(opened,'candy');
  assert.equal(spent.inventory.candy,s.inventory.candy+1);
  for(const id of ['rice','candy','chest','jade','summit','unknown',null,[]])assert.throws(()=>use(spent,id));
  assert.throws(()=>rules.advance(s,s,{bag:'chest',food:'rice'},false,null));
  const old=legacy(), bag=rules.bagOf(old);
  for(const fields of [{worn:['jade','antler']},{worn:['eclipse']},{title:'legend'},{wins:-1},{upset:true},
    {issued:99},{stock:{chest:12,crystal:1}},{stock:{chest:-1,crystal:0}}]){
    assert.throws(()=>rules.validateSave({...old,bag:{...bag,...fields}}));
  }
});

test('同槽替换与卸下，三件生命装备合并加成仅作用于闯关快照',()=>{
  let s=legacy();
  const base=rules.battlePet(s.pet,'hero');
  for(const id of ['jade','antler','ember','scale'])s=use(s,id);
  assert.deepEqual(s.bag.worn,['antler','ember','scale']);
  const game=new rules.Expedition(()=>s,next=>{s=next;},rules.battlePet,()=>true);
  const match=game.play({type:'realm',index:0,rank:0}).match;
  assert.equal(match.sides[0].pet.hp,Math.round(base.hp*121/100));
  assert.deepEqual(rules.battlePet(s.pet,'hero'),base);
  assert.deepEqual(use(s,'scale').bag.worn,['antler','ember']);
});

test('正常好友对战从最终快照解锁称号，未结算时不可自报胜场',()=>{
  const s=rules.createDefaultSave();
  const sides=[{pet:{hp:100,level:5},hp:10},{pet:{hp:200,level:9},hp:0}];
  const marks=rules.feats({winner:0,sides},0);
  assert.deepEqual(marks,{clutch:true,upset:true});
  assert.deepEqual(rules.feats({winner:0,sides},1),{clutch:false,upset:false});
  const input=structuredClone(s);
  input.pet.exp=90;
  const action={win:true,drops:[]};
  assert.throws(()=>rules.advance(s,input,action,false,null));
  const won=rules.advance(s,input,action,false,{...action,...marks});
  assert.equal(won.bag.wins,1);
  assert.equal(use(won,'upset').bag.title,'upset');
  const wearing=use(won,'clutch');
  assert.equal(use(wearing,'clutch').bag.title,null);
  const info=rules.profileOf(wearing).honors;
  assert.equal(info.title,'绝地反击');
  assert.equal(info.collection,4);
  assert.deepEqual(rules.readHonors({...info,stock:123}),info);
  // 机铠新增第十二个称号，加上七件装备，收藏上限升为 19。
  assert.equal(rules.readHonors({...info,collection:19}).collection,19);
  for(const bad of [null,{}, {...info,title:'<img>'},{...info,tower:101},{...info,wins:-1},{...info,collection:20}])
    assert.equal(rules.readHonors(bad),undefined);
});

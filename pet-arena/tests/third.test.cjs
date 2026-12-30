/** 第三卷回归只用内存中的临时宠物和模拟加密服务，不读取真实存档。 */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const r=require('../electron/authority.cjs');
const {seal,unseal}=require('../electron/save.cjs');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const build=require('esbuild');

/** 将已确认的审核数据和发行规则逐级比对，包括未选中的另一条分支。 */
test('第三卷成长、推荐招式与九系克制逐项匹配审核稿',()=>{
  const dir=path.resolve(__dirname,'../src/core');
  const mod={exports:{}};
  const bundle=build.buildSync({stdin:{contents:"export * from './catalog';export * from './expedition';",
    resolveDir:dir,loader:'ts'},bundle:true,format:'cjs',platform:'node',write:false});
  vm.runInNewContext(bundle.outputFiles[0].text,{module:mod});
  const c=mod.exports;
  const preview=vm.runInNewContext(fs.readFileSync(path.resolve(dir,'../../../previews/shanhai-03/data.js'),'utf8')+'\ncatalog');
  for(const a of c.types)for(const b of c.types){
    assert.equal(c.multiplier(a,b),preview.strong[a].includes(b)?1.5:preview.strong[b].includes(a)?.75:1);
  }
  for(const [i,b] of preview.beasts.entries()){
    const id=i+12;
    for(const s of b.skills)for(const k of ['name','element','power','unlock','accuracy','pp','priority','target','fx']){
      assert.equal(c.byId.get(s.id)[k],s[k],s.id+' '+k);
    }
    for(const row of b.rows)for(const branch of ['armor','flame']){
      const p=r.battlePet({...r.createDefaultSave().pet,templateId:id,level:row.level,branch},'demo');
      assert.equal(p.element,b.kind);
      assert.equal(p.skills.map(x=>x.id).join(),row.equipped.join());
      for(const key of ['hp','atk','def','spd','form'])assert.equal(p[key],row[branch][key]);
    }
  }
  for(let floor=1;floor<=100;floor++){
    const foe=c.towerEnemy(floor,50);
    if(floor%10)assert.equal(foe.id,(floor*5+2)%12);
    if(floor===100)assert.equal(foe.name,'烛龙');
  }
});

/** 通过正式存档入口切宠和配招，证明同系异兽仍有独立的装备列表。 */
test('五宠加密存档往返、旧配招保留、异色隔离和联机复核',()=>{
  const storage={encryptString:s=>Buffer.from(s),decryptString:b=>b.toString()};
  let s=r.createDefaultSave();
  s.pet.level=50;
  // 全签约内存样本，时间从两个半小时前开始，逐次越过冷却。
  s.pet.lastSeen-=9000000;
  s.pet.intimacy=300;
  s.expedition={best:100,floor:0,boons:[],choices:[],cleared:Array(7).fill(3)};
  s.pacts={signed:[12,13,14,15,16],active:null,earned:15,spent:0,changed:0,friendDay:0,realmDay:0};
  s.pet.loadouts={6:['water']};
  for(const [i,element] of ['dark','light','metal','light','dark'].entries()){
    const templateId=12+i;
    const input=structuredClone(s);
    Object.assign(input.pet,{templateId,element});
    assert.throws(()=>r.advance(s,input,null,false,null));
    input.pet.lastSeen+=1800000;
    s=r.advance(s,input,{summon:templateId},false,null);
    const equip=[element+'Lv'+[1,5,10,15,20][i],'tackle'];
    s=r.advance(s,s,{equip},false,null);
    s=unseal(seal(s,storage),storage);
    assert.deepEqual(s.pet.loadouts[templateId],equip);
    assert.throws(()=>r.advance(s,s,{equip:['shock']},false,null));
    assert.throws(()=>r.advance(s,s,{chroma:'devour',target:templateId},false,null));
    const profile={id:'demo',...r.profileOf(s)},pet=r.battlePet(s.pet,'demo');
    assert.equal(profile.colors,'000000');
    assert.ok(r.validOpponent(pet,profile));
    pet.skills[0].power+=1;
    assert.ok(!r.validOpponent(pet,profile));
  }
  assert.deepEqual(Object.keys(s.pet.loadouts),['6','12','13','14','15','16']);
});

/** 在固定种子下只给测试队员装一招，便于判断天气、减益与首次触发。 */
function fighter(id,skill='focus'){
  return r.battlePet({...r.createDefaultSave().pet,templateId:id,level:50,loadouts:{[id]:[skill]}},'u'+id);
}
function match(a,b){return r.activate(r.duel(a,b,1));}

test('烛照先于无相，首发与同时换入一致，再上场不重新清空天气',()=>{
  for(const pair of [[12,16],[16,12]]){
    const [a,b]=pair.map(id=>fighter(id));
    const initial=match(a,b);
    assert.equal(initial.field.weather,undefined);
    const m=r.activate(r.duel(a,b,1),[[fighter(0),a,fighter(1)],[fighter(4),b,fighter(2)]]);
    r.round(m,[5,5]);
    assert.equal(m.field.remaining,0);
    r.round(m,[4,4]);
    m.field.weather='light';m.field.remaining=3;
    r.round(m,[5,5]);
    assert.equal(m.field.weather,'light');
  }
});
test('白泽只抵消首次减益，保留命中伤害，普通对战不启用被动',()=>{
  const a=fighter(12,'darkLv10'),b=fighter(13);
  const m=match(a,b);
  assert.equal(m.field.weather,'dark');
  r.round(m,[0,0]);
  assert.ok(m.sides[1].hp<b.hp);
  assert.equal(m.sides[1].effects.broken,undefined);
  r.round(m,[0,0]);
  assert.ok(m.sides[1].effects.broken);
  const classic=r.duel(a,b,1);
  r.round(classic,[0,0]);
  assert.ok(classic.sides[1].effects.broken);
});
test('吞川只在半血及以下穿盾后触发一次，踏瑞持续两次速度比较',()=>{
  const m=match(fighter(14,'tackle'),fighter(15,'focus'));
  const [a,b]=m.sides;
  a.hp=90;b.barrier=500;b.effects.shield=1;
  r.round(m,[0,0]);
  assert.equal(a.hp,90);
  assert.equal(b.effects.haste,2);
  r.round(m,[0,0]);
  const hp=90+Math.round(a.pet.hp*.12);
  assert.equal(a.hp,hp);
  r.round(m,[0,0]);
  assert.equal(a.hp,hp);
  assert.equal(b.effects.haste,undefined);
});
test('三系战术招式的目标、天气与效果一致',()=>{
  for(const [id,skill,status,side] of [[12,'darkLv10','broken',1],[16,'darkLv20','slow',1],
    [13,'lightLv10','regen',0],[15,'lightLv20','shield',0],[14,'metalLv10','shield',0],[14,'metalLv20','weak',1]]){
    const m=match(fighter(id,skill),fighter(1));
    r.round(m,[0,0]);
    assert.equal(m.field.weather,m.sides[0].pet.element);
    assert.equal(m.field.remaining,2);
    assert.ok(m.sides[side].effects[status],skill);
  }
});

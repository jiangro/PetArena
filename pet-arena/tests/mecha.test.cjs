/** 仅使用内存档和模拟账户，不访问玩家存档或网络。 */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const r=require('../electron/authority.cjs');
const {seal,unseal}=require('../electron/save.cjs');
const storage={encryptString:s=>Buffer.from(s),decryptString:b=>b.toString()};

/** 建立有完整契约进度的固定测试快照，给各模板保留一招稳定命中。 */
function fixture(id=6,wins=3){
  const s=r.createDefaultSave();
  Object.assign(s.pet,{level:50,branch:'armor',templateId:id,intimacy:300,loadouts:{[id]:['tackle','unity','guard','rage']}});
  s.pet.element=r.battlePet(s.pet,'p').element;
  s.expedition={best:100,floor:0,boons:[],choices:[],cleared:Array(7).fill(3)};
  if(id>=12)s.pacts={signed:[id],active:id,changed:s.pet.lastSeen,earned:3,spent:0,realmDay:0,friendDay:0};
  s.workshop={wins,beasts:{}};
  r.validateSave(s);return s;
}
/** 模拟真实落盘回读，防止只在界面草稿生效。 */
function change(s,a){
  const next=r.advance(s,s,{...a,target:s.pet.templateId},false,null);
  return unseal(seal(next,storage),storage);
}
/** 测试中的消耗及胜负均经主进程的真实入口。 */
function game(s,save=next=>{r.validateSave(next);Object.assign(s,next);}){
  return new r.Expedition(()=>s,save,r.battlePet,()=>true);
}
test('Lv.49、非异兽、缺件和重复装配均拒绝，普通写档不能注入材料',()=>{
  const s=fixture(),build={mecha:'build'};
  assert.throws(()=>change({...s,pet:{...s.pet,level:49}},build));
  assert.throws(()=>change(fixture(2),build));
  assert.throws(()=>change(fixture(9,2),build));
  const v=change(s,build);
  assert.throws(()=>change(v,build));
  assert.throws(()=>r.advance(s,s,{...build,target:7},false,null));
  assert.deepEqual(r.advance(s,{...s,workshop:{wins:33,beasts:{}}},null,false,null).workshop,s.workshop);
  assert.throws(()=>r.validateSave({...v,workshop:{...v.workshop,wins:2}}));
  const lower={...v,pet:{...v.pet,level:49}};
  r.validateSave(lower);
  assert.equal(r.profileOf(lower).skins,'00000000000');
  assert.throws(()=>game(lower).play({type:'master',target:6}));
});
test('异色、机械和原色互斥，反复穿脱按基础值计算，双端自由和接力增幅，旧版与公平回退',()=>{
  const s=fixture(),base=r.battlePet(s.pet,'a'),foe=r.battlePet(s.pet,'b'),slots=base.skills.map(m=>m.id);
  let v=change(s,{chroma:'devour'});
  for(const [action,rate] of [[null,105],[{mecha:'build'},110],[{chroma:'wear'},105],[{chroma:'original'},100],[{mecha:'wear'},110],[{mecha:'original'},100]]){
    if(action)v=change(v,action);
    const code=r.profileOf(v).skins,pair=[code,'00000000000'];
    const solo=game(v).play({type:'forge'}).match;
    const free=r.modeDuel('free',base,foe,1,undefined,undefined,true,pair);
    const team=r.modeDuel('team',base,foe,1,r.lineup(v.pet,[6,7,8]),r.lineup(v.pet,[6,7,8]),true,pair);
    const fair=r.modeDuel('fair',base,foe,1,slots,slots,true,pair);
    assert.deepEqual(fair.sides[0].pet,r.modeDuel('fair',base,foe,1,slots,slots,true).sides[0].pet);
    assert.deepEqual(r.modeDuel('free',base,foe,1).sides[0].pet,base);
    for(const key of ['hp','atk','def','spd']){
      for(const m of [free,solo])assert.equal(m.sides[0].pet[key],Math.round(base[key]*rate/100));
      assert.equal(team.sides[0].pet[key],Math.round(team.sides[1].pet[key]*rate/100));
      assert.equal(team.field.teams[0][1].pet[key],team.field.teams[1][1].pet[key]);
    }
  }
});
test('三关逐胜存档，撤退无损，写入失败允许原回合重试，不能重领奖励',t=>{
  // 第三关使用强攻破盾，并固定命中判定，避免随机暴击影响写档重试断言。
  t.mock.method(Math,'random',()=>.54);
  const s=fixture(6,0);let fail=true;
  const g=game(s,next=>{if(fail)throw Error('模拟保存失败');r.validateSave(next);Object.assign(s,next);});
  for(let i=0;i<3;i++){
    let m=g.play({type:'forge'}).match;
    assert.throws(()=>g.play({type:'cast',slot:0,turn:1,armor:true}));
    while(m.winner===null&&m.turn<40){
      const act={type:'cast',turn:m.turn,slot:m.sides[0].pp[1]?1:0};
      try{m=g.play(act).match;}catch(err){
        assert.match(err.message,/模拟保存失败/);fail=false;
        assert.equal(s.workshop.wins,0);m=g.play(act).match;
      }
      assert.throws(()=>g.play(act));
    }
    assert.equal(s.workshop.wins,i+1);
    g.play({type:'forge'});g.play({type:'retreat'});
    assert.equal(s.workshop.wins,i+1);
  }
});
for(let id=6;id<=16;id++)test('精通试炼可达成且不重复领件 · '+id,t=>{
  // 固定随机种子，第三回合用普通攻击触发能力，后续用强攻收尾。
  t.mock.method(Math,'random',()=>.54);
  const s=change(fixture(id),{mecha:'build'}),g=game(s);
  let result=g.play({type:'master',target:id});
  while(result.match.winner===null&&result.match.turn<40){
    const m=result.match,turn=m.turn;
    const slot=turn>4&&m.sides[0].pp[1]?1:0;
    result=g.play({type:'cast',slot,turn,armor:turn===3});
    if(turn===3)assert.throws(()=>g.play({type:'cast',slot:0,turn:4,armor:true}));
  }
  assert.equal(s.workshop.beasts[id].mastered,true,result.message);
  assert.equal(s.workshop.wins,3);
});

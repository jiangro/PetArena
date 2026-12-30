/** 对同一套审核源码做纯内存回归和固定种子对战，不加载主进程。 */
const assert=require('node:assert/strict'),path=require('node:path');
const esbuild=require('../../pet-arena/node_modules/esbuild');
const mod={exports:{}};
require('node:vm').runInNewContext(esbuild.buildSync({stdin:{contents:"export * from './catalog';export * from './duel';",
  resolveDir:__dirname,loader:'ts'},platform:'node',bundle:true,write:false,format:'cjs'}).outputFiles[0].text,{module:mod});
const {moves,byId,types,pets,available,legal,multiplier,recommend,example,equipped,duel,round,options}=mod.exports;
assert.equal(byId.size,64);
assert.equal(new Set(moves.map(s=>s.icon)).size,64);
assert.equal(moves.filter(s=>s.element==='normal').length,16);
for(const k of types){
  const row=types.map(t=>multiplier(k,t));
  for(const n of [1,1.5,.75])assert.equal(row.filter(x=>x===n).length,2);
  assert.equal(moves.filter(s=>s.element===k).length,8);
}
let paths=0;
for(const {id,kind} of pets)for(const branch of ['armor','flame'])for(let level=1;level<=50;level++){
  const p=example(id,level,branch);
  assert.equal(p.kind,kind);
  if(level===10)assert.equal(p.form,branch==='armor'?'lv10d':'lv10f');
  if(level===50)assert.equal(available(id,level).length,24);
  assert.ok(legal(id,level,recommend(id,level)));
  for(const s of moves)assert.equal(legal(id,level,[s.id]),s.unlock<=level&&(s.element==='normal'||s.element===kind));
  paths++;
}
for(const ids of [[],['tackle','tackle'],['tackle','claw','heal','fort','guard'],['invalid'],['boltLv1']])assert.ok(!legal(6,50,ids));
const book={6:['rain','tackle'],9:['shock','awe']};
assert.equal(equipped(6,1,book).join(),'tackle');
assert.equal(equipped(6,50,book).join(),'rain,tackle');
assert.equal(equipped(9,50,book).join(),'shock,awe');
assert.ok(legal(9,50,['guard','fort','heal','purge']));
// 每招至少实际结算一次，包括无直接伤害的技能。
for(const s of moves){
  const a=pets.find(p=>s.element===p.kind||s.element==='normal');
  const m=duel(example(a.id,50,'flame',[s.id]),example(1,50,'armor',['focus']));
  assert.ok(round(m,[0,0]).some(e=>e.skill?.id===s.id));
  assert.equal(m.sides[0].pp[0],s.pp-1);
}
// 快慢两种冰冻均只跳过一次，跳过不消耗 PP。
for(const [x,y] of [['armor','flame'],['flame','armor']]){
  const m=duel(example(10,50,x,['freeze','focus']),example(0,50,y,['focus']),1);
  let skips=0;
  for(let i=0;i<4;i++){
    const logs=round(m,[i===0?0:1,0]);
    skips+=logs.filter(e=>e.log.includes('跳过')).length;
    if(skips&&m.sides[1].effects.immune===2)assert.equal(m.sides[1].pp[0],5-i);
  }
  assert.equal(skips,1);
  assert.equal(m.sides[1].effects.immune,undefined);
}
const m=duel(example(9,50,'armor',['guard']),example(11,50,'flame',['tackle']));
assert.throws(()=>round(m,[-1,0]));assert.equal(m.turn,1);
m.sides[0].pp[0]=0;
assert.equal(options(m.sides[0])[0],-1);
assert.ok(round(m,[-1,0]).some(e=>e.skill?.id==='struggle'));
// 六系等量交叉，交换双方位置，记录同级数值初筛结果。
const ids=[8,9,10,11,6,7];
const results=Object.fromEntries(types.map(k=>[k,0]));
const quick={};
let games=0,turns=0,fast=0,max=0;
for(const a of ids)for(const b of ids)for(const lv of [1,10,25,50])for(let n=0;n<40;n++){
  const seed=Math.imul(++games,2654435761)>>>0;
  const match=duel(example(a,lv,n&1?'armor':'flame'),example(b,lv,n&2?'armor':'flame'),seed);
  let r=seed;
  while(match.winner===null&&match.turn<=200){
    const pick=f=>{const available=options(f);r=(Math.imul(r,22695477)+1)>>>0;return available[Math.floor(r/4294967296*available.length)];};
    const events=round(match,match.sides.map(pick));
    if(match.winner!==null&&match.turn===1){
      const hit=events.find(e=>e.skill&&e.side===match.winner);
      const key='Lv.'+lv+' '+hit.log;
      quick[key]=(quick[key]||0)+1;
    }
  }
  assert.notEqual(match.winner,null);
  results[match.sides[match.winner].pet.kind]++;
  turns+=match.turn;fast+=match.turn===1?1:0;max=Math.max(max,match.turn);
}
console.log({paths,games,turns:turns/games,max,fast,results,quick});

// 后手护盾不得在被击前过期；再次施放只能刷新。
const late=duel(example(6,50,'armor',['bubble','focus']),example(0,50,'flame',['claw']));
round(late,[0,0]);
const protectedHp=late.sides[0].hp,cap=Math.round(late.sides[0].pet.hp*.2);
assert.equal(late.sides[0].barrier,cap);
round(late,[0,0]);
assert.equal(late.sides[0].hp,protectedHp);
assert.equal(late.sides[0].barrier,cap);
round(late,[1,0]);round(late,[1,0]);
assert.equal(late.sides[0].barrier,0);
// 两种异常可独立结算；净化应清除负面效果，不应清掉免疫、护盾或蓄力。
const clean=duel(example(11,50,'flame',['purge']),example(7,50,'armor',['guard']));
Object.assign(clean.sides[0].effects,{broken:2,burn:3,slow:2,poison:3,weak:2,fort:2,immune:2,focus:1});
round(clean,[0,0]);
assert.deepEqual(Object.keys(clean.sides[0].effects).sort(),['focus','fort','immune']);
assert.equal(clean.sides[0].hp,clean.sides[0].pet.hp);
// 反击使用实际伤害量，不能因护盾和多段攻击造成重复反弹。
const retaliate=duel(example(8,50,'armor',['counter']),example(9,50,'flame',['double']));
round(retaliate,[0,0]);
const [x,y]=retaliate.sides;
assert.ok(x.hp<x.pet.hp);
assert.equal(y.pet.hp-y.hp,Math.round((x.pet.hp-x.hp)*.6));
// 单独装备四个辅助技且双侧都耗尽时也能分出胜负。
const passive=duel(...[9,10].map(k=>example(k,50,'armor',['guard','focus','heal','fort'])));
while(passive.winner===null&&passive.turn<160)round(passive,passive.sides.map(f=>options(f)[0]));
assert.notEqual(passive.winner,null);
assert.ok(passive.sides.every(f=>options(f)[0]===-1));
console.log('通过：后手护盾、反击、净化和双方 PP 耗尽兜底');

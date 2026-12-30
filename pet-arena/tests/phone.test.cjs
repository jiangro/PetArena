/** 真实 HTTP 回环测试；不监听局域网，不读取用户数据。 */
const test=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path');
const {phoneService}=require('../electron/phone.cjs');

/** 仅在测试中记录本次配对链接，提供可推进的时钟。 */
async function fixture(t){
  let now=1000,link;
  const events=[];
  const api=phoneService(path.resolve(__dirname,'../public'),e=>events.push(e),()=>['127.0.0.1'],()=>now,url=>{link=new URL(url);return 'test';});
  t.after(api.stop);
  await assert.rejects(api.control({op:'start',ip:'0.0.0.0'}));
  await api.control({op:'start',ip:'127.0.0.1'});
  const origin=link.origin,ticket=link.hash.slice(1);
  const send=async(route,key,body,headers={})=>{
    const response=await fetch(origin+route,{method:'POST',headers:{Origin:origin,Authorization:'Bearer '+key,'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
    return {status:response.status,...await response.json()};
  };
  const pair=()=>send('/pair',ticket,{});
  return {api,events,origin,send,pair,advance:ms=>now+=ms};
}
test('扫码只允许同源访问，拒绝旧码、非公开文件和未授权操作',async t=>{
  const {api,origin,pair,send,events}=await fixture(t);
  assert.equal((await fetch(origin+'/')).status,200);
  for(const url of ['/electron/main.cjs','/package.json','/assets/a.js','/mobile/../.private/owner.key','/items/%2e%2e%2fsecret.png'])
    assert.equal((await fetch(origin+url)).status,404);
  assert.equal((await send('/pair','bad',{})).status,401);
  const {pin,key}=await pair();
  assert.equal((await pair()).status,401);
  assert.equal((await send('/sync',key,{revision:1},{Origin:'http://foreign.invalid'})).status,403);
  assert.equal((await send('/sync','wrong',{revision:0})).status,401);
  assert.equal((await send('/sync',key,{revision:0,action:'serve'})).status,409);
  assert.equal(await api.control({op:'approve',pin:'0000',peer:'127.0.0.1'}),false);
  assert.equal(events.at(-1).phase,'pending');
  assert.ok(pin);
});
test('两分钟到期的二维码不可使用，失联会话不能继续操作',async t=>{
  const old=await fixture(t);
  old.advance(120001);assert.equal((await old.pair()).status,401);
  const s=await fixture(t);
  const {pin,key}=await s.pair();
  await s.api.control({op:'approve',pin,peer:'127.0.0.1'});
  s.advance(90001);
  assert.equal((await s.send('/sync',key,{revision:0})).status,401);
});
test('多次点击只有一次执行，拒绝错版、非法字段及不是当前按钮的指令',async t=>{
  const {api,events,send,pair}=await fixture(t);
  const {pin,key}=await pair();
  const {session}=await api.control({op:'approve',pin,peer:'127.0.0.1'});
  const frame={op:'frame',session,revision:1,html:'<button data-a="serve">喂食</button>',remaining:null};
  assert.ok(await api.control(frame));
  const go=data=>send('/sync',key,data);
  assert.equal((await go({revision:0})).html,frame.html);
  for(const [extra,status] of [[{level:50},400],[{action:'save:save'},409],[{action:'wear'},409],[{revision:0,action:'serve'},409],[{action:'x'.repeat(600)},400]]){
    assert.equal((await go({revision:1,...extra})).status,status);
  }
  const first=go({revision:1,action:'serve'});
  for(let i=0;i<50&&events.at(-1).phase!=='press';i++)await new Promise(r=>setTimeout(r,10));
  const id=events.at(-1).id;
  assert.equal((await go({revision:1,action:'serve'})).status,409);
  assert.equal(await api.control({...frame,revision:2,id:'stale'}),false);
  await api.control({...frame,revision:2,id});
  assert.equal((await first).revision,2);
  assert.equal((await go({revision:1,action:'serve'})).status,409);
  assert.equal(events.filter(e=>e.phase==='press').length,1);
  api.stop();
  await assert.rejects(go({revision:2}));
});

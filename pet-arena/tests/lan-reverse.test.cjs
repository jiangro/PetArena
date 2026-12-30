/** 在内存中运行两份网络模块，无需打开游戏或连接真实玩家。 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const transport = require('./lan-mock.cjs');
const rules = require('../electron/authority.cjs');
const source = fs.readFileSync(require.resolve('../electron/net.cjs'), 'utf8');
const a = '192.168.1.31', b = '192.168.1.22';

/** 模拟端口冲突或防火墙丢包，缩短计时以验证超时重试。 */
function setup(t, failure, level = 50, accept = true, third = false) {
  const clock={now:0};
  const nodes = {}, calls = [];
  function endpoint(ip) {
    const {udp,server,net,dgram,os}=transport(ip,nodes,calls,failure,b);
    const deps = { net, './authority.cjs':rules, 'node:perf_hooks':{performance:{now:()=>clock.now}}, crypto: require('node:crypto'), dgram, os,
      '../package.json': require('../package.json') };
    const mod = { exports: {} };
    vm.runInNewContext(source+"\nmodule.exports.expire=()=>{clearTimeout(timer);expire()};", { module: mod, require: k => deps[k], Buffer,
      // 允许单独触发邀请超时回调，断言无人操作时也能结束等待。
      setTimeout: (cb, ms) => {
        if (ms===30000) clock.expireInvite=cb;
        return setTimeout(cb, [5000, 5500].includes(ms) ? 100 : ms);
      },
      clearTimeout, setInterval, clearInterval, setImmediate });
    const lan = mod.exports;
    const save = rules.createDefaultSave();
    // 以新形象互相发现并握手，同时覆盖最高形象编号与高阶出战资料。
    Object.assign(save.pet, { templateId: third ? (ip === a ? 14 : 16) : ip === a ? 9 : 11, level: ip === a ? level : 50, branch: 'armor' });
    const profile = { id: ip, ...rules.profileOf(save) };
    const pet = rules.battlePet(save.pet, ip);
    const messages = [], history=[];
    nodes[ip] = { lan, profile, pet, udp, server, messages, history, expire:lan.expire };
    lan.init((ch, obj) => {
      if (ch !== 'net:message') return;
      messages.push(obj.t); history.push(obj);
      // 公平模式由应战方独立指定自己的满级四槽。
      if (obj.t === 'hello' && accept) lan.acceptBattle(obj.inviteId, pet, 123, obj.mode === 'fair' ?
        [third?'darkLv45':'windLv45','guard','heal','unity'] : obj.mode==='team'?rules.lineup(save.pet,third?[16,6,8]:[6,9,10]):undefined);
    }, rules.validOpponent, rules.templateCount);
    lan.start(profile);
    t.after(() => lan.stop());
    return nodes[ip];
  }
  const x = endpoint(a), y = endpoint(b);
  x.lan.updateProfile(x.profile);
  y.lan.updateProfile(y.profile);
  return { x, y, calls, clock };
}

// 通过真实握手路径校验形态协商，旧端缺少 skins 时双方都不增幅。
for(const legacy of ['none','host','client'])test('新旧形态握手与实际出战属性 '+legacy,async t=>{
  const {x,y}=setup(t,'');
  x.lan.updateProfile({skins:legacy==='client'?undefined:'00030000000'});
  y.lan.updateProfile({colors:'000001',skins:legacy==='host'?undefined:'00000100000'});
  await flush();
  assert.ok((await x.lan.challenge(b,x.pet)).ok);
  await flush();
  const left=y.history.at(-1),right=x.history.at(-1);
  assert.equal(left.t,'ready');
  assert.equal(right.t,'accept');
  const modern=legacy==='none';
  for(const k of ['hp','atk','def','spd']){
    assert.equal(left.fighters[0][k],Math.round(y.pet[k]*(modern?105:100)/100));
    assert.equal(left.fighters[1][k],Math.round(x.pet[k]*(modern?110:100)/100));
  }
  if(modern)assert.equal(JSON.stringify(left.fighters),JSON.stringify(right.fighters));
  else assert.equal(right.fighters,undefined);
});

/** 等待内存消息在双端之间处理完毕。 */
async function flush() {
  for (let i = 0; i < 6; i++) await new Promise(resolve => setImmediate(resolve));
}
test('两端同步佩戴称号，缺失或无效战绩仅从榜单移除，不丢失在线好友',async t=>{
  const {x,y}=setup(t,'');
  const save=rules.useItem(rules.createDefaultSave(),'bond');
  const honors=rules.honors(save);
  // 通过真实广播序列化再读取邻居，确保不附带私有库存。
  y.lan.updateProfile({honors});
  await flush();
  assert.deepEqual(x.lan.state().peers[0].honors,honors);
  assert.equal(x.lan.state().peers[0].honors.title,'初遇山海');
  assert.equal(x.lan.state().peers[0].bag,undefined);
  for(const value of [undefined,{...honors,tower:101}]){
    y.lan.updateProfile({honors:value});
    await flush();
    const list=x.lan.state().peers;
    assert.equal(list.length,1);
    assert.equal(list[0].honors,undefined);
  }
});

for (const mode of ['', 'timeout', 'busyPort']) {
  test('双向出招与一次结算 ' + (mode || 'direct'), async t => {
    const { x, y, calls } = setup(t, mode);
    await flush();
    assert.equal(x.lan.state().peers.length, 1);
    assert.equal(y.lan.state().listenError, mode === 'busyPort' ? 'EADDRINUSE' : '');
    const connect = x.lan.challenge(b, x.pet);
    assert.equal((await x.lan.challenge(b, x.pet)).ok, false);
    const result = await connect;
    assert.ok(result.ok, result.reason);
    assert.deepEqual(calls, mode === 'busyPort' ? [[b,a]] : mode ? [[a,b],[b,a]] : [[a,b]]);
    assert.deepEqual(x.messages, ['waiting','accept']);
    assert.deepEqual(y.messages, ['hello','ready']);
    assert.equal(x.lan.state().role, 'client');
    assert.equal(y.lan.state().role, 'host');
    // 双方均不能提交结算或冒领经验。复算到正常击倒后双方只得到各自的一份奖励。
    const forged = {t:'turn',turn:1,picks:[0,0],reward:{win:true,drops:['candy','candy']}};
    for (const node of [x,y])assert.equal(node.lan.sendBattle(forged),false);
    const m = rules.activate(rules.duel(y.pet,x.pet,123));
    while(m.winner===null && m.turn<=150){
      const [left,right]=m.sides.map(f=>rules.options(f)[0]);
      const pick = slot=>({t:'cmd',turn:m.turn,cmd:{type:'skill',slot}});
      assert.ok(x.lan.sendBattle(pick(right)));
      assert.equal(x.lan.sendBattle(pick(right)),false);
      await flush();
      assert.ok(y.lan.sendBattle(pick(left)));
      await flush();
      for(const node of [x,y])assert.equal(node.history.at(-1).turn,m.turn);
      rules.round(m,[left,right]);
    }
    assert.notEqual(m.winner,null);
    for(const [side,node] of [y,x].entries()){
      const reward=node.lan.reward();
      assert.equal(reward.win,m.winner===side);
      // 正向和反向连接均按各自主进程复算的剩余血量发放战绩标志。
      assert.deepEqual({upset:reward.upset,clutch:reward.clutch},rules.feats(m,side));
      assert.equal(reward.drops.length>=2,reward.win);
      node.lan.consumeReward();
      assert.equal(node.lan.sendBattle(forged),false);
      assert.equal(node.lan.reward(),null);
    }
    x.lan.leaveBattle();
    await flush();
    assert.equal(y.lan.state().connected, false);
  });
}

// 低级挑战满级，两端不共享内存，覆盖普通连接与防火墙反连。
for (const rule of ['fair','shuffle']) for (const failure of ['', 'busyPort']) {
  test(rule+' 对局阵容、奖励与临时属性隔离 '+(failure||'direct'), async t => {
    const { x, y } = setup(t, failure, 1);
    const before = JSON.stringify([x.pet,y.pet]);
    // 模拟两端佩戴不同异色，不改变对局快照和技能同步。
    x.lan.updateProfile({colors:'000100',skins:'00010000000'});
    y.lan.updateProfile({colors:'000002',skins:'00000200000'});
    await flush();
    const slots = rule === 'fair' ? ['boltLv45','volt','heal','unity'] : undefined;
    const result = await x.lan.challenge(b,x.pet,rule,slots);
    assert.ok(result.ok,result.reason);
    await flush();
    const ready = x.history.at(-1);
    assert.equal(ready.t,'ready');
    assert.equal(ready.mode,rule);
    assert.equal(ready.colors.join(','),'000002,000100');
    assert.equal(JSON.stringify(y.history.at(-1)),JSON.stringify(ready));
    const [host,client] = ready.fighters;
    assert.equal(host.level,50);
    assert.equal(client.level,50);
    if (slots) {
      assert.deepEqual(client.skills.map(s=>s.id),slots);
      assert.equal(host.skills[0].id,'windLv45');
      assert.equal(host.hp,297);
      assert.equal(client.hp,290);
    }
    assert.equal(ready.strategy,true);
    const replay = rules.activate(rules.duel(host,client,ready.seed));
    // 只提交本方指令，模拟到自然击倒并比对双方复算胜负。
    while (replay.winner===null && replay.turn<160) {
      const picks = replay.sides.map(f=>rules.options(f)[0]);
      for (const [i,n] of [y,x].entries())
        assert.ok(n.lan.sendBattle({t:'cmd',turn:replay.turn,cmd:{type:'skill',slot:picks[i]}}));
      await flush();
      for (const n of [y,x]) assert.deepEqual(Array.from(n.history.at(-1).picks),picks);
      rules.round(replay,picks);
    }
    assert.notEqual(replay.winner,null);
    assert.equal(x.lan.reward().win,replay.winner===1);
    assert.equal(y.lan.reward().win,replay.winner===0);
    assert.equal(JSON.stringify([x.pet,y.pet]),before);
  });
}

// 队伍名单在主机和挑战方独立构建。每次指令只通过模拟连接发送，禁止直接指定结果。
for(const failure of ['','busyPort'])test('三宠双端换宠、补位与全队结算 '+(failure||'direct'),async t=>{
  const {x,y}=setup(t,failure);
  await flush();
  assert.ok(x.lan.state().peers[0].strategy);
  const plan=rules.lineup(x.pet,[7,11,8]);
  assert.equal((await x.lan.challenge(b,x.pet,'team',[plan[0],plan[0],plan[2]])).ok,false);
  assert.equal((await x.lan.challenge(b,x.pet,'team',plan)).ok,true);
  await flush();
  const ready=x.history.at(-1);
  assert.equal(ready.mode,'team');
  assert.equal(JSON.stringify(ready),JSON.stringify(y.history.at(-1)));
  const match=rules.activate(rules.duel(...ready.fighters,ready.seed),ready.teams);
  assert.equal(match.field.weather,'water');
  assert.equal(x.lan.sendBattle({t:'cmd',turn:1,cmd:{type:'switch',slot:0}}),false);
  assert.equal(x.lan.sendBattle({t:'cmd',turn:1,cmd:{type:'skill',slot:5}}),false);
  while(match.winner===null&&match.turn<200){
    const picks=match.turn===1?[5,6]:match.sides.map(f=>rules.options(f)[0]);
    for(const [i,node] of [y,x].entries()){
      const slot=picks[i];
      const cmd=slot>=4?{type:'switch',slot:slot-4}:{type:'skill',slot};
      assert.equal(node.lan.reward(),null);
      assert.ok(node.lan.sendBattle({t:'cmd',turn:match.turn,cmd}));
    }
    await flush();
    for(const node of [y,x])assert.deepEqual([...node.history.at(-1).picks],picks);
    rules.round(match,picks);
  }
  assert.notEqual(match.winner,null);
  assert.ok(match.field.teams[1-match.winner].every(f=>!f.hp));
  assert.equal(y.lan.reward().win,match.winner===0);
  assert.equal(x.lan.reward().win,match.winner===1);
});

test('缺少策略标志的协议 6 好友仍可打旧模式，三宠邀请直接提示升级',async t=>{
  const {x,y}=setup(t,'');
  // 模拟旧端不发送能力标志，挑战方必须根据握手实际内容降级。
  y.lan.updateProfile({strategy:undefined});
  await flush();
  assert.match((await x.lan.challenge(b,x.pet,'team',rules.lineup(x.pet,[0,1,2]))).reason,/升级/);
  assert.equal((await x.lan.challenge(b,x.pet,'shuffle')).ok,true);
  await flush();
  assert.equal(x.history.at(-1).strategy,false);
  assert.equal(y.history.at(-1).strategy,false);
});

// 逐一以缺失策略标志的角色发起或接收邀请，复算至终局，确保没有偷偷启用任何被动。
for(const mode of ['free','fair','shuffle'])for(const legacy of ['host','client']){
  test('协议 6 经典规则兼容 '+mode+' 旧端 '+legacy,async t=>{
    const {x,y}=setup(t,'');
    const old=legacy==='host'?y:x;
    old.lan.updateProfile({strategy:undefined,skins:undefined,version:'2.6.1',honors:undefined});
    await flush();
    const slots=mode==='fair'?['boltLv45','guard','heal','unity']:undefined;
    assert.equal((await x.lan.challenge(b,x.pet,mode,slots)).ok,true);
    await flush();
    const ready=y.history.at(-1);
    assert.equal(ready.strategy,false);
    if(mode!=='free')assert.equal(x.history.at(-1).strategy,false);
    const replay=rules.duel(...ready.fighters,ready.seed);
    while(replay.winner===null&&replay.turn<150){
      const picks=replay.sides.map(f=>rules.options(f)[0]);
      for(const [i,n] of [y,x].entries()){
        assert.ok(n.lan.sendBattle({t:'cmd',turn:replay.turn,cmd:{type:'skill',slot:picks[i]}}));
      }
      await flush();
      rules.round(replay,picks);
      for(const [i,n] of [y,x].entries()){
        if(replay.winner===null)assert.equal(n.lan.reward(),null);
        else assert.equal(n.lan.reward().win,replay.winner===i);
      }
    }
    assert.notEqual(replay.winner,null);
  });
}

test('练习占位拒绝来访、不能申领奖励，离开后可重新挑战', async t => {
  const {x,y}=setup(t,'');
  await flush();
  assert.ok(y.lan.practice());
  await flush();
  assert.equal(x.lan.state().peers[0].busy,true);
  assert.equal(y.lan.practice(),false);
  assert.equal(y.lan.sendBattle({t:'cmd',turn:1,cmd:{type:'forfeit'}}),false);
  assert.equal((await x.lan.challenge(b,x.pet)).ok,false);
  assert.equal(y.lan.reward(),null);
  y.lan.leaveBattle();
  await flush();
  assert.equal(x.lan.state().peers[0].busy,false);
  assert.ok((await x.lan.challenge(b,x.pet)).ok);
  assert.equal(x.lan.practice(),false);
});

test('旧版好友所有模式均需升级，越系、重复、全辅助或自填乱斗配招均拒绝', async t => {
  const {x,y,calls}=setup(t,'');
  await flush();
  for (const slots of [['spark','guard','heal','unity'],['volt','volt','guard','unity'],['volt','guard','heal','awe'],[]])
    assert.equal((await x.lan.challenge(b,x.pet,'fair',slots)).ok,false);
  assert.equal((await x.lan.challenge(b,x.pet,'shuffle',['tackle'])).ok,false);
  assert.equal((await x.lan.challenge(b,x.pet,'invalid')).ok,false);
  x.udp.emit('message',Buffer.from(JSON.stringify({...y.profile,app:'petarena',t:'PETHERE',v:1,protocol:5,version:'2.4.1'})),{address:b});
  assert.match((await x.lan.challenge(b,x.pet,'shuffle')).reason,/升级/);
  assert.match((await x.lan.challenge(b,x.pet)).reason,/升级/);
  assert.equal(calls.length,0);
});

// 九系客户端与旧协议不能开局，双端升级后覆盖正向与反向握手。
for(const rule of ['free','fair','shuffle','team'])test('九系新模板握手 '+rule,async t=>{
  const {x,y}=setup(t,rule==='team'?'busyPort':'',50,true,true);
  await flush();
  assert.equal(x.lan.state().peers[0].protocol,7);
  assert.equal(x.lan.state().peers[0].templateId,16);
  const slots=rule==='team'?rules.lineup(x.pet,[7,11,14]):rule==='fair'?['metalLv45','guard','heal','unity']:undefined;
  const result=await x.lan.challenge(b,x.pet,rule,slots);
  assert.ok(result.ok,result.reason);
  await flush();
  const ready=y.history.at(-1);
  assert.equal(ready.t,'ready');
  if(rule==='team')assert.deepEqual(ready.teams.flat().map(f=>f.templateId).join(), '16,6,8,7,11,14');
  if(rule!=='free')assert.equal(JSON.stringify(ready),JSON.stringify(x.history.at(-1)));
  assert.ok(x.lan.sendBattle({t:'cmd',turn:1,cmd:{type:'skill',slot:0}}));
  assert.ok(y.lan.sendBattle({t:'cmd',turn:1,cmd:{type:'skill',slot:0}}));
  await flush();
  assert.equal(x.history.at(-1).t,'turn');
  assert.equal(y.history.at(-1).t,'turn');
});
test('协议 6 仍可发现，但四种模式均在发邀请前提示升级',async t=>{
  const {x,y,calls}=setup(t,'');
  await flush();
  x.udp.emit('message',Buffer.from(JSON.stringify({...y.profile,app:'petarena',t:'PETHERE',v:1,protocol:6,version:'2.8.11'})),{address:b});
  for(const rule of ['free','fair','shuffle','team'])assert.match((await x.lan.challenge(b,x.pet,rule)).reason,/升级/);
  assert.equal(calls.length,0);
});

// 关闭测试替身的默认同意，模拟等待、拒绝、撤回、过期与再次发起。
for (const transport of ['', 'busyPort']) for (const mode of ['free','fair','shuffle']) {
  test('必须手动确认才能开战 '+mode+' '+(transport||'direct'),async t=>{
    const {x,y,clock}=setup(t,transport,50,false);
    await flush();
    const slots=mode==='fair'?['boltLv45','volt','heal','unity']:undefined;
    const hostSlots=mode==='fair'?['windLv45','guard','heal','unity']:undefined;
    const start=()=>x.lan.challenge(b,x.pet,mode,slots);
    const first=start();
    await flush();
    assert.deepEqual(x.messages,['waiting']);
    assert.deepEqual(y.messages,['hello']);
    const id=y.history[0].inviteId;
    assert.equal(y.lan.sendBattle({t:'cmd',turn:1,cmd:{type:'forfeit'}}),false);
    assert.equal(y.lan.practice(),false);
    assert.equal(y.lan.rejectBattle(id),true);
    assert.match((await first).reason,/拒绝/);
    await flush();
    const second=start();
    await flush();
    assert.equal(x.lan.cancelInvite(),true);
    assert.match((await second).reason,/取消/);
    await flush();
    assert.equal(y.history.at(-1).reason,'withdrawn');
    const third=start();
    await flush();
    clock.now=30000;
    assert.equal(y.lan.acceptBattle(y.history.at(-1).inviteId,y.pet,1,hostSlots),false);
    assert.match((await third).reason,/30 秒/);
    await flush();
    assert.equal(y.history.at(-1).reason,'expired');
    for(const n of [x,y]) {
      assert.equal(n.lan.reward(),null);
      assert.equal(n.lan.state().connected,false);
      assert.ok(!n.messages.some(m=>['accept','ready','turn','cancel'].includes(m)));
    }
    const fourth=start();
    await flush();
    const fresh=y.history.at(-1).inviteId;
    clock.now+=29000;
    assert.equal(y.lan.acceptBattle(id,y.pet,123,hostSlots),false);
    assert.equal(y.lan.rejectBattle(id),false);
    assert.equal(y.lan.acceptBattle(fresh,y.pet,123,hostSlots),true);
    assert.equal(y.lan.acceptBattle(fresh,y.pet,123,hostSlots),false);
    assert.ok((await fourth).ok);
    assert.equal(x.lan.cancelInvite(),false);
    assert.equal(y.lan.rejectBattle(fresh),false);
    assert.equal(y.messages.at(-1),'ready');
    assert.equal(x.messages.at(-1),mode==='free'?'accept':'ready');
    clock.now+=31001;
    y.expire();
    assert.equal(y.messages.at(-1),'ready');
  });
}

test('无人应战会自动过期，双方无需任何额外操作即可开始练习',async t=>{
  const {x,y,clock}=setup(t,'',50,false);
  await flush();
  const request=x.lan.challenge(b,x.pet);
  await flush();
  clock.now=30000;
  clock.expireInvite();
  assert.match((await request).reason,/30 秒/);
  await flush();
  assert.equal(y.history.at(-1).reason,'expired');
  for(const n of [x,y]) {
    assert.equal(n.lan.reward(),null);
    assert.equal(n.lan.practice(),true);
  }
});

test('双向受阻时释放握手，旧协议不可手动连接', async t => {
  const { x, y } = setup(t, 'both');
  await flush();
  assert.match((await x.lan.challenge(b, x.pet)).reason, /反向连接也超时/);
  x.udp.emit('message', Buffer.from(JSON.stringify({ ...y.profile, protocol: 4, version: '2.3.0', templateId: 7, app: 'petarena', v: 1, t: 'PETHERE' })), { address: b });
  assert.match((await x.lan.challenge(b, x.pet)).reason, /升级/);
  assert.equal(x.lan.state().connected, false);
});

// 用独立的虚拟时钟触发真实主进程超时回调，不需要等待一分钟或连接玩家。
for (const mode of ['host','client','both','killHost','killClient','forfeit','second']) {
  test('选招超时、断线或认输无奖励 '+mode, async t=>{
    const {x,y,clock}=setup(t,'');
    await flush();
    assert.ok((await x.lan.challenge(b,x.pet)).ok);
    const pick={t:'cmd',turn:1,cmd:{type:'skill',slot:0}};
    if(mode==='killHost'||mode==='killClient'){
      const [dead,alive]=mode==='killHost'?[y,x]:[x,y];
      assert.ok(alive.lan.sendBattle(pick));
      await flush();
      dead.lan.stop();
      await flush();
      assert.equal(alive.history.at(-1).reason,'disconnect');
      assert.equal(alive.history.at(-1).loser,dead===y?0:1);
    }else if(mode==='forfeit'){
      assert.ok(y.lan.sendBattle({t:'cmd',turn:1,cmd:{type:'forfeit'}}));
      await flush();
      for(const n of [x,y])assert.equal(n.history.at(-1).reason,'forfeit');
    }else{
      if(mode==='second'){
        for(const n of [x,y])assert.ok(n.lan.sendBattle(pick));
        await flush();
        assert.equal(x.history.at(-1).t,'turn');
        clock.now=60000;
        x.expire();y.expire();
        assert.equal(y.history.at(-1).t,'turn');
        clock.now=70000;
      }else{
        clock.now=59999;
        if(mode==='host')assert.ok(x.lan.sendBattle(pick));
        if(mode==='client')assert.ok(y.lan.sendBattle(pick));
        await flush();
        // 邀请回执与应战各一条，倒计时届满前不应出现结算。
        assert.deepEqual(x.messages,['waiting','accept']);
        assert.deepEqual(y.messages,['hello','ready']);
        clock.now=60000;
      }
      for(const n of [x,y]){
        n.expire();
        assert.equal(n.history.at(-1).reason,'timeout');
        assert.equal(n.history.at(-1).loser,mode==='host'?0:mode==='client'?1:null);
        assert.equal(n.lan.sendBattle(pick),false);
        assert.equal(n.history.filter(m=>m.t==='cancel').length,1);
      }
    }
    assert.equal(x.lan.reward(),null);
    assert.equal(y.lan.reward(),null);
  });
}

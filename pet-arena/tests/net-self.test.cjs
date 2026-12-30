/** 用内存套接字模拟多网卡和好友，避免向真实局域网广播或占用游戏端口。 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter, once } = require('node:events');
const os = require('node:os');
const dgram = require('node:dgram');
const net = require('node:net');
const lan = require('../electron/net.cjs');

const home = '192.168.1.8';
const vpn = '10.0.0.3';
const friend = '192.168.1.9';

/** 模拟 TCP 对端和握手数据，检查被拒绝的连接没有发送宠物信息。 */
function socket(remoteAddress) {
  return Object.assign(new EventEmitter(), {
    remoteAddress, sent: [], destroyed: false,
    setEncoding() {},
    write(line) { this.sent.push(JSON.parse(line)); },
    destroy() { this.destroyed = true; this.emit('close'); }
  });
}

/** 每个用例独立启动网络模块，保留真实的发现、刷新与连接处理逻辑。 */
function setup(t) {
  const events = new EventEmitter();
  const ips = [home, vpn];
  const udp = Object.assign(new EventEmitter(), { bind() {}, send() {}, close() {} });
  const server = Object.assign(new EventEmitter(), { listen() {}, close() {} });
  const outgoing = [];
  t.mock.method(os, 'networkInterfaces', () => ({
    lan: ips.map(address => ({ address, family: 'IPv4', internal: false }))
  }));
  t.mock.method(dgram, 'createSocket', () => udp);
  t.mock.method(net, 'createServer', handler => server.on('connection', handler));
  t.mock.method(net, 'createConnection', ({ host }) => {
    // 模拟主机名在连接成功后才暴露本机地址。
    const sock = socket(host === 'my-pc' ? home : host);
    outgoing.push(sock);
    process.nextTick(() => sock.emit('connect'));
    return sock;
  });
  lan.init((channel, data) => events.emit(channel, data), () => true, 12);
  lan.start({ id: 'self', name: '小火' });
  t.after(() => lan.stop());
  /** 同名桌宠允许对战，地址和 ID 才用于识别自己。 */
  function announce(address, id, extra = {}) {
    const msg = { app: 'petarena', v: 1, t: 'PETSCAN', id, name: '小火', templateId: 0, level: 1, ...extra };
    udp.emit('message', Buffer.from(JSON.stringify(msg)), { address, port: lan.UDP_PORT });
  }
  return { events, ips, udp, server, outgoing, announce };
}

test('本机多网卡和回环包不会出现在列表或刷新计数中，同名好友仍可见', async t => {
  const { events, udp, announce } = setup(t);
  const lists = [];
  events.on('net:peers', list => lists.push(list.map(p => p.id)));
  announce(home, 'other-instance');
  announce(vpn, 'old-id', { t: 'PETHERE' });
  announce('127.0.0.1', 'local');
  announce(friend, 'self');
  assert.deepEqual(lan.state().peers, []);
  announce(friend, 'friend');
  const done = once(events, 'net:refreshDone');
  const send = t.mock.method(udp, 'send');
  lan.refresh();
  const { probe } = JSON.parse(send.mock.calls[0].arguments[0]);
  announce(home, 'old-id', { t: 'PETHERE', probe });
  announce(friend, 'friend', { t: 'PETHERE', probe });
  assert.deepEqual(await done, [{ count: 1 }]);
  for (const ids of lists) assert.deepEqual(ids, ['friend']);
});

test('切换网络后清理已变成本机地址的旧邻居', t => {
  const { ips, announce } = setup(t);
  announce(friend, 'former-peer');
  ips.push(friend);
  assert.deepEqual(lan.state().peers, []);
});

test('自己的邀请码、回环地址和本机别名不能发起挑战，好友仍能收到邀请', async t => {
  const { outgoing } = setup(t);
  for (const ip of [home, vpn, '0.0.0.0', '127.0.0.2', 'localhost', '::1', '::ffff:' + home]) {
    assert.deepEqual(await lan.challenge(ip, {}), { ok: false, reason: '不能挑战自己' });
    assert.equal(lan.state().connected, false);
  }
  // 手动输入只接受标准 IPv4；主机名不会触发本机 DNS 或真实连接。
  assert.equal((await lan.challenge('my-pc', {})).ok, false);
  assert.equal(outgoing.length, 0);
  const challenge = lan.challenge(friend, { skills: [] });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(outgoing[0].sent[0].t, 'offer');
  // 收到送达回执后才能处理用户的明确应战消息。
  outgoing[0].emit('data', '{"t":"waiting"}\n');
  outgoing[0].emit('data', JSON.stringify({ t: 'accept', profile: { id:'friend', protocol: 7 }, pet:{skills:[]}, seed: 1 }) + '\n');
  assert.deepEqual(await challenge, { ok: true, role: 'client' });
});

test('手动连接也不能绕过送达回执或通过旧协议自动应战',async t=>{
  const {outgoing}=setup(t);
  for(const protocol of [5,6,7]) {
    const result=lan.challenge(friend,{skills:[]});
    await new Promise(resolve=>setImmediate(resolve));
    // 模拟旧版直接返回接受帧，缺少 waiting 时必须在本机拒绝。
    outgoing.at(-1).emit('data',JSON.stringify({t:'accept',profile:{id:'friend',protocol},pet:{skills:[]},seed:1})+'\n');
    assert.equal((await result).ok,false);
    assert.equal(lan.state().connected,false);
    assert.equal(lan.reward(),null);
  }
});

test('拒绝本机入站连接，不占用好友的应战位置', t => {
  const { server,events } = setup(t);
  const self = socket(home);
  server.emit('connection', self);
  assert.equal(self.destroyed, true);
  assert.equal(lan.state().connected, false);
  const remote = socket(friend);
  server.emit('connection', remote);
  // 仅收到真实协议邀请才占用应战位置。
  assert.equal(lan.state().connected, false);
  let id;
  events.once('net:message',msg=>{ id=msg.inviteId; });
  remote.emit('data', JSON.stringify({ t: 'offer', pet:{skills:[]}, profile: { id: 'friend', protocol: 7 } }) + '\n');
  assert.deepEqual(remote.sent,[{t:'waiting'}]);
  assert.equal(lan.acceptBattle(id,{skills:[]}, 123), true);
  assert.equal(remote.sent[1].t, 'accept');
});

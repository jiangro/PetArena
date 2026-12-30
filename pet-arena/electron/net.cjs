/** 局域网联机：UDP 24680 广播发现 + TCP 24681 双端复算（消息 JSON 换行分隔） */
const dgram = require('dgram');
const net = require('net');
const os = require('os');
const crypto = require('crypto');

const UDP_PORT = 24680;
const TCP_PORT = 24681;
const APP = 'petarena';
const PEER_TTL = 15000;
/** 主动刷新的探测回合：发出带 probe 的 PETSCAN，1.2s 内没回包的邻居视为已离线并剔除 */
const PROBE_WAIT = 1200;
// 协议 7 保留双端手动应战要求，防止旧版在未征得玩家同意时自动开局。
const rules = require('./authority.cjs');
// 九系扩充了随机池与招式快照，协议不同的双方不能复用同一局的种子。
const PROTOCOL = 7;
const INVITE_MS = 30000;
let nextInvite = 0;
let VERSION = '2.11.0';
try { VERSION = require('../package.json').version || VERSION; } catch (e) { /* 兜底 */ }

let udp = null;
let tcp = null;
let battleSock = null;
let role = null; // 'host' | 'client'
// 保留协议 6 的原三种玩法。只有双方握手均支持策略规则时才启用新结算。
let profile = { contracts:true, strategy:true, variants: true, id: '', name: '', level: 1, templateId: 0, version: VERSION, form: 'lv1', element: 'fire', status: '在线' };
let peers = new Map();
let bcTimer = null;
let pruneTimer = null;
let probeId = 0;
let probeTimer = null;
let sender = () => {};
// 练习仅占用本机对战席位，不创建对手连接或可结算的联机战斗。
let practicing = false;
// 只允许一场握手或战斗，防止超时回包进入下一局。
let pending = null, reverseSock = null, verifyPet;
// 由主进程传入实际形象数量，未初始化时不接收发现包。
let templateCount = 0;
let listening = false, listenError = '', earned = null, match = null, invited = null, choices = [];

/** 邀请码要给出真正能被朋友访问的局域网 IP：虚拟网卡 / 保留网段排到最后 */
function ipRank(ip) {
  if (/^192\.168\./.test(ip)) return 0;
  if (/^10\./.test(ip)) return 1;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(ip)) return 2;
  return 3; // 198.18.x.x（基准测试保留段）、169.254.x.x 等 VPN/虚拟网卡
}
function localIps() {
  const out = [];
  const ifs = os.networkInterfaces();
  for (const k of Object.keys(ifs)) {
    for (const a of ifs[k] || []) {
      if (a.family === 'IPv4' && !a.internal) out.push(a.address);
    }
  }
  return out.sort((a, b) => ipRank(a) - ipRank(b));
}
/** 同一台电脑可能通过多张网卡或其他实例出现，不能只靠玩家 ID 识别自己。 */
function isLocalAddress(address, ips = localIps()) {
  const ip = String(address).trim().toLowerCase().replace(/^::ffff:/, '');
  return ip === 'localhost' || ip === '::1' || ip === '::' || ip === '0.0.0.0'
    || (ip.startsWith('127.') && net.isIPv4(ip)) || ips.includes(ip);
}

/** 切换网络或重载资料后，之前发现的邻居也可能指向本机。 */
function isSelf(id, address, ips) {
  return id === profile.id || isLocalAddress(address, ips);
}

function broadcastTargets() {
  const set = new Set(['255.255.255.255']);
  for (const ip of localIps()) {
    const p = ip.split('.');
    if (p.length === 4) set.add(`${p[0]}.${p[1]}.${p[2]}.255`);
  }
  return [...set];
}
function emitPeers(ips = localIps()) {
  // 先清理缓存，保证列表与刷新完成时上报的人数一致。
  for (const [id, peer] of peers) if (isSelf(id, peer.ip, ips)) peers.delete(id);
  const list = [...peers.values()].sort((a, b) => a.name.localeCompare(b.name));
  sender('net:peers', list);
}
function touchPeer(msg, addr, ips) {
  // 同一 IP 只保留一个邻居：多开 / 残留进程用不同 id 广播时不会刷出重复条目
  for (const [k, v] of peers) if (v.ip === addr && k !== msg.id) peers.delete(k);
  const prev = peers.get(msg.id);
  // 探测回合中只有回显了本轮 probe 的邻居才算「确认在线」；普通广播不把已确认的改回未确认
  const confirming = probeTimer !== null;
  const fresh = confirming
    ? (msg.probe === probeId ? true : (prev ? prev.fresh : false))
    : true;
  peers.set(msg.id, {
    // 榜单只取通过类型和范围校验的公开摘要。缺失时仍能正常对战。
    honors: rules.readHonors(msg.honors),
    // 发现阶段只显示外观，战斗快照必须在握手时重新核验。
    skins:typeof msg.skins==='string'&&/^[0-4]{6}[034]{5}$/.test(msg.skins)?msg.skins:undefined,
    colors: typeof msg.colors==='string' && /^[012]{6}$/.test(msg.colors) ? msg.colors : '000000',
    contracts: msg.contracts===true, strategy: msg.strategy===true,
    id: msg.id, name: msg.name || '无名桌宠', level: msg.level || 1,
    templateId: msg.templateId || 0, ip: addr, ts: Date.now(),
    // v2.0：广播里带上宠物状态，刷新时能看到对方最新的形态 / 属性 / 挂机状态 / 版本
    version: msg.version || '', form: msg.form || 'lv1',
    element: msg.element || '', status: msg.status || '在线',
    protocol: Number.isInteger(msg.protocol) ? msg.protocol : 0, busy: msg.busy === true, variants: msg.variants === true,
    listening: typeof msg.listening === 'boolean' ? msg.listening : undefined, fresh
  });
  emitPeers(ips);
}
function send(sock, obj) {
  if (sock && !sock.destroyed) {
    try { sock.write(JSON.stringify(obj) + '\n'); return true; } catch (e) { /* ignore */ }
  }
  return false;
}

function startUdp() {
  udp = dgram.createSocket({ type: 'udp4', reuseAddr: true });
  udp.on('error', () => { /* 防火墙/占用时静默降级到手动连接 */ });
  udp.on('message', (raw, rinfo) => {
    let m;
    try { m = JSON.parse(raw.toString('utf8')); } catch { return; }
    if (!m || m.app !== APP || m.v !== 1 || !m.id) return;
    // 本机广播和回包都不入表、不应答，也不让本机告别包误删好友。
    const ips = localIps();
    if (isSelf(m.id, rinfo.address, ips)) return;
    if (m.t === 'PETREVERSE') { reverse(m, rinfo.address); return; }
    if (m.t === 'PETBYE') {
      // 对方程序正常退出：立刻从列表移除，不用等 15 秒 TTL
      let changed = false;
      for (const [k, v] of peers) if (v.ip === rinfo.address || k === m.id) { peers.delete(k); changed = true; }
      if (changed) emitPeers(ips);
      return;
    }
    // 远端显示字段不能直接向列表注入非字符串或任意 HTML。
    if (['form','name','status','version','element'].some(k => m[k] != null && typeof m[k] !== 'string')) return;
    if (typeof m.id !== 'string' || typeof m.name !== 'string' || m.name.length > 8 ||
        !Number.isInteger(m.level) || m.level < 1 || m.level > 50 || !Number.isInteger(m.templateId) ||
        m.templateId < 0 || m.templateId >= templateCount) return;
    if (m.t !== 'PETSCAN' && m.t !== 'PETHERE') return;
    touchPeer(m, rinfo.address, ips);
    if (m.t === 'PETSCAN') {
      // 回显 probe，让发起方能确认「这一轮确实收到了我的回包」
      const reply = { t: 'PETHERE', app: APP, v: 1, ...profile, busy: practicing || !!battleSock };
      if (m.probe !== undefined) reply.probe = m.probe;
      const data = Buffer.from(JSON.stringify(reply));
      try { udp.send(data, rinfo.port, rinfo.address); } catch (e) { /* ignore */ }
    }
  });
  try {
    udp.bind(UDP_PORT, () => {
      try { udp.setBroadcast(true); } catch (e) { /* ignore */ }
      broadcast();
      bcTimer = setInterval(() => broadcast(), 3000);
    });
  } catch (e) { /* ignore */ }
  pruneTimer = setInterval(() => {
    const now = Date.now();
    const ips = localIps();
    let changed = false;
    for (const [id, peer] of peers) {
      if (now - peer.ts > PEER_TTL || isSelf(id, peer.ip, ips)) {
        peers.delete(id);
        changed = true;
      }
    }
    if (changed) emitPeers(ips);
  }, 4000);
}
function broadcast(extra) {
  const msg = Buffer.from(JSON.stringify({ t: 'PETSCAN', app: APP, v: 1, ...profile, busy: practicing || !!battleSock, ...(extra || {}) }));
  for (const target of broadcastTargets()) {
    try { udp && udp.send(msg, UDP_PORT, target); } catch (e) { /* ignore */ }
  }
}

/** 单个连接独立解析，上一局迟到的 close 和残包不能干扰下一局。 */
function watch(sock, handle, closed) {
  let buf = '';
  sock.setEncoding('utf8');
  sock.on('error', () => { /* 统一交给 close 清理 */ });
  sock.on('close', closed);
  sock.on('data', chunk => {
    buf += chunk;
    if (buf.length > 65536) return sock.destroy();
    let i;
    while (!sock.destroyed && (i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i);
      buf = buf.slice(i + 1);
      try { handle(JSON.parse(line)); } catch { sock.destroy(); }
    }
  });
}

/** 开局握手和正式对战分开；尚未发送合法邀请的套接字不占应战席位。 */
function own(sock, who) {
  battleSock = sock;
  role = who;
  earned = null;
  resetMatch();
  broadcast();
}

// 使用单调时钟，不能通过回拨系统时间延长选择窗口。
const { performance } = require('node:perf_hooks');
const LIMIT = 60000;
let timer = null, deadline = 0, finished = false;

/** 取消旧局的所有计时，迟到的回调不得影响下一局。 */
function resetMatch() {
  clearTimeout(invited?.timer);
  clearTimeout(timer);
  timer = null;
  choices = [];
  match = invited = null;
  finished = false;
  deadline = 0;
}

/** 断线、主动认输和未选招都只通知本地结果，绝不生成可领取的奖励。 */
function cancelMatch(reason, loser) {
  if (!match || finished) return;
  finished = true;
  clearTimeout(timer);
  earned = null;
  sender('net:message', { t:'cancel', reason, loser });
}

/** 两端均持有双方选择。即便对端不再响应、TCP 未及时报错，也能在本机独立判定。 */
function expire() {
  if (!match || finished) return;
  const left = deadline - performance.now();
  if (left > 0) {
    timer = setTimeout(expire, Math.ceil(left));
    return;
  }
  cancelMatch('timeout', choices[0] ? 1 : choices[1] ? 0 : null);
}

/** 第一回合立即计时，后续从相同的技能回放时间结束后再给满 60 秒。 */
function arm(delay = 0) {
  clearTimeout(timer);
  deadline = performance.now() + delay + LIMIT;
  timer = setTimeout(expire, delay + LIMIT);
}

/** 双方对等发送自己的选择，拒绝替对手出招、重复提交、过期回合和所有结算包。 */
function choose(obj, side, local) {
  if (!match || finished || choices[side] || obj?.t !== 'cmd' || obj.turn !== match.turn) return false;
  if (performance.now() >= deadline) { expire(); return false; }
  const { cmd } = obj;
  // 队伍位置与招式槽分别校验，禁止对手用普通出招指令选择后备。
  const switching=cmd?.type==='switch'&&Number.isInteger(cmd.slot)&&rules.swaps(match,side).includes(4+cmd.slot);
  if (!switching && cmd?.type !== 'forfeit' && !(cmd?.type === 'skill' && rules.options(match.sides[side]).includes(cmd.slot))) return false;
  const choice = cmd.type === 'forfeit' ? {type:'forfeit'} : {type:cmd.type,slot:cmd.slot};
  if (local && !send(battleSock,{t:'cmd',turn:match.turn,cmd:choice})) {
    cancelMatch('disconnect', 1-side);
    return false;
  }
  if (choice.type === 'forfeit') {
    cancelMatch('forfeit',side);
    return true;
  }
  choices[side] = choice;
  if (!choices[0] || !choices[1]) return true;
  const turn = match.turn, picks = choices.map(c=>c.type==='switch'?4+c.slot:c.slot);
  const events = rules.round(match,picks);
  choices = [];
  if (match.winner !== null) {
    finished = true;
    clearTimeout(timer);
    const win = match.winner === (role === 'host' ? 0 : 1);
    // 战绩和成就从实际参战的最终状态计算，界面不能提交战绩。
    earned = { win, drops:rules.rollDrops(win), ...rules.feats(match,role === 'host' ? 0 : 1) };
  } else arm(events.reduce((sum,e)=>sum+rules.stepDuration(e),0));
  sender('net:message',{t:'turn',turn,picks,reward:earned});
  return true;
}

/** 发起人发出邀请后等候接受，反连仅改变 TCP 建立方向，双方角色不变。 */
function invite(sock, req) {
  clearTimeout(req.timer);
  req.sock = sock;
  req.timer = setTimeout(() => req.finish('未收到邀请回执，请确认双方均已升级到 ' + VERSION), 5000);
  // 新模式使用独立帧名，让旧客户端明确拒绝，避免误开自由局。
  const extra = req.mode === 'free' ? { t: 'offer' } : { t: 'matchOffer', mode: req.mode, slots: req.slots };
  if (!send(sock, { ...extra, profile: req.profile, pet: req.pet })) req.finish('发送挑战失败');
}

/** 只把匹配协议、身份和当前连接阶段的消息转交渲染进程。 */
function onFrame(sock, obj) {
  if (battleSock === sock) {
    if (!finished && !choose(obj, role === 'host' ? 1 : 0, false)) sock.destroy();
    return;
  }
  const req = pending;
  if (req?.sock === sock) {
    if (obj.t === 'busy') return req.finish('对方正在对战中，稍后再试');
    if (obj.t === 'reject') return req.finish('邀请不兼容，请双方升级到 ' + VERSION);
    if (obj.t === 'decline') return req.finish('对方已拒绝挑战');
    if (obj.t === 'expired') return req.finish('对方未在 30 秒内应战');
    // 收到回执才进入人工等待期。只接受一次，额外两秒用于传递最终答复。
    if (obj.t === 'waiting' && !req.waiting) {
      req.waiting = true;
      clearTimeout(req.timer);
      req.timer = setTimeout(() => req.finish('等待应战超时'), INVITE_MS + 2000);
      sender('net:message', { t:'waiting' });
      return;
    }
    const classic = req.mode === 'free';
    if (!req.waiting || obj.t !== (classic ? 'accept' : 'matchAccept') || (classic ? obj.mode !== undefined : obj.mode !== req.mode) ||
        obj.profile?.protocol !== PROTOCOL || !contractMode(req.mode,obj.profile,obj.slots) || (req.mode==='team'&&obj.profile.strategy!==true) ||
        !rules.validPreset(req.mode, obj.pet?.templateId, obj.slots,obj.pet?.level) ||
        (req.peer && req.peer.id !== obj.profile.id) || !verifyPet(obj.pet, obj.profile) ||
        obj.profile.id === profile.id || !Number.isSafeInteger(obj.seed) || obj.seed < 0 || obj.seed >= 2147483647) return req.finish('对方版本或出战资料异常');
    own(sock, 'client');
    // 双方升级后在基础快照之外协商增幅，旧版继续使用原有握手。
    const skins=pairSkins(obj.profile,req.profile);
    match = rules.modeDuel(req.mode, obj.pet, req.pet, obj.seed, obj.slots, req.slots,req.profile.strategy===true&&obj.profile.strategy===true,skins);
    arm();
    req.finish();
    // 保留自由对战的 accept 事件名。仅向本地界面提供已经重算的出战快照。
    if (classic) sender('net:message', { t: 'accept', profile: obj.profile, pet: obj.pet, seed: obj.seed,
      ...(skins?{skins,fighters:match.sides.map(f=>f.pet)}:{}) });
    else announceMatch(req.mode, obj.seed, [obj.profile.colors,req.profile.colors],skins);
    return;
  }
  if (obj.t === 'reverse') {
    if (!req?.token || req.sock || req.ip !== sock.remoteAddress || obj.token !== req.token ||
        obj.id !== req.peer.id || battleSock) return sock.destroy();
    invite(sock, req);
    return;
  }
  if (practicing || req || battleSock || (reverseSock && sock !== reverseSock)) return sock.end('{"t":"busy"}\n');
  // 旧版 hello 不能触发自动应战，手动输入邀请码也必须走新版校验。
  const mode = obj.t === 'offer' && obj.mode === undefined ? 'free' :
    obj.t === 'matchOffer' && ['fair', 'shuffle','team'].includes(obj.mode) ? obj.mode : null;
  if (!mode || !contractMode(mode,obj.profile,obj.slots) || (mode==='team'&&obj.profile?.strategy!==true) || !rules.validPreset(mode, obj.pet?.templateId, obj.slots,obj.pet?.level) ||
      obj.profile?.protocol !== PROTOCOL || obj.profile.id === profile.id ||
      !verifyPet(obj.pet, obj.profile)) return sock.end('{"t":"reject"}\n');
  own(sock, 'host');
  // 邀请号只在本机分配，过期按钮和迟到的 IPC 都不能操作下一份邀请。
  const inviteId = ++nextInvite;
  invited = { inviteId, pet: obj.pet, mode, slots: obj.slots, skins:obj.profile.skins, colors:obj.profile.colors, strategy:obj.profile.strategy===true, until: performance.now() + INVITE_MS,
    timer: setTimeout(() => closeInvite(inviteId, 'expired'), INVITE_MS) };
  if (!send(sock, {t:'waiting'})) return sock.destroy();
  sender('net:message', { t: 'hello', inviteId, pet: obj.pet, profile: obj.profile, mode });
}

/** 对半开、无握手和过期的连接限时回收。 */
function observe(sock) {
  const timer = setTimeout(() => { if (battleSock !== sock && pending?.sock !== sock) sock.destroy(); }, 6000);
  watch(sock, obj => onFrame(sock, obj), () => {
    clearTimeout(timer);
    if (reverseSock === sock) reverseSock = null;
    if (pending?.sock === sock) pending.finish(pending.waiting ? '对方已断开连接' : '应战连接断开，请确认双方均已升级');
    if (battleSock !== sock) return;
    // TCP 意外关闭立即判对手退出。已到达结算页时保留结果，不覆盖正常胜负。
    if (match) {
      if (!finished && performance.now() >= deadline) expire();
      cancelMatch('disconnect',role === 'host' ? 1 : 0);
      return;
    }
    // 挑战者在等待期间离线或撤回，仅关闭对应邀请，不结算胜负。
    if (invited) return closeInvite(invited.inviteId, 'withdrawn');
    const who = role;
    battleSock = null;
    role = null;
    sender('net:end', { who });
    broadcast();
  });
}

/** 只向刚发现且明确点名本机的玩家回连，地址取自 UDP 来源，端口固定。 */
function reverse(m, addr) {
  const peer = peers.get(m.id);
  if (practicing || m.target !== profile.id || peer?.ip !== addr || peer.protocol !== PROTOCOL ||
      Date.now() - peer.ts > PEER_TTL || !/^[a-f0-9]{32}$/.test(m.token) || reverseSock || pending || battleSock) return;
  const sock = net.createConnection({ host: addr, port: TCP_PORT });
  reverseSock = sock;
  observe(sock);
  sock.once('connect', () => {
    if (reverseSock !== sock || isLocalAddress(sock.remoteAddress) || sock.remoteAddress !== addr || battleSock || pending)
      return sock.destroy();
    send(sock, { t: 'reverse', token: m.token, id: profile.id });
  });
}

/** 对方没有监听或直连失败后，在短时窗口内请求已发现的同版本好友反向建立 TCP。 */
function fallback(req, reason) {
  if (pending !== req || req.token) return;
  clearTimeout(req.timer);
  req.direct?.destroy();
  if (!req.peer || req.peer.protocol !== PROTOCOL || !listening || !udp)
    return req.finish(reason + (!listening ? '；本机无法接收反连，请检查端口 24681' : '；请刷新列表并确认双方已升级'));
  req.token = crypto.randomBytes(16).toString('hex');
  const data = Buffer.from(JSON.stringify({ app: APP, v: 1, t: 'PETREVERSE', id: profile.id,
    target: req.peer.id, token: req.token }));
  // 对方的广播可能早于我们的第一轮，补发资料后再请求，并允许丢失个别 UDP 包。
  broadcast();
  const ask = () => {
    if (pending !== req || req.sock) return;
    // 部分局域网只放通游戏广播；广播包中仍指定唯一目标，其他玩家不会回连。
    for (const addr of [req.ip, ...broadcastTargets()]) {
      try { udp.send(data, UDP_PORT, addr); } catch { /* 等待下一次重试 */ }
    }
  };
  ask();
  req.retry = setInterval(ask, 800);
  req.timer = setTimeout(() => req.finish(reason + '；反向连接也超时，请双方检查 TCP 24681 和 UDP 24680'), 5500);
}

/** 监听失败仍可发现好友、主动挑战和回连，同时公开失败状态与系统错误码。 */
function startTcp() {
  tcp = net.createServer(sock => {
    if (isLocalAddress(sock.remoteAddress)) { sock.destroy(); return; }
    if (practicing || battleSock) { sock.on('error', () => {}); sock.end('{"t":"busy"}\n'); return; }
    observe(sock);
  });
  const report = err => {
    listening = !err;
    listenError = err ? err.code || 'LISTEN_FAILED' : '';
    profile.listening = listening;
    broadcast();
    emitPeers();
  };
  tcp.on('listening', () => report(null));
  tcp.on('error', report);
  try { tcp.listen(TCP_PORT, '0.0.0.0'); } catch (err) { report(err); }
}

function init(sendEvent, validate, count) {
  templateCount = count;
  sender = sendEvent;
  verifyPet = validate || (() => false);
}
/** 协议 7 的单挑仍兼容旧版。乱斗要有相同抽签池，接力每队最多一只神兽。 */
function contractMode(mode,peer,plan){
  if(mode!=='team'&&mode!=='shuffle')return true;
  return peer?.contracts===true&&(mode!=='team'||(Array.isArray(plan)&&plan.filter(x=>x?.templateId>=12).length<=1));
}
function start(p) {
  profile = { ...profile, ...(p || {}), version: VERSION, protocol: PROTOCOL, listening, id: p.id || crypto.randomBytes(6).toString('hex') };
  if (!udp) startUdp();
  if (!tcp) startTcp();
  return { id: profile.id, ips: localIps(), port: TCP_PORT, code: (localIps()[0] || '127.0.0.1') + ':' + TCP_PORT, version: VERSION, protocol: PROTOCOL };
}

/** 本机宠物状态变化（升级 / 换形态 / 开关挂机）：更新广播资料并立刻播一次，让邻居刷新时看到最新值 */
function updateProfile(p) {
  profile = { ...profile, ...(p || {}), version: VERSION };
  if (udp) broadcast();
  return { ...profile, busy: practicing || !!battleSock };
}

/** 主动刷新：发一轮带 probe 的探测，剔除 1.2s 内没回包的失联邻居 */
function refresh() {
  if (!udp) startUdp();
  for (const v of peers.values()) v.fresh = false;
  probeId = (probeId + 1) % 1000000;
  emitPeers();
  broadcast({ probe: probeId });
  if (probeTimer) clearTimeout(probeTimer);
  probeTimer = setTimeout(() => {
    let changed = false;
    for (const [k, v] of peers) if (!v.fresh) { peers.delete(k); changed = true; }
    probeTimer = null;
    emitPeers();
    sender('net:refreshDone', { count: peers.size });
  }, PROBE_WAIT);
  return { ok: true, wait: PROBE_WAIT };
}

function broadcastBye() {
  if (!udp) return;
  const msg = Buffer.from(JSON.stringify({ t: 'PETBYE', app: APP, v: 1, ...profile }));
  for (const target of broadcastTargets()) {
    try { udp.send(msg, UDP_PORT, target); } catch (e) { /* ignore */ }
  }
}

function stop() {
  practicing = false;
  resetMatch();
  pending?.finish('挑战已取消');
  reverseSock?.destroy();
  listening = false;
  listenError = '';
  earned = null;
  clearInterval(bcTimer); clearInterval(pruneTimer);
  if (probeTimer) { clearTimeout(probeTimer); probeTimer = null; }
  if (battleSock) { const sock=battleSock; battleSock=null; try { sock.destroy(); } catch (e) {} }
  battleSock = null; role = null;
  broadcastBye();
  const oldUdp = udp, oldTcp = tcp;
  udp = null; tcp = null;
  // 留出一点时间让 UDP 告别包发出去，再关 socket
  setTimeout(() => {
    try { oldUdp && oldUdp.close(); } catch (e) {}
    try { oldTcp && oldTcp.close(); } catch (e) {}
  }, 150);
  peers.clear();
}

/** 列表和手动连接走同一套校验，成功返回时已收到可信格式的应战消息。 */
function challenge(ip, pet, mode = 'free', slots) {
  return new Promise(resolve => {
    const fail = reason => resolve({ ok: false, reason });
    if (practicing || battleSock || pending || reverseSock) return fail('正在对战中');
    if (isLocalAddress(ip)) return fail('不能挑战自己');
    if (!net.isIPv4(ip)) return fail('请输入好友的局域网 IPv4 地址');
    const peer = [...peers.values()].find(p => p.ip === ip);
    if (peer && peer.protocol !== PROTOCOL) return fail('请双方升级到 ' + VERSION + ' 后对战');
    if(peer&&!contractMode(mode,peer,slots))return fail('乱斗和接力需双方升级至 2.9.0，每队限一只神兽');
    if (mode==='team'&&peer&&!peer.strategy)return fail('三宠接力需要双方升级至 2.9.0');
    if (!rules.validPreset(mode, pet.templateId, slots,pet.level)) return fail('模式或竞技配招无效');
    if (mode !== 'free' && peer && !peer.variants) return fail('请双方升级到 ' + VERSION + ' 后对战');
    const req = { ip, pet, mode, slots, profile: { ...profile }, peer, finish(reason) {
      if (pending !== req) return;
      pending = null;
      clearTimeout(req.timer);
      clearInterval(req.retry);
      if (reason) {
        req.sock?.destroy();
        req.direct?.destroy();
        fail(reason);
      } else resolve({ ok: true, role: 'client' });
    } };
    pending = req;
    if (peer?.listening === false) return fallback(req, '对方未能监听对战端口');
    const sock = net.createConnection({ host: ip, port: TCP_PORT });
    req.direct = sock;
    req.timer = setTimeout(() => fallback(req, '直连 ' + ip + ':24681 超时'), 5000);
    sock.once('error', err => {
      if (!req.sock) fallback(req, '直连失败 ' + (err.code || '网络不可达'));
    });
    sock.once('connect', () => {
      if (pending !== req || req.token) return sock.destroy();
      if (isLocalAddress(sock.remoteAddress)) return req.finish('不能挑战自己');
      observe(sock);
      invite(sock, req);
    });
  });
}

/** 挑战者只能撤回未成功的握手，迟到的取消不能中断已成立的对局。 */
function cancelInvite() {
  if (!pending) return false;
  pending.finish('挑战已取消');
  return true;
}

/** 拒绝、超时、撤回共用一个出口，不启动回合计时，也不生成对战奖励。 */
function closeInvite(inviteId, reason) {
  if (!invited || invited.inviteId !== inviteId) return false;
  if (reason !== 'withdrawn') send(battleSock, {t:reason});
  leaveBattle();
  sender('net:message', {t:'inviteClosed', inviteId, reason});
  return true;
}

/** 顺序始终是应战者、挑战者，任何一端缺少新版资料都按旧版结算。 */
function pairSkins(a,b) {
  return a.skins&&b.skins?[a.skins,b.skins]:undefined;
}

/** 只在本机下发主进程复算出的两份快照，不接收远端指定的满级数值。 */
function announceMatch(mode, seed, colors, skins) {
  const teams=match.field?.teams?.map(team=>team.map(f=>f.pet));
  sender('net:message', { t: 'ready', mode, seed, fighters: match.sides.map(f => f.pet),
    // 双方按应战方、挑战方顺序发布一致的外观快照。旧端缺字段时对应一方使用原色。
    colors:colors.map(c=>typeof c==='string'&&/^[012]{6}$/.test(c)?c:'000000'),
    ...(skins?{skins}:{}), strategy:!!match.field, ...(teams?{teams}:{}) });
}

/** 反向连接也由被挑战者担任主机，模式由通过校验的邀请决定。 */
function acceptBattle(inviteId, pet, seed, slots) {
  if (role !== 'host' || match || !invited || invited.inviteId !== inviteId ||
      !Number.isInteger(seed) || seed < 0 || seed >= 2147483647) return false;
  if (performance.now() >= invited.until) {
    closeInvite(inviteId, 'expired');
    return false;
  }
  const mode = invited.mode;
  if (!rules.validPreset(mode, pet.templateId, slots,pet.level)) return false;
  const extra = mode === 'free' ? { t: 'accept' } : { t: 'matchAccept', mode, slots };
  if (!send(battleSock, { ...extra, profile, pet, seed })) return false;
  const skins=pairSkins(profile,invited);
  match = rules.modeDuel(mode, pet, invited.pet, seed, slots, invited.slots,profile.strategy===true&&invited.strategy,skins);
  const colors=[profile.colors,invited.colors];
  clearTimeout(invited.timer);
  arm();
  invited = null;
  // 自由局同样以主进程发送成功为开战依据，渲染层不能预先创建战斗。
  announceMatch(mode, seed, colors, skins);
  return true;
}

/** 只允许本人拒绝正在展示的那一份邀请。 */
function rejectBattle(inviteId) {
  return closeInvite(inviteId, 'decline');
}

/** 与邀请握手互斥，练习不经由联机结算入口。 */
function practice() {
  if (practicing || battleSock || pending || reverseSock) return false;
  practicing = true;
  earned = null;
  broadcast();
  return true;
}

/** 通用消息入口不能跳过握手校验或重发结算。 */
function sendBattle(obj) {
  return !!battleSock && choose(obj, role === 'host' ? 0 : 1, true);
}
function leaveBattle() {
  practicing = false;
  resetMatch();
  pending?.finish('挑战已取消');
  // 反连成功后两者是同一连接，应先冲刷应答再结束，避免拒绝消息丢失。
  const active = battleSock;
  battleSock = null;
  if (reverseSock !== active) reverseSock?.destroy();
  reverseSock = null;
  if (active && !active.destroyed) active.end();
  role = null;
  broadcast();
}
function state() {
  const ips = localIps();
  // 状态查询也要过滤刚变成本机的地址，不必等待下一次定时清理。
  const list = [...peers.values()].filter(peer => !isSelf(peer.id, peer.ip, ips));
  return { role, listening, listenError, connected: !!battleSock && !battleSock.destroyed, peers: list, code: (ips[0] || '127.0.0.1') + ':' + TCP_PORT, ips };
}

module.exports = {
  // 邀请和对战进行中锁定出战快照，拒绝中途使用兑换码提升等级。
  busy: () => !!(practicing || battleSock || pending || reverseSock),
  reward: () => earned, consumeReward: () => { earned = null; },
  init, start, stop, practice, updateProfile, refresh, challenge, acceptBattle,
  rejectBattle, cancelInvite, sendBattle, leaveBattle, state, UDP_PORT, TCP_PORT, VERSION
};

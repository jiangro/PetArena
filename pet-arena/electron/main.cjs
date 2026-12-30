const { app, BrowserWindow, dialog, ipcMain, screen, safeStorage } = require('electron');
const { openSave } = require('./save.cjs');
const { useGift } = require('./gift.cjs');
const { withSaveClock } = require('./save-clock.cjs');
const rules = require('./authority.cjs');
const path = require('path');
const lan = require('./net.cjs');
const { acquireInstance } = require('./instance.cjs');

const DEV_URL = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173';
// 正式包不接受环境变量注入的开发页面或调试端口。
const IS_DEV = !app.isPackaged;
// 让 Windows 按游戏自身身份归组，避免与其他 Electron 窗口共用默认图标。
if (process.platform === 'win32') app.setAppUserModelId('cn.workbuddy.petarena');
if (!IS_DEV) {
  app.commandLine.removeSwitch('remote-debugging-port');
  app.commandLine.removeSwitch('remote-debugging-pipe');
}
let store, playerId, booting = true;
// 运行期间以单调时钟限制墙钟快进，正常的离线间隔仍按原规则封顶补算。
const wallStart = Date.now(), steadyStart = performance.now();
const PET_SIZE = { width: 240, height: 240 };
const battleWindow = require('./battle-window.cjs');
// 只在本次运行中分别记录两个窗口的尺寸，退出时不写入桌宠存档。
const windowSizes = {};

// 主窗口刷新或关闭后立即收回手机端权限。
let phone;
let win = null;
let mode = 'pet';
let lastPos = null;
let dragTimer = null;
let dragOffset = null;
let dragMoved = false;

// 窗口位置独立持久化，禁止拖动窗口覆盖刚保存的成长状态。
function savePosition() {
  try { store.write({ ...store.read(), window: lastPos }); }
  catch { console.error('窗口位置保存失败，已保留原存档'); }
}

/** 主进程只认可规则重算后的进度。每次对战结算只发放一次奖励。 */
function persist(_event, data, action) {
  const now = Date.now();
  if (Math.abs(now - data.pet.lastSeen) > 5000 ||
      Math.abs(now - wallStart - (performance.now() - steadyStart)) > 5000)
    throw new Error('系统时间异常，请校准后重启');
  // 属性由形态决定，已占用席位时不能切换当前战斗形态。
  if(action&&typeof action==='object'&&('mecha' in action||'chroma' in action)&&lan.busy())throw Error('对战中无法切换进化形态');
  // 不允许在已经占用对战席位时另行召唤。
  if (action && typeof action==='object' && ('summon' in action || 'seal' in action) && lan.busy()) throw Error('对战中无法召唤');
  const next = rules.advance(store.read(), data, action, booting, lan.reward(), now);
  store.write(next);
  booting = false;
  if (action && typeof action === 'object' && 'win' in action) lan.consumeReward();
  return true;
}

/** 发起或接受时，校验展示快照与本机受保护进度一致。 */
function fighter(pet) {
  const saved=store.read();
  if (booting || !rules.usable(saved,saved.pet.templateId)) throw Error('请先激活神兽');
  // 挑战及应战前刷新主进程的真实形态，避免刚换装时握手读到旧广播。
  lan.updateProfile(rules.profileOf(saved));
  const expected = rules.battlePet(saved.pet, playerId);
  if (JSON.stringify(pet) !== JSON.stringify(expected)) throw new Error('宠物状态已变化，请重试');
  return expected;
}

/** 三宠接力使用主进程重新提取的逐宠配招。竞技四槽仍由原公平规则检查。 */
function presets(slots) {
  if (!Array.isArray(slots)||typeof slots[0]!=='object') return slots;
  const saved=store.read();
  const team=rules.checkedLineup(saved.pet,slots);
  // 不能利用旧编队、后备位置或手动邀请绕过激活位。
  if(team.some(member=>!rules.usable(saved,member.templateId)))throw Error('编队中有未激活的神兽');
  return team;
}

function createWindow() {
  const save = store.read();
  const area = screen.getPrimaryDisplay().workArea;
  const pos = save && save.window && Number.isFinite(save.window.x) && Number.isFinite(save.window.y)
    ? { x: save.window.x, y: save.window.y }
    : { x: area.x + area.width - PET_SIZE.width - 40, y: area.y + area.height - PET_SIZE.height - 40 };
  lastPos = pos;

  win = new BrowserWindow({
    ...PET_SIZE,
    // 透明桌宠切换到面板和擂台后，任务栏使用同一张应龙头像。
    icon: path.join(app.getAppPath(), IS_DEV ? 'public' : 'dist', 'yinglong.png'),
    x: pos.x, y: pos.y,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: IS_DEV
    }
  });
  win.setAlwaysOnTop(true, 'floating');
  win.setMenu(null);
  // 只加载随包发布的页面，避免非游戏页面调用存档桥接接口。
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  if (!IS_DEV) {
    win.webContents.on('will-navigate', event => event.preventDefault());
    win.webContents.on('will-attach-webview', event => event.preventDefault());
    // 正式版仅使用本地资源，局域网通信由主进程的独立协议负责。
    win.webContents.session.setPermissionRequestHandler((_contents, _permission, done) => done(false));
  }
  win.webContents.on('did-start-loading',()=>phone?.stop());
  win.webContents.on('render-process-gone',()=>phone?.stop());
  if (IS_DEV) win.loadURL(DEV_URL);
  else win.loadFile(path.join(app.getAppPath(), 'dist', 'index.html'));

  win.on('move', () => {
    if (!win || mode !== 'pet') return;
    const [x, y] = win.getPosition();
    lastPos = { x, y };
    if (dragTimer) return; // 跟随拖拽期间不写盘，松手后统一写一次
    savePosition();
  });
  win.on('closed', () => { stopDrag(); win = null; });
}

/** 桌宠本体是 no-drag 区域（要接收右键/点击），这里用光标跟随补回"抓住桌宠拖窗口" */
function startDrag() {
  if (!win || win.isDestroyed() || mode !== 'pet' || dragTimer) return false;
  const p = screen.getCursorScreenPoint();
  const [x, y] = win.getPosition();
  dragOffset = { dx: p.x - x, dy: p.y - y };
  dragMoved = false;
  dragTimer = setInterval(() => {
    if (!win || win.isDestroyed()) { stopDrag(); return; }
    const c = screen.getCursorScreenPoint();
    const nx = c.x - dragOffset.dx, ny = c.y - dragOffset.dy;
    const [cx, cy] = win.getPosition();
    if (nx !== cx || ny !== cy) { dragMoved = true; win.setPosition(nx, ny); }
  }, 16);
  return true;
}
function stopDrag() {
  if (dragTimer) { clearInterval(dragTimer); dragTimer = null; }
  dragOffset = null;
  if (dragMoved && win && !win.isDestroyed() && mode === 'pet') {
    const [x, y] = win.getPosition();
    lastPos = { x, y };
    savePosition();
  }
  dragMoved = false;
}

/** 桌宠、管理面板和对战共用原生窗口，切换时分别应用尺寸下限。 */
function setMode(next) {
  if (!win || mode === next) return;
  if ((mode === 'battle' || mode === 'panel') && !win.isMinimized()) {
    const {width,height} = win.getBounds();
    windowSizes[mode] = {width,height};
  }
  if (next === 'panel' || next === 'battle') {
    const size = windowSizes[next] ?? (next === 'battle' ? battleWindow.normal : battleWindow.panel);
    const min = battleWindow.minimum;
    mode = next;
    win.setResizable(true);
    win.setMinimumSize(min.width, min.height);
    // 面板、对战都跟随当前显示器，换回桌宠仍使用原桌面坐标。
    const current = win.getBounds();
    win.setBounds(battleWindow.fit(size,screen.getDisplayMatching(current).workArea,
      current.x+current.width/2,current.y+current.height/2));
    win.setSkipTaskbar(false);
    win.setAlwaysOnTop(false);
  } else {
    mode = 'pet';
    win.setMinimumSize(0, 0);
    win.setResizable(false);
    win.setBounds({ x: lastPos.x, y: lastPos.y, ...PET_SIZE });
    win.setSkipTaskbar(true);
    // 从面板或对战收起时尊重之前保存的桌宠置顶偏好。
    win.setAlwaysOnTop(store.read().settings.alwaysOnTop, 'floating');
  }
}

/** 仅退出这次启动的进程，保留已运行版本及其存档和对战。 */
function stopDuplicate() {
  dialog.showErrorBox('桌宠擂台已在运行', '请先退出正在运行的桌宠擂台，再启动此版本。');
  app.exit(0);
}

// 保留 Electron 的窗口聚焦机制，再检查不同用户数据目录及未接入共享管道的旧版本。
if (!app.requestSingleInstanceLock()) {
  stopDuplicate();
} else {
  app.on('second-instance', () => {
    if (win && !win.isDestroyed()) { win.show(); win.focus(); }
  });

  // 系统窗口查询与 Electron 初始化并行。提前接住管道错误，等应用就绪再提示。
  const instance = acquireInstance().then(locked => ({locked}), error => ({error}));
  Promise.all([app.whenReady(), instance]).then(([, result]) => {
    // 两项检查通过前不读档、不注册联机入口、不创建游戏窗口。
    if ('error' in result) {
      dialog.showErrorBox('桌宠擂台启动失败', '无法检查游戏是否已运行，请稍后重试。\n' + result.error.message);
      app.exit(1);
      return;
    }
    if (!result.locked) return stopDuplicate();
    const send = (ch, data) => { if (win && !win.isDestroyed()) win.webContents.send(ch, data); };
    // 加密失败或存档被篡改时停止启动，绝不以新档覆盖原文件。
    try {
      store = openSave(app.getPath('userData'), safeStorage, rules.createDefaultSave);
      // 时钟回拨不能重新领取已经结算过的离线时间。
      if (store.read().pet.lastSeen > Date.now()) {
        dialog.showErrorBox('系统时间异常', '当前时间早于存档，请校准系统时钟后重试。原存档未覆盖。');
        app.exit(1);
        return;
      }
    } catch {
      dialog.showErrorBox('存档无法验证', '请使用原 Windows 账户并检查 save.pa3 或恢复有效备份。原文件未覆盖。');
      app.exit(1);
      return;
    }
    lan.init(send, rules.validOpponent, rules.templateCount);
    // 只授权本机主窗口的顶层文档调用桥接接口，拦截其他窗口和子框架。
    const handle = (name, fn) => ipcMain.handle(name, (event, ...args) => {
      if (!win || event.sender !== win.webContents || event.senderFrame !== win.webContents.mainFrame)
        throw new Error('调用来源无效');
      return fn(event, ...args);
    });
    // 由用户主动开启后才加载二维码和 HTTP 模块。鉴权仍沿用主窗口来源检查。
    handle('phone:control', (_e, m) => {
      if(booting)throw Error('请等待游戏启动完成');
      if(!phone)phone=require('./phone.cjs').phoneService(
        path.join(app.getAppPath(),IS_DEV?'public':'dist'),event=>{
          if(win&&!win.isDestroyed()&&['live','off'].includes(event.phase)){
            // 手机在线时后台同样需要及时处理回合，断开后恢复系统节流。
            win.webContents.setBackgroundThrottling(event.phase!=='live');
          }
          send('phone:event',event);
        });
      return phone.control(m);
    });
    handle('save:load', () => store.read());
    // 等主进程时钟追上页面，再执行原有校验及单次原子写入。
    handle('save:save', withSaveClock(persist));
    handle('win:mode', (_e, next) => { setMode(next); return mode; });
    // 页面不能传任意位置或尺寸，缩放不切换模式，也不重建当前对局。
    handle('win:battle-size', (_e, direction) => {
      if (mode !== 'battle' || win.isMinimized()) return false;
      return battleWindow.change(win, screen.getDisplayMatching(win.getBounds()).workArea, direction);
    });
    // 拒绝模式切换前残留的按钮事件，避免刚进入对战就被面板缩放。
    handle('win:panel-size', (_e, direction) => {
      if (mode !== 'panel' || win.isMinimized()) return false;
      return battleWindow.change(win, screen.getDisplayMatching(win.getBounds()).workArea, direction, battleWindow.panel);
    });
    handle('win:top', (_e, v) => { if (win) win.setAlwaysOnTop(!!v, 'floating'); return !!v; });
    handle('win:opacity', (_e, v) => { if (win) win.setOpacity(Math.max(0.3, Math.min(1, v))); return v; });
    handle('win:drag', () => startDrag());
    handle('win:dragEnd', () => { const moved = dragMoved; stopDrag(); return moved; });
    handle('app:quit', () => app.quit());
    // 版本、协议和资料由主进程控制，渲染进程仅提供本机玩家标识。
    handle('net:start', async (_e, p) => {
      playerId ||= p.id;
      const info = lan.start({ id: playerId, ...rules.profileOf(store.read()) });
      // 把端口探测结果留给紧接着的状态查询。
      await new Promise(resolve => setImmediate(resolve));
      return info;
    });
    // 单机对战复用忙碌状态，断开网络不能释放仍在闯关的席位。
    const solo = new rules.Expedition(() => store.read(), data => store.write(data), rules.battlePet, lan.practice);
    // 领取只采信签名内的数量。与存档相同，先校验当前窗口、成长时钟和对战状态。
    handle('gift:use', (_event, code, claim) => {
      if (booting || solo.active || lan.busy()) throw Error('GIFT_BUSY');
      const now=Date.now();
      if (Math.abs(now-wallStart-(performance.now()-steadyStart))>5000)
        throw Error('系统时间异常，请校准后重启');
      return useGift(store,code,claim,now);
    });
    handle('pve:play', (_event, action) => {
      if (booting) throw Error('请等待存档加载');
      // 每日秘境奖与召唤冷却沿用存档的时钟保护，异常时保留当前回合。
      if (Math.abs(Date.now()-wallStart-(performance.now()-steadyStart))>5000)
        throw Error('系统时间异常，请校准后重启');
      return solo.play(action);
    });
    handle('net:stop', () => { if (solo.active) return false; lan.stop(); return true; });
    handle('net:state', () => lan.state());
    handle('net:profile', () => lan.updateProfile(rules.profileOf(store.read())));
    handle('net:refresh', () => lan.refresh());
    // 练习只占用席位。联机模式仍校验真实出战资料，再根据规则建立本局副本。
    handle('net:practice', () => lan.practice());
    handle('net:challenge', (_e, ip, pet, rule, slots) => lan.challenge(ip, fighter(pet), rule, presets(slots)));
    // 应战校验当前玩家快照和邀请编号，拒绝或撤回不能用作对战中逃跑的入口。
    handle('net:accept', (_e, id, pet, seed, slots) => lan.acceptBattle(id, fighter(pet), seed, presets(slots)));
    handle('net:reject', (_e, id) => lan.rejectBattle(id));
    handle('net:cancelInvite', () => lan.cancelInvite());
    handle('net:send', (_e, obj) => lan.sendBattle(obj));
    handle('net:leave', () => { if (solo.active) return false; lan.leaveBattle(); return true; });
    createWindow();
  });
  app.on('before-quit', () => {
    phone?.stop();
    // 正常退出时从已确认的加密快照结算在线时间，防止下次启动把发呆时间算作离线。
    // 初始化失败或重复启动时不碰存档，沿用常规保存的时钟与进度校验。
    try {
      if (!booting && store) {
        const saved = store.read();
        const at = Date.now();
        if (at > saved.pet.lastSeen)
          persist(null, { ...saved, pet: { ...saved.pet, lastSeen: at } }, null);
      }
    } catch { console.error('退出时未能更新时间，已保留上次成功的存档'); }
    lan.stop();
  });
  app.on('window-all-closed', () => app.quit());
}

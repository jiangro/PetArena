/** 使用隔离的管道和模拟窗口测试跨版本启动，不打开游戏或接触玩家存档。 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const vm = require('node:vm');

/** 只替换系统窗口查询和管道名称，仍由 Windows 实际判定并发抢锁结果。 */
test('旧版运行时拒绝启动，旧版退出后两个新版只能启动一个', {
  skip: process.platform !== 'win32'
}, async t => {
  const pipe = '\\\\.\\pipe\\petarena-test-' + process.pid;
  const servers = [];
  const listen = net.Server.prototype.listen;
  t.mock.method(net.Server.prototype, 'listen', function (name, callback) {
    assert.equal(name, '\\\\.\\pipe\\cn.workbuddy.petarena.instance');
    servers.push(this);
    return listen.call(this, pipe, callback);
  });
  t.after(() => {
    for (const server of servers) if (server.listening) server.close();
  });

  let windowOpen = true;
  // 模拟系统查询返回的 CSV 和无匹配提示，不依赖测试电脑正在运行的版本。
  // 使用独立函数，避免继承原生 execFile 的自定义 promisify 实现而查询真实窗口。
  const childProcess = require('node:child_process');
  const original = childProcess.execFile;
  t.after(() => { childProcess.execFile = original; });
  childProcess.execFile = (file, args, options, done) => {
    assert.ok(args.includes('IMAGENAME eq 桌宠擂台.exe'));
    assert.ok(args.includes('WINDOWTITLE eq 桌宠擂台'));
    assert.equal(options.windowsHide, true);
    done(null, { stdout: windowOpen ? '"桌宠擂台.exe","1234","Console","1","120 K"' : '没有匹配的任务' });
  };
  const { acquireInstance } = require('../electron/instance.cjs');
  assert.equal(await acquireInstance(), false);
  // 等待系统完成上一次拒绝启动后的管道关闭。
  await new Promise(resolve => setImmediate(resolve));
  windowOpen = false;
  const results = await Promise.all([acquireInstance(), acquireInstance()]);
  assert.deepEqual(results.sort(), [false, true]);
});

/** 用模拟的 Electron 主进程验证两条拦截路径都先提示再退出。 */
for (const single of [false, true]) {
  test(single ? '跨版本占用时仅提示退出新进程' : 'Electron 重复启动时仅提示退出新进程', async () => {
    const steps = [];
    const app = {
      // 包含正式版启动开关，重复实例依然必须在解密存档之前退出。
      isPackaged: true, commandLine: { removeSwitch() {} },
      requestSingleInstanceLock: () => single,
      on() {},
      whenReady: () => Promise.resolve(),
      exit: code => steps.push(code)
    };
    const modules = {
      electron: { app, dialog: { showErrorBox: (title, text) => steps.push(text) } },
      './save.cjs': { openSave: () => assert.fail('重复实例不应读取存档') },
      // 重复实例退出时不能触发新注册的礼包功能。
      './gift.cjs': { useGift: () => assert.fail('重复实例不应兑换礼包') },
      // 重复实例应在注册首次保存之前退出。
      './save-clock.cjs': { withSaveClock: () => assert.fail('重复实例不应注册保存') },
      './authority.cjs': {},
      './instance.cjs': { acquireInstance: async () => false },
      './net.cjs': { init: () => assert.fail('重复实例不应初始化联机') },
      fs: {}, path
    };
    const main = fs.readFileSync(path.join(__dirname, '../electron/main.cjs'), 'utf8');
    vm.runInNewContext(main, { performance, process: { env: {} }, require: name => modules[name] });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(steps.length, 2);
    assert.match(steps[0], /请先退出正在运行的桌宠擂台/);
    assert.equal(steps[1], 0);
  });
}

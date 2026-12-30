/** Windows 跨版本启动保护，独立于解压目录、版本号和 Electron 用户数据目录。 */
const net = require('node:net');
const path = require('node:path');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');

const run = promisify(execFile);
const PIPE = '\\\\.\\pipe\\cn.workbuddy.petarena.instance';

/** 旧版没有共享管道，按程序名和主窗口标题共同识别，排除渲染进程和便携版启动器。 */
async function hasLegacyWindow() {
  const tasklist = path.join(process.env.SystemRoot, 'System32', 'tasklist.exe');
  try {
    const { stdout } = await run(tasklist, [
      '/FI', 'IMAGENAME eq 桌宠擂台.exe', '/FI', 'WINDOWTITLE eq 桌宠擂台', '/FO', 'CSV', '/NH'
    ], { windowsHide: true, timeout: 3000 });
    // 按 CSV 的 PID 列判断，避免依赖中文系统的输出编码或“没有匹配任务”提示。
    return /^"[^"]+","\d+",/m.test(stdout);
  } catch (err) {
    // 系统工具不可用时保留 Electron 锁、共享管道和联机自过滤，避免误拦首次启动。
    console.warn('无法检测旧版桌宠窗口', err.code);
    return false;
  }
}

/** 先原子占用固定管道，防止两个新版在窗口尚未创建时同时通过检测。 */
async function acquireInstance() {
  if (process.platform !== 'win32') return true;
  const guard = net.createServer(socket => socket.destroy());
  const locked = await new Promise((resolve, reject) => {
    guard.once('error', err => {
      if (err.code === 'EADDRINUSE') resolve(false);
      else reject(err);
    });
    guard.listen(PIPE, () => resolve(true));
  });
  if (!locked) return false;
  if (await hasLegacyWindow()) {
    guard.close();
    return false;
  }
  // 进程退出时系统自动释放管道，不留锁文件，也不阻碍正常退出。
  guard.unref();
  return true;
}

module.exports = { acquireInstance, hasLegacyWindow };

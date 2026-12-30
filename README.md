# 桌宠擂台 · Pet Arena

在 Windows 桌面养一只山海异兽，独自闯过百层挑战塔，或邀请同一局域网里的好友来一场三宠接力。**v2.11.0 掌上擂台** 支持手机扫码，离开键盘也能喂食、闯关和出招。

**[下载 Windows x64 便携版](https://github.com/jiangro/PetArena/releases/latest/download/PetArena-Portable.exe)** · [版本说明](https://github.com/jiangro/PetArena/releases/latest) · [完整玩法](GAMEPLAY.md) · [后续规划](docs/ROADMAP.md)

![桌宠擂台三宠接力对战](previews/v2.11.0/team/team.png)

## 第一次玩

1. 在 Releases 的 **Assets** 中下载 `PetArena-Portable.exe`。如有旧版正在运行，先退出，再双击新版。使用原 Windows 账户可继续已有加密进度。
2. 单击桌宠摸头，拖动调整位置，双击打开控制面板。右键宠物本体可快速喂食、挂机或进入对战大厅。
3. 想先试招就选人机练习，想收集装备就从「闯关 → 山海秘境」开始。好友对战须由对方接受邀请。

## 手机互联

电脑保持游戏运行，手机与电脑接入同一个可信局域网。打开电脑的「设置 → 手机互联 → 生成连接二维码」，用手机系统相机扫码，核对两端的四位数字后在电脑点「允许连接」。

| 宠物与养成 | 山海闯关 | 实时对战 |
| :---: | :---: | :---: |
| ![应龙主页](previews/v2.11.0/home.png) | ![独自闯关](previews/v2.11.0/journey.png) | ![技能与倒计时](previews/v2.11.0/battle.png) |

二维码两分钟内有效，一次只授权一个页面。互联使用 HTTP 明文传输，请勿在公共网络开启或转发二维码。刷新页面后需重新扫码。详见[手机互联说明](GAMEPLAY.md#手机互联)。

## 养成与对战

| 玩法 | 可以做什么 |
| --- | --- |
| 宠物养成 | 从 17 种形象中选择伙伴，培养至 50 级，探索两条成长分支和九系配招。 |
| 山海进化 | 为指定异兽吞噬烛龙逆鳞解锁异色，或在满级后收集机关城零件装配机铠。 |
| 独自闯关 | 挑战七处秘境的三档难度。攀登百层塔时，每过三层从三个强化中选一个。 |
| 局域网切磋 | 选择自由对战、公平竞技、随机乱斗或三宠接力，结合天气与被动安排换宠。 |

## 本地开发

游戏使用 Electron、TypeScript 和 Vite。安装 Node.js 和 npm 后，在项目根目录打开 PowerShell。

```powershell
# 安装游戏依赖并启动桌面开发版
cd pet-arena
npm ci
npm run dev
```

退出开发版后，在 `pet-arena/` 目录检查并打包。

```powershell
# 类型检查、构建和手机服务测试
npm run typecheck
npm run build
node --test tests/phone.test.cjs

# 为 Windows 正式包安装独立的打包工具依赖
npm ci --prefix tools/harden
npm run dist
```

便携版输出到 `pet-arena/release/v2.11.0/PetArena-Portable.exe`。发行附件只提供游戏，个人存档和修改器授权文件不随项目分发。

## 参与开发

欢迎 Fork 后在个人分支开发、测试并向 `main` 提交 Pull Request，由仓库所有者合并。贡献许可不包含独立发布衍生版本或单独分发游戏素材的授权。请先阅读[贡献流程](CONTRIBUTING.md)和[授权范围](LICENSE.md)。

## 项目导航

- [游戏规则](pet-arena/src/core/) · [桌面界面](pet-arena/src/renderer/) · [手机页面](pet-arena/public/mobile/) · [Electron 主进程](pet-arena/electron/)
- [游戏设计](docs/GDD.md) · [接口文档](docs/api/) · [美术与界面预览](previews/) · [开发约定](AGENTS.md)
- [v2.11.0 自测记录](docs/TEST-2.11.0.md) 记录了模拟手机、跨版本联机测试和仍需真机验证的场景。

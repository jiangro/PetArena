# 参与桌宠擂台开发

欢迎修复问题、改进界面、补充测试或提出新玩法。开始前请阅读[项目贡献许可](LICENSE.md)。如果改动涉及存档格式、联机兼容性或奖励规则，建议先在 [Issues](https://github.com/jiangro/PetArena/issues) 说明方案。

## 从 Fork 提交改动

1. 在 GitHub 点击 **Fork**，将自己的副本克隆到本地。以下示例中的 `YOUR_NAME` 换成你的 GitHub 用户名。
2. 从最新的 `main` 建立功能分支，一次处理一个问题。

```powershell
# 在个人副本中创建修复分支
git clone https://github.com/YOUR_NAME/PetArena.git
cd PetArena
git switch -c fix/mobile-layout
```

3. 参照[启动说明](README.md#本地开发)安装依赖，在 `pet-arena/` 下运行 `npm run typecheck` 和 `npm run build`。修改手机互联时运行 `node --test tests/phone.test.cjs`，界面改动请附截图或录屏。
4. 在仓库根目录用 `git status` 和 `git diff` 核对改动，再提交到个人分支。

```powershell
# 只暂存本次改动，示例路径按实际文件替换
git add pet-arena/public/mobile/style.css
git diff --cached
git commit -m "修复手机窄屏下的按钮布局"
git push -u origin fix/mobile-layout
```

5. 在 GitHub 发起 Pull Request，目标选择 **jiangro/PetArena 的 main**。说明解决的问题、改动内容和测试结果，有关联 Issue 时附链接。仓库所有者负责合并，`main` 和 `master` 不接受直接推送。

## 提交前检查

- 测试使用隔离进度，避免接触个人存档或真实玩家。
- 不提交私钥、授权文件、真实兑换码、个人存档、构建产物和依赖目录。截图中请遮挡二维码、令牌和个人信息。
- 沿用现有 TypeScript 和 CommonJS 风格，关键逻辑补充中文注释。接口变动同步更新 [docs/api](docs/api/)。
- 只提交有权贡献给本项目的内容，新增第三方素材或依赖时说明来源与许可。

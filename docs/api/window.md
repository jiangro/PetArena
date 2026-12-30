# V2.8.9 控制面板和对战窗口

## 调用约定

游戏主窗口的顶层文档通过 `window.petAPI` 调用预加载桥。方法均为 Electron IPC `invoke`。路径为下表中的通道名，无 HTTP 请求头、路径参数、查询参数或额外令牌。请求体只有一项位置参数，不传存档、坐标或任意尺寸。

| 接口名称与用途 | 路径 | 必填参数 | Promise 成功响应 |
| --- | --- | --- | --- |
| setMode 切换桌宠、面板和对战 | `win:mode` | `mode`，string，无默认值，枚举 `pet`、`panel`、`battle`，示例 `"battle"` | 必有 string，实际模式，枚举同左，示例 `"battle"`。相同模式保持当前窗口，其他未识别值回到 `pet` |
| battleSize 改变对战窗口尺寸 | `win:battle-size` | `direction`，string，无默认值，枚举 `smaller`、`larger`、`reset`，示例 `"smaller"` | 必有 boolean。`true` 表示已请求新的原生尺寸，`false` 表示未调整。没有嵌套字段或默认值 |
| panelSize 改变控制面板尺寸 | `win:panel-size` | `direction`，string，必填，无默认值。`smaller` 缩小、`larger` 放大、`reset` 还原，示例 `"reset"` | 必有 boolean，无默认值。`true` 表示已请求新的原生尺寸，`false` 表示未调整。没有嵌套字段 |

`panel` 和 `battle` 的最小尺寸均为 320×220。离开对应模式时分别在内存中记住实际尺寸，同一次运行再次进入时沿用。最小化时跳过记忆。`pet` 恢复为原位置的 240×240 固定窗口。单位为 Electron 设备独立像素。

| 模式 | 初始与 reset | 从小到大可选档位 |
| --- | --- | --- |
| panel | 840×620 | 320×220、420×310、560×413、700×517、840×620、1050×775、1260×930 |
| battle | 900×620 | 320×220、450×310、600×413、750×517、900×620、1125×775、1350×930 |

在当前显示器可用工作区范围内，选择宽高都不反向变化的邻档。拖边可得到非标准尺寸。还原时空间不足则适配工作区。缩放时尽量保持中心位置，不更换标签页、重置计时或写入存档。

## 请求及响应示例

```js
// 新会话首次进入对战，工作区能容纳默认尺寸。
await window.petAPI.setMode('battle');        // "battle"
await window.petAPI.battleSize('smaller');    // true，750×517
await window.petAPI.battleSize('reset');      // true，900×620
await window.petAPI.battleSize('reset');      // false，已为目标尺寸
await window.petAPI.setMode('panel');         // "panel"
await window.petAPI.battleSize('smaller');    // false，非对战窗口
await window.petAPI.panelSize('smaller');     // true，700×517
await window.petAPI.panelSize('reset');       // true，840×620
await window.petAPI.panelSize('reset');       // false，已为目标尺寸
```

## 失败响应

没有数字业务错误码。两种缩放方法在模式不匹配、已最小化、未知指令、达到可用档位边界或尺寸相同时返回 `false`。例如对战时调用 `panelSize("smaller")` 返回 `false`。非主窗口或非顶层框架调用任一接口均拒绝 Promise，错误为 `Error: 调用来源无效`，Electron 可添加通道名前缀。

# 山海契约接口增量 · v2.9.2

> v2.10.0 变动见[机铠与形态加成](mecha.md)及[完整示例](mecha-examples.json)。返回的 Save 可含 workshop。形态仅按当前穿戴增幅，机铠和异色不叠加，新增机关城与精通试炼。历史版本示例按原版本保留。

本页与[存档](save.md)、[闯关](expedition.md)、[联机](lan.md)和[礼包](gift.md)共同定义完整接口。没有新增 IPC 通道。下列调用均通过主窗口顶层页面的 `window.petAPI` 以 Electron `invoke` 发起，表内参数按位置传入。无 HTTP 请求头、路径参数、查询参数和登录令牌。其他窗口或子框架的请求会被拒绝。进度以本机 Windows 账户验证通过的存档为准。业务错误以 Promise 拒绝传递，无独立数字错误码，挑战失败也可能返回带原因的对象。

## v2.9.2 至尊契约切换

沿用下表 `loadSave()`、`saveData(data, action)` 的调用来源、权限、方法和响应。`save:save` 的 `{summon:12}` 仍只包含必填的整数目标编号，无新请求参数。形象页和契约页均使用此操作切换激活位。由主进程根据原存档 `pacts.signed` 和 `pacts.seals.direct` 的交集判定至尊资格，不接受客户端声明。旧档原有资格自动生效。

- 切入至尊神兽无需等待，不扣令。`changed` 更新为本次激活时间，`regularAt` 保留上次普通契约激活时间。切回普通宠物不改变以上状态。
- 换入普通契约时，若原激活位是至尊神兽，按 `regularAt` 计时，否则按 `changed` 计时。首次激活免费，已有激活位仍需扣一令。成功后清除 `regularAt`。旧档只记录最后一次激活，若该次为至尊切换且没有 `regularAt`，不额外施加普通冷却。
- 上述 Save 字段也适用于 `gift:use`、`pve:play` 返回的存档。不会改变队伍上限或对战席位要求。

```js
// 当前激活普通契约，已用至尊符签约烛龙，允许在冷却内零余额切换。
const data = await window.petAPI.loadSave();
Object.assign(data.pet, {templateId:12,element:'dark',lastSeen:Date.now()});
await window.petAPI.saveData(data,{summon:12}); // true
// 重复提交同一目标会拒绝，Error: 神兽已激活
```

## v2.9.1 自选召唤符

沿用本页鉴权，`loadSave()` 通过 invoke `save:load` 无参读取完整 [Save](save.md)。`saveData(data,action)` 通过 invoke `save:save` 传两个必填位置参数。data 为完整 Save，当前宠物编号不变。action 是必填对象，仅允许以下两字段，无默认值。成功返回布尔值 true。普通符和至尊符均从[授权 PA4 或 PA5 礼包](gift.md)获得，普通写档不能增发。`pve:play`、`gift:use` 响应中的 save 使用相同结构。

| 字段 | 类型和必填性 | 含义、限制、默认值和例值 |
| --- | --- | --- |
| action.seal | string，必填 | trial 永久开放指定试炼，royal 直接签约，例如 royal |
| action.target | number，必填 | 整数 12–16，编号见下，例 12 烛龙 |
| Save.pacts.seals | object，可选 | 未收到过符的旧档允许缺失，等同于两个累计量为 0、两个名单为空 |
| seals.trial | number，必填 | 普通符累计领取量，非负安全整数，初始 0，最多已领取礼包数乘 65535，例 2 |
| seals.royal | number，必填 | 至尊符累计领取量，范围同上，初始 0，例 1 |
| seals.opened | number[]，必填 | 使用普通符开通的目标，初始 []，最多 5 项且不超过 trial，例 [13] |
| seals.opened[] | number，必填 | 12–16 整数，不重复，无默认值，例 13 |
| seals.direct | number[]，必填 | 至尊符签约名单，初始 []，最多 5 项且不超过 royal，是 signed 的子集，例 [12] |
| seals.direct[] | number，必填 | 12–16 整数，不重复，无默认值，例 12 |

每种余量为累计量减对应名单长度。主进程原子扣除 1 张并记录目标。普通符不发令，后续胜利按原规则签约。至尊符直接签约并发 3 枚召唤令，保留原激活位、冷却和秘境进度。失败时不扣符。两种符都不授予专属信物。

```js
// 假设已领 1 张至尊符，烛龙未签约且当前不在对战中。
const data = await window.petAPI.loadSave();
data.pet.lastSeen = Date.now();
await window.petAPI.saveData(data, { seal:'royal', target:12 }); // true
// 若改用普通符开通白泽试炼，操作为 { seal:'trial', target:13 }。
```

再次使用同一目标会拒绝并报 `Error: 请选择尚未签约的神兽`，非法目标或类型同样拒绝。普通符重复开通报 `该神兽已可免费试炼`，余额为零报 `召唤符不足`，对战占用席位报 `对战中无法召唤`。复合操作或夹带换宠报 `存档操作与游戏规则不符`。无数字错误码。成功后再次读档可见 `{"trial":0,"royal":1,"opened":[],"direct":[12]}`，示例仅列 seals 对象。

## 受影响的调用

| 名称与目的 | 方法和路径 | 请求体、示例 | 成功响应与失败示例 |
| --- | --- | --- | --- |
| loadSave 读档 | invoke `save:load` | 无参数，`loadSave()` | 完整 Save，旧档允许缺少 pacts。解密失败时应用在开放接口前停止启动 |
| saveData 召唤 | invoke `save:save` | `saveData(data,{summon:14})`，两个参数均必填。data 为下述 Save，action 只能有一个 summon 字段 | `true` 已原子写入。未签约拒绝，`Error: 尚未签订契约` |
| saveData 佩戴称号 | invoke `save:save` | `saveData(data,{bag:'sovereign'})`，bag 必填字符串，枚举见存档页 | `true`，未集齐时无法佩戴 |
| playSolo 发起试炼 | invoke `pve:play` | `playSolo({type:'pact',target:14})`，唯一必填参数为动作对象 | 返回 match、warning，例见下。未达条件或重复签约报 `契约条件不符` |
| playSolo 选招或退出 | invoke `pve:play` | `playSolo({type:'cast',turn:1,slot:0})` 或 `playSolo({type:'retreat'})` | 回合返回 match、steps 和预警。终局另含 save、message。回合不符报 `请完成当前回合` |
| gift 预览及领取 | invoke `gift:use` | `gift(code,false)`、`gift(code,true)`，两个参数均必填。完整 PA3 签名串及布尔值，见[格式](gift.md) | 例见礼包文档。重复领取报 `GIFT_USED` |
| netChallenge 发起挑战 | invoke `net:challenge` | `netChallenge('192.168.1.8',pet,'team',plan)` | `{"ok":true,"role":"client"}`，旧版拒绝见下 |
| netAccept 确认邀请 | invoke `net:accept` | `netAccept(17,pet,123,plan)` | 成功返回 `true`，过期返回 `false`，本机未激活的队员报 `编队中有未激活的神兽` |

## 存档与召唤字段

`data` 为必填对象，包含[完整 Save](save.md#data-与读档结果-save)。`data.pet.templateId` 要和 summon 相同，`data.pet.element` 也要匹配。编号 12 烛龙 dark、13 白泽 light、14 饕餮 metal、15 麒麟 light、16 混沌 dark。旧档在启动时如已选未签约神兽，界面改用 0 和 fire。存档、闯关、礼包中的 Save 共用下表。

| 字段 | 类型及必填性 | 含义、默认值、限制和示例 |
| --- | --- | --- |
| action.summon | number，召唤时必填 | 上述五个整数之一，例如 14，无默认值 |
| pacts | object，旧档可缺省 | 契约簿，初始按以下默认值构造。页面上传的副本不能覆盖已验证的契约簿 |
| pacts.signed | number[]，必填 | 已签约模板，默认 []，最多 5 项，示例 [14,13] |
| pacts.signed[] | number，必填 | 无默认值，12–16 整数且不可重复，例如 14。须满足信物条件、普通符开通后获胜或至尊符直接签约 |
| pacts.active | number 或 null，必填 | 唯一激活位，默认 null，非空时必须属于 signed，例 14 |
| pacts.changed | number，必填 | 上次激活的 Unix 毫秒，非负安全整数，未激活为 0，否则大于 0 且不超过 pet.lastSeen，例 1798444800000 |
| pacts.regularAt | number，可选 | 仅激活至尊神兽且有已知普通契约计时时存在。Unix 毫秒正安全整数，不超过 changed，无枚举，例 1798444700000。缺省时，当前为至尊或无激活位表示没有普通冷却，否则使用 changed |
| pacts.earned | number，必填 | 累计获得召唤令，默认 0，非负安全整数，至少为签约数乘 3，例 6 |
| pacts.spent | number，必填 | 累计消耗，默认 0，非负安全整数，不超过 earned，例 1 |
| pacts.realmDay | number，必填 | 最近秘境首胜日，本机自然日 YYYYMMDD，默认 0 未领，例 20261229 |
| pacts.friendDay | number，必填 | 最近好友正常完赛日，格式同上，默认 0 未领，例 20261229 |

余额是 earned 减 spent。首次激活和切入至尊神兽免费，换入普通契约消耗 1 枚，两次普通契约激活间至少 1800000 毫秒。重复激活、冷却中、余额不足或对战中分别报 `神兽已激活`、`召唤冷却中`、`山海召唤令不足`、`对战中无法召唤`。普通切宠仍传 null，可选 0–11 或 active，非法模板报 `存档操作与游戏规则不符`。信物按[五种历史通关条件](../../GAMEPLAY.md#山海契约)推导，无独立可写数量。

```js
// 示例以前置试炼已通过、尚未激活且没有对战的存档为准。
const data = await window.petAPI.loadSave();
Object.assign(data.pet, { templateId:14, element:'metal', lastSeen:Date.now() });
await window.petAPI.saveData(data, { summon:14 }); // true
```

## 试炼与奖励

动作对象的 `type` 为必填字符串，新增枚举 `pact`，无默认值。`target` 为必填整数，枚举和示例同 summon。`cast` 的 turn、slot 及 `retreat` 沿用[单人动作](expedition.md)，不接受自报胜负。成功开局、实际出招、签约终局和激活后的完整字段见[由内存样本生成的请求与响应](pact-examples.json)。

`match`、`warning`、`steps[]`、`save`、`message` 及所有嵌套字段见[单人响应](expedition.md)与[战斗资料](lan.md)。试炼启用策略，`match.field` 为必有对象，无队伍。`active` 必填双整数数组，固定 [0,0]。`remaining` 必填整数 0–3，初值 0。可选 `weather` 为九系英文枚举，例 water，无天气时缺省。胜利消息例为「契约成立 · 饕餮 · 山海召唤令 +3」。战败或撤退不消耗信物，不写签约记录。时钟异常报「系统时间异常，请校准后重启」。

秘境每日首次胜利和好友正常击倒完赛各发 1 枚，后者在主进程确认原有 win、drops 回执后发放。每轮通关第 100 层另发 3 枚。旧档已有的最高层只用于信物资格。契约试炼与异色试炼不计每日秘境奖励。

## 联机增量

`net:start`、`net:profile`、`net:state`、发现事件、邀请、应战的请求字段、默认值、鉴权、成功和失败返回详见[联机接口](lan.md)。唯一新增的广播和握手字段为 `Profile.contracts` 及其列表映射 `Peer.contracts`，boolean，2.9.0 本机固定 true，旧端缺省 false。该值由主进程提供，不包含信物、余额、日期或签约名单。

协议 7 的 free 和 fair 保持兼容。team 及 shuffle 要求双方均支持契约。本机主进程按真实存档验证出战与替补，接收方验证接力阵容最多一只传说神兽。乱斗根据双方当前模板各自生成可抽池。已发现旧端的拒绝示例为 `{"ok":false,"reason":"乱斗和接力需双方升级至 2.9.0，每队限一只神兽"}`。手动挑战的握手不符时拒绝。

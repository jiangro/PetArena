# 单人闯关接口

> v2.10.0 变动见[机铠与形态加成](mecha.md)及[完整示例](mecha-examples.json)。返回的 Save 可含 workshop。形态仅按当前穿戴增幅，机铠和异色不叠加，新增机关城与精通试炼。历史版本示例按原版本保留。

## playSolo

2.9.1 的 `pve:play` 接受[普通符已开通](pacts.md)的目标，仍传 `{type:'pact',target:12}`。使用至尊符直接签约后不再受理该目标的试炼，拒绝时仍报「契约条件不符」。成功响应字段与以下样例相同。

自 2.9.0 起支持 [契约试炼、每日首胜和百层奖励](pacts.md)。仅已激活的传说神兽可作为玩家出战宠物，契约试炼与异色试炼的 type 不同。

v2.8.12 允许模板 12–16 携带合法本系技能进入秘境和挑战塔。请求方法与返回结构不变，`match.sides[].pet` 和 `steps[].skill` 的值域见[对战快照](lan.md)和[技能表](skills.md)。七处首领、普通塔层轮换与原六只异色试炼均保留原有范围，不应用策略天气和被动。新模板请求 `window.petAPI.playSolo({type:'trial',target:12})` 会拒绝并报「请先为当前宠物吞噬逆鳞」。

在主窗口顶层页面调用 `window.petAPI.playSolo(action)`，预加载脚本通过 Electron `invoke` 访问 `pve:play`。仅接受该窗口主框架的请求，要求启动写档已完成，使用当前 Windows 账户的加密存档。无 HTTP 请求头、路径参数、查询参数或额外令牌。战斗占用[本机对战席位](lan.md)，结算后用 `netLeave()` 释放。

2.8.0 开始，realm 与 tower 由主进程读取 [Save.bag 的穿戴记录](save.md#分类背包)。按 cleared 的 1、2、3 档分别加成 4%、7%、10%，同属性加成相加后对最终值四舍五入，再应用塔内强化。只修改本局我方快照，客户端无需传入任何装备字段。

每次秘境首通同时更新 cleared、bag.issued 和 bag.stock.chest，按该档解锁或提升唯一装备。首次过青丘普通时，新档的 issued 和未开箱数均由 1 变为 2。首通结算失败时不发箱，重复挑战不重复发放。满级仍获得食物和战利品。完整样例见下方。

## 2.8.10 异色试炼与百层奖励

沿用上方 `playSolo` 方法、路径、主窗口鉴权及下方完整请求、响应字段。无新增请求头、路径或查询参数。角色信息由主进程读取，胜负和目标不能随请求上报。

- `await window.petAPI.playSolo({type:'trial',target:6})` 开始一场同级单人试炼。`target` 为必填整数，限 6–11，无默认值，必须与当前已进化模板一致。切回原色后仍可试炼。试炼不使用装备或塔强化。目标和首领见[试炼表](../SHANHAI-VARIANTS.md)。
- 后续仍提交 `cast` 或 `retreat`。成功开场返回 `match` 和 `warning`。结算返回 `match`、`steps`、`message` 与 `save`。例如成功时 `message` 为「试炼完成 · 已解锁专属光环和入场动画」，`save.chroma.beasts["6"].trial` 为 true。未达标、撤退、战败或重复完成均无额外奖励。试炼不影响塔与秘境。
- 当塔进度由 99 胜至 100 时，同次保存使 `save.chroma.earned` 增加 1，`message` 为「百层登顶 · 烛龙逆鳞 +1 · 前往形象页吞噬」。历史补发、余额和枚举详见[存档接口](save.md)。[完整试炼请求、成功和失败示例](chroma-examples.json)。
- 失败沿用 Promise 拒绝，无数字码。例如未解锁时上述请求拒绝并给出 `Error: 请先为当前宠物吞噬逆鳞`。回合写入失败仍可重试。

## 请求体

唯一位置参数 `action` 是必填对象。下表各字段只在所列操作中必填，无默认值。等级、出战宠物、敌方技能、奖励和楼层都由主进程决定。

| 字段 | 类型 | 用途、限制和示例 |
| --- | --- | --- |
| type | string | 每次必填。`realm` 进入秘境，`tower` 下一层，`trial` 当前异兽试炼，`cast` 出招，`retreat` 撤退，`bless` 领取强化，`restart` 登顶后重开。例如 `realm` |
| index | number | realm 的整数关卡号 0–6，顺序为青丘、丹穴、流波、荒芜、昆仑、天之尽头、混沌。例如 4 |
| rank | number | realm 的整数难度，0 普通、1 困难、2 噩梦。例如 0。不能高于本关已通过的档数 |
| turn | number | cast 的当前回合正整数，首轮为 1，旧回合拒绝 |
| slot | number | cast 的技能槽整数 0–3，如 0。须有 PP，全部耗尽时只接受 −1 |
| key | string | bless 的强化标识，如 `bolt`，必须属于本轮 choices，枚举见下表 |

## 闯关进度

[Save](save.md) 的 `expedition` 是可选对象。旧档缺省等同于下列初值，第一次结算后保存。所有子字段均必填，均为整数或指定类型数组。

```json
{"cleared":[0,0,0,0,0,0,0],"best":0,"floor":0,"boons":[],"choices":[]}
```

| 字段 | 类型 | 用途、范围和示例 |
| --- | --- | --- |
| cleared | number[] | 长度 7，依 index 排列，每项 0–3，表示从普通起连续通过的档数。如 `[1,0,0,0,0,0,0]` |
| best | number | 最高已过层数，0–100，如 12 |
| floor | number | 本轮已过层数，0–best，如 3。100 时须重开 |
| boons | string[] | 本轮已选强化，最多 33 项，如 `["force"]`。数量为 floor 除以 3 向下取整，待选时少一项 |
| choices | string[] | 无待选时为空。每过 3 层保存 3 个不同的候选，如 `["bolt","drain","revive"]`，选择后清空 |
| boons[]、choices[] | string | force 破军、life 长生、armor 玄甲、speed 逐风、drain 汲灵、bolt 引雷、revive 涅槃。例 `life`。两数组合计涅槃至多一项 |

胜层原子保存。战败或撤退清空本轮塔进度，保留 best 和 cleared。未结算的场次仅在内存中。秘境三档分别首通发奖，重复通关或未胜不发。规则见[玩法说明](../../GAMEPLAY.md)。

## 响应

成功返回 Promise，值为对象。以下字段在相应阶段必填，其他阶段省略，无默认值。数组项和嵌套字段除明确标注外均必填。

| 字段 | 类型 | 阶段、含义与示例 |
| --- | --- | --- |
| match | object | realm、tower、cast、retreat 返回本场状态，结构见下表 |
| warning | string | 开战和非终局出招后返回预警，如「预计出招  火花」 |
| steps | object[] | cast 的有序回放，撤退为空数组。例见下方 |
| save | object | 终局、撤退、选强化及重开后返回已写入的完整 [Save 及其各级字段](save.md)，包含 expedition |
| message | string | 终局或撤退说明，如「首次通关 · 经验 +60 · 海苔饭团 ×1 · 普通九尾灵玉 · 灵宝箱 ×1」 |

| 嵌套字段 | 类型 | 业务含义、限制与示例 |
| --- | --- | --- |
| match.turn | number | 正整数，当前或结束回合，如 1 |
| match.seed | number | 本场随机数状态，无符号 32 位整数，如 123 |
| match.winner | number 或 null | 未分胜负 null，我方胜 0、敌方胜 1，如 0 |
| match.sides | object[] | 固定两项，0 我方、1 对手，如下方完整示例 |
| sides[].pet | object | 逐字段沿用 [BattlePet 与 skills 子字段](lan.md)。id 为 hero 或 guardian。hp、atk、def、spd 含本局修正。白泽使用模板 8 并轮转属性，烛龙使用模板 7，应龙可由 lv40 转入 lv50 |
| sides[].hp | number | 剩余生命整数，0 至 pet.hp，如 45 |
| sides[].pp | number[] | 和 skills 等长，1–4 个整数，各项 0 至技能 pp，如 `[20,20]` |
| sides[].barrier | number | 非负整数护盾值，初始 0，如 12 |
| sides[].effects | object | 初始 `{}`，生效的状态才有键，如 `{"burn":2}` |
| effects 各可选键 | number | 正整数剩余回合或待触发标记，例如 1。burn 灼烧、poison 中毒、regen 恢复、frozen 冰冻、immune 免疫冰冻、slow 麻痹、shield 护盾、broken 破甲、haste 加速、weak 威慑、fort 铁壁、rage 狂暴、focus 蓄力、guard 减伤、counter 反击。缺省无效果 |
| steps[].side | number | 事件归属，0 我方、1 对手，如 1 |
| steps[].log | string | 展示文本，如「引雷 −12」 |
| steps[].hp | number[] | 此事件后双方剩余生命，固定两个整数，各自范围同 sides[].hp，如 `[45,12]` |
| steps[].skill | object | 可选，仅技能事件含有。逐字段同 pet.skills[]，耗尽时允许 `struggle`，图标为空串、PP 为 0 |
| steps[].missed | boolean | 可选，常规回合事件中 true 表示未命中，false 表示未标记为未命中。额外强化事件可省略 |

## 调用与结果示例

[完整请求与成功响应样本](expedition-examples.json)由内存测试档运行生成，覆盖六类动作和所有嵌套字段。下列调用各自需要对应前置状态。

```js
// 普通青丘开战。下一次调用传入当前回合与有效槽位。
const first = await window.petAPI.playSolo({type:'realm',index:0,rank:0});
const result = await window.petAPI.playSolo({type:'cast',turn:first.match.turn,slot:0});
// 示例回放项，击败对手后另有终局说明。
const event = {side:0,log:'引雷 −12',hp:[45,12]};
```

无数字错误码。未满足条件时 Promise 拒绝，Electron 可能附带通道前缀。例：空进度请求 `{"type":"realm","index":0,"rank":2}` 得到 `Error: 请先通过上一难度`。

| 错误文本 | 原因 |
| --- | --- |
| 调用来源无效、请等待存档加载 | 非授权框架或启动写档尚未完成 |
| 对战席位正忙 | 正在练习、连接或战斗 |
| 请先通过上一难度、请先选择强化或重开 | 档位或关卡无效、塔已登顶或尚未选强化 |
| 请完成当前回合、无效的回合指令 | 重复进入、回合不符、技能无效或 PP 已耗尽 |
| 闯关指令无效 | 未开战就出招、提前重开或非法强化 |
| 存档操作与游戏规则不符、存档已被外部修改，请退出检查 | 进度校验或写档失败。其他系统写入错误同存档接口。本次结算未提交时保留原回合 |


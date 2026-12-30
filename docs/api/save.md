# 本机加密存档接口

> v2.10.1 的 Save 新增可选 `bag.gifts.parts`，各项定义及读写示例见[礼包接口](gift.md)。余额按[机铠公式](mecha.md)校验，领取不增加机关城胜场。普通保存沿用主进程持有的累计数。

> v2.10.0 变动见[机铠与形态加成](mecha.md)及[完整示例](mecha-examples.json)。返回的 Save 可含 workshop。形态仅按当前穿戴增幅，机铠和异色不叠加，新增机关城与精通试炼。历史版本示例按原版本保留。

仅允许主窗口顶层页面通过预加载的 `window.petAPI` 调用 Electron IPC。两个调用均无 HTTP 请求头、路径参数、查询参数、外部令牌或数字业务码。游戏依赖原 Windows 账户和 Electron 应用密钥。独立修改器在本机用专属密码解锁授权文件，密码和私钥均不通过 IPC 提交，游戏验签公钥与调级指令格式保持不变。

| 名称与用途 | 方法与路径 | 位置参数 | 成功响应 |
| --- | --- | --- | --- |
| loadSave 读取主进程快照 | invoke `save:load` | 无 | Save 对象，必有 |
| saveData 复核并保存一次游戏操作 | invoke `save:save` | data 和 action，均必填、无默认值 | 布尔值 true，表示已原子替换 |

启动时仅检查 `save.pa3`。不存在时提供初始快照。无法解密、签名不符或文件损坏时停止启动并提示「存档无法验证」，不会创建窗口或调用读档接口。已启动后读档无业务失败分支。保存异常使 Promise 拒绝，界面提示检查存档。失败示例为 `Error: 存档操作与游戏规则不符`。其他原因包括时钟回拨、请求时间与本机相差超过 5 秒、运行期间系统时钟与单调时钟偏差超过 5 秒、文件被外部修改和系统文件错误。

### 2.9.2 至尊契约

`save:save` 的 summon 操作对至尊符签约目标免除消耗与冷却。Save.pacts 新增可选 regularAt，详见[资格、字段约束与调用示例](pacts.md#v292-至尊契约切换)。

### 2.9.1 召唤符

沿用本页的存取权限和方法。新增 action.seal、action.target 和可选的 Save.pacts.seals。字段、约束、错误、请求与成功响应见[契约接口](pacts.md)。

### 2.9.0 传说神兽准入

新增可选 `Save.pacts`、操作 `{summon:14}` 和 `sovereign` 称号。详见[契约字段、校验与调用样例](pacts.md)。

### 2.8.13 饱食度与离线经验

沿用上表两个 IPC 接口、权限、请求参数、返回值及错误。下文完整 Save 中的 `pet.satietyAt` 也适用于 `gift:use` 和 `pve:play` 返回的存档。主进程只使用已验证的旧快照计算消耗，忽略页面传入的饱食度和结算起点。每满 450000 毫秒扣 1 点，最低为 0。挂机额外消耗独立计算。

正常退出时用最后成功的快照更新时间。下次 `boot` 按每小时 20 点累计未领取的经验，合计封顶 160 点，`claim` 成功后清零。离线不足 1 点不增加。失败保留上次成功的存档。

以下示例假设已完成启动，最初饱食度为 80，未挂机，旧档 `lastSeen` 为 1798444800000，当前时间为 1798445250000。省略字段沿用下文完整对象。

```js
const data = await window.petAPI.loadSave();
data.pet.lastSeen = 1798445250000;
await window.petAPI.saveData(data, null); // 成功返回 true
const {pet} = await window.petAPI.loadSave();
// 返回的 pet 中 satiety 为 79，satietyAt 和 lastSeen 均为 1798445250000
data.pet.lastSeen -= 1;
await window.petAPI.saveData(data, null); // 拒绝，Error: 存档操作与游戏规则不符
```

### 2.8.10 异色进化、切色与补发

沿用上表 `save:load` 和 `save:save` 的方法、路径、权限和成功返回。无额外令牌、请求头、路径参数或查询参数。下表补充必填位置参数 `data`（下文完整 Save）及 `action` 的字段。调用方不能指定掉落、消耗数量或试炼结果。

| 字段 | 类型及必填性 | 含义、默认值与示例 |
| --- | --- | --- |
| Save.chroma | object，可选 | 旧档缺失，首次 boot 后建立，例如 `{"earned":1,"beasts":{}}`。上传值忽略 |
| chroma.earned | number，必填 | 非负安全整数，最大 9007199254740991。只累计挑战塔及历史补发收入，默认 0，旧档最高 100 补 1。每轮胜过塔顶加 1。例 2 |
| chroma.beasts | object，必填 | 键为十进制字符串 6–11，依次对应应龙、朱厌、鹿蜀、夔牛、九尾狐、毕方。默认空对象，键数不得超过 earned 与 bag.gifts.scales 之和。例 `{"6":{"active":true,"trial":false}}` |
| beasts[id] | object，可选 | 键存在表示该模板已永久进化。缺失为未解锁。余额为 earned 加 bag.gifts.scales 再减已解锁数。v2.8.11 新增的礼包累计数量缺省按 0 计算，详见[礼包接口](gift.md) |
| beasts[id].active | boolean，必填 | 是否使用异色，首次吞噬 true，切回原色 false |
| beasts[id].trial | boolean，必填 | 是否通过对应试炼，默认 false，完成后 true |
| action.chroma | string，异色指令必填 | devour 消耗一枚首次进化，original 切回原色，wear 启用已解锁异色。无默认值，例 devour |
| action.target | number，异色指令必填 | 当前模板编号，整数 6–11，必须同时等于旧档和请求模板。无默认值，例 6 |

仅提交上述两个 action 字段。以已登顶的应龙为例，`await window.petAPI.saveData(data,{chroma:'devour',target:6})` 成功返回 `true`。`await window.petAPI.loadSave()` 的完整响应见[样例](chroma-examples.json)。再次吞噬、余额不足、切换到未解锁宠物后请求穿戴、模板不匹配或混入其他操作时拒绝，例 `Error: 存档操作与游戏规则不符`。无新增数字码。保存失败不会扣款或启用异色。

### 2.8.6 喂食与背包写入失败恢复

沿用上表的 `invoke save:save(data, action)` 和 `invoke save:load()`，权限、参数和返回类型不变。完整 Save、库存、食物及背包指令的逐字段约束和示例见下文。无新增错误码。写入、刷盘或原子替换失败时，主进程保留上次已提交快照，尝试清理本次临时文件，不自动重复扣款。

喂食页、右键苹果和背包共用一次提交。等待期间忽略重复点击，成功返回 `true` 后才更新数量和提示。非启动保存失败时，页面取消依赖失败操作的待写请求，以 `loadSave()` 的结果刷新。读取的是主进程的已提交快照，外部替换的磁盘文件不会自动载入。启动失败仍停止进入游戏。

| 拒绝示例 | 页面处理 |
| --- | --- |
| `Error: EBUSY: resource busy or locked`、`EPERM`、`EACCES` | 提示文件占用或无权限，解除后手动重试 |
| `Error: ENOSPC: no space left on device` | 提示空间不足，清理空间后重试 |
| `Error: 存档操作与游戏规则不符` | 恢复已保存进度并提示重试 |
| `Error: 系统时间异常，请校准后重启`、`Error: 存档已被外部修改，请退出检查` | 提示校准时间或退出检查 |

例如下方灵鱼示例若在替换文件时发生 `EBUSY`，`saveData` 拒绝，再调用 `await window.petAPI.loadSave()` 返回原 Save，其中 `inventory.fish` 仍为 1，`pet.exp` 为 0。解除占用后重新喂食，返回 `true`，重读得到库存 0、经验 30。通过喂食、领取离线经验或战斗奖励升至 50 级时，同次保存使 `idle.active` 为 `false`、`idle.since` 为 0。

### 2.6.2 和 2.8.1 保存时间校验

`window.petAPI.saveData(data, action)` 仍以 invoke 调用 `save:save`，请求权限、参数和响应结构同上。必填字段 `data.pet.lastSeen` 为安全整数毫秒时间戳，无默认值。主进程收到快照时，若页面时间领先 1–32 毫秒，会先等待本机时钟追上，最多等三次。实际提交仍要求时间在上次保存和当前主进程时刻之间，按原时间结算一次。不会重试磁盘写入。2.6.2 不含 2.8 的背包字段或操作。

例如主进程收到请求时为 1798444800000，已启动且上次保存时间更早。

```js
// 示例使用固定毫秒时间，实际页面取 Date.now()。
const data = await window.petAPI.loadSave();
data.pet.lastSeen = 1798444800010;
await window.petAPI.saveData(data, null); // 时钟追上后返回 true
data.pet.lastSeen = 1798444799999;
await window.petAPI.saveData(data, null); // 拒绝，Error: 存档操作与游戏规则不符
```

无新增错误码。超过等待范围而校验时仍在未来、等待后仍超前或时间倒退都拒绝。主进程的 5 秒时钟异常检测、存档验签及外部修改检查继续执行。

## data 与读档结果 Save

除标明可选外字段均必填。下面示例中的初始值也是新档默认值，时间戳采用实际创建时刻。养成规则在本机主进程执行，界面传递的等级、经验、分支和属性必须与重算结果一致，库存、倾向和挂机时间均取重算值。

```json
{
  "version": 1,
  "pet": {
    "name": "炽核", "level": 1, "exp": 0, "element": "fire",
    "satiety": 40, "intimacy": 0, "branch": null,
    "tendency": {"hp":0,"atk":0,"def":0,"spd":0},
    "size": 100, "tone": "none", "mirror": false, "showName": true,
    "avatar": null, "templateId": 0, "lastSeen": 1798444800000, "offlineExp": 0
  },
  "settings": {"alwaysOnTop":true,"opacity":1,"sound":true},
  "inventory": {"apple":3,"jerky":3,"milk":3,"nut":3,"spicy":2,"candy":0,"rice":1,"fish":1,"peach":1,"mushroom":1,"bao":1,"honey":1},
  "idle": {"active":false,"at":1798444800000,"since":0,"earned":0}
}
```

| 字段 | 类型与业务约束 |
| --- | --- |
| chroma | 可选 object，异色进化记录，逐字段定义见上方 2.8.10 章节 |
| bag | 可选 object，首次 boot 后补齐。结构与示例见下方分类背包。主进程忽略上传的余额、装备、称号及统计 |
| expedition | 可选 object，旧档缺失时按空进度处理。全部子字段与示例见[闯关进度](expedition.md#闯关进度)。saveData 忽略上传的闯关进度，沿用主进程记录。 |
| version | number，内部结构版本固定 1，独立于文件格式 |
| pet | object，当前角色 |
| pet.name / level / exp | string，1–8 个 UTF-16 单元 / number，整数 1–50 / number，本级非负整数经验，最大 16099，调级可保留超出当前升级门槛的经验 |
| pet.element / branch | string，fire、water、grass、bolt、ice、wind、dark、light、metal，读旧档时允许 normal，首次保存按模板映射 / null 或 string，flame、armor，10 级后可选择一次 |
| pet.satiety / intimacy / offlineExp | number，饱食度 0–100、非负亲密度、待领离线经验 0–160 |
| pet.tendency | object，hp、atk、def、spd 均为 number，依次为生命、攻击、防御、速度倾向，最低 −20 |
| pet.size / tone | number，整数百分比 60–160 / string，none、warm、cool |
| pet.mirror / showName | boolean，镜像与桌面佩戴称号显示开关，后者不影响联机资料 |
| pet.avatar / templateId | null 或 string，预留自定义图像 / number，内置形象整数 0–16，默认 0。9 夔牛、10 九尾狐、11 毕方、12 烛龙、13 白泽、14 饕餮、15 麒麟、16 混沌。例值 10，越界时拒绝整次保存 |
| pet.loadouts | 可选 object，默认未设置，按模板编号的十进制字符串 0–16 保存配招，例如 {"9":["shock","guard"]} |
| pet.loadouts[编号] | 可选 string[]，1–4 个不同的技能 ID，每项为本系或通用技能，如 shock。降级暂时过滤越级招式，空缺时采用自动推荐 |
| pet.lastSeen | number，保存时刻，毫秒整数，不超过主进程当前时间 |
| pet.satietyAt | number，可选，已结算自然消耗的截止时刻。非负安全整数，Unix 毫秒，≤ lastSeen。无枚举，缺省用原 lastSeen，例如 1798444800000 |
| settings | object，alwaysOnTop 和 sound 为 boolean，控制置顶和预留音效，opacity 为 number，透明度 0.3–1 |
| inventory | object，必填。各项为库存数量，字段见下表。示例见上方 Save |
| idle | object，active 为 boolean 挂机开关，at、since 为 number 毫秒结算及开始时间，未开始 since 为 0，earned 为 number 累计非负经验 |
| window | 可选 object，无默认值，x、y 均为必填 number 桌面像素坐标，如 {"x":120,"y":80}，由主进程独立维护 |

## 分类背包

2.8.0 沿用上方 loadSave 与 saveData 的路径、权限、头和参数约定。`save:load` 无参数，成功返回 Save。旧档或尚未启动的新档可缺少 bag，首次 `boot` 按现有通关档数初始化。`save:save` 传完整 data 及一个 action，成功返回布尔值 true。主进程按原存档计算增减，写入同一个加密文件。失败时 Promise 拒绝，不消费物品。

以下是新档启动后的 `Save.bag`。父对象存在时各字段必填。数量、计数为非负安全整数，最大 9007199254740991，另有上限的见表。

```json
{"stock":{"chest":1,"crystal":0},"issued":1,"worn":[],"title":null,"wins":0,"losses":0,"upset":false,"clutch":false}
```

| 字段 | 类型 | 含义和限制 | 默认值 | 示例 |
| --- | --- | --- | --- | --- |
| stock | object | 仅含下列两种库存，食物沿用 inventory | 见上 | `{"chest":0,"crystal":3}` |
| gifts | object，可选 | 礼包领取记录、宝箱及灵晶余额、累计领取的逆鳞和三种机铠零件数量，嵌套字段见[礼包接口](gift.md)。旧档缺省。普通保存忽略调用者传入的领取记录 | 无 | `{"ids":["0123456789abcdef0123456789abcdef"],"chest":1,"crystal":2}` |
| stock.chest | number | 未开箱数，0–issued | 初始 issued | 0 |
| stock.crystal | number | 灵晶，不超过 (issued − chest) × 3 | 0 | 3 |
| issued | number | 初始与首通累计发放箱数，1–22，不能超过 1 加七处 cleared 之和，补发时仅补差额。礼包不计在内 | 1 加已过档数 | 2 |
| worn | string[] | 0–3 个已解锁装备，同槽最多一个 | [] | `["jade","plate"]` |
| worn[] | string | 每项必填，取下列装备 ID | 无 | jade |
| title | string 或 null | 已达成称号 ID，空表示未佩戴 | null | bond |
| wins | number | 新版正常好友对战胜场 | 0 | 4 |
| losses | number | 新版正常好友对战负场 | 0 | 2 |
| upset | boolean | 曾击倒等级高于己方的好友，true 要求有胜场 | false | true |
| clutch | boolean | 曾以剩余生命大于 0 且不超过上限 10% 获胜，true 要求有胜场 | false | true |

背包操作的 action 是必填对象，只含 `bag` 一个必填 string，无默认值，取下表中的单个 ID。喂食仍用 `action.food`，配招仍用 `action.equip`。装备不改变好友战斗快照，详见[闯关](expedition.md)。装备解锁、称号条件及加成见[玩法说明](../../GAMEPLAY.md#背包与荣誉)。

| action.bag 枚举 | 效果 |
| --- | --- |
| chest | 扣 1 箱，获得 3 灵晶。2.8.7 起开箱与兑换均先消耗礼包余额，灵晶可合并支付，详见[礼包接口](gift.md) |
| rice、candy | 分别消耗 1、3 灵晶，增加对应食物 1 份 |
| jade、ember、drum、plate、antler、scale、eclipse | 对应秘境 0–6 的九尾灵玉、不灭火种、夔牛战鼓、朱厌战甲、白泽灵佩、应龙逆鳞、烛龙日冕。穿戴并替换同槽，再次选择卸下 |
| bond、buddy、dream、first、upset、clutch、explore、legend、summit、spectrum、sovereign | 依次为初遇山海、朝夕相伴、静修入定、初露锋芒、以弱胜强、绝地反击、秘境行者、山海至尊、百层之巅、六相归一、山海之主。再次选择摘下 |

```js
// 新档 boot 完成后，唯一的初始箱仅可开启一次。
const data = await window.petAPI.loadSave();
data.pet.lastSeen = Date.now();
await window.petAPI.saveData(data,{bag:'chest'}); // true
const next = await window.petAPI.loadSave(); // next.bag.stock 为 {chest:0,crystal:3}
next.pet.lastSeen = Date.now();
await window.petAPI.saveData(next,{bag:'chest'}); // 拒绝，Error: 物品未解锁或数量不足
```

无效 ID、未解锁或余额不足返回上述错误。混合多个操作拒绝并报告「存档操作与游戏规则不符」。胜负和成就由主进程按[联机结算](lan.md)记录，上传 action 不得添加 upset 或 clutch。

## 2.5.1 食物库存与喂食

`save:load` 响应与 `save:save` 的 data.inventory 共用下表。数量均为 0–9007199254740991 的整数，单位为份。仅经认证的旧六项库存可在读档时补齐六种新品。新格式缺少部分字段会导致校验失败。保存时以主进程持有的数量为准，界面不能指定增加数量。

| 字段 | 类型 | 必填 | 含义 | 新档默认 | 示例 |
| --- | --- | --- | --- | ---: | ---: |
| inventory.apple | number | 是 | 苹果 | 3 | 0 |
| inventory.jerky | number | 是 | 肉干 | 3 | 3 |
| inventory.milk | number | 是 | 牛奶 | 3 | 2 |
| inventory.nut | number | 是 | 铁核桃 | 3 | 4 |
| inventory.spicy | number | 是 | 辣条 | 2 | 1 |
| inventory.candy | number | 是 | 星光糖 | 0 | 0 |
| inventory.rice | number | 是 | 海苔饭团 | 1 | 1 |
| inventory.fish | number | 是 | 炭烤灵鱼 | 1 | 1 |
| inventory.peach | number | 是 | 瑶池仙桃 | 1 | 2 |
| inventory.mushroom | number | 是 | 山珍花菇 | 1 | 0 |
| inventory.bao | number | 是 | 鲜肉蒸包 | 1 | 1 |
| inventory.honey | number | 是 | 百花灵蜜 | 1 | 1 |

`action.food` 与 `action.drops[]` 的枚举为以上 12 个键名去掉 `inventory.` 前缀。效果和抽取概率见[喂食规则](../../GAMEPLAY.md)。每份新品使两项倾向各加 1。原饱食、经验和升级规则不变。

```js
// 示例从 1 级、0 经验、饱食度 40 且有一条灵鱼的已启动档案开始。
const data = await window.petAPI.loadSave();
data.pet.lastSeen = Date.now();
data.pet.exp = 30;
await window.petAPI.saveData(data, {food:'fish'}); // 返回 true，主进程扣除一份并计算倾向
// 再次使用空库存，Promise 拒绝并报告「存档操作与游戏规则不符」。
const next = await window.petAPI.loadSave();
next.pet.lastSeen = Date.now();
await window.petAPI.saveData(next, {food:'fish'});
```

## action 与示例

- `null` 仅修改展示与设置。字符串枚举有 boot 首次离线补算、touch 抚摸、evolve 进化、claim 领取、start 开始挂机、idle 结算、stop 停止。
- 喂食对象 `{"food":"apple"}` 的 food 为必填字符串，枚举取 inventory 键。
- 对战对象 `{"win":true,"drops":["milk","nut"]}` 的 win 为必填布尔胜负，drops 为必填字符串数组，每项取 inventory 键，获胜 2–4 个，失败为空。仅正常击倒产生奖励，胜负和掉落顺序必须与本机主进程的未领取记录一致，成功保存后立即消费。上述操作字段均无默认值。

```js
// 首次启动由游戏处理 boot。之后可更新外观，并使用当前时刻提交。
const data = await window.petAPI.loadSave();
data.pet.mirror = true;
data.pet.lastSeen = Date.now();
await window.petAPI.saveData(data, null); // true
// 直接把 data.pet.level 改为不同等级后原样提交会拒绝。
```

## 九系版本兼容

v2.8.12 沿用 PA3、现有鉴权和下文的保存方法。新增模板共享等级和分支，配招独立保存。模板 12–16 不接受异色指令。使用新编号或新招式后旧端不能回读。修改器仍只签发等级或礼包，保持原数据格式。

```js
// 已完成启动结算，示范切换烛龙和设置合法配招。每次提交前刷新存档及时间。
const dragon = await window.petAPI.loadSave();
Object.assign(dragon.pet,{templateId:12,element:'dark',lastSeen:Date.now()});
await window.petAPI.saveData(dragon,null); // true
const selected = await window.petAPI.loadSave();
selected.pet.lastSeen = Date.now();
await window.petAPI.saveData(selected,{equip:['darkLv1','tackle']}); // true
const invalid = await window.petAPI.loadSave();
invalid.pet.lastSeen = Date.now();
await window.petAPI.saveData(invalid,{equip:['lightLv1']}); // 拒绝，存档操作与游戏规则不符
```

## 保存配招

沿用上面的 invoke 路径、鉴权和 Save 请求体。action 只含必填字段 equip，类型为 string[] 或 null，无默认值。非空数组要求 1–4 个不同招式，每个 ID 必须属于当前模板本系或通用系且已解锁。null 恢复自动。由主进程写入对应模板，直接提交 data.pet.loadouts 不能更新记录。技能枚举及等级见 [技能表](skills.md)。

```js
// 当前形象为炽核，已完成启动结算。
const data = await window.petAPI.loadSave();
data.pet.lastSeen = Date.now();
await window.petAPI.saveData(data, {equip:['spark','tackle']}); // true
await window.petAPI.saveData(data, {equip:['water']}); // 拒绝，存档操作与游戏规则不符
```

每次操作必须单独提交。存档时间不得倒退。切换形象时同步提交对应 element，编号 0–16 依次为 fire、grass、water、fire、grass、water、water、fire、grass、bolt、ice、wind、dark、light、metal、light、dark。读入后先完成 boot 再进行配招。

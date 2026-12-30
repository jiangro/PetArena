# 局域网对战列表与挑战

> v2.10.0 变动见[机铠与形态加成](mecha.md)及[完整示例](mecha-examples.json)。返回的 Save 可含 workshop。形态仅按当前穿戴增幅，机铠和异色不叠加，新增机关城与精通试炼。历史版本示例按原版本保留。

这些接口由 Electron 预加载脚本仅向主窗口顶层页面通过 `window.petAPI` 提供。下表中的通道名即 IPC 路径。调用使用 `invoke`，订阅使用事件监听并返回取消订阅函数。各接口均无 HTTP 请求头、路径参数、查询参数或独立鉴权令牌。调用参数按表中顺序传递。网络层使用 UDP 24680 发现好友，TCP 24681 建立对战。

| 名称和用途 | 方法与通道 | 请求参数 | 成功返回或事件内容 |
| --- | --- | --- | --- |
| 发起挑战，列表和手动连接共用 | `netChallenge` 调用 `net:challenge` | 必填 `ip: string` 和 `pet: BattlePet`，可选 `rule` 和 `slots` 见下方 2.5 扩展 | 下文的挑战结果 |
| 查询连接和邻居 | `netState` 调用 `net:state` | 无 | 下文的连接状态 |
| 主动刷新邻居 | `netRefresh` 调用 `net:refresh` | 无 | `{ "ok": true, "wait": 1200 }`，必有布尔值 ok 表示已启动，整数 wait 为等待毫秒数 |
| 接收列表 | `onPeers` 订阅 `net:peers` | 必填回调 `(list: Peer[]) => void` | 必有数组 list，按名字排序，无好友时为 `[]` |
| 接收刷新人数 | `onNetRefresh` 订阅 `net:refreshDone` | 必填回调 `(info: { count: number }) => void` | `{ "count": 1 }`，必有非负整数 count，表示本轮确认的好友数 |

## 2.9.0 契约与组队

详见[契约接口](pacts.md)。协议 7 延续单挑兼容性。随机乱斗和接力要求双方均声明 contracts，接力阵容最多一只已激活的神兽。收藏上限增至 18。

## 2.8.13 九系对战与版本检查

2.8.12 与 2.8.13 使用相同的协议 7，四种模式均可互相挑战。下文升级提示中的版本号取自本地程序。

发现、挑战、应战、反连、回放均使用本页既有接口、权限及数据结构。当前协议为整数 7，无默认降级。模板和招式范围见下文及[九系技能表](skills.md)。2.9.0 乱斗从 0–11 和本人正在出战的神兽中抽取，双方不能重复。四种模式只允许同协议开局，保持手动应战。

- 本机 Profile、出站广播及匹配握手的 profile.protocol 为必填 number，示例 7。收到缺失协议的广播时列表按 0 展示。旧协议可被发现，挑战按钮禁用。旧客户端可能过滤超出其模板范围的广播。
- 使用下文合法的 pet 调用 `netChallenge('192.168.1.9',pet)`，同协议确认后返回 `{"ok":true,"role":"client"}`，已发现的协议 6 邻居返回 `{"ok":false,"reason":"请双方升级到 2.9.0 后对战"}`。未发现的手动地址仍要校验握手，协议不符时接收方返回 `{"t":"reject"}`。无跨协议对局或奖励。
- 可养成烛龙、白泽和首领使用独立的战斗身份。异色字符串仍为六位，新增模板统一展示原色。新模板名称、属性、被动、天气及倍率见[玩法说明](../../GAMEPLAY.md)。

## 2.8.5 三宠接力、天气与被动

以下扩展使用文首的主框架鉴权、调用方法及端口，无 HTTP 头、路径参数、查询参数或独立令牌。当前使用协议 7。以握手双方的 `profile.strategy` 决定是否采用[天气和被动](../../GAMEPLAY.md#天气与专属被动)。局域网资料不是账号认证，广播仅供列表提示。任一端缺少该能力时，原三种模式继续按经典规则结算，三宠接力拒绝开局。闯关接口不变。

### 接口与示例

见[完整握手、编队、开局和换宠示例](team-examples.json)。下表中 pet 是当前养成宠物，plan 是该文件中挑战者的 slots，邀请号举例为 17。所有操作都沿用下方邀请确认、席位、超时和失败处理，无新数字业务码。

| 接口与用途 | 方法与路径 | 请求示例 | 成功响应或事件 | 失败示例 |
| --- | --- | --- | --- | --- |
| netStart、netProfile 广播能力 | invoke `net:start`、`net:profile` | `netStart({id:'p1',name:'炽核',level:1,templateId:0})`、`netProfile({})` | 本机地址同下文，返回 Profile 增加 strategy，见样例 offer.profile | 监听异常时通过 netState 读取 listenError，如 EADDRINUSE |
| netState、onPeers 发现支持情况 | invoke `net:state`、监听 `net:peers` | `netState()`、`onPeers(console.log)` | state.peers 或事件数组中的 Peer 增加 strategy | 未发现好友返回空数组，旧端缺字段按 false |
| netChallenge 发起接力邀请 | invoke `net:challenge` | `netChallenge('192.168.1.9',pet,'team',plan)` | `{"ok":true,"role":"client"}` | `{"ok":false,"reason":"乱斗和接力需双方升级至 2.9.0，每队限一只神兽"}` |
| netAccept 以本机编队应战 | invoke `net:accept` | `netAccept(17,pet,123,plan)` | boolean true，收到 ready 后展示战斗 | 邀请过期或未匹配返回 false |
| onMessage 接收邀请、阵容、回合 | 监听 `net:message` | `onMessage(console.log)` | 回调收到 hello、ready、turn，返回取消订阅函数 | 异常阵容不发 ready，挑战方收到 `{"ok":false,"reason":"对方版本或出战资料异常"}` |
| netSend 选择后备 | invoke `net:send` | `netSend({t:'cmd',turn:1,cmd:{type:'switch',slot:1}})` | boolean true，消耗一次行动 | 选当前队员、已倒下、非接力、重复或过期返回 false |
| 设备发现 | UDP 24680 PETSCAN、PETHERE、PETBYE | 各帧顶层使用下文资料，含 strategy | 发现回复 PETHERE，离线时移出列表 | 非法发现包丢弃，不回复 |
| 接力握手及换宠 | TCP 24681，每行一个 JSON | 样例 offer、command | waiting 后接受返回样例 accept，指令由两端独立复算 | 非法握手返回 `{"t":"reject"}`，非法动作不记入回合 |

### 编队和回合字段

除标为可选的字段外，以下字段在对应情境中必填、无默认值。Profile、Peer、BattlePet、Skill、指令和奖励的原字段见下方各表。与常规邀请相同，profile 和 pet 为真实养成快照，先通过身份与成长校验。只允许存档中实际生效的本机配招，直接提交异常编队会拒绝 Promise 并报「无效的三宠阵容」或「宠物状态已变化，请重试」。远端按目录、所属属性和等级验证，不能指定队员面板。仅本次运行记忆编队，不增加存档字段。

| 字段 | 类型与必填性 | 含义、限制与示例 |
| --- | --- | --- |
| Profile.contracts、Peer.contracts | boolean，2.9.0 本机必带，旧端缺省 false | 表示双方可使用契约版抽签和编队规则，例如 true。用于广播、邀请和接受握手 |
| Profile.strategy、Peer.strategy | boolean，2.8.5 本机必带，旧端可省，默认 false | 是否支持策略规则，如 true。含发现广播、资料事件、邀请和接受时的 profile |
| rule、mode | string | 三宠接力固定 team。netChallenge 第三参数省略时为 free，netAccept 由邀请推断 |
| t | string | 接力网络邀请 matchOffer，应答 matchAccept。IPC 邀请 hello，开局 ready，提交 cmd，结算 turn |
| slots | Member[]，team 必填 | netChallenge、netAccept 第四参数以及双方握手中的有序队伍，恰好 3 项，首项首发，示例见链接 |
| slots[] | object | 队员，仅含以下两个字段，如 `{"templateId":6,"skills":["water","tackle"]}` |
| slots[].templateId | number | 0–16 的不同整数，例 6 对应应龙。双方可以选择同一宠物 |
| slots[].skills | string[] | 1–4 个互不重复的已解锁技能，按出招顺序，如 `["water","tackle"]` |
| slots[].skills[] | string | 对应模板本系或通用[技能 ID](skills.md)，如 water |
| ready.strategy | boolean，新版必填 | 协商结果，如 true，缺失视为经典。自由局挑战方使用 accept.profile.strategy |
| ready.teams | BattlePet[][]，仅 team 必填 | 两队的六个快照，由主进程生成，完整例见链接 |
| ready.teams[] | BattlePet[] | 顺序为应战方、挑战方，各含三个有序成员 |
| ready.teams[][] | object | [BattlePet](#挑战)，包括 skills 各项。同队 id 为玩家 ID、level 为实际等级、name 为模板名称，其余为标准成长值。ready.fighters 为双方首发 |
| cmd.type、cmd.slot | string、number | switch 时 slot 是 0–2 整数队内位置，如 1。不能用 skill 发送换宠编号 |
| turn.picks[] | number | 本机回放的动作整数。−1 为挣扎、0–3 为技能槽、4–6 为队内位置加 4。例 5 对应第 2 只 |

主动换宠先于攻击，补位不占用下一回合。双方从相同种子和动作重算天气、天赋、队员生命、PP 和状态，不接收自报战果。中途击倒没有奖励，最后一只倒下才产生一次 reward。clutch 取获胜方最终在场队员生命。

## 2.8.10 异色外观

沿用下表列出的接口、方法、路径、鉴权、完整请求和返回结构。无新增请求头、查询参数、路径参数、令牌或错误码。当前使用协议 7。下表列出新增字段，其他字段沿用本页说明。

| 字段 | 类型与必填性 | 格式、默认值与示例 |
| --- | --- | --- |
| Profile.colors、Peer.colors | string，本版主进程生成，旧端及调用方可省略 | 固定六位，依次表示应龙、朱厌、鹿蜀、夔牛、九尾狐、毕方。每位 0 原色、1 异色、2 已通过试炼的异色。例 `100020`。缺少或异常按 `000000` 展示 |
| ready.colors | string[2]，新版 ready 事件必填。其他事件不要求 | 下标 0 应战方、1 挑战方。每项格式与默认值同上。例 `["100020","000100"]` |

主进程在 `net:start` 和 `net:profile` 中忽略界面上传的外观，只根据保存成功的进度重算。沿用下面的 `netProfile({})` 调用，成功时返回完整 Profile，例如下方示例增加 `"colors":"100020"`。发现广播、对端列表和握手 profile 也携带该字段。`onMessage(console.log)` 订阅的 ready 示例见下文，增加上述数组。无法识别的外观不影响匹配、校验或战斗结果。协议或出战信息错误时握手仍返回 `{"t":"reject"}`。旧版只显示原色，旧版若不支持 17 种收藏会忽略超出其上限的荣誉摘要。

## 2.8.0 荣誉榜与称号

使用协议 7。与 2.6.1 不可互相邀请。鉴权和调用方法同本页相应接口，无新增请求头、路径参数或查询参数。

| 接口、方法和路径 | 请求示例 | 成功结果和异常处理 |
| --- | --- | --- |
| 启动广播 invoke `net:start` | `netStart({id:'p1',name:'炽核',level:1,templateId:0})` | 返回下方本机连接资料，广播附 honors。监听失败见 netState |
| 刷新资料 invoke `net:profile` | `netProfile({})` | 返回下方完整 Profile，忽略传入的 honors。主进程由加密进度重算 |
| 查询与订阅 invoke `net:state`、监听 `net:peers` | `netState()`、`onPeers(console.log)` | 见状态响应中的 peers 和每一项 Peer。无在线好友时列表为 `[]` |
| 发现 UDP 24680 和对战握手 TCP 24681 | PETSCAN、PETHERE、PETBYE 的顶层资料及 offer、matchOffer、accept、matchAccept 的 profile | 下方 Profile 示例适用，honors 不参与出战验证。错误握手仍返回 `{"t":"reject"}` |
| 战斗订阅 监听 `net:message` | `onMessage(console.log)` | hello、accept 携带对端 profile，turn 增加下方奖励标志，无效对战不发正常击倒奖励 |

`Profile.honors` 和 `Peer.honors` 为 object，本机新版广播必带，对端及界面输入可省，默认缺失。内部字段全部必填，无协议默认值。计数均为非负安全整数，最大 9007199254740991，另有上限见表。统计仅供展示，按指标降序，同分并列。各设备独立提供，旧设备不补零。

| honors 子字段 | 类型 | 含义与限制 | 示例 |
| --- | --- | --- | --- |
| wins | number | 新版正常击倒胜场 | 4 |
| losses | number | 新版被击倒负场 | 1 |
| tower | number | 最高通关层数，0–100 | 42 |
| bond | number | 当前亲密度 | 123 |
| collection | number | 已获得装备和称号的种类数，接收范围 0–18 | 5 |
| title | string | 已佩戴的[称号](save.md#分类背包)中文名，空串表示没佩戴。接收 0–8 个 U+4E00–U+9FFF 字符 | 秘境行者 |

例如 `{"wins":4,"losses":1,"tower":42,"bond":123,"collection":5,"title":"秘境行者"}`。若 tower 为 101、缺少字段或类型错误，忽略整组摘要，好友仍保留在对战列表。无独立错误码。

## 2.6.1 好友挑战确认

仅限文首授权页面调用。协议 7 的列表挑战、手动邀请码和反向连接都走相同的确认流程。未开战不计胜负、不给奖励。所有方法使用位置参数，省略参数仅限下表标注的情形。无数字错误码，非法来源统一拒绝 Promise 并报告「调用来源无效」。

| 名称与用途 | 方法与 IPC 路径 | 请求示例及成功返回 | 失败示例及原因 |
| --- | --- | --- | --- |
| netChallenge 等待对方明确同意 | invoke `net:challenge` | `netChallenge('192.168.1.9',pet,'free')` → `{"ok":true,"role":"client"}` | `{"ok":false,"reason":"对方已拒绝挑战"}`，详见下文 |
| netAccept 确认当前邀请 | invoke `net:accept` | `netAccept(17,pet,123)` → 布尔 `true`，成功发送应战 | 布尔 `false` 表示邀请过期、不匹配、已处理、配招或种子非法、发送失败。快照与档案不符拒绝 Promise，报「宠物状态已变化，请重试」 |
| netReject 拒绝当前邀请 | invoke `net:reject` | `netReject(17)` → 布尔 `true`，本机已拒绝并释放席位 | `false` 表示无对应邀请或已开战 |
| netCancelInvite 撤回自己发出的挑战 | invoke `net:cancelInvite` | `netCancelInvite()` 无请求体 → 布尔 `true`，终止待处理连接 | `false` 表示无待处理挑战，已开战时不影响当前对局 |
| onMessage 订阅送达、邀请、关闭与开局 | 监听 `net:message` | `onMessage(console.log)`，必填回调函数接收一个对象，返回取消订阅函数。例 `{"t":"waiting"}` | 非法邀请不发 hello，挑战者收到 `{"ok":false,"reason":"邀请不兼容，请双方升级到 2.8.0"}` |

### 确认参数与事件

除特别说明外下列字段均必填，无默认值。示例所用 pet、profile 及其子字段分别见下方 BattlePet、Profile 表。操作只使用属于本机的邀请号。

| 字段 | 类型 | 含义、范围与示例 |
| --- | --- | --- |
| netAccept、netReject 第一个参数 inviteId | number | 本机递增正整数，例如 17，取自本次 hello，失效后不得复用 |
| netAccept 第二参数 pet、第三参数 seed | object、number | 当前宠物完整 BattlePet 和 0–2147483646 的整数种子，例如下文 pet、123。第四参数 slots 见模式字段 |
| netChallenge 参数与响应 | 见下文 | ip、pet、rule、slots 及返回值 ok、role、reason 的类型、范围和默认值见挑战与模式字段 |
| msg.t | string | 收到 `waiting` 表示邀请送达，`hello` 为待确认邀请，`inviteClosed` 关闭指定邀请，`ready` 和 `accept` 表示实际开战 |
| msg.inviteId | number | 仅 hello、inviteClosed 必填。本机邀请号，例如 17 |
| hello.profile、hello.pet、hello.mode | object、object、string | 挑战方完整 Profile、BattlePet 和模式，示例见下方握手。mode 可取 free、fair、shuffle、team |
| inviteClosed.reason | string | 必填，decline 本人拒绝、expired 邀请超时、withdrawn 对端撤回或断开。例 `{"t":"inviteClosed","inviteId":17,"reason":"expired"}` |

收到合法 offer 或 matchOffer 后，应战方发送 TCP 行 `{"t":"waiting"}` 并开始 30 秒确认期。该帧只表示送达。应战方点接受后才发 accept 或 matchAccept，进入首回合 60 秒计时。挑战方须先收到 waiting，才接受应战帧。拒绝发送 `{"t":"decline"}`，超时发送 `{"t":"expired"}`。这三种控制帧都只有字段 t，必填字符串，取对应示例固定值。撤回关闭对应连接。上述控制帧只在握手阶段处理。

挑战方等回执 5 秒，收到后最多再等 32 秒，含传输余量。netChallenge 失败时 ok 固定 false，reason 可为「未收到邀请回执，请确认双方均已升级到 2.8.0」「对方已拒绝挑战」「对方未在 30 秒内应战」「挑战已取消」「对方已断开连接」「等待应战超时」。其他连接错误见下文。拒绝、超时或断开后可立即重新发起。

## 2.5 对战扩展

沿用文首 IPC 鉴权和参数约定。以下示例中的 `pet` 为下文完整的 Lv.1 火系 BattlePet，`profile` 为资料与对战 IPC 中的同名示例。所有新增参数均为位置参数，不使用请求头、路径参数或查询参数。失败沿用布尔值、原因文本或 IPC 异常，无数字业务码。

| 接口名称与用途 | 请求方法与路径 | 请求及成功示例 | 失败示例 |
| --- | --- | --- | --- |
| netPractice 占用练习席位 | invoke `net:practice` | `netPractice()` 无请求体，返回布尔 `true` | 已在闯关、练习、握手、反连或对战时返回 `false` |
| netLeave 释放当前席位 | invoke `net:leave` | `netLeave()` 无请求体，返回布尔 `true`，可重复调用 | 闯关未结算返回布尔 `false`，非主窗口调用拒绝 Promise，错误「调用来源无效」 |
| netStop 停止联机服务 | invoke `net:stop` | `netStop()` 无请求体，返回布尔 `true` | 闯关未结算返回布尔 `false`，非法来源报「调用来源无效」 |
| netChallenge 选择规则发起挑战 | invoke `net:challenge` | `netChallenge('192.168.1.9',pet,'fair',['spark','guard','heal','unity'])` 返回 `{"ok":true,"role":"client"}` | `{"ok":false,"reason":"模式或竞技配招无效"}`，其他错误见挑战章节 |
| netAccept 以本机预设应战 | invoke `net:accept` | `netAccept(17,pet,123,['spark','guard','heal','unity'])` 返回布尔 `true` | 配招不合法或不处于待应战状态返回 `false`，真实档案不符时拒绝 Promise |
| onMessage 接收新模式阵容 | 事件 `net:message` | `onMessage(console.log)`，新模式收到下方 ready 示例 | 模式不符时不发送 ready，挑战方收到 `{"ok":false,"reason":"对方版本或出战资料异常"}` |

### 模式字段

| 字段 | 类型与必填性 | 取值、默认、含义与示例 |
| --- | --- | --- |
| netChallenge 第三参数 rule | string，可选 | free 自由局（默认）、fair 公平竞技、shuffle 随机乱斗、team 三宠接力，例如 `'fair'` |
| netChallenge 与 netAccept 第四参数 slots | fair 必填 string[]，team 必填 Member[]，其余模式省略 | 无默认值。team 见上方编队表，fair 为四个不同的技能 ID，按按钮顺序排列，例如 `['spark','guard','heal','unity']` |
| fair 的 slots[] | string，必填 | [技能枚举](skills.md)中该模板满级可用的本系或通用 ID，至少一个技能 power 大于 0，例如 spark |
| Profile.variants、Peer.variants | boolean，新版广播必填 | 支持两种扩展玩法时为 true。缺省按 false 处理。协议号不匹配时所有对战都禁用 |
| hello.mode | string，必填 | 本机按握手生成 free、fair、shuffle 或 team，无默认值，示例 fair。netAccept 使用已记录的模式 |
| ready.t / ready.mode | string，均必填 | 固定 ready，模式为 free、fair、shuffle 或 team，例如 shuffle，均无默认值 |
| ready.seed | number，必填 | 本局种子，整数 0–2147483646，例如 123，无默认值 |
| ready.fighters | BattlePet[]，必填 | 恰好两个出战快照，依次为应战方、挑战方，无默认值。每个元素及技能字段逐级沿用下方 BattlePet 表。自由局使用实际养成数据，team 为首发，fair 与 shuffle 的 level 固定 50，form 固定 lv50，skills 恰好四项 |

### 握手和本机事件示例

TCP 24681 直连或反连后仍按行传输 JSON，使用协议 7 的来源、身份与真实档案校验。新模式使用单独的帧名，旧版不会误开自由局。新模式请求与响应中的 t、mode、profile、pet 必填。t 为下例固定字符串，mode 必须是 fair、shuffle 或 team 并在响应原样返回。profile 和 pet 始终对应真实养成，嵌套字段按下文定义。slots 规则同上，seed 仅应答必填。对端忙碌或校验失败分别返回 `{"t":"busy"}`、`{"t":"reject"}`。已发现的旧版不发送新模式邀请，返回 `{"ok":false,"reason":"请双方升级到 2.9.0 后对战"}`。

```js
// 以两个同为火系的玩家演示，区分身份，临时战斗档案由双方各自在本机创建。
const { byId } = await import('./src/core/catalog'); // 在游戏代码中引用同一份技能表
const slots = ['spark','guard','heal','unity'];
const guest = { ...pet, id:'p2' };
const invite = { t:'matchOffer', mode:'fair', profile:{...profile,id:'p2'}, pet:guest, slots };
const response = { t:'matchAccept', mode:'fair', profile, pet, slots, seed:123 };
// 应战方先收到 hello，双方主进程复算后再向各自界面发送 ready。
const hello = { t:'hello', inviteId:17, mode:'fair', profile:invite.profile, pet:guest };
// 示例在项目中从技能表取完整条目，实际 IPC 传送的是完整数组。
const skills = slots.map(id => ({ ...byId.get(id) }));
const left = { ...pet, level:50, form:'lv50', hp:290, atk:110, def:57, spd:59, skills };
const ready = { t:'ready', mode:'fair', seed:123, fighters:[left,{...left,id:'p2'}] };
```

公平局仅用模板基础成长。乱斗按同一种子抽两只不同形象，各抽本系攻击、通用攻击、辅助和任一剩余合法招式。两端在本机生成阵容，网络不接受 ready。联机奖励按真实等级计算。[闯关](expedition.md)与练习共用席位。未结算时先通过闯关接口撤退，结算后调用 netLeave 释放席位。练习仅广播忙碌，不建立战斗连接，不能通过 netSend 领经验或物品。练习时 netState 的 role 为 null、connected 为 false。

## 挑战

`ip` 是目标标准 IPv4 地址，如 `192.168.1.9`。界面从邀请码中取出 IP，端口固定。目标为本机网卡地址或回环地址时，不发送握手。来自本机的入站连接也会关闭。已有对战时优先返回占用提示。

| 结果字段 | 类型和必填条件 | 含义和示例 |
| --- | --- | --- |
| ok | boolean，必有 | 已收到经校验的应战消息，如 `true` |
| role | string，成功时必有 | 发起方固定为 `client` |
| reason | string，失败时必有 | 无数字业务码，返回下列原因文本 |

失败对象均以 `ok: false` 和必填字符串 `reason` 表示，不另设数字码。原因包括正在对战中、不能挑战自己、地址格式错误、双方需升级、对方忙碌、发送失败、挑战已取消、应战断开、版本或出战资料异常和应战超时。直连超时或系统错误附目标或错误码，反连失败补充本机未监听、刷新升级建议或反连超时。示例为 `{"ok":false,"reason":"请双方升级到 2.9.0 后对战"}`。本机快照与当前存档不符时 IPC 拒绝并报「宠物状态已变化，请重试」。

### 请求示例

以下示例使用渲染进程的战斗快照。字段均必填，无默认值。等级、形态和技能范围为当前游戏生成的取值，主进程校验并重新生成快照。

```js
// 将当前桌宠的战斗快照发给好友，连接自己时不会发送。
const pet = {
  "id": "p1",
  "name": "炽核",
  "level": 1,
  "element": "fire",
  "templateId": 0,
  "form": "lv1",
  "hp": 45,
  "atk": 12,
  "def": 8,
  "spd": 10,
  "skills": [
    {
      "id": "spark",
      "name": "火花",
      "element": "fire",
      "power": 40,
      "accuracy": 100,
      "pp": 15,
      "priority": 0,
      "unlock": 1,
      "fx": "spark",
      "desc": "火属性弹丸，克制草属性",
      "target": "enemy",
      "icon": "skills/spark.webp"
    },
    {
      "id": "tackle",
      "name": "冲撞",
      "element": "normal",
      "power": 40,
      "accuracy": 100,
      "pp": 20,
      "priority": 0,
      "unlock": 1,
      "fx": "tackle",
      "desc": "普通属性基础攻击，稳定但威力一般",
      "target": "enemy",
      "icon": "skills/tackle.webp"
    }
  ]
};
await window.petAPI.netChallenge('192.168.1.9', pet);
```

| BattlePet 字段 | 类型 | 含义、取值与示例 |
| --- | --- | --- |
| id | string | 本机玩家标识，如 `p1` |
| name | string | 宠物名，界面最多 8 个字符，如炽核 |
| level | number | 等级 1–50，如 1 |
| element | string | 属性代码，`bolt`、`ice`、`wind`、`fire`、`grass`、`water`、`dark`、`light`、`metal`，如 `fire` |
| templateId | number | 内置形象整数索引 0–16。0–5 保持原顺序，6 应龙、7 朱厌、8 鹿蜀、9 夔牛、10 九尾狐、11 毕方、12 烛龙、13 白泽、14 饕餮、15 麒麟、16 混沌。例如 9。决定对应的战斗属性，映射见 [存档说明](save.md) |
| form | string | 形态键，取 `lv1`、`lv5`、`lv10f`、`lv10d`、`lv15`、`lv20`、`lv30`、`lv40`、`lv50`，如 `lv1` |
| hp / atk / def / spd | number | 生命、攻击、防御、速度，分别如 45、12、8、10 |
| skills | object[] | 1–4 个同系或通用技能，不能重复或越级，所有参数与[技能表](skills.md)一致，示例见上 |
| skills[].id / name | string | 技能标识和名称，如 `spark` 和火花 |
| skills[].element | string | 技能属性，取值同 element，通用技能为 normal，如 `fire` |
| skills[].power / accuracy | number | 威力和命中率百分数，如 40、100 |
| skills[].pp / priority | number | 使用次数和出手优先级，如 20、0 |
| skills[].unlock | number | 解锁等级 1–50，例如 1 |
| skills[].target | string | 目标 self 或 enemy，例如 enemy |
| skills[].desc | string | 技能说明，例如「火属性弹丸，克制草属性」 |
| skills[].icon | string | 本地相对路径，例 skills/spark.webp |
| skills[].fx | string | 特效标识，如 `spark` |

成功示例为 `{"ok":true,"role":"client"}`。假设本机地址为 `192.168.1.8`，调用 `netChallenge('192.168.1.8', pet)` 的失败响应为 `{"ok":false,"reason":"不能挑战自己"}`。

## 状态、列表与刷新

玩家 ID 与本机一致，或来源属于本机网卡、回环地址时，忽略该广播。名字相同不会触发过滤。刷新开始时标记旧记录，1.2 秒后移除未回显本轮探测号的邻居。查询和刷新没有独立业务错误码或失败响应。未发现好友时仍成功，列表为 `[]`，完成事件为 `{"count":0}`。

```js
// 先订阅再刷新，以便同时收到列表和最终人数。
const offList = window.petAPI.onPeers(list => console.log(list));
const offDone = window.petAPI.onNetRefresh(info => console.log(info));
await window.petAPI.netRefresh();
await window.petAPI.netState();
```

状态响应示例中的 `peers` 数组也展示了列表事件的元素格式。

```json
{
  "role": null, "connected": false, "listening": true, "listenError": "", "ips": ["192.168.1.8"], "code": "192.168.1.8:24681",
  "peers": [{
    "id": "p2", "name": "炽核", "level": 1, "templateId": 0, "ip": "192.168.1.9",
    "ts": 1798444800000, "version": "2.8.13", "protocol": 7, "variants": true, "busy": false, "listening": true, "form": "lv1", "element": "火",
    "status": "在线", "fresh": true, "honors":{"wins":0,"losses":0,"tower":0,"bond":0,"collection":1,"title":""}
  }]
}
```

| 字段 | 类型 | 必填 | 含义、默认值和示例 |
| --- | --- | --- | --- |
| role | string 或 null | 是 | 主机 `host`、挑战方 `client`，未连接为 `null` |
| connected | boolean | 是 | 是否持有对战连接，如 `false` |
| ips | string[] | 是 | 本机非内部 IPv4 地址，如 `["192.168.1.8"]`，无地址时为空数组 |
| code | string | 是 | 首个本机地址和固定端口，如 `192.168.1.8:24681`，无地址时为 `127.0.0.1:24681` |
| peers | Peer[] | 是 | 已发现的其他桌宠，示例见上 |
| peers[].id | string | 是 | 对方玩家标识，如 `p2` |
| peers[].name / level / templateId | string / number / number | 是 | 含义与 BattlePet 同名字段一致，空名显示无名桌宠，缺少名字、等级、形象的广播丢弃 |
| peers[].ip | string | 是 | UDP 来源 IPv4，如 `192.168.1.9` |
| peers[].ts | number | 是 | 最后收到广播或回包的毫秒时间戳，如 1798444800000 |
| peers[].version | string | 否 | 版本，如 `2.5.0`，缺失时为空串，旧协议只展示升级提示 |
| peers[].form | string | 否 | 同 BattlePet 形态键，默认 `lv1` |
| peers[].element | string | 否 | 属性显示文本，如火、草、水、雷、冰、风、暗、光、金，缺失时为空串 |
| peers[].status | string | 否 | 在线、挂机修炼中、挂机暂停，默认在线 |
| peers[].fresh | boolean | 否 | 常规发现为 `true`，刷新时未确认的记录为 `false` |
| listening | boolean | 是 | 本机 TCP 是否监听，初始 false，成功 true |
| listenError | string | 是 | 本机系统错误如 EADDRINUSE 或 LISTEN_FAILED，默认空串 |
| peers[].protocol | number | 是 | 对战协议整数，新版 7，未知 0 |
| peers[].busy | boolean | 是 | 应战方等待确认、正在对战或练习时 true，默认 false |
| peers[].listening | boolean | 否 | 对端监听结果，如 true，旧版可省略，不能证明防火墙已允许入站 |

## 资料与对战 IPC

沿用文首的调用方式、请求头、鉴权与参数约定。以下字段除标注外均必填，无隐含默认值。对应示例使用上面的 pet 和状态示例。

| 名称和用途 | 方法与路径 | 请求与成功示例 | 失败示例 |
| --- | --- | --- | --- |
| netStart 启动联机 | invoke `net:start` | `netStart({id:'p1',name:'炽核',level:1,templateId:0})` 返回 `{"id":"p1","ips":["192.168.1.8"],"port":24681,"code":"192.168.1.8:24681","version":"2.8.13","protocol":7}` | 监听失败仍返回资料，通过 netState 读取 `{"listening":false,"listenError":"EADDRINUSE"}` 等状态字段 |
| netProfile 刷新资料 | invoke `net:profile` | `netProfile({})` 返回下文 Profile | 无独立业务失败响应，忽略界面自填等级 |
| netAccept 确认应战 | invoke `net:accept` | `netAccept(17,pet,123)` 返回布尔 true | 非主机或发送失败返回 false，快照不符拒绝 Promise |
| netSend 发送选招或认输 | invoke `net:send` | `netSend({t:'cmd',turn:1,cmd:{type:'skill',slot:0}})` 返回布尔 true | 未连接、过期、重复提交、无可用 PP、伪造结算或无效类型返回 false |
| onMessage 收取握手或对战事件 | 订阅 `net:message` | `onMessage(console.log)` 的回调接收下述对象 | 非法握手不分发，对战断线用 cancel，等待应战时断开用 inviteClosed 或 netChallenge 失败结果 |
| onNetEnd 结束当前连接 | 订阅 `net:end` | `onNetEnd(console.log)` 收到 `{"who":"client"}`，who 必填字符串 host 或 client | 过期连接不回调 |

netStart 传入对象含 id、name、level、templateId，其余 Peer 字段可省略。主进程只采用首次玩家 id。返回 id、ips、code、version 见上文同名字段，port 是固定整数 24681。protocol 是必填数字，固定整数 7，例如 7。列表使用返回的协议号判断能否挑战，协议 6 及更早的客户端无法参与好友对战。netProfile 接受任意部分 Peer，返回 Profile，由主进程从当前存档计算。

```json
{"id":"p1","name":"炽核","level":1,"templateId":0,"version":"2.8.13","honors":{"wins":0,"losses":0,"tower":0,"bond":0,"collection":1,"title":""},"form":"lv1","element":"火","status":"在线","protocol":7,"variants":true,"listening":true,"busy":false}
```

本机 Profile 所有字段必填，旧端可缺少 variants 或 honors。类型范围与 Peer 同名字段一致。应战参数 pet 是 BattlePet，seed 是本机生成的 0–2147483646 整数随机种子，如 123。自由对战的应战方收到 `{t:'hello',inviteId:17,profile,pet,mode:'free'}`，明确接受后收到 ready。挑战方收到 `{t:'accept',profile,pet,seed:123}`。回调与发送的消息 t 均为必填字符串判别字段。

### 指令和结算字段

下表均为 IPC 对象，字段无默认值。双方只发送本人指令。主进程独立校验 PP、技能及回合，按相同种子复算。正式对战中的 turn 和 cancel 均由本机产生，不能通过 netSend 提交。旧版协议或非法网络帧不产生奖励。

| 路径与字段 | 类型 | 必填 | 含义、限制和示例 |
| --- | --- | --- | --- |
| net:send 参数 obj | object | 是 | 单个回合操作，示例见下 |
| obj.t | string | 是 | 固定 cmd |
| obj.turn | number | 是 | 当前正整数回合，从 1 开始 |
| obj.cmd | object | 是 | 如 {"type":"skill","slot":0} |
| obj.cmd.type | string | 是 | skill 表示选招，switch 表示换宠，forfeit 表示认输 |
| obj.cmd.slot | number | 选招或换宠时必填 | switch 取 0–2，skill 取 0–3 的整数，如 0。所有 PP 耗尽时 skill 只能填 −1 |
| net:send 返回 | boolean | 是 | true 表示接受，false 表示拒绝，无数字错误码 |
| net:message 回调 msg | object | 是 | 完整示例见下 |
| msg.t | string | 是 | hello 为入站邀请，accept 为自由局应答，ready 为已确认的本机阵容，waiting 为送达回执，inviteClosed 为邀请关闭，turn 为已结算回合，cancel 为无奖励结束 |
| msg.turn | number | turn 必填 | 已结算正整数回合，如 1 |
| msg.picks | number[] | turn 必填 | 两个合法动作，依次为应战方、挑战方，−1 至 3 表示技能，4–6 表示换上第 1–3 位，例如 [0,5] |
| msg.reward | object 或 null | turn 必填 | 未分胜负为 null，正常击倒为本机奖励，如 {"win":false,"drops":[],"upset":false,"clutch":false} |
| msg.reward.win | boolean | 有奖励对象时必填 | 本机是否获胜，如 true |
| msg.reward.upset | boolean | 新版有奖励对象时必填，无默认值 | 本机获胜且当局等级更低，如 true。等等级竞技为 false |
| msg.reward.clutch | boolean | 新版有奖励对象时必填，无默认值 | 本机获胜时剩余生命大于 0 且不超过上限的 10%，如 false |
| msg.reward.drops | string[] | 有奖励对象时必填 | 胜方 2–4 个背包物品 ID，可重复，如 ["apple","nut"]。枚举为 [存档说明](save.md) 中的 12 个库存键，例如 rice、fish、peach、mushroom、bao、honey。掉落由本机独立抽取，败方为空 |
| msg.reason | string | cancel 必填 | forfeit 主动认输、timeout 选招超时、disconnect 断线 |
| msg.loser | number 或 null | cancel 必填 | 0 应战方、1 挑战方，双方超时为 null |

```js
// 首次提交成功，同一回合重复送出会返回 false。
await window.petAPI.netSend({t:'cmd',turn:1,cmd:{type:'skill',slot:0}});
await window.petAPI.netSend({t:'cmd',turn:1,cmd:{type:'skill',slot:0}});
// 订阅示例及收到的消息
window.petAPI.onMessage(console.log);
// {"t":"turn","turn":1,"picks":[0,1],"reward":null}
// {"t":"cancel","reason":"timeout","loser":1}
```

每次选招有 60 秒，排除前一回合的动画时长。单方超时判该方认输，双方超时流局，检测到连接中断时立即判对方退出。所有 cancel 均无经验与掉落。对局中已断线时 connected 为 false，role 保留至离场。

### 反向连接协议

局域网内不设 HTTP 参数或独立账号鉴权。直连等待 5 秒。失败或对方未监听时，本机须已监听并有对应协议 7 邻居。通过 UDP 24680 单播及广播发送下列 UTF-8 JSON，每 800 毫秒重试，5.5 秒未建立回连即结束。

```json
{"app":"petarena","v":1,"t":"PETREVERSE","id":"p1","target":"p2","token":"0123456789abcdef0123456789abcdef"}
```

所有字段必填。app、t 为示例所示固定字符串，v 固定整数 1，id、target 为发起者和目标玩家标识字符串。token 为本次握手随机 32 位小写十六进制字符串。无匹配目标、来源地址不符、超时或忙碌时丢弃，无应答。接收者仅连接已发现的来源 IP 的 TCP 24681，按行发送 JSON，如 `{"t":"reverse","id":"p2","token":"0123456789abcdef0123456789abcdef"}`，三个必填字符串分别为固定类型、回连者 ID 和原令牌。

自由对战成功后两种连接均发送 `{t:'offer',profile,pet}`，在接收方转为 hello。接受响应为上文 accept，送达回执等待 5 秒，人工确认另计 30 秒。忙碌或协议不符的响应为 `{"t":"busy"}` 或 `{"t":"reject"}`，唯一字段 t 为必填字符串。回连仅改变 TCP 连接方向。监听提示和令牌都不能证明对方运行未经修改的程序。

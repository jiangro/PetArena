# v2.10.1 机铠与形态加成接口

[完整请求、成功响应与失败样例](mecha-examples.json)由正式裁决器在内存测试档生成。这里列出全部变动字段，沿用对象的字段、类型、必填性、取值、默认值和示例见[存档](save.md)、[闯关](expedition.md)、[联机](lan.md)与[技能](skills.md)。没有新增 HTTP 服务。

## 调用约定

仅主窗口顶层页面可用 `window.petAPI`。以下方法均为 Electron IPC invoke，订阅用 on。没有 HTTP 头、路径参数、查询参数或额外令牌。存档使用当前 Windows 账户解密，所有有状态的操作由主进程根据可信档案复核。调用失败拒绝 Promise，错误文本可能带 Electron 通道前缀，无数字错误码。

## loadSave 与 saveData

`loadSave()` 调用 `save:load`，无请求体，返回完整 Save。`saveData(data,action)` 调用 `save:save`，提交两个必填位置参数，成功返回布尔值 `true`。加密写入失败不公布新状态。调用示例中的 data 为本次操作的合法存档快照，`pet.lastSeen` 更新为操作时间。其余字段按[存档表](save.md)传入。

| 字段 | 类型及必填性 | 含义、范围、默认和示例 |
| --- | --- | --- |
| data | Save，必填，无默认 | 当前档案。上传的机铠账本不会覆盖主进程数据。示例见 save.request[0] |
| action | object，装配时必填，无默认 | 单一操作对象，示例 `{"mecha":"build","target":6}` |
| action.mecha | string，机铠动作必填，无默认 | build 消耗一套并穿戴、wear 穿戴、original 恢复原色。例 build。不能混传 chroma 或其他操作 |
| action.target | number，必填，无默认 | 当前出战且可用的模板整数 6–16，例 6。后五只需签约并激活 |
| Save.workshop | object，可选 | 旧档缺省视为 `{"wins":0,"beasts":{}}`。随所有返回 Save 的接口原样提供，包括闯关结算和礼包 |
| workshop.wins | number，存在工坊时必填 | 机关城累计胜场，整数 0–9007199254740989，首次 0，例 3。下一关索引为 wins % 3 |
| workshop.beasts | object，存在工坊时必填 | 键为模板十进制字符串 6–16，各至多一次，初始空对象。例 `{"6":{"active":true,"mastered":false}}` |
| beasts[id] | object，已装配的键必填 | 独立解锁记录，未解锁省略，例见上行。总数不得超过三种零件累计获得量的最小值 |
| beasts[id].active | boolean，必填 | 当前选择机铠，装配时 true。与同模板 chroma.beasts[id].active 互斥。例 true |
| beasts[id].mastered | boolean，必填 | 精通试炼已完成，初始 false，例 true。切换外观保留 |

三种零件依次为齿轮组、灵能炉心、合金甲片。第 i 种余额为 `floor((wins+2-i)/3) + (bag.gifts?.parts?.[i] ?? 0) - 已装配数`，i 为 0、1、2。[PA5 累计零件](gift.md)缺省按 0 计算，三项余额均须非负。材料和称号均由记录推导，背包无独立写入口。集齐十一套后原 `action.bag` 可传字符串 `smith` 佩戴或卸下「山海铸甲师」，`bag.title` 增加同名 ID。全部精通自动展示天工台。

`await window.petAPI.saveData(data,{mecha:'build',target:6})` 在满级应龙、三件材料各一时返回 `true`。再调用 `loadSave()` 的示例见 save.read。重复装配、缺件、未满级、未解锁穿戴或无效动作报「机铠等级、材料或解锁状态不符」。切换目标不匹配报「请先切换到目标异兽」或「存档操作与游戏规则不符」。对战占位中装配或换色报「对战中无法切换进化形态」。

## playSolo

`playSolo(action)` 调用 `pve:play`，要求启动写档完成、时钟有效、席位可用。单一必填对象，无自报奖励。开场、回合、撤退和失败沿用[单人回合字段表](expedition.md)。精通必须穿戴目标机铠。三关在每次胜利时推进一关，战败撤退保留进度。精通只更新目标的 mastered。

| 字段 | 类型及必填性 | 含义、范围、默认和示例 |
| --- | --- | --- |
| action.type | string，必填，无默认 | forge 机关城、master 精通，继续用 cast 出招、retreat 撤退。例 forge |
| action.target | number，仅 master 必填，无默认 | 当前模板整数 6–16，例 6 |
| action.turn | number，仅 cast 必填，无默认 | 与当前回合相同的正整数，例 3 |
| action.slot | number，仅 cast 必填，无默认 | 有 PP 的技能槽 0–3，全部耗尽用 -1，例 0 |
| action.armor | boolean，可选，默认 false | 仅两种新场次的 cast 可提供。true 表示本次选招前启动，一场一次，第 3 回合起可用 |
| match | Match，开场和回合必有 | 示例 forge.result.match。沿用双方 sides、turn、seed、winner 与[天气 field](lan.md)。不返回内部能量账本 |
| warning | string，未结算时必有 | 预警，无固定长度，例「齿轮冲击」 |
| steps | Step[]，提交回合后提供 | 按顺序的回放，可为空。例 cast.result.steps。装甲日志省略 skill，side 为 0，hp 为双方当前生命整数对 |
| message、save | string、Save，结算时必有 | 例「齿轮组 +1」和 finish.result.save。未达标只返回说明，不增加精通 |

机关招式沿用 Move 结构，`id` 为 strike 或 awe，`fx` 为 struggle，`icon` 为空字符串。普通攻击、重击和演示招式不加入玩家技能库。实际字段见样例中 `match.sides[1].pet.skills[0]`。开甲步骤的 `log` 为「机铠启动 · 回潮壁」等，技能槽 PP 仍按所选招式结算。

`await window.petAPI.playSolo({type:'forge'})` 返回首关快照和预警。`{type:'master',target:6}` 成功后，第 3 回合可用 `{type:'cast',turn:3,slot:0,armor:true}`。首回合这样开甲或重复使用报「机铠能量不足或已使用」。其他模式传 armor 或传非布尔值报「机铠指令无效」。目标不符报「请先穿戴当前异兽的机铠」，进度冲突报「机关城进度已变化」。无效回合、指令和保存失败均不消费本次机会。

## 局域网协议 7 与对战快照

使用现有 UDP 24680 发现、TCP 24681 对战和挑战确认。双方均有合法 skins 才协商加成。基础握手 BattlePet 仍按原始成长复核，传入已增幅面板会被拒绝。主进程从本机可信存档生成资料，远端按字段和等级检查，离线协议无法证明对方真实拥有材料。

| 接口、方法与路径 | 请求、成功与失败示例 |
| --- | --- |
| netStart、netProfile，invoke `net:start`、`net:profile` | `netStart({id:'player1'})` 返回原连接资料，`netProfile({})` 忽略客户端形态并返回本机 Profile。例见 profile。非法框架被拒绝 |
| netState、onPeers，invoke `net:state`、on `net:peers` | `netState()` 无参数，返回含 peers 的状态。`onPeers(console.log)` 注册回调，收到 Peer[]，缺少好友为空数组。异常外观不用于列表展示 |
| netChallenge、netAccept，invoke `net:challenge`、`net:accept` | 位置参数沿用[握手表](lan.md)。`netChallenge('192.168.1.9',pet,'free')` 成功返回 `{"ok":true,"role":"client"}`。`netAccept(17,pet,123)` 成功 true，失效邀请 false。资料异常可返回 `{"ok":false,"reason":"对方版本或出战资料异常"}` 或对端 reject |
| onMessage，on `net:message` | `onMessage(console.log)` 订阅 hello、accept、ready，返回取消函数。无效资料拒绝开局，不下发 ready |

| 字段 | 类型及必填性 | 含义、范围、默认和示例 |
| --- | --- | --- |
| profile.skins、Peer.skins | string，新版生成，旧端可缺省 | 11 位对应模板 6–16，例 `40000000000`。前六位 0–4，后五位仅 0、3、4。0 原色，1 异色，2 异色带特效，3 机铠，4 机铠精通。非满级禁止 3、4。前六位的机械形态替换为 0 后须等于旧 colors |
| profile.honors.collection | number，存在 honors 时必填，无默认 | 现有装备与称号种数，安全整数 0–19，例 4 |
| ready.skins、accept.skins | string[2]，双端协商时提供 | 依次为应战方和挑战方的上述编码。例 `["40000000000","00000000000"]`。任一端缺失时省略，沿用旧版 |
| accept.fighters、ready.fighters | BattlePet[2]，新版双端自由局 accept 与所有 ready 必填 | 仅本地事件使用，排序同上。嵌套字段见[联机快照](lan.md)。例应龙原生命 293，穿甲后 322。接力的 teams[side][slot] 按每名实际成员分别计算 |

原色、异色、机械分别乘 100%、105%、110%，生命、攻击、防御、速度各自四舍五入。仅对自由、接力及单人闯关生效。公平、乱斗和旧版联机无形态增幅。未满级时已解锁的机铠暂不生效。触发示例与字段见[样例文件](mecha-examples.json)。

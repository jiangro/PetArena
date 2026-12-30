# 手机互联接口 · v2.11.0

桌宠擂台在所选私有 IPv4 地址按需监听系统分配的 TCP 端口。手机与电脑使用 HTTP 明文传输，仅适用于可信局域网。二维码包含一次性凭证，请勿截图转发。电脑端可随时停止服务。游戏存档及胜负校验仍见[存档接口](save.md)、[闯关接口](expedition.md)和[联机接口](lan.md)。

## HTTP 公共约定

基址示例为 `http://192.168.1.20:52420`。所有请求都需要匹配的 `Host`（字符串，IPv4:端口，如 `192.168.1.20:52420`）。POST 必须包含完全匹配的 `Origin`（字符串，如上述基址）、`Content-Type: application/json` 和 `Authorization: Bearer <凭证>`。凭证均为 64 位小写十六进制字符串。请求体最多 512 字节。无查询参数、无 Cookie、无跨域授权。下文示例中的 T、K、S、I 分别代指完整二维码凭证、页面凭证、内部会话号、操作号，均为 32 个随机字节的十六进制形式。

所有错误响应为 JSON 空对象 `{}`。400 表示字段、JSON 或类型错误，401 表示凭证失效、已被使用或已过期，403 表示地址、来源、路径或方法被拒绝，404 表示静态文件不可用，409 表示画面已更新、操作不可用或上一次点击未确认。监听关闭后连接可能直接断开。收到 409 应重新读取画面，禁止自动重发消费或战斗操作。

## 获取页面与公开素材

使用 `GET /`、`GET /mobile/{文件}`、`GET /yinglong.png` 或 `GET /{目录}/{相对图片路径}`。用于打开配对页面及展示本地素材。无需授权，无请求体，不携带游戏状态。除 Host 外无必填请求头。

|路径参数|类型与条件|含义、范围和示例|
|---|---|---|
|文件|string，使用 mobile 路径时必填|仅 index.html、app.js、style.css，例如 app.js|
|目录|string，图片路径必填|avatars、scenes、foods、skills、items，例如 avatars|
|相对图片路径|string，图片路径必填|子目录和文件名只含字母、数字、下划线、连字符，后缀为 webp、png、jpg、svg。例如 armor/yinglong-lv50.webp|

成功时返回 200 与原文件字节，页面、脚本和样式不缓存，图片允许私有缓存一天。没有 JSON 字段。例如 `GET /mobile/index.html` 返回 `200 text/html`，以 `<!doctype html>` 开头。请求 `GET /package.json` 返回 `404 {}`。

## 首次配对

`POST /pair` 用二维码地址片段中的 T 换取独立的手机凭证 K。前端先移除片段，片段不属于请求路径。没有路径参数。请求体为必填空对象，不接受其他字段。电脑开启后两分钟内可使用一次，扫码后必须在剩余时间内批准。配对成功尚不能操控游戏。

```http
POST /pair HTTP/1.1
Host: 192.168.1.20:52420
Origin: http://192.168.1.20:52420
Authorization: Bearer T
Content-Type: application/json

{}
```

成功示例为 `200 {"key":"K","pin":"6825"}`。第二次提交同一码返回 `401 {}`。key 为必填字符串 K，仅当前页面内存持有。pin 为必填四位十进制字符串，范围 1000–9999，例如 6825，供双方核对，不作为授权凭证。批准后最长八小时，连续失联超过 90 秒收回权限。

## 读取画面和提交操作

`POST /sync` 使用 K，无路径参数。省略 action 为长轮询，已是最新画面时等待最多约四秒。一次只保留一个订阅。操作请求只允许当前模板提供的按钮，电脑按实际状态再次检验。点击与订阅可并行。电脑提交结果以包含新版本号的页面为准。

|请求字段|类型|必填|含义、约束与示例|
|---|---|---|---|
|revision|number|是|当前页面版本，非负安全整数，首次传 0，之后如 12|
|action|string|否|当前 HTML 中 data-a 的原值，1–64 位字母、数字、冒号、下划线或连字符。例如 feed、pick:0、serve、cast:1。省略时仅读取|

```http
POST /sync HTTP/1.1
Host: 192.168.1.20:52420
Origin: http://192.168.1.20:52420
Authorization: Bearer K
Content-Type: application/json

{"revision":12,"action":"feed"}
```

|响应字段|类型|必填|含义与示例|
|---|---|---|---|
|phase|string|是|pending 等待电脑批准，loading 初始化，live 新页面，idle 无新内容|
|pin|string|仅 pending 必填|四位配对数字，例如 6825|
|revision|number|仅 live 必填|会话内单调递增的正安全整数，例如 13|
|html|string|仅 live 必填|受限的手机 HTML 片段，最多 128000 个 UTF-16 代码单元，含当前可用按钮。仅用于渲染，玩家昵称按文本转义|
|remaining|number 或 null|仅 live 必填|本回合联机选招剩余毫秒，通常 0–60000，例如 38000。未计时时为 null，由电脑负责判负|

成功示例（页面字段节选）为 `200 {"phase":"live","revision":13,"html":"<button data-a=\"serve\">喂食一份</button>","remaining":null}`。无变化为 `200 {"phase":"idle"}`。无效操作如 `{"revision":12,"action":"save:save"}` 返回 `409 {}`。游戏侧拒绝时保留或刷新真实画面，可能附带 data-note 提示。不要解析提示来推断奖励。

## 本机控制与事件

`window.petAPI.phone(message)` 调用 `ipcRenderer.invoke('phone:control',message)`。用途为电脑选择网卡、开启、批准或撤销会话以及发送已渲染的画面。`window.petAPI.onPhone(cb)` 订阅 `phone:event`，返回无参取消函数。两者均限定 Electron 本机主窗口顶层页面，不使用 HTTP、请求头、路径参数、查询参数。订阅必须传函数 cb，签名为 `(event:PhoneEvent)=>void`。消息均为单层对象，无隐式默认参数。

|请求字段|类型和必填条件|含义、范围和示例|
|---|---|---|
|op|string，必填|list、start、approve、frame、stop|
|ip|string，start 必填|list 返回的私有 IPv4，例如 192.168.1.20|
|pin / peer|各为 string，approve 必填|来自待批准事件，分别如 6825、192.168.1.32|
|session|string，frame 必填|会话号 S，只由电脑持有|
|id|string，frame 应答点击时必填|press 事件中的 I，主动推送时省略|
|revision / html / remaining|分别为 number、string、number 或 null，frame 必填|与 /sync 的 live 字段一致，remaining 为生成时剩余毫秒|

list 返回 `string[]`，每个元素为私有 IPv4，示例 `["192.168.1.20"]`。start 返回 qr 状态，approve 返回 live 状态，stop 返回 off 状态。frame 接收成功返回布尔值 true，画面过期、操作号不匹配或批准信息不符返回 false。会话失效时返回 off。来源无效、启动未完成、网卡不可用或监听失败时 Promise 被拒绝，无独立数字错误码。

|状态响应或事件字段|类型和必填条件|含义、范围和示例|
|---|---|---|
|phase|string，必填|qr 待扫码、pending 待批准、live 已批准、off 已关闭、press 手机点击（仅事件）|
|host|string，qr 必填|本机 IPv4 与动态端口，例如 192.168.1.20:52420|
|qr|string，qr 必填|GIF 数据 URL，前缀 data:image/gif;base64,，含一次性链接|
|until|number，qr、pending、live 必填|该状态的截止时间，Unix 毫秒，例如 1800000120000|
|peer|string，pending、live 必填|手机 IPv4，例如 192.168.1.32|
|pin|string，pending 必填|四位核对数字，例如 6825|
|session|string，live、press 必填|本机会话号 S|
|id|string，press 必填|等待本机回执的操作号 I|
|revision / action|分别为 number、string，press 必填|与 /sync 点击请求同义，例如 12 和 feed|

```js
// 仅允许电脑端核对之后手动批准。示例中的数字与地址来自本次事件。
const unsubscribe = window.petAPI.onPhone(event => console.log(event.phase));
await window.petAPI.phone({op:'list'}); // ["192.168.1.20"]
await window.petAPI.phone({op:'start',ip:'192.168.1.20'}); // 返回 qr 状态
// 收到事件 {"phase":"pending","peer":"192.168.1.32","pin":"6825","until":1800000120000}
await window.petAPI.phone({op:'approve',peer:'192.168.1.32',pin:'0000'}); // false
await window.petAPI.phone({op:'approve',peer:'192.168.1.32',pin:'6825'});
// 成功 {"phase":"live","session":"S","peer":"192.168.1.32","until":1800028800000}
// 点击事件 {"phase":"press","session":"S","id":"I","revision":12,"action":"feed"}
await window.petAPI.phone({op:'frame',session:'S',id:'I',revision:13,html:'<nav></nav>',remaining:null}); // true
await window.petAPI.phone({op:'stop'}); // {"phase":"off"}
unsubscribe();
```

事件通道单向通知，无 HTTP 响应或独立错误事件。错误来源调用会拒绝，例如 `Error: 调用来源无效`。停止订阅后不再收到事件。

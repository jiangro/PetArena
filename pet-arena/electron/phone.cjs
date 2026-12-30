/** 手机互联仅在电脑明确开启时加载，单次授权只服务一个浏览器页面。 */
const http=require('node:http');
const os=require('os');
const path=require('node:path');
const fs=require('node:fs');
const {randomBytes,randomInt}=require('node:crypto');
const qr=require('qrcode-generator');

/** 只允许选择本机的私有 IPv4 网卡，不在公共地址或全部接口监听。 */
function addresses(){
  return Object.values(os.networkInterfaces()).flat().filter(a=>a&&!a.internal&&a.family==='IPv4'&&
    /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address)).map(a=>a.address);
}
const secret=()=>randomBytes(32).toString('hex');
const mime={html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',webp:'image/webp',png:'image/png',jpg:'image/jpeg',svg:'image/svg+xml'};
/** 仅允许手机壳和已公开的图片，不允许客户端传入文件系统路径。 */
function asset(root,url,res){
  const file=url==='/'?'mobile/index.html':url.slice(1);
  if(!/^(?:mobile\/(?:index\.html|app\.js|style\.css)|yinglong\.png|(?:avatars|scenes|foods|skills|items)\/(?:[\w-]+\/)*[\w-]+\.(?:png|jpg|webp|svg))$/.test(file))return reply(res,404);
  fs.readFile(path.join(root,file),(err,data)=>{
    if(err)return reply(res,404);
    const ext=file.split('.').pop();
    res.writeHead(200,{'Content-Type':mime[ext],'Cache-Control':/^(html|js|css)$/.test(ext)?'no-store':'private, max-age=86400'});
    res.end(data);
  });
}
/** 错误不回显令牌、原始请求、内部异常和绝对路径。 */
function reply(res,status,data={}){
  if(res.destroyed||res.writableEnded)return;
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(data));
}

/** 在本机生成含一次性片段的二维码，不依赖外部图片服务。 */
function makeCode(link){
  const code=qr(0,'M');
  code.addData(link);
  code.make();
  return code.createDataURL(5,20);
}

/** 授权、长轮询和命令共用一个内存会话。测试可注入回环网卡和可控时钟。 */
function phoneService(root,notify,interfaces=addresses,now=Date.now,draw=makeCode){
  let current;
  function status(){
    const s=current;
    return s?.info??{phase:'off'};
  }
  function update(info){
    current.info=info;
    notify(info);
    flush();
    return info;
  }
  function flush(){
    const s=current;
    if(!s?.poll)return;
    clearTimeout(s.heartbeat);
    reply(s.poll,200,packet());
    s.poll=null;
  }
  function packet(){
    const s=current;
    return s.info.phase==='pending'?{phase:'pending',pin:s.info.pin}:
      s.frame?{phase:'live',revision:s.frame.revision,html:s.frame.html,remaining:s.frame.end?Math.max(0,s.frame.end-now()):null}:
      {phase:'loading'};
  }
  /** 关停立即使未完成的请求失效，销毁监听及保活连接。 */
  function stop(){
    const s=current;
    if(s){
      current=null;
      clearTimeout(s.heartbeat);clearInterval(s.watch);clearTimeout(s.limit);
      if(s.poll)reply(s.poll,401);
      if(s.pending)reply(s.pending,401);
      s.server.close();
      s.server.closeAllConnections();
      notify({phase:'off'});
    }
    return status();
  }
  function expired(s){
    return now()>=s.until||s.info.phase==='live'&&now()-s.seen>90000;
  }
  /** 严格限制 Host、Origin 和报文长度。二维码密钥只通过请求头交换一次。 */
  async function receive(s,req,res){
    res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Cross-Origin-Resource-Policy','same-origin');
    if(req.headers.host!==s.host)return reply(res,403);
    if(current!==s||expired(s))return reply(res,401);
    if(req.method==='GET'&&req.url.startsWith('/'))return asset(root,req.url,res);
    if(req.method!=='POST'||!['/pair','/sync'].includes(req.url)||req.headers.origin!=='http://'+s.host)return reply(res,403);
    if(req.headers['content-type']!=='application/json'||Number(req.headers['content-length'])>512)return reply(res,400);
    let body='';
    for await(const chunk of req){
      if(body.length+chunk.length>512)return reply(res,400);
      body+=chunk;
    }
    const data=JSON.parse(body);
    if(!data||typeof data!=='object'||Array.isArray(data))return reply(res,400);
    if(s!==current||expired(s))return reply(res,401);
    const auth=req.headers.authorization;
    if(req.url==='/pair'){
      if(Object.keys(data).length)return reply(res,400);
      if(s.info.phase!=='qr'||auth!=='Bearer '+s.ticket)return reply(res,401);
      s.ticket=null;
      s.key=secret();
      const pin=String(randomInt(1000,10000));
      update({phase:'pending',pin,peer:req.socket.remoteAddress,until:s.until});
      return reply(res,200,{key:s.key,pin});
    }
    if(!s.key||auth!=='Bearer '+s.key)return reply(res,401);
    const {revision,action}=data;
    if(!Number.isSafeInteger(revision)||revision<0||Object.keys(data).some(k=>!['revision','action'].includes(k)))return reply(res,400);
    s.seen=now();
    if(action===undefined){
      if(s.frame&&revision!==s.frame.revision||!s.frame&&revision===0&&s.info.phase==='live')return reply(res,200,packet());
      // 每个页面只保留一个等待中的请求。不重复传输未变化的页面。
      if(s.poll)reply(s.poll,200,{phase:'idle'});
      clearTimeout(s.heartbeat);
      s.poll=res;
      s.heartbeat=setTimeout(()=>{if(s.poll===res){s.poll=null;reply(res,200,{phase:'idle'});}},4000);
      return;
    }
    if(typeof action!=='string'||!/^[a-zA-Z0-9:_-]{1,64}$/.test(action))return reply(res,400);
    if(s.info.phase!=='live'||!s.frame||s.frame.revision!==revision||s.pending||
      !s.frame.html.includes('data-a="'+action+'"'))return reply(res,409);
    // 每个画面最多接受一次点击，在电脑确认新画面前绝不重试消费操作。
    s.pending=res;
    s.id=secret();
    s.limit=setTimeout(()=>{if(current===s&&s.pending)stop();},15000);
    notify({phase:'press',session:s.session,id:s.id,revision,action});
  }
  /** IPC 仅接收桌面主窗口的控制与渲染结果，手机无法调用该入口。 */
  async function control(m){
    if(m.op==='list')return interfaces();
    if(m.op==='stop')return stop();
    if(m.op==='start'){
      if(current||!interfaces().includes(m.ip))throw Error('不可用的网卡');
      const s=current={ticket:secret(),until:now()+120000,info:{phase:'starting'}};
      s.server=http.createServer({requestTimeout:10000,headersTimeout:6000},(req,res)=>{
        receive(s,req,res).catch(()=>reply(res,400));
      });
      s.server.maxConnections=24;
      try{
        await new Promise((ok,fail)=>{s.server.once('error',fail);s.server.listen(0,m.ip,ok);});
        if(current!==s){s.server.close();return status();}
        s.host=m.ip+':'+s.server.address().port;
        const image=draw('http://'+s.host+'/#'+s.ticket);
        s.watch=setInterval(()=>{if(current===s&&expired(s))stop();},1000);
        return update({phase:'qr',host:s.host,qr:image,until:s.until});
      }catch(e){if(current===s)stop();throw e;}
    }
    const s=current;
    if(!s||expired(s))return stop();
    if(m.op==='approve'&&s.info.phase==='pending'&&m.pin===s.info.pin&&m.peer===s.info.peer){
      s.until=now()+8*3600000;
      s.seen=now();s.session=secret();
      return update({phase:'live',session:s.session,peer:s.info.peer,until:s.until});
    }
    if(m.op==='frame'&&s.session&&m.session===s.session&&Number.isSafeInteger(m.revision)&&
      m.revision>(s.frame?.revision||0)&&typeof m.html==='string'&&m.html.length<=128000){
      if(s.pending&&m.id!==s.id)return false;
      s.frame={revision:m.revision,html:m.html,end:m.remaining===null?0:now()+m.remaining};
      if(s.pending){
        clearTimeout(s.limit);
        reply(s.pending,200,packet());
        s.pending=null;
        // 点击响应已携带最新页面；避免把同一整页再发一遍。等待请求只需续订。
        if(s.poll){
          clearTimeout(s.heartbeat);
          reply(s.poll,200,{phase:'idle'});
          s.poll=null;
        }
      }else flush();
      return true;
    }
    return false;
  }
  return {control,stop};
}
module.exports={phoneService,addresses};

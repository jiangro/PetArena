/** 验证发行包主进程可独立加载二维码依赖，且不会在游戏启动时提前监听。 */
const {start,archive}=require('./release-feeding.cjs');
const assert=require('node:assert/strict');
const ip='192.168.1.20',events=[];
let listened=false,closed=false;
// 只模拟操作系统提供的网卡和套接字。二维码及 IPC 处理均从 app.asar 加载。
const phone={createServer:()=>({
  once(){},address:()=>({port:52420}),
  listen(port,host,ok){assert.equal(host,ip);assert.equal(port,0);listened=true;ok();},
  close(){closed=true;},closeAllConnections(){}
})};
async function check(){
  const store=await start(archive(require('../package.json').version),new Map(),0,{
    phone,os:{networkInterfaces:()=>({wifi:[{family:'IPv4',address:ip}]})},
    receive:(name,data)=>{if(name==='phone:event')events.push(data.phase);}
  });
  await store.commit(store.read(),'boot');
  const control=op=>store.invoke('phone:control',{op,ip});
  assert.equal((await control('list')).join(','),ip);
  assert.equal(listened,false);
  try{
    const data=await control('start');
    assert.equal(listened,true);
    assert.equal(data.phase,'qr');
    assert.equal(data.host,ip+':52420');
    assert.ok(data.qr.startsWith('data:image/gif;base64,'));
  }finally{await control('stop');}
  assert.equal(closed,true);
  assert.equal(store.throttled,true);
  assert.deepEqual(events,['qr','off']);
  console.log('发行包按需加载手机服务、网卡选择、二维码生成和关闭通过');
}
check().catch(e=>{console.error(e.message.slice(0,160));process.exitCode=1;});

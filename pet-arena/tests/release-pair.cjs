/** 通过两个发行包的 IPC 做双向兼容测试，使用隔离的内存档、虚拟网卡和本地消息队列。 */
const {start,archive}=require('./release-feeding.cjs');
const transport=require('./lan-mock.cjs');
const rules=require('../electron/authority.cjs');
const assert=require('node:assert/strict');
const ips=['192.168.1.31','192.168.1.22'];

/** 等待双方异步完成发现、确认及回合广播。 */
async function flush(){
  for(let i=0;i<12;i++)await new Promise(resolve=>setImmediate(resolve));
}

/** 每轮重建两个进程，切换新异兽后从正式主进程请求挑战，验证双方收到相同出招。 */
async function check(versions,mode){
  const nodes={},sides=[];
  try{
    for(const [i,ip] of ips.entries()){
      const link=nodes[ip]=transport(ip,nodes,[],mode==='team'?'busyPort':'',ips[1]);
      const history=[];
      link.receive=(channel,msg)=>{if(channel==='net:message')history.push(msg);};
      const store=await start(archive(versions[i]),new Map(),0,link);
      const invoke=store.invoke;
      const side={invoke,history};
      sides.push(side);
      const save=store.read();
      // 用未签约的火系宠物验证协议兼容，另测后台拒绝非法后备。
      Object.assign(save.pet,{templateId:0,element:'fire'});
      await store.commit(save,'boot');
      side.pet=rules.battlePet(store.read().pet,ip);
      side.plan=mode==='team'?rules.lineup(store.read().pet,i?[0,6,7]:[0,8,9]):undefined;
      // 公平竞技必须显式提交满级四槽。
      if(mode==='fair')side.plan=['finalFlame','guard','heal','unity'];
      const info=await invoke('net:start',{id:ip});
      assert.equal(info.version,versions[i]);
    }
    const [x,y]=sides;
    for(const side of sides)side.invoke('net:profile');
    await flush();
    assert.equal(x.invoke('net:state').peers[0].version,versions[1]);
    if(versions[0].startsWith('2.9.')){
      const bad=rules.lineup(x.pet,[0,1,12]);
      assert.throws(()=>x.invoke('net:challenge',ips[1],x.pet,'team',bad),/未激活/);
    }
    // 旧版可继续单挑，但不能混用旧抽签池或旧编队。
    if(versions.some(v=>v.startsWith('2.8.'))&&['team','shuffle'].includes(mode)){
      const denied=await x.invoke('net:challenge',ips[1],x.pet,mode,x.plan);
      assert.equal(denied.ok,false);
      assert.equal(y.history.some(m=>m.t==='hello'),false);
      console.log(versions.join(' → '),mode,'旧版已拦截');
      return;
    }
    const result=x.invoke('net:challenge',ips[1],x.pet,mode,x.plan);
    await flush();
    const invite=y.history.find(msg=>msg.t==='hello');
    assert.ok(invite,'未收到邀请');
    y.invoke('net:accept',invite.inviteId,y.pet,123,y.plan);
    assert.ok((await result).ok);
    await flush();
    for(const side of sides)side.invoke('net:send',{t:'cmd',turn:1,cmd:{type:'skill',slot:0}});
    await flush();
    const turns=sides.map(side=>side.history.find(msg=>msg.t==='turn'));
    assert.ok(turns[0]&&turns[1],'未完成双方回合');
    assert.equal(JSON.stringify(turns[0].picks),JSON.stringify(turns[1].picks));
    console.log(versions.join(' → '),mode,'邀请、确认及出招通过');
  }finally{
    for(const side of sides)side.invoke('net:stop');
  }
}

/** 两个版本互换发起方，覆盖四种模式和接力反连。 */
async function main(){
  const versions=[process.argv[2]||'2.8.13',require('../package.json').version];
  for(const pair of [versions,[...versions].reverse(),[versions[1],versions[1]]])
    for(const mode of ['free','fair','shuffle','team'])await check(pair,mode);
}
main().catch(e=>{console.error(e);process.exitCode=1;});

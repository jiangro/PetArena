const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
/** 内存双工连接保留异步事件顺序，不使用系统端口。 */
function socket(remoteAddress) {
  return Object.assign(new EventEmitter(), {
    remoteAddress, destroyed: false, setEncoding() {},
    write(line) { setImmediate(() => this.other?.emit('data', line)); },
    end(line) { if (line) this.write(line); setImmediate(() => this.destroy()); },
    destroy() {
      if (this.destroyed) return;
      this.destroyed = true;
      this.emit('close');
      this.other?.destroy();
    }
  });
}

/** 在隔离进程之间传递模拟广播和 TCP 消息，避免向局域网发送邀请。 */
function transport(ip,nodes,calls,failure,b){
    const udp = Object.assign(new EventEmitter(), {
      bind() {}, close() {},
      send(data, port, target) {
        for (const [addr, other] of Object.entries(nodes)) {
          if (ip === addr || !(target.endsWith('.255') || target === addr)) continue;
          if (failure === 'both' && JSON.parse(data).t === 'PETREVERSE') continue;
          setImmediate(() => other.udp.emit('message', data, { address: ip, port }));
        }
      }
    });
    const server = Object.assign(new EventEmitter(), {
      listen() {
        if (ip === b && failure === 'busyPort') this.emit('error', { code: 'EADDRINUSE' });
        else this.emit('listening');
      }, close() {}
    });
    const net = {
      isIPv4: require('node:net').isIPv4, createServer: handler => server.on('connection', handler),
      createConnection({ host, port }) {
        assert.equal(port, 24681);
        calls.push([ip, host]);
        const sock = socket(host);
        if (host === b && failure) return sock;
        const remote = socket(ip);
        sock.other = remote;
        remote.other = sock;
        setImmediate(() => { nodes[host].server.emit('connection', remote); sock.emit('connect'); });
        return sock;
      }
    };
    return {udp,server,net,dgram:{createSocket:()=>udp},os:{networkInterfaces:()=>({lan:[{family:"IPv4",address:ip}]})}};
}
module.exports=transport;

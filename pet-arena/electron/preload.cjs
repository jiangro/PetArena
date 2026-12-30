const { contextBridge, ipcRenderer } = require('electron');

const on = (ch, cb) => {
  const handler = (_e, data) => cb(data);
  ipcRenderer.on(ch, handler);
  return () => ipcRenderer.removeListener(ch, handler);
};

contextBridge.exposeInMainWorld('petAPI', {
  // 手机只能影响专用页面，不向浏览器转发任意调用能力。
  phone: message => ipcRenderer.invoke('phone:control',message),
  onPhone: cb => on('phone:event',cb),
  loadSave: () => ipcRenderer.invoke('save:load'),
  // 操作与快照一起提交，由主进程复核成长来源。
  saveData: (data, action) => ipcRenderer.invoke('save:save', data, action),
  // 真正的验签与发奖在主进程完成，不向页面提供签发能力。
  gift: (code, claim) => ipcRenderer.invoke('gift:use', code, claim),
  setMode: (mode) => ipcRenderer.invoke('win:mode', mode),
  // 仅暴露三个对战缩放操作，原生窗口范围由主进程限制。
  battleSize: direction => ipcRenderer.invoke('win:battle-size', direction),
  // 面板使用单独通道，返回时由主进程恢复本次会话的面板尺寸。
  panelSize: direction => ipcRenderer.invoke('win:panel-size', direction),
  setAlwaysOnTop: (v) => ipcRenderer.invoke('win:top', v),
  setOpacity: (v) => ipcRenderer.invoke('win:opacity', v),
  dragWindow: () => ipcRenderer.invoke('win:drag'),
  dragEnd: () => ipcRenderer.invoke('win:dragEnd'),
  quit: () => ipcRenderer.invoke('app:quit'),

  netStart: (profile) => ipcRenderer.invoke('net:start', profile),
  netStop: () => ipcRenderer.invoke('net:stop'),
  netState: () => ipcRenderer.invoke('net:state'),
  netProfile: (p) => ipcRenderer.invoke('net:profile', p),
  netRefresh: () => ipcRenderer.invoke('net:refresh'),
  // 规则和公平配招只用于本局，练习入口不传递胜负。
  netPractice: () => ipcRenderer.invoke('net:practice'),
  // 不向渲染进程开放首通标记或奖励写入接口。
  playSolo: action => ipcRenderer.invoke('pve:play', action),
  netChallenge: (ip, pet, rule, slots) => ipcRenderer.invoke('net:challenge', ip, pet, rule, slots),
  // 接受和拒绝均绑定本机收到的邀请，撤回仅针对本人发出的挑战。
  netAccept: (id, pet, seed, slots) => ipcRenderer.invoke('net:accept', id, pet, seed, slots),
  netReject: id => ipcRenderer.invoke('net:reject', id),
  netCancelInvite: () => ipcRenderer.invoke('net:cancelInvite'),
  netSend: (obj) => ipcRenderer.invoke('net:send', obj),
  netLeave: () => ipcRenderer.invoke('net:leave'),
  onPeers: (cb) => on('net:peers', cb),
  onMessage: (cb) => on('net:message', cb),
  onNetEnd: (cb) => on('net:end', cb),
  onNetRefresh: (cb) => on('net:refreshDone', cb)
});

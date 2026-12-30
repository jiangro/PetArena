/** Windows 的页面和主进程读到的毫秒时刻偶尔相差一个计时周期。
 * 仅等待真实时间追上快照，绝不改写挂机结算时刻，也不放宽主进程校验。
 */
function withSaveClock(persist) {
  return async function saveWhenDue(event,data,action) {
    const at=data?.pet?.lastSeen;
    // 覆盖两个约 16 毫秒的计时周期。时钟异常或停滞时有界退出，交给原校验拒绝。
    if (Number.isSafeInteger(at)) {
      for (let attempt=0;attempt<3;attempt++) {
        const ahead=at-Date.now();
        if (ahead<=0 || ahead>32) break;
        await new Promise(resolve=>setTimeout(resolve,ahead));
      }
    }
    // 只有这里可以提交一次，避免重试写入导致重复发奖或消耗。
    return persist(event,data,action);
  };
}

module.exports={withSaveClock};

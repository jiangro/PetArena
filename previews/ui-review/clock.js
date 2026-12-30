/** 审核稿仅模拟好友选招，战斗数值为静态示例，不调用正式游戏的网络或裁决接口。 */
const turn={timed:false,round:3,until:0,phase:'pick',rival:false,timer:0};
const duration=60000;

/** 离场取消待执行的秒表与回放回调，避免旧回合更新新的练习局。 */
function stopTurn(){
  clearTimeout(turn.timer);
  Object.assign(turn,{timed:false,round:3,phase:'pick',rival:false,until:0,timer:0});
}

/** 通过好友邀请或底部快捷入口查看倒计时，人机陪练仍不限时。 */
function openFight(timed,id){
  go('fight');
  state.play=timed?0:1;
  state.foe=id||(state.pet===7?6:7);
  turn.timed=timed;
  if(timed)turn.until=performance.now()+duration;
}

function battleHeading(){
  const name=(turn.timed?'好友对战':'人机练习')+'　·　'+modes[state.mode];
  return turn.timed?`<span class="matchType">${name}</span>第 ${turn.round} 回合`:name;
}

/** 用实际截止时间计算读数，窗口失焦或切换尺寸时不累计误差。 */
function turnSeconds(){
  return Math.max(0,Math.ceil((turn.until-performance.now())/1000));
}

function turnHint(){
  if(turn.phase==='over')return (turn.rival?'我方超时，判负':state.skill>=0?'对方超时，我方获胜':'双方超时，流局')+' · 无奖励';
  if(turn.phase==='replay')return '双方已出招，回合结算中';
  if(state.skill>=0)return '已选「'+skills()[state.skill].name+'」，等待对方出招';
  const urgent=turnSeconds()<=10;
  return (turn.rival?'对方已出招，':'')+(urgent?'请尽快出招':'请选择本回合的招式');
}

/** 小窗口只保留秒数和环形进度，操作提示仍显示在技能上方。 */
function clockFace(){
  return '<div class="turnClock" role="timer"><b></b><small></small></div>';
}

/** 每次只更新变化的秒数和提示，不在计时时重建战场或加载宠物图片。 */
function showClock(){
  const rush=$('[data-a="rush"]'),rival=$('[data-a="rival"]');
  const picking=turn.timed&&turn.phase==='pick';
  rush.hidden=rival.hidden=!picking;
  if(!turn.timed)return;
  const ring=$('.turnClock'),remaining=turnSeconds(),urgent=picking&&remaining<=10;
  if(picking&&!remaining){
    turn.phase='over';
    state.modal='';
    return paint();
  }
  const label=picking?(state.skill<0?'出招':'等对方'):turn.phase==='over'?'超时':'结算';
  const value=turn.phase==='replay'?'···':String(remaining);
  ring.style.setProperty('--arc',remaining*6+'deg');
  ring.classList.toggle('urgent',urgent||turn.phase==='over');
  ring.querySelector('b').textContent=value;
  ring.querySelector('small').textContent=label;
  ring.setAttribute('aria-label',picking?label+'剩余 '+remaining+' 秒':label);
  const hint=$('#turnHint'),text=turnHint();
  if(hint.textContent!==text)hint.textContent=text;
  hint.classList.toggle('warning',urgent&&state.skill<0||turn.phase==='over');
  for(const el of document.querySelectorAll('.skills button'))el.disabled=!picking||state.skill>=0;
  if(!picking)return;
  rush.disabled=remaining<=10;
  rival.disabled=turn.rival;
  rival.textContent=turn.rival?'对方已出招':'模拟对方出招';
  clearTimeout(turn.timer);
  turn.timer=setTimeout(showClock,Math.max(1,Math.ceil(turn.until-performance.now()-(remaining-1)*1000)));
}

/** 同一回合只可选一次。双方都已选择时短暂示意回放，结束后再给下一回合完整的 60 秒。 */
function actOnTurn(action,index){
  if(turn.phase!=='pick')return;
  if(!turnSeconds())return showClock();
  if(action==='rush')turn.until=Math.min(turn.until,performance.now()+10000);
  if(action==='rival')turn.rival=true;
  if(action==='skill'&&state.skill<0)state.skill=index;
  if(turn.rival&&state.skill>=0){
    clearTimeout(turn.timer);
    turn.phase='replay';
    turn.timer=setTimeout(()=>{
      state.skill=-1;
      turn.round++;
      turn.rival=false;
      turn.phase='pick';
      turn.until=performance.now()+duration;
      paint();
    },1500);
  }
  paint();
}

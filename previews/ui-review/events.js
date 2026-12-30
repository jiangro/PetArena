/** 分别预览默认面板与较宽的对战台，网页空间不足时自动适配。 */
function layout(){
  const battle=state.page==='fight',width=battle?900:840;
  const narrow=state.mini||innerWidth<545||innerHeight<405;
  const targetW=narrow?320:width,targetH=narrow?220:620;
  const scale=Math.min((innerWidth-4)/targetW,(innerHeight-(innerHeight>420?76:4))/targetH,narrow?1:state.zoom);
  const stage=$('#stage');
  stage.style.width=targetW*scale+'px';stage.style.height=targetH*scale+'px';
  game.style.cssText=`width:${targetW}px;height:${targetH}px;transform:scale(${scale})`;
  game.classList.toggle('mini',narrow);
  document.querySelectorAll('#review button').forEach(b=>b.classList.toggle('on',b.dataset.a===(narrow?'mini':battle?'fight':'default')));
}
function paint(){
  const battle=state.page==='fight';
  const render={pet:home,look:looks,feed:()=>inventory(true),bag:()=>inventory(),arena:lobby,journey:quest};
  game.className=(battle?'duel':'')+(state.menu?' menu-open':'');
  game.innerHTML=header()+(battle?combat():rail()+`<article class="${state.page}">${(render[state.page]||other)()}</article>`)+(state.modal?modal():'');
  layout();
  // 页面缩放或打开战报只重建显示，不改变本回合截止时间。
  showClock();
  // 选中物品后保留筛选结果；窄窗自动滚到当前所选关卡。
  if($('.search input')&&state.query){
    $('.search input').value=state.query;
    filterItems();
  }
  const active=$('.grid .selected, .missions>div .selected');
  if(active)active.scrollIntoView({block:'nearest'});
}
function go(page){
  stopTurn();
  state.menu=false;state.modal='';state.page=page;state.skill=-1;
  state.query='';
  if(page==='look'){state.pick=state.pet;state.look=skin();}
}
/** 不改变真实背包、配招或战绩，所有改变仅用于跨页对照。 */
document.addEventListener('click',event=>{
  const target=event.target.closest('[data-a]');
  if(!target){
    if(event.target.matches('.veil')){state.modal='';paint();}
    return;
  }
  const [a,arg]=target.dataset.a.split(':'),n=Number(arg);
  if(a==='page')go(arg);
  else if(a==='reset')return location.reload();
  else if(a==='menu')state.menu=!state.menu;
  else if(a==='mini')state.mini=true;
  else if(a==='default'){state.mini=false;state.zoom=1;}
  else if(a==='more'){if(state.mini)state.mini=false;else state.zoom=Math.min(1.5,state.zoom+.25);}
  else if(a==='less'){if(state.zoom<=.75)state.mini=true;else state.zoom=Math.max(.75,state.zoom-.25);}
  else if(a==='sound'||a==='top')state[a]=!state[a];
  else if(a==='fight'||a==='practice')openFight(a==='fight',n);
  else if(a==='back')go('arena');
  else if(['rush','rival','skill'].includes(a)&&turn.timed)return actOnTurn(a,n);
  else if(a==='group'){state.query='';state.group=n;state.item=items.findIndex(v=>!n||v[2]===n);}
  else if(a==='tab'){state.tab=n;state.realm=0;}
  else if(a==='look'){state.look=n;if((n===1&&!data.list[state.pick].rare)||(n===2&&!data.list[state.pick].machine))state.pick=6;}
  else if(a==='wear'){
    if(state.pick!==6&&state.look)state.modal='evo';
    else{state.pet=state.pick;state.modes[state.pet]=state.look;go('pet');}
  }
  else if(a==='loadout'){state.slot=0;state.modal='loadout';}
  else if(a==='replace'){
    const key=current().moves[n].id,slots=skills().map(s=>s.id),old=slots.indexOf(key);
    if(old!==-1)slots[old]=slots[state.slot];
    slots[state.slot]=key;state.slots[state.pet]=slots;state.modal='';
  }
  else if(a==='dismiss')state.modal='';
  else if(a==='eat'){
    if(state.satiety>=80)state.modal='full';
    else{state.satiety+=15;state.intimacy++;items[4+state.food][3]--;}
  }
  else if(a==='use'){
    const it=items[state.item];
    if(it[2]===1){state.food=state.item-4;go('feed');}
    else if(it[0]==='reverseScale'||it[0].startsWith('part')){go('look');state.look=it[0]==='reverseScale'?1:2;state.pick=6;}
    else if(it[0]==='pact'||it[0].includes('seal'))go('pact');
    else state.modal='use';
  }
  else if(['play','mode','skill','food','item','slot','pick','legend','level','realm'].includes(a))state[a]=n;
  else state.modal=target.dataset.a;
  paint();
});
document.addEventListener('input',e=>{
  if(e.target.type==='range'){state.opacity=e.target.value;$('#opacity').textContent=state.opacity+'%';}
  if(!e.target.closest('.search'))return;
  state.query=e.target.value;
  filterItems();
});
/** 在现有列表内检索，避免替换正在输入的搜索框。 */
function filterItems(){
  const matches=document.querySelectorAll('.inventory button');
  matches.forEach(b=>b.hidden=!b.querySelector('span').textContent.includes(state.query.trim()));
  $('#empty').hidden=[...matches].some(b=>!b.hidden);
}
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape')return;
  if(state.modal)state.modal='';else if(state.menu)state.menu=false;else if(state.page==='fight')go('arena');else go('pet');
  paint();
});
window.addEventListener('resize',layout);
// 审核链接可直接定位到好友对战示例。
if(location.hash==='#fight')openFight(true);
paint();

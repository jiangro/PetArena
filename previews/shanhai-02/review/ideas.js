/** 本轮只审核美术方向。属性、招式、特效 ID 均是提案，数值对照现有水、火、草的零倾向成长曲线。 */
const beasts = [
  {id:'kuiniu',name:'夔牛',element:'fire',color:'#684391',volume:'肆',story:'四蹄踏云，额间一道金电。幼时颈上悬铃，成年后背负雷鼓。冲锋时低首向前，防御时以云纹肩甲护住前胸。'},
  {id:'jiuweihu',name:'九尾狐',element:'water',color:'#2a619c',volume:'伍',story:'额间一点霜花，蓝白长尾在身后次第展开。冰晶从耳侧凝成冠饰，终焉时金环映雪，尾羽般的长毛随风扬起。'},
  {id:'bifang',name:'毕方',element:'grass',color:'#24735d',volume:'陆',story:'朱冠、碧羽、白喙，单足立于风中。进攻时收翼俯冲，防御时以覆甲羽翼护身。高阶形态展开长翎与金绶。'}
];
const elements = { water:'冰',fire:'雷',grass:'风',normal:'普通' };
const examples = { water:'水',fire:'火',grass:'草' };
const proposals = {
  water:[['冰棱','霜晶刺出'],['霜华','六瓣冰花绽放'],['寒爪','三道冰痕交错'],['冰川突刺','冰柱破地而出'],['雪涡','风雪向中心卷起'],['终焉·九尾蚀月','霜尾在月环前展开']],
  fire:[['电芒','电球迸出火花'],['落雷','金色闪电直落'],['奔雷角','双角聚电冲撞'],['震天鼓','鼓声化为金色波纹'],['万钧霆','雷云落下电雨'],['终焉·太虚雷鼓','金环聚电后爆发']],
  grass:[['青羽','一羽破空'],['风刃','弧形气流掠过'],['赤翎飞芒','三枚赤翎齐射'],['旋岚','青色风柱升起'],['分云翼','双翼交错斩开云层'],['终焉·天风引','群鸟环绕金色风眼']]
};
/** 以游戏已有的解锁和装备顺序定位图标，无需改动游戏技能表。 */
const icons = 'water surge whirl tidal chasm finalTide spark flame burst core purgatory finalFlame vine hammer thorn maul canopy finalBloom tackle claw break meteor'.split(' ');
for (const skill of GAME.skills) {
  if (skill.element === 'normal') continue;
  const [name, effect] = proposals[skill.element][icons.indexOf(skill.id) % 6];
  Object.assign(skill, {name, desc:'攻击提案 · '+effect, fx:['ice','bolt','wind'][Math.floor(icons.indexOf(skill.id)/6)]+'Lv'+skill.unlock});
}

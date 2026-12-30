import type { FormKey } from './types';

export interface FormDef { key: FormKey; label: string; scale: number; note: string }

/** 形态差异由真实阶段立绘承载（不是叠加光环）；note 描述的是立绘本身的形体特征 */
export const FORMS: Record<FormKey, FormDef> = {
  lv1:   { key: 'lv1',   label: 'Lv.1 幼年',      scale: 0.80, note: '头大身小、圆润、部件少' },
  lv5:   { key: 'lv5',   label: 'Lv.5 成长',      scale: 0.95, note: '站姿拉长、初层分件' },
  lv10f: { key: 'lv10f', label: 'Lv.10 烈焰型',   scale: 1.10, note: '低伏攻击姿态、外扩元素刃、头冠' },
  lv10d: { key: 'lv10d', label: 'Lv.10 铁壁型',   scale: 1.10, note: '宽立防御姿态、层叠盾壳、内嵌刻纹' },
  lv15:  { key: 'lv15',  label: 'Lv.15 强化',     scale: 1.16, note: '迈步不对称、双分支融合、元素外溢' },
  lv20:  { key: 'lv20',  label: 'Lv.20 完全体',   scale: 1.25, note: '最高舒展站姿、实体元素冠、密度最高' },
  lv30:  { key: 'lv30',  label: 'Lv.30 觉醒 / 超频', scale: 1.32, note: '第二组武装实体展开、元素成环绕结构' },
  lv40:  { key: 'lv40',  label: 'Lv.40 极相 / 主宰', scale: 1.40, note: '剪影彻底改变、元素实体化为独立部件' },
  lv50:  { key: 'lv50',  label: 'Lv.50 终焉 / 完全超越', scale: 1.48, note: '终焉冠环翼、元素覆盖全身、最终威严站姿' }
};

/** 形象表是九系属性的来源，主进程据此复核存档与出战属性。 */
export interface AvatarTemplate {
  id: string;
  name: string;
  style: 'mecha' | 'fluffy' | 'shanhai';
  element: string;
  note: string;
  src: string;
}
export const STYLE_NAMES: Record<AvatarTemplate['style'], string> = {
  mecha: '机甲风格', fluffy: '萌宠风格', shanhai: '山海异兽'
};
// 存档和联机都使用数组下标，新增形象只追加，展示顺序由界面单独控制。
export const AVATAR_TEMPLATES: AvatarTemplate[] = [
  { id: 'mecha-fire',   style: 'mecha',  element: '火', name: '炽核 · 火', note: '深灰钛合金 + 熔岩橙能量核心', src: 'avatars/mecha-fire.webp' },
  { id: 'mecha-grass',  style: 'mecha',  element: '草', name: '苔垣 · 草', note: '苔绿陶瓷装甲 + 叶脉刻纹',   src: 'avatars/mecha-grass.webp' },
  { id: 'mecha-water',  style: 'mecha',  element: '水', name: '潮鳍 · 水', note: '象牙白流线装甲 + 青色核心', src: 'avatars/mecha-water.webp' },
  { id: 'fluffy-fire',  style: 'fluffy', element: '火', name: '烬尾 · 火', note: '奶油橘绒毛 + 耳尖与尾焰',   src: 'avatars/fluffy-fire.webp' },
  { id: 'fluffy-grass', style: 'fluffy', element: '草', name: '芽耳 · 草', note: '鼠尾草绿绒毛 + 叶脉耳',     src: 'avatars/fluffy-grass.webp' },
  { id: 'fluffy-water', style: 'fluffy', element: '水', name: '泡鳍 · 水', note: '雾蓝绒毛 + 水珠泡沫',       src: 'avatars/fluffy-water.webp' },
  { id: 'yinglong', style: 'shanhai', element: '水', name: '应龙 · 水', note: '金角白羽，青鳞御水', src: 'avatars/yinglong-lv1.webp' },
  { id: 'zhuyan', style: 'shanhai', element: '火', name: '朱厌 · 火', note: '白首赤足，铜甲焰尾', src: 'avatars/zhuyan-lv1.webp' },
  { id: 'lushu', style: 'shanhai', element: '草', name: '鹿蜀 · 草', note: '白首虎纹，花鬃赤尾', src: 'avatars/lushu-lv1.webp' },
  // 第二批沿用审核页的顺序，已发布形象的编号 0 至 8 保持不变。
  { id: 'kuiniu', style: 'shanhai', element: '雷', name: '夔牛 · 雷', note: '四蹄踏云，背负雷鼓', src: 'avatars/kuiniu-lv1.webp' },
  { id: 'jiuweihu', style: 'shanhai', element: '冰', name: '九尾狐 · 冰', note: '霜花凝冠，九尾映雪', src: 'avatars/jiuweihu-lv1.webp' },
  { id: 'bifang', style: 'shanhai', element: '风', name: '毕方 · 风', note: '朱冠碧羽，单足御风', src: 'avatars/bifang-lv1.webp' },
  // 第三批只追加可养成模板，白泽和烛龙的秘境身份由独立的首领表决定。
  { id: 'zhulong', style: 'shanhai', element: '暗', name: '烛龙 · 暗', note: '赤鳞衔日，长夜随行', src: 'avatars/zhulong-lv1.webp' },
  { id: 'baize', style: 'shanhai', element: '光', name: '白泽 · 光', note: '白鬃玉佩，金角生云', src: 'avatars/baize-lv1.webp' },
  { id: 'taotie', style: 'shanhai', element: '金', name: '饕餮 · 金', note: '铜纹卷角，巨口吞川', src: 'avatars/taotie-lv1.webp' },
  { id: 'qilin', style: 'shanhai', element: '光', name: '麒麟 · 光', note: '金鳞映日，踏云而来', src: 'avatars/qilin-lv1.webp' },
  { id: 'hundun', style: 'shanhai', element: '暗', name: '混沌 · 暗', note: '星涡藏面，四翼旋空', src: 'avatars/hundun-lv1.webp' }
];
/** 只有已发布的六种异色模板有对应资源，误传异色标记时仍展示原色。 */
function hasChroma(t: AvatarTemplate) {
  const index = AVATAR_TEMPLATES.indexOf(t);
  return index >= 6 && index <= 11;
}
/** 读取内置形象缩略图。 */
export function templateAvatar(index: number): string {
  return AVATAR_TEMPLATES[Math.max(0, Math.min(AVATAR_TEMPLATES.length - 1, index))].src;
}

/** 两个 10 级分支各占一格，15 级起共用后续立绘。 */
export const STAGE_KEYS: FormKey[] = ['lv1', 'lv5', 'lv10f', 'lv10d', 'lv15', 'lv20', 'lv30', 'lv40', 'lv50'];
/** 桌面、联机列表和对战共用同一套形态资源。 */
export function stageAvatar(index: number, form: FormKey, rare:boolean|number=false): string {
  const t = AVATAR_TEMPLATES[Math.max(0, Math.min(AVATAR_TEMPLATES.length - 1, index))];
  // 满级机铠独占一张立绘，不能向低级分支或普通机甲模板请求不存在的资源。
  if(typeof rare==='number'&&rare>=3&&t.style==='shanhai'&&form==='lv50')return `avatars/armor/${t.id}-lv50.webp`;
  // 异色沿用成长阶段和分支，不新增可重复编队的模板。
  return `avatars/${rare && Number(rare)<3 && hasChroma(t)?'chroma/':''}${t.id}-${form}.webp`;
}

/** 各模板动作图以成长形态为原型，状态小图仅用于面板提示。 */
export const BEAST_POSES = {
  breathe: '呼吸', step: '行走', stretch: '伸懒腰', yawn: '打哈欠', sleep: '睡眠',
  eat: '进食', jump: '跳跃', hit: '受击', alert: '警觉',
  online: '在线', train: '挂机修炼', hungry: '挂机暂停'
} as const;

/** 文件名按模板标识生成，不依赖形象在面板中的排列位置。 */
export function frameAvatar(t: AvatarTemplate, pose: keyof typeof BEAST_POSES, rare:boolean|number=false): string {
  // 机铠的动作由骨架驱动，状态缩略图也保持当前机铠。
  if(Number(rare)>=3)return stageAvatar(AVATAR_TEMPLATES.indexOf(t),'lv50',rare);
  return `avatars/${rare && Number(rare)<3 && hasChroma(t)?'chroma/':''}frames/${t.id}-f-${pose}.webp`;
}

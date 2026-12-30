/** 对战场景：3 套擂台，开局由主机生成、随 accept 下发的对战种子确定性抽取。
 *  双端 seed 相同 => 场景相同，无需额外网络同步。 */
export interface SceneDef {
  id: string;
  name: string;
  en: string;
  src: string;
  accent: string;   // 场景主题色（横幅发光 / 粒子）
  mote: string;     // 氛围粒子颜色
  pos: string;      // background-position，让站位平台对齐宠物脚底
  desc: string;
}

export const SCENES: SceneDef[] = [
  {
    id: 'ember-forge', name: '熔岩熔炉', en: 'EMBER FORGE',
    src: 'scenes/ember-forge.webp', accent: '#ff7a2f', mote: '#ffb45c',
    pos: 'center 58%', desc: '黑曜石擂台、熔岩裂缝、火山与飞灰，暗红高对比'
  },
  {
    id: 'verdant-grove', name: '苍翠林隙', en: 'VERDANT GROVE',
    src: 'scenes/verdant-grove.webp', accent: '#8fdc6a', mote: '#eaffb0',
    pos: 'center 58%', desc: '青苔石台、古树瀑布、萤火与光斑，清新明亮'
  },
  {
    id: 'astral-nexus', name: '星辉水晶台', en: 'ASTRAL NEXUS',
    src: 'scenes/astral-nexus.webp', accent: '#7fd8ff', mote: '#c8f0ff',
    pos: 'center 58%', desc: '悬浮水晶台、极光星云、环形行星，冷蓝通透'
  }
];

/** 与战斗随机数不同的混合常数，避免场景和首回合出手顺序被同一个 seed 绑定 */
export function pickScene(seed: number): SceneDef {
  const n = (Math.imul((seed >>> 0) ^ 0x5f3759df, 2654435761) >>> 0) % SCENES.length;
  return SCENES[n];
}

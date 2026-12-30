/**
 * 技能特效 v3：8 个技能各自独立的动画语言 + 统一电影感层。
 *
 * v3 的节奏是三段式，不再是一条直线：
 *   ① 蓄力：脚下属性符文环 + 上升光粒 + 施法辉光 + 暗场聚焦/边缘染色
 *   ② 出招：每个技能专属的形状、轨迹、残影、拖尾（8 套完全不同）
 *   ③ 爆发：命中顿帧 → 彩色径向闪光 → 双层冲击波 → 十字星芒/放射线 →
 *            高密发光粒子 → 余韵辉光与上升光尘
 *
 * 纯 DOM + Web Animations + 内联 SVG，不依赖图片资源，适配任意形象与阶段立绘。
 */
const C = {
  fire: '#ff8a3c', flame: '#ff6a2a', gold: '#ffd06a', ember: '#ffb14a',
  grass: '#5fa96a', leaf: '#7cc98a', wood: '#b98a54', woodDark: '#7a5a34',
  water: '#4a9fd8', aqua: '#8ed6f2', sky: '#6fc4ea',
  normal: '#c9b8a0', claw: '#f0d9b5', crit: '#e0564f'
};

/**
 * 技能 / 特效 → 主题色与视觉语义，用于施法横幅与预览页。
 * v2.0：key 既可以是 fx id，也可以是技能名（复用属性族的技能用技能名登记）。
 * `fx` 指明复用的动画 id，`intensity` 是电影感爆发层的密度倍率（越后期越华丽）。
 */
export interface FxMeta { name: string; color: string; hint: string; fx?: string; intensity?: number }
export const SKILL_FX_META: Record<string, FxMeta> = {
  tackle: { name: '冲撞',   color: C.normal, hint: '三重残影冲刺 · 十字星芒撞击 · 冲击波' },
  spark:  { name: '火花',   color: C.fire,   hint: '发光火星抛物线散射 · 星芒爆闪 · 余烬光尘' },
  flame:  { name: '烈焰突', color: C.flame,  hint: '火焰裹身突进 · 火痕地毯 · 蘑菇火环爆燃' },
  vine:   { name: '藤鞭',   color: C.grass,  hint: '带叶藤鞭生长光点 · 叶片旋涡 · 立体缠绕' },
  hammer: { name: '木槌',   color: C.wood,   hint: '下压暗场 · 旋转砸落 · 星形冲击 + 地面震波' },
  water:  { name: '水弹',   color: C.sky,    hint: '流光尾带水球弹跳 · 水花冠 · 折射光斑' },
  surge:  { name: '激流',   color: C.water,  hint: '全屏蓝染 · 潮头白沫 · 三层横浪 + 目标漩涡' },
  claw:   { name: '先制爪', color: C.claw,   hint: '瞬间定格 · 三段残影 · 交叉斩击光 + 碎裂晶片' },

  /* ---- v2.0 四个专属大招 ---- */
  finalFlame: { name: '终焉·炎', color: C.flame, hint: '熔岩领域铺开 · 五道火柱喷发 · 终焉日轮收束爆发' },
  finalBloom: { name: '终焉·芽', color: C.grass, hint: '藤蔓破地缠绕 · 巨型花冠绽放 · 全屏花瓣风暴与生命光柱' },
  finalTide:  { name: '终焉·潮', color: C.water, hint: '深蓝水幕降临 · 巨涡吞没 · 冰蓝浪环收束与碎浪' },
  meteor:     { name: '星陨',     color: C.claw,  hint: '夜空星轨 · 陨星拖尾坠落 · 陨坑冲击与星屑放射' },

  /* ---- v2.0 复用属性族的 10 个技能（按技能名登记各自的色与强度） ---- */
  '炎爆':   { name: '炎爆',   color: C.fire,   hint: '爆裂火弹群 · 复用火花族', fx: 'spark',  intensity: 1.0 },
  '荆棘锁': { name: '荆棘锁', color: C.grass,  hint: '荆棘缠绕锁击 · 复用藤鞭族', fx: 'vine',   intensity: 1.0 },
  '漩涡':   { name: '漩涡',   color: C.sky,    hint: '水涡卷击 · 复用水弹族', fx: 'water',  intensity: 1.0 },
  '破甲冲': { name: '破甲冲', color: C.claw,   hint: '稳定破甲冲刺 · 复用先制爪族', fx: 'claw', intensity: 1.0 },
  '熔核冲': { name: '熔核冲', color: C.flame,  hint: '熔核全开突进 · 火焰族强化', fx: 'flame',  intensity: 1.4 },
  '巨木槌': { name: '巨木槌', color: C.wood,   hint: '巨木重砸 · 木槌族强化', fx: 'hammer', intensity: 1.4 },
  '海啸':   { name: '海啸',   color: C.water,  hint: '滔天巨浪 · 激流族强化', fx: 'surge',  intensity: 1.4 },
  '炼狱':   { name: '炼狱',   color: C.flame,  hint: '炼狱火海 · 火焰族极大化', fx: 'flame',  intensity: 1.8 },
  '森罗':   { name: '森罗',   color: C.grass,  hint: '森罗万象 · 木槌族极大化', fx: 'hammer', intensity: 1.8 },
  '深渊':   { name: '深渊',   color: C.water,  hint: '深渊吞没 · 激流族极大化', fx: 'surge',  intensity: 1.8 }
};

/** 爆发权重：决定闪光/粒子/星芒的密度与震感；v2.0 四个大招最重 */
const WEIGHT: Record<string, number> = {
  tackle: 1, spark: 1, flame: 3, vine: 1, hammer: 3, water: 1, surge: 3, claw: 2,
  finalFlame: 5, finalBloom: 5, finalTide: 5, meteor: 4
};

function rgba(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const s = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
  const n = parseInt(s, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export class FxPlayer {
  private stage: HTMLElement;
  private layer: HTMLElement;
  private sprites: [HTMLElement, HTMLElement];
  private timers: number[] = [];

  constructor(stage: HTMLElement, layer: HTMLElement, s0: HTMLElement, s1: HTMLElement) {
    this.stage = stage; this.layer = layer; this.sprites = [s0, s1];
  }

  private add(cls: string, style: Record<string, string> = {}): HTMLElement {
    const d = document.createElement('div');
    d.className = 'fx-' + cls;
    for (const [k, v] of Object.entries(style)) {
      if (k.startsWith('--')) d.style.setProperty(k, v);
      else Object.assign(d.style, { [k]: v });
    }
    this.layer.appendChild(d);
    this.timers.push(window.setTimeout(() => d.remove(), 2400));
    return d;
  }
  private later(fn: () => void, ms: number): void {
    this.timers.push(window.setTimeout(fn, ms));
  }
  /** 立绘矩形含窗口缩放。转回战场逻辑像素，防止命中点和残影再次被缩小。 */
  private spriteBox(side: 0 | 1) {
    const a = this.stage.getBoundingClientRect();
    const b = this.sprites[side].getBoundingClientRect();
    const ratio = a.width ? this.stage.clientWidth / a.width : 1;
    return {left:(b.left-a.left)*ratio,top:(b.top-a.top)*ratio,width:b.width*ratio,height:b.height*ratio};
  }
  /** 特效以缩放前的立绘躯干作为命中点。 */
  private center(side: 0 | 1): { x: number; y: number } {
    const b=this.spriteBox(side);
    return { x: b.left + b.width / 2, y: b.top + b.height * 0.55 };
  }

  /* ===== 通用零件（v2 保留） ===== */
  private spark(x: number, y: number, color: string, n = 12, spread = 60): void {
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2, r = spread * (0.4 + Math.random());
      this.add('spark', {
        left: x + 'px', top: y + 'px', background: color,
        '--dx': (Math.cos(ang) * r) + 'px', '--dy': (Math.sin(ang) * r) + 'px'
      });
    }
  }
  private ring(x: number, y: number, color: string, size = 70, width = 3): void {
    this.add('ring', {
      left: (x - size / 2) + 'px', top: (y - size / 2) + 'px',
      width: size + 'px', height: size + 'px', borderColor: color, borderWidth: width + 'px'
    });
  }
  private shake(): void {
    this.stage.classList.remove('fx-shake-stage'); void this.stage.offsetWidth;
    this.stage.classList.add('fx-shake-stage');
    this.later(() => this.stage.classList.remove('fx-shake-stage'), 360);
  }
  private tag(text: string, x: number, y: number, color: string): void {
    const d = this.add('tag', { left: x + 'px', top: y + 'px', color, borderColor: color });
    d.textContent = text;
  }
  private speedLines(side: 0 | 1, x: number, y: number, len: number): void {
    const dir = side === 0 ? 1 : -1;
    for (let i = 0; i < 5; i++) {
      this.add('speedline', {
        left: (x - dir * (20 + i * 6)) + 'px', top: (y - 52 + i * 20) + 'px',
        width: Math.max(50, len * (0.5 - i * 0.06)) + 'px',
        animationDelay: (i * 26) + 'ms'
      });
    }
  }
  private dust(x: number, y: number): void {
    for (let i = 0; i < 12; i++) {
      this.add('dust', {
        left: (x - 40 + Math.random() * 80) + 'px', top: (y - 8 + Math.random() * 12) + 'px',
        '--dx': (Math.random() * 70 - 35) + 'px', '--dy': (-10 - Math.random() * 34) + 'px',
        width: (5 + Math.random() * 7) + 'px', height: (5 + Math.random() * 7) + 'px'
      });
    }
  }
  private ripples(x: number, y: number, color: string): void {
    for (let i = 0; i < 3; i++) {
      this.add('ripple', {
        left: (x - 20 - i * 16) + 'px', top: (y - 8 - i * 6) + 'px',
        width: (40 + i * 32) + 'px', height: (16 + i * 12) + 'px',
        borderColor: color, animationDelay: (i * 90) + 'ms'
      });
    }
  }

  /* ===== v3 电影感层：所有技能共享的基础设施 ===== */

  /** ① 蓄力：脚下旋转符文双环 + 上升光粒 + 施法辉光 */
  private castCharge(side: 0 | 1, color: string): void {
    const p = this.center(side);
    this.add('rune', { left: (p.x - 74) + 'px', top: (p.y + 16) + 'px', borderColor: color, '--fc': rgba(color, .7) });
    this.add('rune', {
      left: (p.x - 50) + 'px', top: (p.y + 24) + 'px', borderColor: color,
      '--fc': rgba(color, .4), animationDelay: '.08s', animationDirection: 'reverse'
    });
    for (let i = 0; i < 12; i++) this.add('mote', {
      left: (p.x - 66 + Math.random() * 132) + 'px', top: (p.y + 14 + Math.random() * 20) + 'px',
      background: color, '--fc': color, animationDelay: (Math.random() * .45) + 's'
    });
    this.add('glowpulse', { left: (p.x - 88) + 'px', top: (p.y - 108) + 'px', '--fc': rgba(color, .6) });
  }

  /** ① 暗场聚焦：四周压暗、目标处留属性色微光；屏幕边缘属性色染色 */
  private focus(color: string, x: number, y: number): void {
    this.add('focus', {
      background: `radial-gradient(circle at ${x}px ${y}px, ${rgba(color, .14)} 0%, rgba(0,0,0,0) 30%, rgba(16,12,9,.5) 100%)`
    });
    this.add('edgetint', { '--fc': rgba(color, .55) });
  }

  /** ③ 顿帧：命中瞬间的亮度/对比/微缩放，制造打击定格感 */
  private freeze(): void {
    this.stage.classList.remove('fx-freeze'); void this.stage.offsetWidth;
    this.stage.classList.add('fx-freeze');
    this.later(() => this.stage.classList.remove('fx-freeze'), 140);
  }

  /** ③ 彩色径向闪光（非纯白，带属性色） */
  private cineFlash(x: number, y: number, color: string): void {
    this.add('cine-flash', {
      background: `radial-gradient(circle at ${x}px ${y}px, #fff 0%, ${rgba(color, .9)} 16%, ${rgba(color, 0)} 64%)`
    });
  }

  /** ③ 双层冲击波（快环 + 慢环） */
  private shock(x: number, y: number, color: string, size: number): void {
    for (let i = 0; i < 2; i++) this.add('shock', {
      left: (x - size / 2) + 'px', top: (y - size / 2) + 'px',
      width: size + 'px', height: size + 'px', borderColor: color,
      '--fc': rgba(color, .6), animationDelay: (i * 90) + 'ms'
    });
  }

  /** ③ 十字星芒 */
  private star(x: number, y: number, color: string, size: number): void {
    this.add('star', { left: (x - size / 2) + 'px', top: (y - size / 2) + 'px', width: size + 'px', height: size + 'px', '--fc': color });
  }

  /** ③ 放射线 */
  private rayburst(x: number, y: number, color: string, n: number): void {
    for (let i = 0; i < n; i++) this.add('rayburst', {
      left: x + 'px', top: y + 'px', '--rot': (i * 360 / n) + 'deg', '--fc': color,
      animationDelay: (i * 9) + 'ms'
    });
  }

  /** ③ 高密发光粒子 */
  private burst(x: number, y: number, color: string, n: number, spread: number): void {
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2, r = spread * (0.35 + Math.random() * .9);
      this.add('burst', {
        left: x + 'px', top: y + 'px', background: color, '--fc': color,
        '--dx': (Math.cos(ang) * r) + 'px', '--dy': (Math.sin(ang) * r) + 'px',
        width: (3 + Math.random() * 5) + 'px', height: (3 + Math.random() * 5) + 'px',
        animationDelay: (Math.random() * .14) + 's'
      });
    }
  }

  /** ③ 余韵：残留辉光 + 缓慢上升的光尘 */
  private afterglow(x: number, y: number, color: string): void {
    this.add('afterglow', { left: (x - 86) + 'px', top: (y - 86) + 'px', '--fc': rgba(color, .7) });
    for (let i = 0; i < 9; i++) this.add('mote', {
      left: (x - 56 + Math.random() * 112) + 'px', top: (y + 18) + 'px',
      background: color, '--fc': color, animationDelay: (.12 + Math.random() * .35) + 's'
    });
  }

  /** ② 残影分身：复制角色立绘，错位淡出 */
  private ghosts(side: 0 | 1, dir: number, n = 3, step = 24): void {
    const src = this.sprites[side].getAttribute('src') || '';
    if (!src) return;
    const b = this.spriteBox(side);
    for (let i = 0; i < n; i++) {
      const d = this.add('ghost', {
        left: (b.left - dir * (i + 1) * step) + 'px', top: b.top + 'px',
        width: b.width + 'px', height: b.height + 'px',
        animationDelay: (i * 45) + 'ms', opacity: String(.5 - i * .12)
      });
      const im = document.createElement('img');
      im.src = src;
      im.style.cssText = 'width:100%;height:100%;object-fit:contain';
      d.appendChild(im);
    }
  }

  /** 统一命中爆发包：所有技能都会先吃到这一层，再叠加各自专属元素 */
  private cinematic(side: 0 | 1, color: string, weight: number): void {
    const p = this.center(side), x = p.x, y = p.y - 40;
    this.freeze();
    this.cineFlash(x, y, color);
    this.shock(x, y, color, 120 + weight * 30);
    this.star(x, y, color, 140 + weight * 22);
    this.rayburst(x, y, color, 9 + weight * 2);
    this.burst(x, y, color, 15 + weight * 5, 76 + weight * 18);
    this.afterglow(x, y, color);
    this.shake();
  }

  /** 施法横幅 v3：渐变底 + 扫光 + 属性色发光边框 */
  private banner(name: string, color: string, side: 0 | 1): void {
    if (!name) return;
    const p = this.center(side);
    const d = this.add('skill-banner', {
      left: (p.x - 82) + 'px', top: (p.y - 178) + 'px',
      color, borderColor: color, '--fc': color, '--fcs': rgba(color, .18)
    });
    d.innerHTML = `<i class="fx-banner-sweep"></i><span>「${name}」</span>`;
  }

  /** 播放技能专属动画；命中时刻执行 extra 与 onHit（外层用来更新血条与飘字） */
  play(fx: string, side: 0 | 1, onHit: () => void, skillName = ''): void {
    const to = (side === 0 ? 1 : 0) as 0 | 1;
    const dir = side === 0 ? 1 : -1;
    const p0 = this.center(side), p1 = this.center(to);
    const meta = (skillName && SKILL_FX_META[skillName]) || SKILL_FX_META[fx];
    const color = meta ? meta.color : C.normal;
    const weight = (WEIGHT[fx] ?? 1) * (meta?.intensity ?? 1);

    const hitAt = (ms: number, extra?: () => void) =>
      this.later(() => {
        this.hit(to);
        this.cinematic(to, color, weight);
        if (extra) extra();
        onHit();
      }, ms);

    /* ① 所有技能统一的蓄力 + 暗场聚焦 */
    this.banner(skillName || (SKILL_FX_META[fx] ? SKILL_FX_META[fx].name : ''), color, side);
    this.castCharge(side, color);
    this.focus(color, p1.x, p1.y - 40);

    switch (fx) {
      /* 冲撞：三重残影 + 身体冲刺 + 十字星芒撞击 */
      case 'tackle': {
        const dx = (p1.x - p0.x) * 0.72;
        this.ghosts(side, dir, 3, 26);
        this.add('groundtrail', { left: (Math.min(p0.x, p1.x) - 20) + 'px', top: (p1.y + 28) + 'px', width: (Math.abs(dx) + 60) + 'px', '--fc': rgba(C.normal, .7) });
        this.sprites[side].animate([
          { translate: '0 0', transform: 'scale(1)', offset: 0 },
          { translate: `${-12 * dir}px 0`, transform: 'scale(.94,1.06)', offset: .2 },
          { translate: `${dx}px 0`, transform: 'scale(1.1,.92)', offset: .58 },
          { translate: `${dx * .86}px 0`, transform: 'scale(1.02,.98)', offset: .74 },
          { translate: '0 0', transform: 'scale(1)', offset: 1 }
        ], { duration: 660, easing: 'ease-out' });
        this.speedLines(side, p0.x, p0.y, Math.abs(dx));
        hitAt(400, () => {
          this.add('impact', { left: (p1.x - 58) + 'px', top: (p1.y - 30) + 'px' });
          this.ring(p1.x, p1.y, C.normal, 76, 4);
          this.dust(p1.x, p1.y + 28);
          this.ripples(p1.x, p1.y + 24, C.normal);
        });
        break;
      }

      /* 火花：发光火星抛物线散射 + 星芒爆闪 + 落点焦痕与余烬光尘 */
      case 'spark': {
        for (let i = 0; i < 22; i++) {
          const sx = p0.x + dir * 16, sy = p0.y - 48;
          const ex = p1.x + (Math.random() * 100 - 50);
          const ey = p1.y - 24 - Math.random() * 76;
          const d = this.add('ember', {
            left: sx + 'px', top: sy + 'px',
            background: i % 3 ? C.gold : C.fire, boxShadow: `0 0 12px 3px ${rgba(C.fire, .8)}`,
            width: (5 + Math.random() * 6) + 'px', height: (5 + Math.random() * 6) + 'px'
          });
          try {
            d.animate([
              { transform: 'translate(0,0) scale(1)', opacity: 1 },
              { transform: `translate(${(ex - sx) * .5}px,${(ey - sy) * .5 - 42}px) scale(1.3)`, opacity: 1, offset: .5 },
              { transform: `translate(${ex - sx}px,${ey - sy}px) scale(.25)`, opacity: 0 }
            ], { duration: 420 + Math.random() * 170, delay: i * 18, easing: 'ease-out', fill: 'forwards' });
          } catch (e) { /* 忽略 */ }
        }
        hitAt(470, () => {
          for (let i = 0; i < 3; i++) this.ring(p1.x + (i - 1) * 24, p1.y - 40, C.fire, 40, 2);
          this.spark(p1.x, p1.y - 40, C.gold, 12, 42);
          this.add('scorch', { left: (p1.x - 46) + 'px', top: (p1.y + 4) + 'px', '--fc': rgba(C.fire, .55) });
          for (let i = 0; i < 12; i++) this.add('ember-rise', {
            left: (p1.x - 48 + Math.random() * 96) + 'px', top: (p1.y - 28) + 'px',
            background: C.ember, '--dx': (Math.random() * 30 - 15) + 'px',
            animationDelay: (Math.random() * .3) + 's'
          });
        });
        break;
      }

      /* 藤鞭：沿曲线生长的光点 + 双层带叶鞭 + 叶片旋涡缠绕 */
      case 'vine': {
        const x0 = p0.x + dir * 20, y0 = p0.y - 42;
        const x1 = p1.x - dir * 10, y1 = p1.y - 48;
        const cx = (x0 + x1) / 2, cy = Math.min(y0, y1) - 118;
        const v = this.add('vine2');
        v.innerHTML = `<svg width="100%" height="100%" viewBox="0 0 1000 600" preserveAspectRatio="none">
          <path class="fx-whip" d="M${x0} ${y0} Q${cx} ${cy} ${x1} ${y1}" stroke="${C.grass}"/>
          <path class="fx-whip-thin" d="M${x0} ${y0 + 9} Q${cx} ${cy + 16} ${x1} ${y1 + 8}" stroke="${C.leaf}"/></svg>`;
        for (let i = 1; i <= 7; i++) {
          const t = i / 8;
          const lx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
          const ly = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1;
          this.add('vine-mote', { left: lx + 'px', top: ly + 'px', '--fc': C.leaf, animationDelay: (.05 + i * .05) + 's' });
        }
        for (let i = 1; i <= 4; i++) {
          const t = i / 5;
          const lx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
          const ly = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1;
          this.add('leaf', {
            left: lx + 'px', top: ly + 'px', background: i % 2 ? C.leaf : C.grass,
            transform: `rotate(${20 + i * 40}deg)`, animationDelay: (0.12 + i * 0.08) + 's'
          });
        }
        hitAt(450, () => {
          this.add('coil', { left: (p1.x - 48) + 'px', top: (p1.y - 84) + 'px', borderColor: C.grass });
          this.add('spiral', { left: (p1.x - 62) + 'px', top: (p1.y - 102) + 'px', borderColor: C.leaf, '--fc': rgba(C.leaf, .6) });
          this.spark(p1.x, p1.y - 40, C.leaf, 16, 70);
          for (let i = 0; i < 10; i++) this.add('leaf-fly', {
            left: (p1.x - 20 + Math.random() * 40) + 'px', top: (p1.y - 60) + 'px',
            background: C.leaf, '--dx': (Math.random() * 100 - 50) + 'px', '--dy': (20 + Math.random() * 44) + 'px'
          });
        });
        break;
      }

      /* 水弹：流光尾带 + 高光水球弹跳 + 水花冠与折射光斑 */
      case 'water': {
        const dx = p1.x - p0.x, dy = (p1.y - 40) - (p0.y - 62);
        this.add('watertrail', { left: (p0.x - 8) + 'px', top: (p0.y - 56) + 'px', width: (Math.abs(dx) + 20) + 'px', '--fc': rgba(C.aqua, .8) });
        const d = this.add('waterball', { left: (p0.x - 16) + 'px', top: (p0.y - 62) + 'px' });
        d.innerHTML = '<i class="fx-wb-shine"></i><i class="fx-wb-ring"></i>';
        try {
          d.animate([
            { transform: 'translate(0,0) scale(.7)', offset: 0 },
            { transform: `translate(${dx * .33}px,${dy * .33 - 46}px) scale(1)`, offset: .33 },
            { transform: `translate(${dx * .66}px,${dy * .66 - 22}px) scale(.94)`, offset: .66 },
            { transform: `translate(${dx}px,${dy}px) scale(1.12)`, offset: 1 }
          ], { duration: 520, easing: 'ease-in-out', fill: 'forwards' });
        } catch (e) { /* 忽略 */ }
        for (let i = 0; i < 7; i++) this.later(() => this.add('droplet', {
          left: (p0.x + dx * (0.1 + i * 0.12)) + 'px', top: (p0.y - 56 - i * 4) + 'px', background: C.aqua
        }), i * 76);
        hitAt(520, () => {
          this.add('crown', { left: (p1.x - 52) + 'px', top: (p1.y - 74) + 'px', '--fc': rgba(C.aqua, .85) });
          this.ripples(p1.x, p1.y + 8, C.sky);
          for (let i = 0; i < 6; i++) this.add('refract', {
            left: (p1.x - 70 + Math.random() * 140) + 'px', top: (p1.y - 80 + Math.random() * 70) + 'px',
            '--fc': C.aqua, animationDelay: (Math.random() * .2) + 's'
          });
          for (let i = 0; i < 14; i++) this.add('splash', {
            left: (p1.x - 6) + 'px', top: (p1.y - 44) + 'px',
            background: i % 2 ? C.aqua : C.sky,
            '--dx': (Math.random() * 120 - 60) + 'px', '--dy': (-20 - Math.random() * 66) + 'px'
          });
        });
        break;
      }

      /* 烈焰突：火痕地毯 + 裹身突进 + 拖尾 → 蘑菇火环爆燃（最重的一档） */
      case 'flame': {
        const dx = (p1.x - p0.x) * 0.8;
        this.add('firecarpet', { left: (Math.min(p0.x, p1.x) - 30) + 'px', top: (p1.y + 20) + 'px', width: (Math.abs(dx) + 80) + 'px', '--fc': rgba(C.flame, .7) });
        this.add('flame-aura', { left: (p0.x - 54) + 'px', top: (p0.y - 100) + 'px' });
        this.ghosts(side, dir, 2, 30);
        this.sprites[side].animate([
          { translate: '0 0', transform: 'scale(1)', offset: 0 },
          { translate: `${-16 * dir}px 0`, transform: 'scale(.93,1.08)', offset: .18 },
          { translate: `${dx}px 0`, transform: 'scale(1.12,.9)', offset: .62 },
          { translate: `${dx * .9}px 0`, transform: 'scale(1.02,.98)', offset: .78 },
          { translate: '0 0', transform: 'scale(1)', offset: 1 }
        ], { duration: 620, easing: 'ease-out' });
        for (let i = 0; i < 10; i++) this.later(() => {
          const t = i / 10, s = 40 - i * 2.6;
          this.add('flametrail', {
            left: (p0.x + dx * t - s / 2) + 'px', top: (p0.y - 52 - t * 8) + 'px',
            width: s + 'px', height: s + 'px', background: i % 2 ? C.gold : C.flame,
            boxShadow: `0 0 16px 4px ${rgba(C.flame, .7)}`
          });
        }, i * 42);
        hitAt(600, () => {
          this.add('firepillar', { left: (p1.x - 36) + 'px', top: (p1.y - 196) + 'px' });
          for (let i = 0; i < 3; i++) this.add('mushroom', {
            left: (p1.x - 60 - i * 22) + 'px', top: (p1.y - 118 - i * 26) + 'px',
            width: (120 + i * 44) + 'px', height: (78 + i * 30) + 'px',
            borderColor: i % 2 ? C.gold : C.flame, '--fc': rgba(C.flame, .6),
            animationDelay: (i * 90) + 'ms'
          });
          this.ring(p1.x, p1.y - 40, C.flame, 124, 7);
          this.ring(p1.x, p1.y - 40, C.gold, 76, 4);
          this.spark(p1.x, p1.y - 40, '#ff7a30', 30, 110);
          this.add('flash', {});
          for (let i = 0; i < 14; i++) this.add('ember-rise', {
            left: (p1.x - 70 + Math.random() * 140) + 'px', top: (p1.y - 20) + 'px',
            background: C.ember, '--dx': (Math.random() * 40 - 20) + 'px',
            animationDelay: (Math.random() * .5) + 's'
          });
        });
        break;
      }

      /* 木槌：下压暗场 + 旋转砸落 + 星形冲击 + 三层地面震波 */
      case 'hammer': {
        this.add('pressure', { left: (p1.x - 110) + 'px', top: (p1.y - 200) + 'px' });
        const h = this.add('mallet', { left: (p1.x - 26) + 'px', top: (p1.y - 128) + 'px' });
        h.innerHTML = '<i class="fx-mallet-head"></i><i class="fx-mallet-handle"></i>';
        try {
          h.animate([
            { transform: 'translateY(-86px) rotate(-55deg)', opacity: .9, offset: 0 },
            { transform: 'translateY(0) rotate(0)', opacity: 1, offset: .72 },
            { transform: 'translateY(7px) rotate(2deg)', opacity: 1, offset: .86 },
            { transform: 'translateY(4px) rotate(1deg)', opacity: 0, offset: 1 }
          ], { duration: 520, easing: 'ease-in', fill: 'forwards' });
        } catch (e) { /* 忽略 */ }
        hitAt(400, () => {
          this.add('starimpact', { left: (p1.x - 72) + 'px', top: (p1.y - 68) + 'px', '--fc': C.gold });
          const c = this.add('crack');
          c.innerHTML = `<svg width="100%" height="100%"><path class="fx-crack-line" d="M${p1.x} ${p1.y + 18} l-26 -12 l-18 8 M${p1.x} ${p1.y + 18} l30 -8 l20 10 M${p1.x} ${p1.y + 18} l-6 16" stroke="${C.woodDark}"/></svg>`;
          this.ring(p1.x, p1.y + 6, C.wood, 96, 5);
          for (let i = 0; i < 3; i++) this.add('quake', {
            left: (p1.x - 60 - i * 30) + 'px', top: (p1.y + 6 - i * 5) + 'px',
            width: (120 + i * 60) + 'px', height: (30 + i * 12) + 'px',
            borderColor: C.wood, animationDelay: (i * 90) + 'ms'
          });
          for (let i = 0; i < 18; i++) this.add('chip', {
            left: (p1.x - 12 + Math.random() * 24) + 'px', top: (p1.y - 10) + 'px',
            background: i % 2 ? C.wood : C.leaf,
            '--dx': (Math.random() * 130 - 65) + 'px', '--dy': (-20 - Math.random() * 66) + 'px'
          });
        });
        break;
      }

      /* 激流：全屏蓝染 + 潮头白沫 + 三层横浪 → 目标漩涡与水柱 */
      case 'surge': {
        const left = side === 0 ? p0.x - 30 : p1.x - 30;
        const width = Math.abs(p1.x - p0.x) + 140;
        this.add('tide', { '--fc': rgba(C.water, .35) });
        const w = this.add('surgewave', { left: left + 'px', top: (p1.y - 106) + 'px', width: width + 'px' });
        w.innerHTML = `<svg viewBox="0 0 600 140" preserveAspectRatio="none" width="100%" height="100%">
          <path class="fx-surge-p1" d="M0 88 Q60 26 120 72 T240 68 T360 76 T480 62 T600 78 L600 140 L0 140Z" fill="${C.water}" opacity=".55"/>
          <path class="fx-surge-p2" d="M0 104 Q70 52 140 90 T280 86 T420 94 T560 80 T600 94 L600 140 L0 140Z" fill="${C.sky}" opacity=".8"/>
          <path class="fx-surge-p3" d="M0 122 Q80 92 160 116 T320 112 T480 118 T600 110 L600 140 L0 140Z" fill="${C.aqua}" opacity=".7"/></svg>`;
        this.add('tidecrest', { left: left + 'px', top: (p1.y - 96) + 'px', width: width + 'px' });
        for (let i = 0; i < 24; i++) this.add('foam', {
          left: (left + Math.random() * width) + 'px', top: (p1.y - 96 + Math.random() * 80) + 'px',
          width: (4 + Math.random() * 8) + 'px', height: (4 + Math.random() * 8) + 'px',
          animationDelay: (Math.random() * .3) + 's'
        });
        hitAt(500, () => {
          this.add('whirl', { left: (p1.x - 62) + 'px', top: (p1.y - 78) + 'px', '--fc': rgba(C.aqua, .8), borderColor: C.aqua });
          this.add('waterpillar', { left: (p1.x - 28) + 'px', top: (p1.y - 176) + 'px' });
          this.ring(p1.x, p1.y - 40, C.water, 112, 5);
          this.ripples(p1.x, p1.y + 12, C.aqua);
          this.spark(p1.x, p1.y - 40, C.aqua, 26, 92);
          this.sprites[to].animate([
            { translate: '0 0', rotate: '0deg', offset: 0 },
            { translate: `${dir * 16}px 0`, rotate: `${dir * 4}deg`, offset: .4 },
            { translate: '0 0', rotate: '0deg', offset: 1 }
          ], { duration: 420 });
        });
        break;
      }

      /* 先制爪：瞬间定格 + 三段残影 + 交叉斩击光 + 碎裂晶片（最短最利） */
      case 'claw': {
        this.freeze();
        this.ghosts(side, dir, 3, 18);
        this.sprites[side].animate([
          { translate: '0 0', offset: 0 },
          { translate: `${dir * 18}px 0`, offset: .3 },
          { translate: '0 0', offset: 1 }
        ], { duration: 260, easing: 'ease-out' });
        for (let i = 0; i < 3; i++) this.later(() => {
          this.add('clawmark', {
            left: (p1.x - 62 + i * 20) + 'px', top: (p1.y - 108 + i * 18) + 'px',
            '--rot': (-28 + i * 5) + 'deg'
          });
          this.add('speedline', {
            left: (p1.x - 130) + 'px', top: (p1.y - 100 + i * 22) + 'px', width: '150px'
          });
        }, i * 68);
        this.add('cross', { left: (p1.x - 88) + 'px', top: (p1.y - 128) + 'px', '--fc': '#fff' });
        hitAt(300, () => {
          for (let i = 0; i < 10; i++) this.add('shard', {
            left: (p1.x - 40 + Math.random() * 80) + 'px', top: (p1.y - 70 + Math.random() * 60) + 'px',
            '--dx': (Math.random() * 110 - 55) + 'px', '--dy': (-18 - Math.random() * 60) + 'px',
            '--rot': (Math.random() * 180) + 'deg', animationDelay: (Math.random() * .12) + 's'
          });
          this.spark(p1.x, p1.y - 40, '#eee0c8', 12, 60);
          this.add('flash', {});
        });
        break;
      }

      /* ===== v2.0 四个专属大招：各自独立的三段式电影感动画 ===== */

      /* 终焉·炎：熔岩领域 → 五道火柱 + 终焉日轮 → 双层火环收束爆发 */
      case 'finalFlame': {
        this.add('inferno-field', { '--fc': rgba(C.flame, .55) });
        for (let i = 0; i < 16; i++) this.later(() => this.add('ember-rise', {
          left: (p0.x - 140 + Math.random() * 280) + 'px', top: (p0.y + 10 + Math.random() * 46) + 'px',
          background: i % 3 ? C.gold : C.flame, boxShadow: `0 0 12px 4px ${rgba(C.flame, .85)}`,
          '--dx': (Math.random() * 60 - 30) + 'px', width: '7px', height: '7px'
        }), i * 36);
        this.later(() => {
          for (let i = 0; i < 5; i++) this.add('flame-pillar', {
            left: (p1.x - 74 + i * 30) + 'px', top: (p1.y - 226) + 'px',
            '--fc': rgba(C.flame, .92), animationDelay: (i * 55) + 'ms'
          });
          this.add('sunwheel', { left: (p1.x - 120) + 'px', top: (p1.y - 206) + 'px', '--fc': C.gold });
          this.freeze();
        }, 400);
        hitAt(800, () => {
          this.add('flash', {});
          this.ring(p1.x, p1.y, C.flame, 190, 7);
          this.ring(p1.x, p1.y, C.gold, 250, 3);
          this.burst(p1.x, p1.y - 30, C.flame, 34, 150);
          this.dust(p1.x, p1.y + 28);
          for (let i = 0; i < 22; i++) this.add('dust', {
            left: (p1.x - 60 + Math.random() * 120) + 'px', top: (p1.y - 70 + Math.random() * 90) + 'px',
            background: i % 2 ? C.gold : C.fire, boxShadow: `0 0 10px 3px ${rgba(C.fire, .8)}`,
            '--dx': (Math.random() * 150 - 75) + 'px', '--dy': (-40 - Math.random() * 80) + 'px',
            width: '8px', height: '8px', animationDelay: (Math.random() * .16) + 's'
          });
        });
        break;
      }

      /* 终焉·芽：藤蔓破地缠绕 → 巨型花冠绽放 → 花瓣风暴 + 生命光柱 */
      case 'finalBloom': {
        for (let i = 0; i < 7; i++) this.add('vine-grow', {
          left: (p1.x - 96 + i * 30) + 'px', top: (p1.y - 30) + 'px',
          '--fc': i % 2 ? C.leaf : C.grass, animationDelay: (i * 62) + 'ms'
        });
        this.later(() => {
          this.add('bloom-crown', { left: (p1.x - 118) + 'px', top: (p1.y - 210) + 'px', '--fc': C.leaf });
          this.add('light-pillar', { left: (p1.x - 54) + 'px', top: (p1.y - 260) + 'px', '--fc': rgba(C.leaf, .5) });
        }, 390);
        hitAt(780, () => {
          this.add('flash', { background: rgba(C.leaf, .5) });
          this.ring(p1.x, p1.y, C.grass, 200, 6);
          this.star(p1.x, p1.y - 40, C.leaf, 240);
          for (let i = 0; i < 30; i++) this.add('petal', {
            left: (p1.x - 80 + Math.random() * 160) + 'px', top: (p1.y - 150 + Math.random() * 150) + 'px',
            '--fc': i % 3 ? C.leaf : C.grass,
            '--dx': (Math.random() * 200 - 100) + 'px', '--dy': (-30 - Math.random() * 110) + 'px',
            '--rot': (Math.random() * 360) + 'deg', animationDelay: (Math.random() * .2) + 's'
          });
          this.burst(p1.x, p1.y - 20, C.grass, 28, 130);
        });
        break;
      }

      /* 终焉·潮：深蓝水幕降临 → 巨涡吞没 → 冰蓝浪环收束与碎浪 */
      case 'finalTide': {
        this.add('tide-curtain', { '--fc': rgba(C.water, .38) });
        for (let i = 0; i < 3; i++) this.later(() => this.add('maelstrom', {
          left: (p1.x - 130 + i * 26) + 'px', top: (p1.y - 150 + i * 18) + 'px',
          '--fc': i % 2 ? C.aqua : C.water, animationDelay: (i * 110) + 'ms'
        }), 260 + i * 90);
        this.later(() => this.add('wave-crown', {
          left: (p1.x - 140) + 'px', top: (p1.y - 120) + 'px', '--fc': C.aqua
        }), 480);
        hitAt(800, () => {
          this.add('flash', { background: rgba(C.aqua, .48) });
          this.ring(p1.x, p1.y, C.water, 210, 7);
          this.ring(p1.x, p1.y, C.aqua, 270, 3);
          this.ripples(p1.x, p1.y + 24, C.aqua);
          for (let i = 0; i < 30; i++) this.add('splash', {
            left: (p1.x - 70 + Math.random() * 140) + 'px', top: (p1.y - 80 + Math.random() * 90) + 'px',
            background: i % 2 ? C.aqua : C.sky, boxShadow: `0 0 9px 3px ${rgba(C.water, .7)}`,
            '--dx': (Math.random() * 170 - 85) + 'px', '--dy': (-30 - Math.random() * 90) + 'px',
            width: '8px', height: '8px', animationDelay: (Math.random() * .18) + 's'
          });
          this.burst(p1.x, p1.y - 20, C.water, 30, 140);
        });
        break;
      }

      /* 星陨：夜空星轨 → 陨星拖尾坠落 → 陨坑冲击与星屑放射 */
      case 'meteor': {
        this.add('star-trail', { '--fc': rgba(C.claw, .7) });
        for (let i = 0; i < 12; i++) this.add('star-dust', {
          left: (Math.random() * 100) + '%', top: (Math.random() * 62) + '%',
          animationDelay: (Math.random() * .5) + 's', '--fc': C.claw
        });
        this.later(() => {
          this.add('meteor-core', { left: (p1.x - 46) + 'px', top: (p1.y - 420) + 'px', '--fc': C.gold });
          this.add('meteor-tail', { left: (p1.x - 46) + 'px', top: (p1.y - 420) + 'px', '--fc': rgba(C.gold, .8) });
        }, 300);
        hitAt(760, () => {
          this.freeze();
          this.add('flash', {});
          this.add('crater', { left: (p1.x - 130) + 'px', top: (p1.y - 10) + 'px', '--fc': rgba(C.normal, .8) });
          this.ring(p1.x, p1.y, C.gold, 220, 6);
          this.rayburst(p1.x, p1.y, C.gold, 18);
          for (let i = 0; i < 26; i++) this.add('shard', {
            left: (p1.x - 50 + Math.random() * 100) + 'px', top: (p1.y - 60 + Math.random() * 70) + 'px',
            '--dx': (Math.random() * 200 - 100) + 'px', '--dy': (-30 - Math.random() * 110) + 'px',
            '--rot': (Math.random() * 180) + 'deg', animationDelay: (Math.random() * .16) + 's'
          });
          this.shock(p1.x, p1.y, C.gold, 260);
        });
        break;
      }

      default: {
        const dx = (p1.x - p0.x) * 0.6;
        this.sprites[side].animate([
          { translate: '0 0', offset: 0 }, { translate: `${dx}px 0`, offset: .55 },
          { translate: '0 0', offset: 1 }
        ], { duration: 520 });
        hitAt(360, () => { this.ring(p1.x, p1.y, C.normal, 70, 3); this.spark(p1.x, p1.y, C.normal, 10, 50); });
      }
    }
  }

  private hit(side: 0 | 1): void {
    const el = this.sprites[side];
    el.classList.remove('fx-hit'); void el.offsetWidth; el.classList.add('fx-hit');
    this.later(() => el.classList.remove('fx-hit'), 500);
  }

  /** 战斗反馈：伤害飘字、克制提示、暴击、升级、胜利 */
  damage(value: number, side: 0 | 1, crit = false, mul = 1): void {
    const p = this.center(side);
    const d = this.add('float', { left: (p.x - 24) + 'px', top: (p.y - 92) + 'px' });
    d.textContent = '-' + value;
    if (crit) {
      this.ring(p.x, p.y - 40, C.crit, 100, 6);
      this.star(p.x, p.y - 40, C.crit, 130);
      this.spark(p.x, p.y - 40, C.crit, 18, 76);
      this.shake(); this.tag('暴击！', p.x - 50, p.y - 160, C.crit);
    }
    if (mul > 1) {
      this.tag('效果拔群！', p.x - 80, p.y - 170, '#e8a13a');
      this.spark(p.x, p.y - 40, C.gold, 24, 94);
      this.ring(p.x, p.y - 40, C.gold, 90, 3);
      this.rayburst(p.x, p.y - 40, C.gold, 8);
    }
  }
  text(text: string, side: 0 | 1, kind?: string): void {
    const p = this.center(side);
    this.tag(text, p.x - 80, p.y - 175, kind === 'crit' ? C.crit : kind === 'super' ? '#e8a13a' : C.gold);
  }
  faint(side: 0 | 1): void {
    const el = this.sprites[side];
    el.classList.add('fx-faint');
    this.later(() => el.classList.remove('fx-faint'), 1400);
  }
  victory(side: 0 | 1): void {
    const cs = ['#f08a3c', '#5fa96a', '#4a9fd8', '#e0564f', '#f0c060'];
    for (let i = 0; i < 60; i++) this.add('confetti', {
      left: (Math.random() * this.stage.clientWidth) + 'px', top: '-20px',
      background: cs[i % 5], animationDelay: (Math.random() * 0.7) + 's',
      borderRadius: i % 3 ? '2px' : '50%'
    });
    this.star(this.stage.clientWidth / 2, 120, C.gold, 260);
    this.tag('VICTORY', this.stage.clientWidth / 2 - 80, 40, '#f08a3c');
    const el = this.sprites[side];
    el.classList.remove('fx-jump'); void el.offsetWidth; el.classList.add('fx-jump');
    this.later(() => el.classList.remove('fx-jump'), 800);
  }
  levelUp(side: 0 | 1): void {
    const p = this.center(side);
    for (let i = 0; i < 3; i++) this.add('rays', { left: (p.x - 110) + 'px', top: (p.y - 120) + 'px', width: '220px', height: '220px', animationDelay: (i * 0.18) + 's' });
    this.star(p.x, p.y - 60, C.gold, 180);
    this.tag('LEVEL UP!', p.x - 60, p.y - 190, '#f08a3c');
    this.spark(p.x, p.y - 60, C.gold, 22, 94);
  }
  clear(): void {
    this.timers.forEach(t => window.clearTimeout(t));
    this.timers = [];
    this.layer.innerHTML = '';
    this.stage.classList.remove('fx-shake-stage', 'fx-freeze');
    this.sprites.forEach(s => s.classList.remove('fx-lunge', 'fx-hit', 'fx-faint', 'fx-jump'));
  }
}

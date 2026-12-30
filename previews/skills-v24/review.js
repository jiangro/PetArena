(() => {
  var __defProp = Object.defineProperty;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

  // ../../pet-arena/src/core/skills.ts
  var SKILLS = [
    { id: "tackle", name: "冲撞", element: "normal", power: 40, accuracy: 100, pp: 20, priority: 0, unlock: 1, fx: "tackle", desc: "普通属性基础攻击，稳定但威力一般" },
    { id: "spark", name: "火花", element: "fire", power: 40, accuracy: 100, pp: 15, priority: 0, unlock: 1, fx: "spark", desc: "火属性弹丸，克制草属性" },
    { id: "vine", name: "藤鞭", element: "grass", power: 40, accuracy: 100, pp: 15, priority: 0, unlock: 1, fx: "vine", desc: "草属性鞭击，克制水属性" },
    { id: "water", name: "水弹", element: "water", power: 40, accuracy: 100, pp: 15, priority: 0, unlock: 1, fx: "water", desc: "水属性弹丸，克制火属性" },
    { id: "flame", name: "烈焰突", element: "fire", power: 75, accuracy: 85, pp: 8, priority: 0, unlock: 5, fx: "flame", desc: "Lv.5 解锁，高威力突进，命中略低" },
    { id: "hammer", name: "木槌", element: "grass", power: 70, accuracy: 90, pp: 8, priority: 0, unlock: 5, fx: "hammer", desc: "Lv.5 解锁，重锤砸落" },
    { id: "surge", name: "激流", element: "water", power: 70, accuracy: 90, pp: 8, priority: 0, unlock: 5, fx: "surge", desc: "Lv.5 解锁，大浪冲击" },
    { id: "claw", name: "先制爪", element: "normal", power: 30, accuracy: 100, pp: 10, priority: 1, unlock: 10, fx: "claw", desc: "Lv.10 解锁，优先度 +1，必定先手" },
    /* ---- v2.0 新增：Lv.15 中阶（复用属性族，强度 ×1.0） ---- */
    { id: "burst", name: "炎爆", element: "fire", power: 95, accuracy: 90, pp: 6, priority: 0, unlock: 15, fx: "spark", desc: "Lv.15 解锁，爆裂火弹群" },
    { id: "thorn", name: "荆棘锁", element: "grass", power: 95, accuracy: 90, pp: 6, priority: 0, unlock: 15, fx: "vine", desc: "Lv.15 解锁，荆棘缠绕锁击" },
    { id: "whirl", name: "漩涡", element: "water", power: 95, accuracy: 90, pp: 6, priority: 0, unlock: 15, fx: "water", desc: "Lv.15 解锁，水涡卷击" },
    /* ---- Lv.20 / Lv.25 ---- */
    { id: "break", name: "破甲冲", element: "normal", power: 100, accuracy: 95, pp: 6, priority: 0, unlock: 20, fx: "claw", desc: "Lv.20 解锁，通用稳定破甲" },
    { id: "core", name: "熔核冲", element: "fire", power: 120, accuracy: 85, pp: 5, priority: 0, unlock: 25, fx: "flame", desc: "Lv.25 解锁，熔核全开突进" },
    { id: "maul", name: "巨木槌", element: "grass", power: 120, accuracy: 85, pp: 5, priority: 0, unlock: 25, fx: "hammer", desc: "Lv.25 解锁，巨木重砸" },
    { id: "tidal", name: "海啸", element: "water", power: 120, accuracy: 85, pp: 5, priority: 0, unlock: 25, fx: "surge", desc: "Lv.25 解锁，滔天巨浪" },
    /* ---- Lv.35 大招（复用属性族，强度 ×1.8） ---- */
    { id: "purgatory", name: "炼狱", element: "fire", power: 140, accuracy: 80, pp: 3, priority: 0, unlock: 35, fx: "flame", desc: "Lv.35 解锁，炼狱火海" },
    { id: "canopy", name: "森罗", element: "grass", power: 140, accuracy: 80, pp: 3, priority: 0, unlock: 35, fx: "hammer", desc: "Lv.35 解锁，森罗万象" },
    { id: "chasm", name: "深渊", element: "water", power: 140, accuracy: 80, pp: 3, priority: 0, unlock: 35, fx: "surge", desc: "Lv.35 解锁，深渊吞没" },
    /* ---- Lv.40 / Lv.45：4 个专属大招特效 ---- */
    { id: "meteor", name: "星陨", element: "normal", power: 135, accuracy: 85, pp: 4, priority: 0, unlock: 40, fx: "meteor", desc: "Lv.40 解锁，陨星坠落 · 专属大招特效" },
    { id: "finalFlame", name: "终焉·炎", element: "fire", power: 160, accuracy: 75, pp: 2, priority: 0, unlock: 45, fx: "finalFlame", desc: "Lv.45 解锁，终焉熔炉 · 专属大招特效" },
    { id: "finalBloom", name: "终焉·芽", element: "grass", power: 160, accuracy: 75, pp: 2, priority: 0, unlock: 45, fx: "finalBloom", desc: "Lv.45 解锁，终焉绽放 · 专属大招特效" },
    { id: "finalTide", name: "终焉·潮", element: "water", power: 160, accuracy: 75, pp: 2, priority: 0, unlock: 45, fx: "finalTide", desc: "Lv.45 解锁，终焉潮灭 · 专属大招特效" }
  ];

  // ../../pet-arena/src/core/forms.ts
  var AVATAR_TEMPLATES = [
    { id: "mecha-fire", style: "mecha", element: "火", name: "炽核 · 火", note: "深灰钛合金 + 熔岩橙能量核心", src: "avatars/mecha-fire.webp" },
    { id: "mecha-grass", style: "mecha", element: "草", name: "苔垣 · 草", note: "苔绿陶瓷装甲 + 叶脉刻纹", src: "avatars/mecha-grass.webp" },
    { id: "mecha-water", style: "mecha", element: "水", name: "潮鳍 · 水", note: "象牙白流线装甲 + 青色核心", src: "avatars/mecha-water.webp" },
    { id: "fluffy-fire", style: "fluffy", element: "火", name: "烬尾 · 火", note: "奶油橘绒毛 + 耳尖与尾焰", src: "avatars/fluffy-fire.webp" },
    { id: "fluffy-grass", style: "fluffy", element: "草", name: "芽耳 · 草", note: "鼠尾草绿绒毛 + 叶脉耳", src: "avatars/fluffy-grass.webp" },
    { id: "fluffy-water", style: "fluffy", element: "水", name: "泡鳍 · 水", note: "雾蓝绒毛 + 水珠泡沫", src: "avatars/fluffy-water.webp" },
    { id: "yinglong", style: "shanhai", element: "水", name: "应龙 · 水", note: "金角白羽，青鳞御水", src: "avatars/yinglong-lv1.webp" },
    { id: "zhuyan", style: "shanhai", element: "火", name: "朱厌 · 火", note: "白首赤足，铜甲焰尾", src: "avatars/zhuyan-lv1.webp" },
    { id: "lushu", style: "shanhai", element: "草", name: "鹿蜀 · 草", note: "白首虎纹，花鬃赤尾", src: "avatars/lushu-lv1.webp" },
    // 第二批沿用审核页的顺序，已发布形象的编号 0 至 8 保持不变。
    { id: "kuiniu", style: "shanhai", element: "雷", name: "夔牛 · 雷", note: "四蹄踏云，背负雷鼓", src: "avatars/kuiniu-lv1.webp" },
    { id: "jiuweihu", style: "shanhai", element: "冰", name: "九尾狐 · 冰", note: "霜花凝冠，九尾映雪", src: "avatars/jiuweihu-lv1.webp" },
    { id: "bifang", style: "shanhai", element: "风", name: "毕方 · 风", note: "朱冠碧羽，单足御风", src: "avatars/bifang-lv1.webp" }
  ];
  function stageAvatar(index, form) {
    const t = AVATAR_TEMPLATES[Math.max(0, Math.min(AVATAR_TEMPLATES.length - 1, index))];
    return `avatars/${t.id}-${form}.webp`;
  }

  // ../../pet-arena/src/core/foods.ts
  var MAX_INPUT_BYTES = 10 * 1024 * 1024;

  // ../../pet-arena/src/core/idle.ts
  var IDLE_EXP_MS = 5e3;
  var IDLE_OFFLINE_CAP_MS = 2 * 36e5;
  var IDLE_EXP_PER_MIN = 6e4 / IDLE_EXP_MS;

  // ../../pet-arena/src/core/pet.ts
  var MAX_LEVEL = 50;
  var BASE = {
    fire: { hp: 45, atk: 12, def: 8, spd: 10 },
    grass: { hp: 52, atk: 9, def: 12, spd: 8 },
    water: { hp: 48, atk: 10, def: 10, spd: 9 }
  };
  var GROWTH = { hp: 5, atk: 2, def: 1, spd: 1 };
  function createDefaultPet() {
    return {
      name: "炽核",
      level: 1,
      exp: 0,
      element: "fire",
      satiety: 40,
      intimacy: 0,
      branch: null,
      tendency: { hp: 0, atk: 0, def: 0, spd: 0 },
      size: 100,
      tone: "none",
      mirror: false,
      showName: true,
      avatar: null,
      templateId: 0,
      lastSeen: Date.now(),
      offlineExp: 0
    };
  }
  function expToNext(level2) {
    if (level2 >= MAX_LEVEL) return Infinity;
    if (level2 <= 19) return Math.round(100 * Math.pow(1.18, level2 - 1));
    if (level2 <= 29) return 2e3 + (level2 - 20) * 250;
    if (level2 <= 39) return 4500 + (level2 - 30) * 550;
    return 8e3 + (level2 - 40) * 900;
  }
  function tendencyBonus(v) {
    return Math.max(-2, Math.min(3, Math.floor(v / 10)));
  }
  function stats(pet) {
    const b = BASE[pet.element === "normal" ? "fire" : pet.element];
    const t = (k) => tendencyBonus(pet.tendency[k]);
    const lv = pet.level - 1;
    let hp = b.hp + (GROWTH.hp + t("hp")) * lv;
    let atk = b.atk + (GROWTH.atk + t("atk")) * lv;
    let def = b.def + (GROWTH.def + t("def")) * lv;
    let spd = b.spd + (GROWTH.spd + t("spd")) * lv;
    if (pet.level >= 10 && pet.branch === "flame") {
      atk = Math.round(atk * 1.35);
      spd += 4;
    }
    if (pet.level >= 10 && pet.branch === "armor") {
      def = Math.round(def * 1.6);
      hp = Math.round(hp * 1.2);
    }
    return { hp: Math.round(hp), atk: Math.round(atk), def: Math.round(def), spd: Math.round(spd) };
  }
  function formOf(pet) {
    if (pet.level >= 50) return "lv50";
    if (pet.level >= 40) return "lv40";
    if (pet.level >= 30) return "lv30";
    if (pet.level >= 20) return "lv20";
    if (pet.level >= 15) return "lv15";
    if (pet.level >= 10) return pet.branch === "armor" ? "lv10d" : "lv10f";
    if (pet.level >= 5) return "lv5";
    return "lv1";
  }
  function damage(atk, def, level2, power2, typeMul, crit = false, rand = 1) {
    const raw = (2 * level2 / 5 + 2) * power2 * atk / def / 50 + 2;
    return Math.max(1, Math.round(raw * typeMul * rand * (crit ? 1.5 : 1)));
  }

  // catalog.ts
  var types = ["fire", "water", "grass", "bolt", "ice", "wind"];
  var label = { normal: "通用", fire: "火", water: "水", grass: "草", bolt: "雷", ice: "冰", wind: "风" };
  var strong = {
    fire: ["grass", "ice"],
    water: ["fire", "wind"],
    grass: ["water", "bolt"],
    bolt: ["water", "ice"],
    ice: ["grass", "wind"],
    wind: ["fire", "bolt"]
  };
  var color = { normal: "#796346", fire: "#c23f21", water: "#2061bc", grass: "#31732a", bolt: "#7842b3", ice: "#087b9f", wind: "#00796b" };
  var base = "../../pet-arena/public/";
  var pets = AVATAR_TEMPLATES.map((p, id2) => {
    const kind = types.find((k) => label[k] === p.element);
    if (!kind) throw Error("缺少模板属性 " + p.id);
    return { id: id2, kind, name: p.name.split(" ·")[0] };
  });
  function multiplier(a, b) {
    return a === "normal" ? 1 : strong[a].includes(b) ? 1.5 : strong[b].includes(a) ? 0.75 : 1;
  }
  var moves = SKILLS.map((s) => ({
    ...s,
    target: "enemy",
    icon: base + "skills/" + s.id + ".webp",
    fx: s.id,
    desc: s.id === "break" ? "本次攻击忽略 20% 防御。" : s.id === "claw" ? "先制 +1，同优先级比速度。" : s.desc
  }));
  var universal = [
    ["guard", "防御姿态", 3, 0, 100, 8, "本回合受到的直接伤害降低 50%。", 2],
    ["focus", "蓄力", 5, 0, 100, 5, "下次直接攻击伤害提升 50%，不可叠加。"],
    ["double", "连击", 7, 25, 95, 10, "判定一次命中，连续攻击两次。"],
    ["heal", "自愈", 12, 0, 100, 3, "恢复最大生命的 20%。"],
    ["awe", "威慑", 15, 0, 90, 5, "对手攻击降低 20%，持续 2 回合。"],
    ["fort", "铁壁", 18, 0, 100, 5, "自身防御提升 30%，持续 2 回合。"],
    ["counter", "反击", 23, 0, 100, 4, "本回合反弹实际所受直接伤害的 60%。", 2],
    ["purge", "净化", 25, 0, 100, 4, "清除自身负面状态，保留增益和冰冻免疫。"],
    ["rage", "狂暴", 28, 0, 100, 4, "攻击提升 40%，防御下降 20%，持续 2 回合。"],
    ["ram", "舍身撞击", 30, 130, 90, 5, "自身承受实际伤害的 25% 反伤。"],
    ["last", "绝境爆发", 35, 90, 95, 4, "生命低于 30% 时，本次威力翻倍。"],
    ["unity", "万象归一", 50, 150, 90, 2, "无视目标防御强化，护盾仍然有效。"]
  ];
  universal.forEach(([id2, name, unlock, power2, accuracy, pp, desc, priority = 0], i) => {
    moves.push({
      id: id2,
      fx: id2,
      name,
      unlock,
      power: power2,
      accuracy,
      pp,
      priority,
      desc,
      element: "normal",
      icon: "new:" + i,
      target: power2 || id2 === "awe" ? "enemy" : "self"
    });
  });
  var utility = [
    ["brand", "灼热烙印", "施加灼烧，每回合损失 5% 最大生命，共 3 回合。", 45, 95, 6],
    ["bubble", "水之护盾", "获得最大生命 20% 的护盾，持续 2 回合。", 0, 100, 4],
    ["seed", "寄生种子", "使目标中毒，每回合损失 6% 最大生命，共 3 回合。", 35, 95, 6],
    ["volt", "雷电铠甲", "获得最大生命 20% 的护盾，持续 2 回合。", 0, 100, 4],
    ["chill", "寒霜领域", "令目标破甲，防御降低 25%，持续 2 回合。", 40, 95, 6],
    ["swift", "疾风步", "速度提升 30%，持续 2 回合。", 0, 100, 5],
    ["blaze", "烈火焚身", "直接攻击并灼烧，目标每回合损失 5% 最大生命，共 3 回合。", 80, 85, 4],
    ["rain", "甘霖", "连续 3 回合恢复 8% 最大生命。", 0, 100, 3],
    ["renew", "自然复苏", "连续 3 回合恢复 8% 最大生命。", 0, 100, 3],
    ["shock", "雷霆麻痹", "目标速度降低 40%，持续 2 回合。", 80, 90, 4],
    ["freeze", "冰封", "阻止下一次行动，解冻后免疫 2 回合。", 0, 80, 3],
    ["breeze", "风之屏障", "获得最大生命 20% 的护盾，持续 2 回合。", 0, 100, 4]
  ];
  utility.forEach(([id2, name, desc, power2, accuracy, pp], i) => {
    moves.push({
      id: id2,
      fx: id2,
      name,
      desc,
      power: power2,
      accuracy,
      pp,
      element: types[i % 6],
      unlock: i < 6 ? 10 : 20,
      target: power2 || id2 === "freeze" ? "enemy" : "self",
      priority: 0,
      icon: "new:" + (i + 12)
    });
  });
  var additions = [
    ["ice", "water", "冰棱 霜华 寒爪 冰川突刺 雪涡 终焉·九尾蚀月"],
    ["bolt", "fire", "电芒 落雷 奔雷角 震天鼓 万钧霆 终焉·太虚雷鼓"],
    ["wind", "grass", "青羽 风刃 赤翎飞芒 旋岚 分云翼 终焉·天风引"]
  ];
  additions.forEach(([element, source, names2], row) => {
    SKILLS.filter((s) => s.element === source).forEach((s, j) => {
      const id2 = element + "Lv" + s.unlock;
      moves.push({
        ...s,
        id: id2,
        fx: id2,
        name: names2.split(" ")[j],
        element,
        target: "enemy",
        icon: "atlas:" + (row * 6 + j),
        desc: label[element] + "系直接攻击，克制" + strong[element].map((k) => label[k]).join("、") + "系。"
      });
    });
  });
  moves.sort((a, b) => a.unlock - b.unlock);
  var byId = new Map(moves.map((s) => [s.id, s]));
  var struggle = {
    id: "struggle",
    name: "挣扎",
    fx: "struggle",
    element: "normal",
    unlock: 1,
    power: 35,
    accuracy: 100,
    priority: 0,
    pp: 0,
    desc: "所有招式耗尽后可用，不消耗 PP。",
    target: "enemy",
    icon: ""
  };
  function available(id2, level2) {
    return moves.filter((s) => s.unlock <= level2 && (s.element === "normal" || s.element === pets[id2].kind));
  }
  function recommend(id2, level2) {
    const known = available(id2, level2).reverse();
    const own = known.filter((s) => s.element !== "normal" && s.power);
    const common = known.filter((s) => s.element === "normal" && s.power);
    const support = known.filter((s) => !s.power);
    return [.../* @__PURE__ */ new Set([...own.slice(0, 2), ...common.slice(0, 1), ...support.slice(0, 1), ...known])].slice(0, 4).map((s) => s.id);
  }
  function legal(id2, level2, ids) {
    if (!Number.isInteger(id2) || !pets[id2] || !Number.isInteger(level2) || level2 < 1 || level2 > 50 || !Array.isArray(ids) || !ids.length || ids.length > 4 || new Set(ids).size !== ids.length) return false;
    const known = available(id2, level2);
    return ids.every((k) => known.some((s) => s.id === k));
  }
  function equipped(id2, level2, book2) {
    const valid = book2[id2]?.filter((k) => legal(id2, level2, [k]));
    return legal(id2, level2, valid) ? valid : recommend(id2, level2);
  }
  function profile(pet, ids) {
    const { templateId: id2, level: level2 } = pet;
    if (!legal(id2, level2, ids)) throw Error("配招不合法");
    const { kind, name } = pets[id2];
    const ref = additions.find(([k]) => k === kind)?.[1] ?? kind;
    const form = formOf(pet);
    return {
      id: id2,
      level: level2,
      kind,
      name,
      form,
      image: base + stageAvatar(id2, form),
      ...stats({ ...pet, element: ref }),
      skills: ids.map((k) => byId.get(k))
    };
  }
  function example(templateId, level2, branch2, ids = recommend(templateId, level2)) {
    return profile({ ...createDefaultPet(), templateId, level: level2, branch: level2 >= 10 ? branch2 : null }, ids);
  }

  // duel.ts
  var names = {
    burn: "灼烧",
    poison: "中毒",
    regen: "持续恢复",
    frozen: "冰冻",
    immune: "冰冻免疫",
    slow: "麻痹",
    shield: "护盾",
    broken: "破甲",
    haste: "加速",
    weak: "威慑",
    fort: "铁壁",
    rage: "狂暴",
    focus: "蓄力",
    guard: "减伤",
    counter: "反击"
  };
  function duel(a, b, seed = 1) {
    const make = (pet) => ({ pet, hp: pet.hp, pp: pet.skills.map((s) => s.pp), effects: {}, barrier: 0 });
    return { sides: [make(a), make(b)], turn: 1, winner: null, seed };
  }
  function options(f) {
    const slots2 = f.pet.skills.flatMap((_, i) => f.pp[i] > 0 ? [i] : []);
    return slots2.length ? slots2 : [-1];
  }
  function speed(f) {
    return f.pet.spd * (f.effects.haste ? 1.3 : 1) * (f.effects.slow ? 0.6 : 1);
  }
  function round(m, picks) {
    if (m.winner !== null || picks.length !== 2 || m.sides.some((f, i) => !options(f).includes(picks[i]))) throw Error("无效的回合指令");
    const log = [];
    const random = () => (m.seed = Math.imul(1664525, m.seed) + 1013904223 >>> 0) / 4294967296;
    const record = (side, line, skill, missed = false) => log.push({ side, log: line, skill, missed, hp: [m.sides[0].hp, m.sides[1].hp] });
    const chosen = m.sides.map((a, i) => picks[i] === -1 ? struggle : a.pet.skills[picks[i]]);
    const first = (chosen[0].priority - chosen[1].priority || speed(m.sides[0]) - speed(m.sides[1]) || random() - 0.5) > 0 ? 0 : 1;
    const order = [first, first === 0 ? 1 : 0];
    const acted = /* @__PURE__ */ new Set();
    const fresh = new Map(m.sides.map((f) => [f, /* @__PURE__ */ new Set()]));
    const apply = (f, key, n, delay = false) => {
      f.effects[key] = n;
      if (delay) fresh.get(f).add(key);
      return names[key] + (key === "focus" ? "" : " " + n + " 回合");
    };
    const heal = (f, ratio) => {
      const amount = Math.min(f.pet.hp - f.hp, Math.round(f.pet.hp * ratio));
      f.hp += amount;
      return amount;
    };
    for (const side of order) {
      const a = m.sides[side], b = m.sides[1 - side], s = chosen[side];
      if (!a.hp || !b.hp) break;
      acted.add(a);
      if (a.effects.frozen) {
        delete a.effects.frozen;
        apply(a, "immune", 2, true);
        record(side, a.pet.name + " 冰冻，跳过行动，获得 2 回合冰冻免疫");
        continue;
      }
      if (picks[side] !== -1) a.pp[picks[side]]--;
      const start = a.pet.name + " · " + s.name + "　";
      if (random() * 100 >= s.accuracy) {
        record(side, start + "未命中", s, true);
        continue;
      }
      const result = [];
      if (s.power) {
        const e = a.effects, t = b.effects;
        const mul = multiplier(s.element, b.pet.kind);
        const power2 = s.power * (s.id === "last" && a.hp < a.pet.hp * 0.3 ? 2 : 1);
        const atk = a.pet.atk * (e.weak ? 0.8 : 1) * (e.rage ? 1.4 : 1);
        const def = b.pet.def * (t.fort && s.id !== "unity" ? 1.3 : 1) * (t.broken ? 0.75 : 1) * (t.rage ? 0.8 : 1) * (s.id === "break" ? 0.8 : 1);
        let dealt = 0;
        for (let n = 0; n < (s.id === "double" ? 2 : 1) && b.hp > 0; n++) {
          const crit = random() < (s.element === "normal" ? 0.15 : 0.05);
          const hit = damage(atk, def, a.pet.level, power2, mul * (e.focus ? 1.5 : 1) * (t.guard ? 0.5 : 1), crit, 0.85 + random() * 0.15);
          const absorbed = Math.min(b.barrier, hit);
          b.barrier -= absorbed;
          if (!b.barrier) delete t.shield;
          const taken = Math.min(b.hp, hit - absorbed);
          b.hp -= taken;
          dealt += taken;
          result.push((crit ? "暴击 " : "") + "−" + taken + (absorbed ? " 护盾抵挡 " + absorbed : ""));
        }
        delete e.focus;
        if (mul !== 1) result.push("×" + mul);
        const returned = Math.min(a.hp, Math.round(dealt * (s.id === "ram" ? 0.25 : 0)) + Math.round(dealt * (t.counter ? 0.6 : 0)));
        if (returned) {
          a.hp -= returned;
          result.push("反伤 −" + returned);
        }
      }
      switch (s.id) {
        case "guard":
        case "counter":
        case "focus":
          result.push(apply(a, s.id, 1));
          break;
        case "fort":
          result.push(apply(a, "fort", 2, acted.has(b)));
          break;
        case "rage":
          result.push(apply(a, "rage", 2, true));
          break;
        case "heal":
          result.push("恢复 +" + heal(a, 0.2));
          break;
        case "awe":
          result.push(apply(b, "weak", 2, acted.has(b)));
          break;
        case "purge":
          for (const key of ["weak", "broken", "slow", "burn", "poison", "frozen"]) delete a.effects[key];
          result.push("清除负面状态");
          break;
        case "brand":
        case "blaze":
          result.push(apply(b, "burn", 3));
          break;
        case "seed":
          result.push(apply(b, "poison", 3));
          break;
        case "rain":
        case "renew":
          result.push(apply(a, "regen", 3));
          break;
        case "bubble":
        case "volt":
        case "breeze":
          a.barrier = Math.round(a.pet.hp * 0.2);
          result.push(apply(a, "shield", 2, acted.has(b)) + " · " + a.barrier);
          break;
        case "chill":
          result.push(apply(b, "broken", 2, true));
          break;
        case "swift":
          result.push(apply(a, "haste", 2, true));
          break;
        case "shock":
          result.push(apply(b, "slow", 2, true));
          break;
        case "freeze":
          result.push(b.effects.immune ? "冰冻免疫" : apply(b, "frozen", 1));
          break;
      }
      record(side, start + result.join(" · "), s);
    }
    if (m.sides.every((f) => f.hp > 0)) for (const side of order) {
      const f = m.sides[side], e = f.effects;
      const loss = Math.min(f.hp, Math.round(f.pet.hp * ((e.burn ? 0.05 : 0) + (e.poison ? 0.06 : 0))));
      f.hp -= loss;
      const gain = e.regen && f.hp ? heal(f, 0.08) : 0;
      if (loss || gain) record(side, f.pet.name + " · " + [loss ? "持续伤害 −" + loss : "", gain ? "恢复 +" + gain : ""].filter(Boolean).join(" · "));
      for (const key of Object.keys(e)) {
        if (key === "focus" || key === "frozen" || fresh.get(f).has(key)) continue;
        if (--e[key] <= 0) {
          delete e[key];
          if (key === "shield") f.barrier = 0;
        }
      }
    }
    if (m.sides.some((f) => !f.hp)) {
      const [a, b] = m.sides;
      m.winner = a.hp === b.hp ? speed(a) >= speed(b) ? 0 : 1 : a.hp ? 0 : 1;
      record(m.winner, m.sides[m.winner].pet.name + " 获胜");
    } else m.turn++;
    return log;
  }

  // beast-fx.ts
  var { PI, sin, cos, sqrt, atan2, abs, min, max } = Math;
  var tau = PI * 2;
  var limit = (x) => max(0, min(1, x));
  var step = (v, a, b) => limit((v - a) / (b - a));
  var ease = (v) => v * v * (3 - 2 * v);
  var arch = (v) => sin(PI * limit(v));
  var white = "#fffef2";
  var gold = "#ffd36c";
  var colors = {
    fire: ["#62112d", "#ff4214", "#ffb30e", "#fff8ab"],
    water: ["#0b2661", "#086cd9", "#00dcff", "#cfffff"],
    grass: ["#0b392d", "#219a50", "#b8f93b", "#ffffba"],
    ice: ["#233483", "#5372ff", "#83e8ff", "#f8faff"],
    wind: ["#063e4b", "#00a798", "#46ffbb", "#dcfff0"]
  };
  var castTime = {
    1: 1100,
    5: 1270,
    10: 1470,
    15: 1420,
    20: 1560,
    25: 1670,
    35: 1900,
    45: 2260
  };
  function beastFx(c, s, t, width, height, spirits, miss) {
    const kind = s.element;
    if (kind === "normal" || kind === "bolt") return;
    const [deep, mid, light, ice] = colors[kind];
    const id2 = s.id, lv = s.unlock, ult = lv === 45, self = s.target === "self";
    const w = 342 * width / height, r = min(100, w * 0.132), a = w * 0.223, b = self ? a : w * 0.777, m = w * 0.5;
    const y = 194, ty = miss ? 26 : y, floor = ty + r * 0.91, origin = a + r * 0.61;
    const impact = ult ? 0.68 : lv >= 25 ? 0.62 : 0.56;
    const fade = step(t, 0, 0.14) * step(t, 1, 0.75), cast = arch(t / impact);
    const f = ease(step(t, 0.17, impact)), h = step(t, impact, 1);
    const power2 = arch(step(t, 0.1, 0.94)), show = step(t, 0.12, 0.41) * step(t, 0.94, 0.68);
    const x = origin + (b - origin) * f, py = y - 24 + (ty - y + 24) * f - r * 0.55 * arch(f);
    const rand = (i) => {
      const v = sin(i * 123.87 + lv * 94.3) * 47231.23;
      return v - Math.floor(v);
    };
    c.save();
    c.scale(height / 342, height / 342);
    c.globalCompositeOperation = "source-over";
    c.lineCap = "round";
    c.lineJoin = "round";
    function local(x2, y2, angle, sx, sy, draw) {
      c.save();
      c.translate(x2, y2);
      c.rotate(angle);
      c.scale(sx, sy);
      draw();
      c.restore();
    }
    function gradient(x2, y2, u, v, ...cs) {
      const g = c.createLinearGradient(x2, y2, u, v);
      cs.forEach((col, i) => g.addColorStop(i / (cs.length - 1), col));
      return g;
    }
    function glow(x2, y2, size, col, alpha, ratio = 1) {
      if (size < 0.1 || alpha < 5e-3) return;
      local(x2, y2, 0, 1, ratio, () => {
        c.globalCompositeOperation = "lighter";
        const g = c.createRadialGradient(0, 0, 0, 0, 0, size);
        g.addColorStop(0, col);
        g.addColorStop(0.38, col + "70");
        g.addColorStop(1, col + "00");
        c.globalAlpha = limit(alpha);
        c.fillStyle = g;
        c.fillRect(-size, -size, size * 2, size * 2);
      });
    }
    function stroke(col, size, alpha) {
      c.globalAlpha = limit(alpha);
      c.lineWidth = size;
      c.strokeStyle = col;
      c.stroke();
    }
    function fill(col, alpha) {
      c.globalAlpha = limit(alpha);
      c.fillStyle = col;
      c.fill();
    }
    function polygon(points, col, alpha) {
      c.beginPath();
      points.forEach(([x2, y2], i) => i ? c.lineTo(x2, y2) : c.moveTo(x2, y2));
      c.closePath();
      fill(col, alpha);
    }
    function ellipse(x2, y2, size, flat, col, alpha, weight = 1, angle = 0, arc = tau) {
      c.beginPath();
      c.ellipse(x2, y2, abs(size), abs(size * flat), 0, angle, angle + arc);
      if (weight) stroke(col, weight, alpha);
      else fill(col, alpha);
    }
    function brush(curve, thick, col, alpha, n = 28, rim = white) {
      if (alpha < 5e-3 || thick <= 0) return;
      const edge = [], other = [];
      for (let i = 0; i <= n; i++) {
        const u = i / n, [x2, y2] = curve(u), [nx, ny] = curve(u + 1e-3);
        const ang = atan2(ny - y2, nx - x2) + PI / 2;
        const q = thick * arch(u) ** 0.68;
        edge.push([x2 + cos(ang) * q, y2 + sin(ang) * q]);
        other.push([x2 - cos(ang) * q, y2 - sin(ang) * q]);
      }
      polygon([...edge, ...other.reverse()], col, alpha);
      c.beginPath();
      edge.forEach(([x2, y2], i) => i ? c.lineTo(x2, y2) : c.moveTo(x2, y2));
      stroke(rim, min(1.6, thick * 0.29), alpha * 0.89);
    }
    function spirit(index, x2, y2, diameter, alpha) {
      const atlas = document.getElementById("spirits");
      if (!atlas?.naturalWidth || diameter < 1 || alpha < 0.01) return;
      spirits.save();
      spirits.setTransform(c.getTransform());
      spirits.globalAlpha = limit(alpha);
      spirits.drawImage(atlas, index % 3 * 512, Math.floor(index / 3) * 512, 512, 512, x2 - diameter / 2, y2 - diameter / 2, diameter, diameter);
      spirits.restore();
    }
    function star(x2, y2, s2, angle, col, opacity) {
      local(x2, y2, angle, s2, s2, () => polygon([[-1, 0], [-0.1, -0.07], [0, -0.43], [0.1, -0.07], [1, 0], [0.1, 0.07], [0, 0.43], [-0.1, 0.07]], col, opacity));
    }
    function spiral(x2, y2, size, flat, phase, count, alpha, reverse = false) {
      for (let j = 0; j < count; j++) {
        const curve = (u) => {
          const ang = phase + j * tau / count + u * (reverse ? -1 : 1) * 4.4;
          const radius = size * (0.1 + 0.94 * u);
          return [x2 + radius * cos(ang), y2 + flat * radius * sin(ang)];
        };
        brush(curve, size * (flat < 0.5 ? 0.045 : 0.084), j % 2 ? light : mid, alpha * 0.88, 35, ice);
      }
    }
    const shade = c.createRadialGradient(a, y, 0, a, y, w * 0.55);
    shade.addColorStop(0, deep + "2b");
    shade.addColorStop(0.53, deep);
    shade.addColorStop(1, "#080f25");
    c.globalAlpha = fade * (ult ? 0.76 : 0.57);
    c.fillStyle = shade;
    c.fillRect(0, 0, w, 342);
    glow(a, y + r * 0.93, r * 1.5, mid, fade * 0.7, 0.23);
    for (let j = 0; j < 3; j++) ellipse(a, y + r * 0.92, r * (0.76 + 0.12 * j), 0.21, j === 1 ? gold : light, cast, j === 1 ? 2 : 1, j * tau / 3 + t * 5, j === 2 ? tau : 4);
    const cx = ult ? m : origin, cy = ult ? 151 : y - 24;
    for (let i = 0; i < (ult ? 60 : 26); i++) {
      const angle = t * 3 + i * 2.4, k = (rand(i) + t * 1.54) % 1;
      const u = cx + r * (1 - k) * cos(angle) * 1.68, v = cy + r * (1 - k) * sin(angle) * 1.68;
      star(u, v, r * (0.04 + 0.09 * rand(i + 48)), angle, i % 3 ? ice : gold, cast * arch(k));
    }
    glow(cx, cy, r * 0.87, light, cast * 0.65);
    if (!self) {
      const trail = (u) => [origin + (b - origin) * f * u, y - 24 + (ty - y + 24) * f * u - r * 0.55 * arch(f * u)];
      if (!ult) {
        for (let j = 0; j < 3; j++) {
          const curl = (u) => {
            const [dx, dy] = trail(u);
            return [dx, dy + arch(u) * r * 0.36 * sin(4 * u + t * 6 + j * 2.09)];
          };
          brush(curl, r * (j === 0 ? 0.056 : 0.024), j === 0 ? mid : light, arch(f) * 0.55);
        }
        glow(x, py, 0.61 * r, light, arch(f));
      }
    }
    function water() {
      function bubble(x2, y2, size, alpha) {
        glow(x2, y2, size * 1.4, mid, alpha * 0.55);
        ellipse(x2, y2, size, 1, gradient(x2, y2 - size, x2, y2 + size, "#8efbff", "#0445a633", "#0098ff", "#dfffff"), alpha * 0.68, 0);
        ellipse(x2, y2, size, 1, ice, alpha, 1.6);
        ellipse(x2, y2, size * 0.83, 1, white, alpha, size * 0.088, 3.6, 1);
        ellipse(x2 + size * 0.3, y2 + size * 0.44, size * 0.14, 0.8, ice, alpha, 0);
      }
      function wave(x2, base2, size, phase, alpha) {
        const curl = (u) => {
          const a2 = -PI + u * 5.12, rad = (1 - 0.79 * u) * size;
          return [x2 + cos(a2) * rad - size * 0.6 * (1 - u) ** 4, base2 - size * 0.53 + sin(a2) * rad + size * 0.6 * (1 - u) ** 3];
        };
        for (let j = 0; j < 5; j++) {
          const offset = j * size * 0.073;
          brush((u) => {
            const [x3, y2] = curl(u);
            return [x3 - offset, y2 + offset];
          }, size * (0.19 - 0.037 * j), [mid, "#108fea", "#16baef", light, ice][j], alpha, 40, light);
        }
        for (let j = 0; j < 12; j++) {
          const lo = (rand(j + 2) * 0.74 + phase * 0.22) % 0.76;
          brush((u) => {
            const [x3, y2] = curl(lo + u * 0.21);
            return [x3 - size * rand(j) * 0.23, y2 - size * rand(j + 19) * 0.11];
          }, size * 0.015, ice, alpha * 0.74);
        }
        for (let j = 0; j < 42; j++) {
          const u = 0.21 + rand(j) * 0.59, [p, q] = curl(u);
          const k = (rand(j + 23) + phase) % 1;
          const px = p + size * (k * 0.46 - 0.11), py2 = q - size * (0.26 + arch(k) * 0.42);
          ellipse(px, py2, 1 + rand(j + 60) * 4, 0.87, ice, arch(k) * alpha, 0);
        }
      }
      if (id2 === "water") {
        bubble(x, py, 0.34 * r, power2);
        for (let i = 0; i < 9; i++) bubble(x - r * rand(i), py + r * (rand(i + 4) - 0.5), r * 0.08 * rand(i + 5), arch(f));
      } else if (id2 === "bubble" || id2 === "rain") {
        if (id2 === "bubble") bubble(a, y, 1.14 * r * ease(step(t, 0, 0.45)), fade);
        else {
          for (let i = 0; i < 36; i++) {
            const k = (rand(i) + t * 1.9) % 1, px = a + r * 2.2 * (rand(i + 36) - 0.5);
            const v = y + r * (k * 2.7 - 1.76);
            brush((u) => [px + u * 5, v - u * r * 0.39], 2.1, ice, fade * arch(k), 5);
            if (k > 0.76) ellipse(px, y + r * 0.91, (k - 0.76) * r * 1.8, 0.2, light, fade * arch((k - 0.76) / 0.24));
          }
        }
        for (let i = 0; i < 12; i++) {
          const k = (rand(i) + t) % 1;
          bubble(a + r * sin(i * 9 + t * 3), y + r * (1 - 2 * k), r * 0.11 * rand(i + 19), fade * arch(k));
        }
      } else if (id2 === "surge" || id2 === "tidal") {
        const big = id2 === "tidal";
        for (let j = big ? 2 : 0; j >= 0; j--) wave(x - j * r * 0.81, py + r * 0.78, r * (big ? 1.47 - j * 0.24 : 1), t * 2 + j * 0.35, power2);
      } else if (id2 === "whirl" || id2 === "chasm") {
        const pit = id2 === "chasm", radius = r * (pit ? 1.68 : 1.1) * ease(step(t, 0.1, 0.55));
        ellipse(b, ty + r * 0.55, radius, 0.39, deep, show * 0.9, 0);
        for (let j = 0; j < (pit ? 4 : 2); j++) spiral(b, ty + r * (0.66 - 0.36 * j), radius * (1 - j * 0.11), 0.32, t * 10 + j * 1.8, 4, show * (1 - j * 0.17), true);
        for (let i = 0; i < 28; i++) {
          const k = (rand(i) + t * 1.7) % 1;
          bubble(b + radius * cos(i + t * 9) * (1 - k), ty + r * (k * 1.8 - 1.3), r * (0.02 + 0.11 * rand(i + 9)), arch(k) * show);
        }
      } else {
        const release = ease(step(t, 0.47, 0.7)), headX = m + (b - m) * release;
        const headY = miss ? py : 154 + release * 33;
        for (let j = 0; j < 6; j++) {
          const stream = (u) => [a + (headX - a) * u, headY + r * (0.56 + 0.25 * j / 6) * sin(6 * u + j * 0.25 - t * 4)];
          brush(stream, r * (0.052 - j * 5e-3), j % 2 ? light : mid, show * 0.75, 38);
        }
        spirit(0, headX, headY, r * 3.05, show);
        for (let j = 0; j < 17; j++) {
          const k = (rand(j) + t * 3) % 1;
          const yy = headY - 14 + r * (k * k - 0.28 * k + rand(j + 17) * 0.25);
          bubble(headX + r * 1.14 + k * r * 1.04, yy, r * 0.061 * rand(j + 80), show * arch(k));
        }
        wave(b, ty + r, 1.36 * r * step(t, 0.43, 0.69), t * 2, arch(step(t, 0.42, 0.93)));
      }
    }
    function fire() {
      function flame(x2, y2, size, phase, alpha) {
        if (size < 1 || alpha < 0.01) return;
        glow(x2, y2 - size * 0.36, size * 0.92, mid, alpha * 0.72);
        for (let i = 0; i < 3; i++) {
          const q = size * (1 - i * 0.23), d = sin(phase * 14 + i) * q * 0.26;
          c.beginPath();
          c.moveTo(x2, y2);
          c.bezierCurveTo(x2 - q * 0.6, y2 - q * 0.26, x2 + q * 0.11 + d, y2 - q * 0.47, x2 + d, y2 - q);
          c.bezierCurveTo(x2 + 0.34 * q + d, y2 - 0.54 * q, x2 + 0.45 * q, y2 - 0.13 * q, x2, y2);
          fill([mid, light, ice][i], alpha);
        }
      }
      function sun(x2, y2, size, alpha) {
        for (let j = 0; j < 16; j++) {
          const q = j * tau / 16 + t * 3;
          local(x2, y2, q, 1, 1, () => flame(0, -size * 0.82, size * (0.38 + 0.42 * rand(j)), t + j, alpha));
        }
        ellipse(x2, y2, size, 1, gradient(x2 - size, y2 - size, x2 + size, y2 + size, "#fc9722", "#c71620", "#590919"), alpha, 0);
        ellipse(x2, y2, size, 1, gold, alpha, 3);
        spiral(x2, y2, size, 0.96, t * 9, 4, alpha);
        glow(x2, y2, size * 1.55, light, 0.55 * alpha);
      }
      if (id2 === "spark" || id2 === "burst") {
        const n = id2 === "spark" ? 1 : 5;
        for (let i = 0; i < n; i++) {
          const angle = i * tau / n + t * 7;
          const px = x + cos(angle) * arch(f) * r * (n === 1 ? 0 : 0.62), yy = py + sin(angle) * arch(f) * r * (n === 1 ? 0 : 0.56);
          local(px, yy, -PI / 2, 1, 1, () => flame(0, 0, r * (n === 1 ? 0.93 : 0.69), t + i, power2));
          glow(px, yy, r * 0.27, gold, power2);
        }
      } else if (id2 === "flame" || id2 === "core") {
        const molten = id2 === "core";
        for (let j = 0; j < 10; j++) {
          const len = (x - origin) * j / 10;
          flame(x - len, py + 0.25 * r, r * (1 - 0.067 * j) * (0.9 + 0.24 * sin(18 * t + j)), t + j, power2);
        }
        if (molten) sun(x, py, r * 0.49, power2);
        else for (const sign of [-1, 1]) brush((u) => [x - r * u, py + sign * r * (0.52 * u + arch(u) * 0.19)], r * 0.085, gold, power2);
      } else if (id2 === "brand") {
        sun(b, ty, 0.59 * r * step(t, 0.18, 0.46), show);
        for (let i = 0; i < 3; i++) ellipse(b, ty, r * 0.85, 1, light, show, 4, t * 7 + i * tau / 3, 1.68);
      } else {
        const furnace = id2 === "purgatory";
        if (ult) {
          const sy = 64 + (ty - 64) * ease(step(t, 0.42, 0.69));
          const sx = m + (b - m) * ease(step(t, 0.42, 0.69));
          spirit(1, sx, miss ? sy : 143 + (sy - 64) * 0.29, r * 2.98, show);
          for (let j = 0; j < 3; j++) ellipse(sx, miss ? sy : 143 + (sy - 64) * 0.29, r * (1.34 + j * 0.09), 1, gold, show, 2.6, 5 * t + j * tau / 3, 1.89);
        }
        const n = ult ? 17 : furnace ? 10 : 6;
        for (let i = 0; i < n; i++) {
          const k = (i / (n - 1) - 0.5) * 2, px = b + k * r * (ult ? 1.96 : furnace ? 1.36 : 0.88);
          const v = arch(step(t, (ult ? 0.49 : 0.26) + 0.09 * abs(k), 0.96));
          const size = r * (ult ? 1.62 : furnace ? 2.05 : 1.49) * (1 - 0.46 * abs(k)) * (0.8 + 0.23 * sin(i * 7 + t * 19));
          flame(px, floor, size * v, i + t, v);
        }
      }
      for (let j = 0; j < 46; j++) {
        const k = (rand(j) + t * 1.3) % 1;
        star(x + r * (rand(j + 31) - 0.5) * 2.3, py + r * (1 - k * 2.68), r * (0.024 + 0.076 * rand(j + 18)), t + j, gold, arch(k) * power2);
      }
    }
    function grass() {
      function leaf(x2, y2, angle, len, alpha, bloom = false) {
        if (len < 0.3) return;
        local(x2, y2, angle, len / 100, len / 100, () => {
          c.beginPath();
          c.moveTo(0, 0);
          c.bezierCurveTo(22, -44, 69, -22, 100, 0);
          c.bezierCurveTo(54, 11, 44, 42, 0, 0);
          fill(bloom ? gradient(0, 0, 96, 0, "#f39745", "#ffbed2", "#fff7df") : gradient(0, 20, 60, -28, deep, mid, light), alpha);
          stroke(bloom ? gold : ice, 1.7, alpha * 0.93);
          c.beginPath();
          c.moveTo(0, 0);
          c.quadraticCurveTo(35, -7, 90, 0);
          stroke(ice, 2, alpha * 0.85);
        });
      }
      function flower(x2, y2, size, alpha) {
        if (size < 1) return;
        for (let i = 0; i < 16; i++) {
          const a2 = i * PI / 4 + (i >= 8 ? PI / 8 : 0) + t * (i >= 8 ? 0.85 : -0.8);
          leaf(x2, y2, a2, size * (i >= 8 ? 0.69 : 1), alpha, i >= 8);
        }
        glow(x2, y2, size * 0.55, gold, alpha);
        star(x2, y2, size * 0.29, t, ice, alpha);
      }
      function vine(path, size, alpha, thorns = false) {
        brush(path, size, deep, alpha, 42, light);
        brush(path, size * 0.63, mid, alpha, 42, light);
        for (let j = 1; j < 14; j++) {
          const k = j / 15, [x2, y2] = path(k), [nx, ny] = path(k + 0.01);
          const angle = atan2(ny - y2, nx - x2) + (j % 2 ? 1 : -1) * (thorns ? 1.8 : 2.25);
          if (thorns) local(x2, y2, angle, 1, 1, () => polygon([[0, -size], [size * 2.64, 0], [0, size]], gold, alpha));
          else leaf(x2, y2, angle, size * (2.5 + 1.25 * sin(t * 4 + j)), alpha);
        }
      }
      if (id2 === "vine") {
        vine((u) => [origin + (x - origin) * u, py + r * 0.52 * sin(u * 7 + t * 7) * arch(u)], r * 0.104, power2);
      } else if (id2 === "hammer" || id2 === "maul") {
        const big = id2 === "maul", swing = ease(step(t, 0.21, 0.61));
        const angle = -1.14 + 1.93 * swing, diameter = (big ? 2.61 : 1.72) * r;
        const hitX = b - 0.23 * r, hitY = miss ? ty : 168;
        local(hitX - r * 0.52, hitY + r * 0.65, angle, 1, 1, () => {
          spirit(5, 0, -diameter * 0.38, diameter, power2);
        });
        for (let j = 0; j < 9; j++) {
          const a2 = angle + j * 0.063;
          leaf(hitX - r * 0.52 + sin(a2) * diameter * 0.63, hitY + r * 0.65 - cos(a2) * diameter * 0.63, a2, r * 0.2, power2);
        }
      } else if (id2 === "seed") {
        leaf(x, py, 0.58, 0.44 * r, power2);
        leaf(x, py, -0.94, 0.52 * r, power2);
        ellipse(x, py, 0.16 * r, 1.4, gold, power2, 0);
        glow(x, py, r * 0.46, light, power2);
        for (let j = 0; j < 4; j++) vine((u) => [b + cos(j + 4 * u) * r * u, ty + r * (1 - 1.2 * u)], r * 0.07, arch(step(t, 0.45, 1)), true);
      } else if (id2 === "thorn") {
        for (let j = 0; j < 3; j++) vine((u) => [b + r * 0.91 * sin(t * 3 + u * 7 + j * 2), floor - 2 * r * u * ease(step(t, 0.15, 0.53))], r * 0.088, show, true);
      } else if (id2 === "renew" || id2 === "canopy") {
        const heal = id2 === "renew", k = ease(step(t, 0.16, 0.6));
        for (let j = 0; j < 7; j++) {
          const u = (j - 3) / 3;
          const px = b + u * r * 1.18, top = floor - r * k * (heal ? 1.1 : 2.22 - 0.59 * abs(u));
          if (heal) flower(px, top + 0.81 * r * abs(u), 0.34 * r * k, show);
          else {
            vine((v) => [b + u * r * (0.56 + 0.62 * v) + 0.15 * r * sin(6 * v + j), floor + (top - floor) * v], r * 0.105, show);
            flower(px, top, r * 0.46 * k, show);
          }
        }
      } else {
        const size = ease(step(t, 0.09, 0.56));
        for (const sign of [-1, 1]) vine((u) => [m + sign * r * (1.39 * u + 0.39 * sin(7 * u)), y + r * (0.98 - 2.34 * u * size)], r * 0.13, show);
        spirit(2, m, y - r * 0.22, r * 3.12, show);
        for (let i = 0; i < 9; i++) {
          const v = step(t, 0.39 + i * 0.018, 0.72 + i * 0.016);
          flower(m + (b - m) * v, y + r * sin(i * 2.4 + t * 3) * arch(v), r * 0.19, arch(v));
        }
      }
      for (let i = 0; i < 24; i++) {
        const k = (rand(i) + t * 0.84) % 1;
        leaf((self ? b : x) + 1.32 * r * cos(i * 2 + t * 5), ty + r * (2.85 * k - 1.46), t * 6 + i, r * (0.12 + 0.2 * rand(i + 5)), power2 * arch(k), i % 4 === 0);
      }
    }
    function frost() {
      function prism(x2, y2, angle, len, alpha) {
        if (len < 0.1) return;
        local(x2, y2, angle, len / 100, len / 100, () => {
          const tip = [100, 0], left = [18, -16], right = [18, 16], root = [0, 0], peak = [26, 1];
          polygon([tip, left, peak], ice, alpha);
          polygon([tip, right, peak], gradient(0, 15, 86, -5, mid, light), alpha);
          polygon([left, root, peak], light, alpha);
          polygon([root, peak, right], deep, alpha);
          stroke(white, 0.8, alpha);
          star(28, -7, 8, t, white, alpha);
        });
      }
      function snow(x2, y2, radius, alpha, angle) {
        if (radius < 1) return;
        for (let j = 0; j < 6; j++) local(x2, y2, j * PI / 3 + angle, radius / 100, radius / 100, () => {
          prism(0, 0, 0, 100, alpha);
          for (const sign of [-1, 1]) for (const pos of [39, 61]) prism(pos, 0, sign * 0.84, 36, alpha);
        });
        glow(x2, y2, radius * 0.51, light, alpha);
      }
      if (id2 === "iceLv1") prism(x - r * 0.53, py, -0.09, r * 0.91, power2);
      if (id2 === "iceLv5") snow(x, py, r * 0.73 * ease(step(t, 0, 0.37)), power2, t * 3.6);
      if (id2 === "chill") {
        snow(b, ty, r * 1.09 * ease(step(t, 0.12, 0.53)), show, -t);
        for (let j = 0; j < 12; j++) {
          const a2 = j * tau / 12 + t;
          prism(b + r * 1.43 * cos(a2), ty + r * 1.43 * sin(a2), a2 + PI, r * 0.39, show);
        }
      }
      if (id2 === "iceLv15") for (let i = 0; i < 3; i++) {
        const k = step(t, 0.26 + i * 0.058, 0.55 + i * 0.058);
        const path = (u) => [b + r * (1.17 - 2.24 * u * k + (i - 1) * 0.22), ty + r * (-1.26 + 1.93 * u * k + (i - 1) * 0.31 + 0.42 * arch(u * k))];
        brush(path, r * 0.135, mid, show);
        brush(path, r * 0.069, ice, show);
        star(...path(1), r * 0.53, -0.72, white, show);
      }
      if (id2 === "freeze") {
        const grow = ease(step(t, 0.16, 0.52));
        const corner = (j) => [b + cos(j * PI / 3) * r * grow, ty + sin(j * PI / 3) * r * grow];
        for (let i = 0; i < 6; i++) {
          polygon([corner(i), corner(i + 1), [b, ty]], i % 2 ? mid : light, show * 0.38);
          stroke(white, 1.8, show);
          prism(...corner(i), i * PI / 3 + 2 * PI / 3, r * grow, show * 0.93);
        }
        snow(b, ty, r * 0.36, show, t);
      }
      if (id2 === "iceLv25") for (let j = 0; j < 8; j++) {
        const p = j / 7, k = ease(step(t, 0.19 + p * 0.31, 0.33 + p * 0.31));
        prism(origin + (b - origin) * p, floor, -1.38 + 0.29 * sin(j * 2), r * (0.86 + 1.28 * p) * k, show);
      }
      if (id2 === "iceLv35") {
        spiral(b, ty, r * 1.3, 0.79, t * 11, 5, show, true);
        for (let j = 0; j < 14; j++) {
          const a2 = t * 7 + 2.4 * j;
          snow(b + r * 1.2 * cos(a2), ty + r * 0.76 * sin(a2), r * (0.09 + rand(j) * 0.21), show, -3 * a2);
        }
      }
      if (ult) {
        const cy2 = y - r * 0.24;
        glow(m, cy2, r * 1.61, mid, show * 0.48);
        for (let i = -4; i <= 4; i++) {
          const k = ease(step(t, 0.09 + 0.022 * abs(i), 0.39 + 0.03 * abs(i)));
          const ang = i * 0.35;
          const path = (u) => [
            m + r * (1.67 * sin(ang) * u + 0.14 * sin(6 * u + t * 5 + i) * arch(u)) * k,
            cy2 + r * (0.98 - u * k * (0.93 + 1.35 * cos(ang)))
          ];
          brush(path, r * 0.066 * k, gradient(m, cy2 + r, m, cy2 - r, mid, ice, light), show * 0.7, 36, white);
          star(...path(1), r * 0.16, t, ice, show);
        }
        spirit(3, m, cy2, r * 3.17, show);
        snow(m, cy2 + r * 0.91, r * 0.29, show, t);
        snow(m + (b - m) * ease(step(t, 0.49, 0.72)), ty, r * 0.55, arch(step(t, 0.55, 0.92)), t * 6);
      }
      for (let j = 0; j < 49; j++) {
        const k = (rand(j) + t * 0.77) % 1;
        star(x + r * (rand(j + 96) - 0.5) * 3, ty + r * (k - 0.5) * 3.15, r * (0.03 + rand(j) * 0.078), j + t * 4, ice, arch(k) * power2);
      }
    }
    function wind() {
      function feather(x2, y2, angle, size, alpha, red = false) {
        if (size < 1) return;
        local(x2, y2, angle, size / 100, size / 100, () => {
          c.beginPath();
          c.moveTo(0, 0);
          c.bezierCurveTo(18, -33, 64, -23, 100, 0);
          c.quadraticCurveTo(45, 27, 0, 0);
          fill(gradient(0, 0, 100, 0, deep, mid, light, red ? "#fc3b32" : ice), alpha);
          stroke(ice, 1.15, alpha);
          for (let u = 19; u < 78; u += 8) {
            c.beginPath();
            c.moveTo(u + 11, -14);
            c.lineTo(u, -2);
            c.lineTo(u + 8, 9);
            stroke(ice, 1, alpha * 0.67);
          }
          c.beginPath();
          c.moveTo(-19, 6);
          c.quadraticCurveTo(23, -10, 99, 0);
          stroke(gold, 2.1, alpha);
        });
      }
      function wing(x2, y2, angle, sign, size, alpha) {
        local(x2, y2, angle, sign, 1, () => {
          for (let i = 0; i < 12; i++) feather(0, i * size * 0.021, -1.12 + i * 0.107, size * (1 - i * 0.035), alpha, i < 2);
          for (let i = 0; i < 8; i++) feather(0, i * size * 0.024, -1 + i * 0.135, size * (0.59 - i * 0.03), alpha);
        });
      }
      if (id2 === "windLv1") feather(x - r * 0.42, py, -0.14, r * 0.9, power2);
      if (id2 === "windLv5") {
        for (let j = 0; j < 3; j++) brush((u) => [x + r * (arch(u) * 0.77 - 0.57 - j * 0.21), py + r * (u * 1.88 - 0.94)], r * (0.14 - j * 0.038), j ? light : ice, power2);
      }
      if (id2 === "windLv15") for (let j = -1; j <= 1; j++) {
        const k = j * arch(step(t, 0.11, 0.72));
        feather(x - r * (0.31 + 0.28 * abs(j)), py + r * 0.72 * k, -0.34 * k, r * 0.85, power2, true);
      }
      if (id2 === "windLv35") {
        for (const sign of [-1, 1]) {
          wing(m + sign * r * 0.43, y - 0.16 * r, -sign * 0.56, sign, r * 1.44, show);
          brush((u) => [x + r * (u - 0.5) * 2.21, py + sign * r * (u - 0.5) * 1.92], r * 0.082, ice, power2);
        }
      }
      if (id2 === "swift" || id2 === "breeze" || id2 === "windLv25") {
        const cyclone = id2 === "windLv25", dome = id2 === "breeze";
        const n = cyclone ? 13 : 7;
        for (let j = 0; j < n; j++) {
          const k = j / (n - 1), z = dome ? sqrt(max(0, 1 - (2 * k - 1) ** 2)) + 0.09 : cyclone ? 0.42 + 1.13 * k : 1 - k * 0.57;
          const path = (u) => {
            const q = t * 12 + u * 4.7 + j * 1.92;
            return [b + r * z * cos(q), floor + r * (z * sin(q) * 0.24 - 2.15 * k - u * 0.19)];
          };
          brush(path, r * (0.028 + 0.048 * k), j % 2 ? light : mid, show, 36, ice);
          feather(...path(0.86), t * 5 + j, r * 0.25, show, j % 3 === 0);
        }
        if (dome) ellipse(a, y - r * 0.15, r * 1.11, 1, light, power2 * 0.82, 2);
        if (id2 === "swift") for (const sign of [-1, 1]) wing(a + 0.26 * r, y + r * 0.48, -0.21, sign, r * 0.71, show);
      }
      if (ult) {
        const cx2 = m + (b - m) * ease(step(t, 0.48, 0.72)), cy2 = miss ? py : 166;
        spiral(cx2, cy2, r * 1.69, 0.86, t * 6, 6, show * 0.26);
        spirit(4, cx2, cy2, r * 2.62, show);
        glow(cx2, cy2, r * 0.92, gold, show * 0.43);
        ellipse(cx2, cy2, 0.48 * r, 1, gold, show, 1.5);
        ellipse(cx2, cy2, 0.39 * r, 1, ice, show, 2);
        star(cx2, cy2, 0.33 * r, t * 3, gold, show);
        for (let j = 0; j < 9; j++) {
          const u = t * 4.66 + j * tau / 9;
          const px = cx2 + r * 1.43 * cos(u), qy = cy2 + r * 1.07 * sin(u);
          local(px, qy, u + PI * 0.5, r / 100, r / 100, () => {
            for (const sign of [-1, 1]) {
              const flap = 0.64 + 0.33 * sin(22 * t + j);
              brush((v) => [-24 * v + 10 * arch(v), sign * 43 * flap * v], 7, ice, show, 12, gold);
            }
            brush((v) => [-26 + 46 * v, 0], 5, white, show, 9, gold);
            polygon([[20, -2], [28, 0], [20, 2]], gold, show);
          });
        }
      }
      for (let j = 0; j < 14; j++) {
        const k = (rand(j) + t * 1.56) % 1;
        feather((self ? a : x) + r * (k - 0.5) * 3.1, ty + r * sin(j * 2.4 + k * 3), j + t * 5, r * (0.11 + 0.22 * rand(j)), power2 * arch(k), j % 6 === 0);
      }
    }
    if (kind === "water") water();
    if (kind === "fire") fire();
    if (kind === "grass") grass();
    if (kind === "ice") frost();
    if (kind === "wind") wind();
    if (!miss && h > 0) {
      const q = arch(sqrt(h)), size = r * (ult ? 1.66 : 1.07);
      glow(b, y, size, light, q * 0.56);
      if (!self) {
        star(b, y, size * q, -0.28, ice, q);
        ellipse(b, y + r * 0.88, r * (0.47 + 1.33 * sqrt(h)), 0.2, light, q, 3);
        ellipse(b, y + r * 0.88, r * (0.32 + 1.21 * sqrt(h)), 0.2, white, q, 1);
      }
      for (let j = 0; j < (ult ? 70 : 33); j++) {
        const vx = (rand(42 + j) - 0.5) * size * 4, vy = (rand(j + 28) - 0.66) * size * 3.4;
        const sx = b + (self ? vx * 0.36 : vx * h), sy = self ? y + r * (0.72 - h * 2.26 * rand(j)) : y + vy * h + r * 0.83 * h * h;
        if (sy < floor + 14) star(sx, sy, (0.024 + 0.138 * rand(j)) * r, atan2(vy, vx), j % 2 ? ice : light, q);
      }
    }
    c.restore();
  }

  // thunder.ts
  var tau2 = Math.PI * 2;
  var { sin: sin2, cos: cos2, PI: PI2 } = Math;
  var clamp = (v) => Math.min(1, Math.max(0, v));
  var ramp = (t, a, b) => clamp((t - a) / (b - a));
  var pulse = (t, a, b) => sin2(PI2 * ramp(t, a, b));
  var thunderTime = {
    boltLv1: 1160,
    boltLv5: 1350,
    volt: 1420,
    boltLv15: 1440,
    shock: 1410,
    boltLv25: 1640,
    boltLv35: 1850,
    boltLv45: 2200
  };
  function noise(seed) {
    let n = seed | 0;
    return () => {
      n = Math.imul(n, 1664525) + 1013904223 >>> 0;
      return n / 4294967296;
    };
  }
  function cloudBank() {
    const im = document.createElement("canvas");
    im.width = 560;
    im.height = 100;
    const c = im.getContext("2d"), data = c.createImageData(im.width, im.height);
    const rand = noise(737);
    const grid = Float32Array.from({ length: 65536 }, rand);
    const smooth = (x) => x * x * (3 - 2 * x);
    const mix = (a, b, k) => a + (b - a) * k;
    const field = (x, y) => {
      const i = Math.floor(x) + 512 * Math.floor(y), u = smooth(x % 1), v = smooth(y % 1);
      return mix(mix(grid[i], grid[i + 1], u), mix(grid[i + 512], grid[i + 513], u), v);
    };
    for (let y = 0, i = 0; y < 100; y++) for (let x = 0; x < 560; x++, i += 4) {
      let f = 0;
      for (let j = 0; j < 6; j++) f += field(x * 2 ** j / 56, y * 2 ** j / 32) * 0.55 ** j;
      const k = clamp(f * 0.82 + y * 9e-3 - 0.4);
      data.data.set([21 + 95 * k * k, 12 + 43 * k, 57 + 140 * k * k, 255 * clamp((f * 0.32 + 0.26 - y / 100) * 5)], i);
    }
    c.putImageData(data, 0, 0);
    return im;
  }
  var clouds;
  function discharge(c, a, b, seed, strength, thickness, violet = false, growth = 1) {
    if (strength < 0.015 || growth <= 0) return;
    const rand = noise(Math.imul(seed + 17, 2654435761));
    const paths = [new Path2D(), new Path2D(), new Path2D()];
    function split(p, q, n, points) {
      if (!n) {
        points.push(q);
        return;
      }
      const dx = q[0] - p[0], dy = q[1] - p[1], u = 0.35 + rand() * 0.3;
      const k = (rand() > 0.5 ? 1 : -1) * (0.085 + rand() * 0.195);
      const mid = [p[0] + dx * u - dy * k, p[1] + dy * u + dx * k];
      split(p, mid, n - 1, points);
      split(mid, q, n - 1, points);
    }
    function branch2(p, q, depth, progress) {
      const size = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const pts = [p];
      split(p, q, Math.min(5, Math.max(2, Math.ceil(Math.log2(size / 9)))), pts);
      const path = paths[depth];
      path.moveTo(...p);
      const last = Math.ceil((pts.length - 1) * progress);
      for (let j = 1; j <= last; j++) path.lineTo(...pts[j]);
      if (depth === 2 || size < 42) return;
      const angle = Math.atan2(q[1] - p[1], q[0] - p[0]);
      const forks = depth === 0 ? Math.min(6, Math.ceil(size / 49)) : 2;
      for (let j = 0; j < forks; j++) {
        const k = (j + 0.25 + rand() * 0.56) / forks;
        const start = pts[Math.floor(k * (pts.length - 1))];
        const dir = angle + (j % 2 ? 1 : -1) * (0.46 + rand() * 0.96);
        const length = size * (0.17 + rand() * 0.26) * (1 - k * 0.48);
        branch2(start, [start[0] + cos2(dir) * length, start[1] + sin2(dir) * length], depth + 1, clamp((progress - k) * 3));
      }
    }
    branch2(a, b, 0, growth);
    c.save();
    c.globalCompositeOperation = "lighter";
    c.lineJoin = "miter";
    c.miterLimit = 3.2;
    c.lineCap = "round";
    for (const layer of [2, 1, 0]) {
      const w = thickness * [1, 0.47, 0.22][layer];
      const glow = violet || layer === 2;
      const stroke = (size, color2, opacity) => {
        c.strokeStyle = color2;
        c.lineWidth = size;
        c.globalAlpha = clamp(strength * opacity);
        c.stroke(paths[layer]);
      };
      if (layer === 0 && thickness > 1.6) {
        c.shadowBlur = 13;
        c.shadowColor = glow ? "#712dff" : "#ff9214";
        stroke(w * 3.1, glow ? "#6323fd" : "#ee790a", 0.36);
        c.shadowBlur = 0;
      }
      stroke(w * 4.2, glow ? "#5423dd" : "#e2470c", 0.16);
      stroke(w * 1.95, glow ? "#7569ff" : "#ffb51a", 0.65);
      stroke(w, glow ? "#d8faff" : "#fffee1", 1);
    }
    c.restore();
  }
  function thunder(c, id2, t, width, height, miss = false) {
    const w = width * 342 / height, unit = Math.min(1, w / 720), r = 100 * unit;
    const a = 0.223 * w, b = 0.777 * w, y = 197, ground = miss ? 42 : y + 0.9 * r;
    const target = miss ? 40 : y, mid = w / 2;
    const final = id2 === "boltLv45", rain = id2 === "boltLv35", drum = id2 === "boltLv25" || final;
    const self = id2 === "volt";
    const sky = final || rain || id2 === "boltLv5";
    const tick = Math.floor(t * thunderTime[id2] / 91);
    const envelope = ramp(t, 0, 0.14) * ramp(t, 1, 0.74);
    const impact = final ? 0.63 : rain ? 0.59 : id2 === "boltLv1" ? 0.6 : 0.54;
    const flash = pulse(t, impact - 0.045, impact + 0.145);
    const post = ramp(t, impact, 1);
    c.save();
    c.scale(height / 342, height / 342);
    c.globalCompositeOperation = "source-over";
    const shade = c.createRadialGradient(a, y, 0, a, y, r * 2);
    shade.addColorStop(0, "#0d052822");
    shade.addColorStop(1, "#0d0528");
    c.globalAlpha = envelope * (sky ? 0.47 : 0.38);
    c.fillStyle = shade;
    c.fillRect(0, 0, w, 342);
    if (sky) {
      clouds ?? (clouds = cloudBank());
      c.globalAlpha = envelope * 0.89;
      c.drawImage(clouds, -w * 0.2 + t * w * 0.16, -6, w * 1.24, final ? 169 : 135);
    }
    c.globalCompositeOperation = "lighter";
    const halo = (x2, py2, size, color2, alpha, flat = 1) => {
      if (alpha < 5e-3 || size <= 0) return;
      const g = c.createRadialGradient(0, 0, 0, 0, 0, size);
      g.addColorStop(0, color2);
      g.addColorStop(0.35, color2 + "86");
      g.addColorStop(1, color2 + "00");
      c.save();
      c.translate(x2, py2);
      c.scale(1, flat);
      c.fillStyle = g;
      c.globalAlpha = clamp(alpha);
      c.fillRect(-size, -size, 2 * size, 2 * size);
      c.restore();
    };
    const ring = (x2, py2, size, flat, color2, alpha, lw = 1, start = 0, len = tau2) => {
      c.beginPath();
      c.ellipse(x2, py2, size, size * flat, 0, start, start + len);
      c.lineWidth = lw;
      c.strokeStyle = color2;
      c.globalAlpha = clamp(alpha);
      c.stroke();
    };
    const bolt = (p, q, key, alpha, size = 2, violet = false, growth = 1) => discharge(c, p, q, key, alpha * envelope, size * unit, violet, growth);
    const gold2 = "#ffb625", pale = "#fff2a4", purple = "#8636ff";
    const source = [a + 0.59 * r, y - 0.32 * r];
    function star(x2, py2, size, alpha, angle, paint = gold2) {
      c.save();
      c.translate(x2, py2);
      c.rotate(angle);
      c.scale(size, size);
      c.beginPath();
      c.moveTo(-1, 0);
      c.lineTo(-0.08, -0.06);
      c.lineTo(0, -0.41);
      c.lineTo(0.08, -0.06);
      c.lineTo(1, 0);
      c.lineTo(0.08, 0.06);
      c.lineTo(0, 0.41);
      c.lineTo(-0.08, 0.06);
      c.closePath();
      c.fillStyle = paint;
      c.globalAlpha = clamp(alpha);
      c.fill();
      c.restore();
    }
    function seal(x2, py2, size, angle, alpha) {
      if (alpha < 0.02 || size < 1) return;
      c.save();
      c.translate(x2, py2);
      c.scale(size / 100, size / 100);
      halo(0, 0, 175, purple, alpha * 0.87);
      const metal = c.createLinearGradient(-40, -100, 36, 95);
      ["#fffed6", "#f09f27", "#ffdf74", "#9b4712", "#ffdb61", "#fff4b3"].forEach((v, i) => metal.addColorStop(i / 5, v));
      const skin = c.createRadialGradient(0, 0, 0, 0, 0, 90);
      skin.addColorStop(0, "#e9992c");
      skin.addColorStop(0.54, "#982956");
      skin.addColorStop(1, "#290b4d");
      c.globalCompositeOperation = "source-over";
      c.globalAlpha = alpha;
      c.beginPath();
      c.arc(0, 0, 93, 0, tau2);
      c.fillStyle = skin;
      c.fill();
      for (const [s, lw] of [[94, 6], [83, 2], [65, 4], [59, 1], [36, 2]]) ring(0, 0, s, 1, metal, alpha, lw);
      c.save();
      c.rotate(angle);
      for (let i = 0; i < 24; i++) {
        c.rotate(tau2 / 24);
        c.fillStyle = metal;
        c.beginPath();
        c.arc(74, 0, 3, 0, tau2);
        c.fill();
        if (i % 3 === 0) {
          c.save();
          c.translate(106, 0);
          c.rotate(PI2 / 4);
          c.fillRect(-5, -5, 10, 10);
          c.restore();
          ring(0, 0, 106, 1, metal, alpha, 1.4, 0.11, 0.56);
        }
        if (i % 4 === 0) {
          c.beginPath();
          c.moveTo(40, -8);
          c.bezierCurveTo(45, -28, 66, 0, 44, 16);
          c.bezierCurveTo(53, 3, 39, 12, 40, -8);
          c.fill();
        }
      }
      c.restore();
      c.beginPath();
      c.moveTo(14, -32);
      c.lineTo(-23, 5);
      c.lineTo(-5, 5);
      c.lineTo(-15, 32);
      c.lineTo(24, -7);
      c.lineTo(5, -7);
      c.closePath();
      c.fillStyle = "#ffef9b";
      c.fill();
      c.globalCompositeOperation = "lighter";
      halo(0, 0, 60, gold2, 0.55 * alpha);
      c.restore();
    }
    function sphere(x2, py2, size, alpha) {
      if (size < 1) return;
      halo(x2, py2, size * 2.4, purple, alpha);
      for (let j = 0; j < 6; j++) {
        const angle = j * tau2 / 6 + t * 4;
        bolt([x2, py2], [x2 + cos2(angle) * size, py2 + sin2(angle) * size], tick + j * 101, alpha, 1.5, j % 2 === 0);
        ring(x2, py2, size * (0.97 + 0.04 * j), 1, j % 2 ? pale : "#bb83ff", alpha, 2, angle, 0.83);
      }
      halo(x2, py2, size * 0.98, gold2, alpha);
      star(x2, py2, size * 1.1, alpha, -0.16, pale);
    }
    const charging = pulse(t, 0, impact);
    const rand = noise(392);
    const aura = drum || rain ? envelope : charging;
    ring(a, y + 0.95 * r, r * (0.93 + 0.12 * sin2(t * tau2)), 0.19, gold2, aura, 2);
    halo(a, y + 0.95 * r, 1.26 * r, purple, aura, 0.26);
    for (let i = 0; i < 26; i++) {
      const v = (t * 2.3 + rand()) % 1, angle = i * 2.4 + t * 1.3;
      star(
        source[0] + cos2(angle) * r * 1.56 * (1 - v),
        source[1] + sin2(angle) * r * 1.3 * (1 - v),
        (rand() * 10 + 4) * unit,
        charging * sin2(PI2 * v),
        angle,
        i % 3 ? gold2 : "#d5b6ff"
      );
    }
    if (!self) {
      sphere(...source, r * 0.27 * charging, charging);
      for (const sign of [-1, 1]) bolt([a - 0.26 * r, y + sign * 0.74 * r], source, 37 + sign + tick, 0.79 * charging, 1.35, true);
    }
    if (sky) {
      halo(b, 24, r * 2.3, purple, (0.42 + flash * 0.58) * envelope, 0.7);
      for (let i = 0; i < 3; i++) {
        const x2 = b + r * (i - 1) * 0.9, py2 = 44 + 9 * sin2(i + tick);
        bolt([x2 - r, py2 - 46], [x2 + r * 0.58, py2], i * 37 + tick, 0.33, 1.6, true);
      }
    }
    const travel = ramp(t, 0.24, impact), x = source[0] + (b - source[0]) * travel;
    const py = source[1] + (target - source[1]) * travel - sin2(travel * PI2) * 0.42 * r;
    if (id2 === "boltLv1") {
      const power2 = pulse(t, 0.12, 0.77);
      sphere(x, py, r * (0.22 + 0.18 * power2), power2);
      if (t > 0.24) for (const sign of [-1, 1]) {
        bolt(source, [x, py + sign * 0.22 * r], sign * 41 + Math.floor(tick / 2), power2 * 0.72, 2, sign === 1);
      }
    } else if (self) {
      const scale = r * (1.46 - 0.43 * ramp(t, 0.1, 0.54));
      halo(a, y, 1.4 * r, purple, envelope * 0.47);
      for (let j = 0; j < 6; j++) {
        const dir = j * tau2 / 6 - t * 0.64;
        const edge = (z) => [a + cos2(z) * scale, y + sin2(z) * scale];
        const p = edge(dir), q = edge(dir + tau2 / 6);
        c.beginPath();
        c.moveTo(...p);
        c.lineTo(...q);
        c.lineTo(a, y);
        c.closePath();
        c.globalAlpha = 0.12 * envelope;
        c.fillStyle = j % 2 ? "#6a43df" : "#408eff";
        c.fill();
        ring(a, y, scale * 1.1, 1, pale, envelope, 2, dir, 0.8);
        bolt(p, q, tick + j * 27, 1, 2.7, j % 2 === 0);
        star(...p, 14 * unit, envelope, dir, pale);
      }
      seal(a, y + 0.48 * r, 0.36 * r, 2 * t, envelope);
    } else if (id2 === "boltLv15") {
      const front = x + 0.21 * r, alpha = pulse(t, 0.15, 0.8);
      for (const sign of [-1, 1]) {
        const tip = [front, py + sign * 0.57 * r];
        bolt(source, tip, tick + 31 * sign, alpha, 2.1);
        c.save();
        c.translate(x, py);
        c.scale(r, r * sign);
        c.beginPath();
        c.moveTo(0.21, 0.57);
        c.bezierCurveTo(-0.14, 1.14, -1.06, 0.66, -0.92, 0.05);
        c.quadraticCurveTo(-0.33, 0.72, 0.21, 0.57);
        c.globalAlpha = alpha;
        const horn = c.createLinearGradient(-0.68, 0.14, -0.58, 0.88);
        horn.addColorStop(0, "#9c451d");
        horn.addColorStop(0.49, "#ffdf6d");
        horn.addColorStop(0.58, "#fb801d");
        horn.addColorStop(1, "#7a2042");
        c.fillStyle = horn;
        c.fill();
        c.strokeStyle = pale;
        c.lineWidth = 0.035;
        c.stroke();
        c.restore();
      }
      bolt([front, py - 0.57 * r], [front, py + 0.57 * r], tick + 17, alpha, 3, true);
    } else if (id2 === "shock") {
      bolt(source, [x, py], tick, 1 - travel * 0.74, 3, true);
      if (travel > 0.6) for (let k = 0; k < 3; k++) {
        const phase = t * 4 + k;
        const edge = (n) => [b + 0.94 * r * cos2(n), target + r * ((k - 1) * 0.48 + 0.23 * sin2(n) + 0.24 * (k - 1) * cos2(n))];
        for (let j = 0; j < 10; j++) {
          const p = edge(phase + j * tau2 / 10), q = edge(phase + (j + 1) * tau2 / 10);
          bolt(p, q, k * 110 + j + tick, 0.83, 1.8, j % 2 === 1);
          star(...p, 7 * unit, envelope, phase, pale);
        }
      }
    }
    if (drum) {
      const size = r * ramp(t, 0, 0.28) * (final ? 0.69 : 0.59);
      const core = [mid, y - 0.26 * r];
      if (final) for (let i = 0; i < 6; i++) {
        const angle = i * tau2 / 6 + 0.88 * t;
        const p = [mid + cos2(angle) * size * 1.69, core[1] + sin2(angle) * size * 1.69];
        bolt(core, p, i * 87 + tick, 0.93, 2.1, i % 2 === 1);
        seal(...p, size * 0.32, -angle, envelope);
      }
      seal(...core, size * (1 + flash * 0.13), t * 2.3, envelope);
      bolt(source, [mid - size, core[1]], 128 + tick, 0.85, 2.7, true);
      for (let j = 0; j < 3; j++) {
        const k = ramp(t, 0.25 + j * 0.09, 0.65 + j * 0.09);
        const waveX = mid + (b - mid) * k, waveY = core[1] + (target - core[1]) * k;
        const f = sin2(PI2 * k);
        ring(waveX, waveY, r * (0.4 + k * 0.78), 1, pale, f * 0.75, 3, -1.32, 2.64);
        ring(waveX, waveY, r * (0.48 + k * 0.78), 1, gold2, f * 0.65, 1, -1.18, 2.36);
      }
      if (t > 0.27) {
        bolt([mid + size, core[1]], [Math.max(mid + size, x), py], 103 + Math.floor(tick / 2), 0.9, 3);
        if (final) bolt([mid + size * 0.75, core[1] - size * 0.7], [b - 0.43 * r, 6], 701 + Math.floor(tick / 3), 0.9, 2.7, true);
      }
    }
    if (sky) {
      const count = rain ? 7 : final ? 3 : 1;
      for (let j = 0; j < count; j++) {
        const offset = rain ? [0, -1.18, 1.1, -0.63, 0.68, -0.18, 0.24][j] : final ? [0, -0.9, 0.87][j] : 0;
        const dx = b + r * offset, delay = rain ? (j - 3) * 0.054 : j * 0.037;
        const at = impact + delay;
        const strike = ramp(t, at - 0.11, at);
        const amp = pulse(t, at - 0.14, at + 0.25);
        if (!amp) continue;
        const start = [dx + (rain ? offset * 0.32 + 0.21 * sin2(j * 5) : final ? offset * 0.56 - 0.18 : -0.54) * r, -5];
        const end = [dx, ground];
        const key = j * 89 + (final ? 26 : 121);
        const main2 = j === 0 || rain && j === 5;
        bolt(start, end, key, main2 ? amp : amp * 0.81, main2 ? final ? 5.3 : 4.3 : 2.35, !main2 && j % 2 > 0, strike);
        if (main2) {
          bolt([start[0] + 0.65 * r, 0], end, 70 + Math.floor(tick / 2), 0.62 * amp, 2, true, strike);
          halo(dx, ground * 0.6, 1.4 * r, gold2, 0.29 * amp, 1.55);
        }
        if (strike === 1) {
          halo(dx, ground, r * 0.94, pale, amp * 0.77, 0.35);
          star(dx, ground, r * 0.64, amp * 0.85, 0, pale);
        }
      }
    }
    if (!self && !miss && post > 0) {
      const power2 = (1 - post) ** 1.65 * (sky ? 0.76 : 0.83);
      const center = [b, sky ? ground : target];
      halo(...center, r * (final ? 2.13 : 1.54), gold2, power2 * 0.81);
      star(...center, r * 1.38, power2, -0.1, pale);
      for (let j = 0; j < (final ? 13 : 8); j++) {
        const angle = tau2 * j / (final ? 13 : 8);
        const size = r * (0.92 + rand() * 0.7) * (0.5 + Math.sqrt(post));
        const edge = [b + cos2(angle) * size, center[1] + sin2(angle) * size * (sky ? 0.24 : 0.88)];
        bolt(center, edge, 240 + j + Math.floor(post * 4), power2, 2.1, j % 3 === 0);
      }
      for (let j = 0; j < 3; j++) {
        const v = clamp(post * 1.42 - j * 0.17);
        ring(b, ground, 1 + r * 2.16 * Math.sqrt(v), 0.21, j % 2 ? purple : pale, (1 - v) * envelope, 2.3);
      }
      for (let i = 0; i < (final ? 90 : 45); i++) {
        const vx = (rand() - 0.5) * r * 6.2, vy = -(0.38 + rand() * 2.92) * r;
        const px = b + vx * post, py2 = center[1] + vy * post + 2.44 * r * post * post;
        if (py2 <= ground + 11) star(px, py2, (3 + rand() * 17) * unit, power2, Math.atan2(vy + 4.88 * r * post, vx), i % 3 ? gold2 : pale);
      }
    }
    c.restore();
  }

  // ../../pet-arena/src/renderer/fx.ts
  var C = {
    fire: "#ff8a3c",
    flame: "#ff6a2a",
    gold: "#ffd06a",
    ember: "#ffb14a",
    grass: "#5fa96a",
    leaf: "#7cc98a",
    wood: "#b98a54",
    woodDark: "#7a5a34",
    water: "#4a9fd8",
    aqua: "#8ed6f2",
    sky: "#6fc4ea",
    normal: "#c9b8a0",
    claw: "#f0d9b5",
    crit: "#e0564f"
  };
  var SKILL_FX_META = {
    tackle: { name: "冲撞", color: C.normal, hint: "三重残影冲刺 · 十字星芒撞击 · 冲击波" },
    spark: { name: "火花", color: C.fire, hint: "发光火星抛物线散射 · 星芒爆闪 · 余烬光尘" },
    flame: { name: "烈焰突", color: C.flame, hint: "火焰裹身突进 · 火痕地毯 · 蘑菇火环爆燃" },
    vine: { name: "藤鞭", color: C.grass, hint: "带叶藤鞭生长光点 · 叶片旋涡 · 立体缠绕" },
    hammer: { name: "木槌", color: C.wood, hint: "下压暗场 · 旋转砸落 · 星形冲击 + 地面震波" },
    water: { name: "水弹", color: C.sky, hint: "流光尾带水球弹跳 · 水花冠 · 折射光斑" },
    surge: { name: "激流", color: C.water, hint: "全屏蓝染 · 潮头白沫 · 三层横浪 + 目标漩涡" },
    claw: { name: "先制爪", color: C.claw, hint: "瞬间定格 · 三段残影 · 交叉斩击光 + 碎裂晶片" },
    /* ---- v2.0 四个专属大招 ---- */
    finalFlame: { name: "终焉·炎", color: C.flame, hint: "熔岩领域铺开 · 五道火柱喷发 · 终焉日轮收束爆发" },
    finalBloom: { name: "终焉·芽", color: C.grass, hint: "藤蔓破地缠绕 · 巨型花冠绽放 · 全屏花瓣风暴与生命光柱" },
    finalTide: { name: "终焉·潮", color: C.water, hint: "深蓝水幕降临 · 巨涡吞没 · 冰蓝浪环收束与碎浪" },
    meteor: { name: "星陨", color: C.claw, hint: "夜空星轨 · 陨星拖尾坠落 · 陨坑冲击与星屑放射" },
    /* ---- v2.0 复用属性族的 10 个技能（按技能名登记各自的色与强度） ---- */
    "炎爆": { name: "炎爆", color: C.fire, hint: "爆裂火弹群 · 复用火花族", fx: "spark", intensity: 1 },
    "荆棘锁": { name: "荆棘锁", color: C.grass, hint: "荆棘缠绕锁击 · 复用藤鞭族", fx: "vine", intensity: 1 },
    "漩涡": { name: "漩涡", color: C.sky, hint: "水涡卷击 · 复用水弹族", fx: "water", intensity: 1 },
    "破甲冲": { name: "破甲冲", color: C.claw, hint: "稳定破甲冲刺 · 复用先制爪族", fx: "claw", intensity: 1 },
    "熔核冲": { name: "熔核冲", color: C.flame, hint: "熔核全开突进 · 火焰族强化", fx: "flame", intensity: 1.4 },
    "巨木槌": { name: "巨木槌", color: C.wood, hint: "巨木重砸 · 木槌族强化", fx: "hammer", intensity: 1.4 },
    "海啸": { name: "海啸", color: C.water, hint: "滔天巨浪 · 激流族强化", fx: "surge", intensity: 1.4 },
    "炼狱": { name: "炼狱", color: C.flame, hint: "炼狱火海 · 火焰族极大化", fx: "flame", intensity: 1.8 },
    "森罗": { name: "森罗", color: C.grass, hint: "森罗万象 · 木槌族极大化", fx: "hammer", intensity: 1.8 },
    "深渊": { name: "深渊", color: C.water, hint: "深渊吞没 · 激流族极大化", fx: "surge", intensity: 1.8 }
  };
  var WEIGHT = {
    tackle: 1,
    spark: 1,
    flame: 3,
    vine: 1,
    hammer: 3,
    water: 1,
    surge: 3,
    claw: 2,
    finalFlame: 5,
    finalBloom: 5,
    finalTide: 5,
    meteor: 4
  };
  function rgba(hex, a) {
    const h = hex.replace("#", "");
    const s = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
    const n = parseInt(s, 16);
    return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
  }
  var FxPlayer = class {
    constructor(stage, layer, s0, s1) {
      this.timers = [];
      this.stage = stage;
      this.layer = layer;
      this.sprites = [s0, s1];
    }
    add(cls, style = {}) {
      const d = document.createElement("div");
      d.className = "fx-" + cls;
      for (const [k, v] of Object.entries(style)) {
        if (k.startsWith("--")) d.style.setProperty(k, v);
        else Object.assign(d.style, { [k]: v });
      }
      this.layer.appendChild(d);
      this.timers.push(window.setTimeout(() => d.remove(), 2400));
      return d;
    }
    later(fn, ms) {
      this.timers.push(window.setTimeout(fn, ms));
    }
    center(side) {
      const a = this.stage.getBoundingClientRect();
      const b = this.sprites[side].getBoundingClientRect();
      return { x: b.left - a.left + b.width / 2, y: b.top - a.top + b.height * 0.55 };
    }
    /* ===== 通用零件（v2 保留） ===== */
    spark(x, y, color2, n = 12, spread = 60) {
      for (let i = 0; i < n; i++) {
        const ang = Math.random() * Math.PI * 2, r = spread * (0.4 + Math.random());
        this.add("spark", {
          left: x + "px",
          top: y + "px",
          background: color2,
          "--dx": Math.cos(ang) * r + "px",
          "--dy": Math.sin(ang) * r + "px"
        });
      }
    }
    ring(x, y, color2, size = 70, width = 3) {
      this.add("ring", {
        left: x - size / 2 + "px",
        top: y - size / 2 + "px",
        width: size + "px",
        height: size + "px",
        borderColor: color2,
        borderWidth: width + "px"
      });
    }
    shake() {
      this.stage.classList.remove("fx-shake-stage");
      void this.stage.offsetWidth;
      this.stage.classList.add("fx-shake-stage");
      this.later(() => this.stage.classList.remove("fx-shake-stage"), 360);
    }
    tag(text, x, y, color2) {
      const d = this.add("tag", { left: x + "px", top: y + "px", color: color2, borderColor: color2 });
      d.textContent = text;
    }
    speedLines(side, x, y, len) {
      const dir = side === 0 ? 1 : -1;
      for (let i = 0; i < 5; i++) {
        this.add("speedline", {
          left: x - dir * (20 + i * 6) + "px",
          top: y - 52 + i * 20 + "px",
          width: Math.max(50, len * (0.5 - i * 0.06)) + "px",
          animationDelay: i * 26 + "ms"
        });
      }
    }
    dust(x, y) {
      for (let i = 0; i < 12; i++) {
        this.add("dust", {
          left: x - 40 + Math.random() * 80 + "px",
          top: y - 8 + Math.random() * 12 + "px",
          "--dx": Math.random() * 70 - 35 + "px",
          "--dy": -10 - Math.random() * 34 + "px",
          width: 5 + Math.random() * 7 + "px",
          height: 5 + Math.random() * 7 + "px"
        });
      }
    }
    ripples(x, y, color2) {
      for (let i = 0; i < 3; i++) {
        this.add("ripple", {
          left: x - 20 - i * 16 + "px",
          top: y - 8 - i * 6 + "px",
          width: 40 + i * 32 + "px",
          height: 16 + i * 12 + "px",
          borderColor: color2,
          animationDelay: i * 90 + "ms"
        });
      }
    }
    /* ===== v3 电影感层：所有技能共享的基础设施 ===== */
    /** ① 蓄力：脚下旋转符文双环 + 上升光粒 + 施法辉光 */
    castCharge(side, color2) {
      const p = this.center(side);
      this.add("rune", { left: p.x - 74 + "px", top: p.y + 16 + "px", borderColor: color2, "--fc": rgba(color2, 0.7) });
      this.add("rune", {
        left: p.x - 50 + "px",
        top: p.y + 24 + "px",
        borderColor: color2,
        "--fc": rgba(color2, 0.4),
        animationDelay: ".08s",
        animationDirection: "reverse"
      });
      for (let i = 0; i < 12; i++) this.add("mote", {
        left: p.x - 66 + Math.random() * 132 + "px",
        top: p.y + 14 + Math.random() * 20 + "px",
        background: color2,
        "--fc": color2,
        animationDelay: Math.random() * 0.45 + "s"
      });
      this.add("glowpulse", { left: p.x - 88 + "px", top: p.y - 108 + "px", "--fc": rgba(color2, 0.6) });
    }
    /** ① 暗场聚焦：四周压暗、目标处留属性色微光；屏幕边缘属性色染色 */
    focus(color2, x, y) {
      this.add("focus", {
        background: `radial-gradient(circle at ${x}px ${y}px, ${rgba(color2, 0.14)} 0%, rgba(0,0,0,0) 30%, rgba(16,12,9,.5) 100%)`
      });
      this.add("edgetint", { "--fc": rgba(color2, 0.55) });
    }
    /** ③ 顿帧：命中瞬间的亮度/对比/微缩放，制造打击定格感 */
    freeze() {
      this.stage.classList.remove("fx-freeze");
      void this.stage.offsetWidth;
      this.stage.classList.add("fx-freeze");
      this.later(() => this.stage.classList.remove("fx-freeze"), 140);
    }
    /** ③ 彩色径向闪光（非纯白，带属性色） */
    cineFlash(x, y, color2) {
      this.add("cine-flash", {
        background: `radial-gradient(circle at ${x}px ${y}px, #fff 0%, ${rgba(color2, 0.9)} 16%, ${rgba(color2, 0)} 64%)`
      });
    }
    /** ③ 双层冲击波（快环 + 慢环） */
    shock(x, y, color2, size) {
      for (let i = 0; i < 2; i++) this.add("shock", {
        left: x - size / 2 + "px",
        top: y - size / 2 + "px",
        width: size + "px",
        height: size + "px",
        borderColor: color2,
        "--fc": rgba(color2, 0.6),
        animationDelay: i * 90 + "ms"
      });
    }
    /** ③ 十字星芒 */
    star(x, y, color2, size) {
      this.add("star", { left: x - size / 2 + "px", top: y - size / 2 + "px", width: size + "px", height: size + "px", "--fc": color2 });
    }
    /** ③ 放射线 */
    rayburst(x, y, color2, n) {
      for (let i = 0; i < n; i++) this.add("rayburst", {
        left: x + "px",
        top: y + "px",
        "--rot": i * 360 / n + "deg",
        "--fc": color2,
        animationDelay: i * 9 + "ms"
      });
    }
    /** ③ 高密发光粒子 */
    burst(x, y, color2, n, spread) {
      for (let i = 0; i < n; i++) {
        const ang = Math.random() * Math.PI * 2, r = spread * (0.35 + Math.random() * 0.9);
        this.add("burst", {
          left: x + "px",
          top: y + "px",
          background: color2,
          "--fc": color2,
          "--dx": Math.cos(ang) * r + "px",
          "--dy": Math.sin(ang) * r + "px",
          width: 3 + Math.random() * 5 + "px",
          height: 3 + Math.random() * 5 + "px",
          animationDelay: Math.random() * 0.14 + "s"
        });
      }
    }
    /** ③ 余韵：残留辉光 + 缓慢上升的光尘 */
    afterglow(x, y, color2) {
      this.add("afterglow", { left: x - 86 + "px", top: y - 86 + "px", "--fc": rgba(color2, 0.7) });
      for (let i = 0; i < 9; i++) this.add("mote", {
        left: x - 56 + Math.random() * 112 + "px",
        top: y + 18 + "px",
        background: color2,
        "--fc": color2,
        animationDelay: 0.12 + Math.random() * 0.35 + "s"
      });
    }
    /** ② 残影分身：复制角色立绘，错位淡出 */
    ghosts(side, dir, n = 3, step2 = 24) {
      const src = this.sprites[side].getAttribute("src") || "";
      if (!src) return;
      const a = this.stage.getBoundingClientRect();
      const b = this.sprites[side].getBoundingClientRect();
      for (let i = 0; i < n; i++) {
        const d = this.add("ghost", {
          left: b.left - a.left - dir * (i + 1) * step2 + "px",
          top: b.top - a.top + "px",
          width: b.width + "px",
          height: b.height + "px",
          animationDelay: i * 45 + "ms",
          opacity: String(0.5 - i * 0.12)
        });
        const im = document.createElement("img");
        im.src = src;
        im.style.cssText = "width:100%;height:100%;object-fit:contain";
        d.appendChild(im);
      }
    }
    /** 统一命中爆发包：所有技能都会先吃到这一层，再叠加各自专属元素 */
    cinematic(side, color2, weight) {
      const p = this.center(side), x = p.x, y = p.y - 40;
      this.freeze();
      this.cineFlash(x, y, color2);
      this.shock(x, y, color2, 120 + weight * 30);
      this.star(x, y, color2, 140 + weight * 22);
      this.rayburst(x, y, color2, 9 + weight * 2);
      this.burst(x, y, color2, 15 + weight * 5, 76 + weight * 18);
      this.afterglow(x, y, color2);
      this.shake();
    }
    /** 施法横幅 v3：渐变底 + 扫光 + 属性色发光边框 */
    banner(name, color2, side) {
      if (!name) return;
      const p = this.center(side);
      const d = this.add("skill-banner", {
        left: p.x - 82 + "px",
        top: p.y - 178 + "px",
        color: color2,
        borderColor: color2,
        "--fc": color2,
        "--fcs": rgba(color2, 0.18)
      });
      d.innerHTML = `<i class="fx-banner-sweep"></i><span>「${name}」</span>`;
    }
    /** 播放技能专属动画；命中时刻执行 extra 与 onHit（外层用来更新血条与飘字） */
    play(fx2, side, onHit, skillName = "") {
      const to = side === 0 ? 1 : 0;
      const dir = side === 0 ? 1 : -1;
      const p0 = this.center(side), p1 = this.center(to);
      const meta = skillName && SKILL_FX_META[skillName] || SKILL_FX_META[fx2];
      const color2 = meta ? meta.color : C.normal;
      const weight = (WEIGHT[fx2] ?? 1) * (meta?.intensity ?? 1);
      const hitAt = (ms, extra) => this.later(() => {
        this.hit(to);
        this.cinematic(to, color2, weight);
        if (extra) extra();
        onHit();
      }, ms);
      this.banner(skillName || (SKILL_FX_META[fx2] ? SKILL_FX_META[fx2].name : ""), color2, side);
      this.castCharge(side, color2);
      this.focus(color2, p1.x, p1.y - 40);
      switch (fx2) {
        case "tackle": {
          const dx = (p1.x - p0.x) * 0.72;
          this.ghosts(side, dir, 3, 26);
          this.add("groundtrail", { left: Math.min(p0.x, p1.x) - 20 + "px", top: p1.y + 28 + "px", width: Math.abs(dx) + 60 + "px", "--fc": rgba(C.normal, 0.7) });
          this.sprites[side].animate([
            { translate: "0 0", transform: "scale(1)", offset: 0 },
            { translate: `${-12 * dir}px 0`, transform: "scale(.94,1.06)", offset: 0.2 },
            { translate: `${dx}px 0`, transform: "scale(1.1,.92)", offset: 0.58 },
            { translate: `${dx * 0.86}px 0`, transform: "scale(1.02,.98)", offset: 0.74 },
            { translate: "0 0", transform: "scale(1)", offset: 1 }
          ], { duration: 660, easing: "ease-out" });
          this.speedLines(side, p0.x, p0.y, Math.abs(dx));
          hitAt(400, () => {
            this.add("impact", { left: p1.x - 58 + "px", top: p1.y - 30 + "px" });
            this.ring(p1.x, p1.y, C.normal, 76, 4);
            this.dust(p1.x, p1.y + 28);
            this.ripples(p1.x, p1.y + 24, C.normal);
          });
          break;
        }
        case "spark": {
          for (let i = 0; i < 22; i++) {
            const sx = p0.x + dir * 16, sy = p0.y - 48;
            const ex = p1.x + (Math.random() * 100 - 50);
            const ey = p1.y - 24 - Math.random() * 76;
            const d = this.add("ember", {
              left: sx + "px",
              top: sy + "px",
              background: i % 3 ? C.gold : C.fire,
              boxShadow: `0 0 12px 3px ${rgba(C.fire, 0.8)}`,
              width: 5 + Math.random() * 6 + "px",
              height: 5 + Math.random() * 6 + "px"
            });
            try {
              d.animate([
                { transform: "translate(0,0) scale(1)", opacity: 1 },
                { transform: `translate(${(ex - sx) * 0.5}px,${(ey - sy) * 0.5 - 42}px) scale(1.3)`, opacity: 1, offset: 0.5 },
                { transform: `translate(${ex - sx}px,${ey - sy}px) scale(.25)`, opacity: 0 }
              ], { duration: 420 + Math.random() * 170, delay: i * 18, easing: "ease-out", fill: "forwards" });
            } catch (e) {
            }
          }
          hitAt(470, () => {
            for (let i = 0; i < 3; i++) this.ring(p1.x + (i - 1) * 24, p1.y - 40, C.fire, 40, 2);
            this.spark(p1.x, p1.y - 40, C.gold, 12, 42);
            this.add("scorch", { left: p1.x - 46 + "px", top: p1.y + 4 + "px", "--fc": rgba(C.fire, 0.55) });
            for (let i = 0; i < 12; i++) this.add("ember-rise", {
              left: p1.x - 48 + Math.random() * 96 + "px",
              top: p1.y - 28 + "px",
              background: C.ember,
              "--dx": Math.random() * 30 - 15 + "px",
              animationDelay: Math.random() * 0.3 + "s"
            });
          });
          break;
        }
        case "vine": {
          const x0 = p0.x + dir * 20, y0 = p0.y - 42;
          const x1 = p1.x - dir * 10, y1 = p1.y - 48;
          const cx = (x0 + x1) / 2, cy = Math.min(y0, y1) - 118;
          const v = this.add("vine2");
          v.innerHTML = `<svg width="100%" height="100%" viewBox="0 0 1000 600" preserveAspectRatio="none">
          <path class="fx-whip" d="M${x0} ${y0} Q${cx} ${cy} ${x1} ${y1}" stroke="${C.grass}"/>
          <path class="fx-whip-thin" d="M${x0} ${y0 + 9} Q${cx} ${cy + 16} ${x1} ${y1 + 8}" stroke="${C.leaf}"/></svg>`;
          for (let i = 1; i <= 7; i++) {
            const t = i / 8;
            const lx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
            const ly = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1;
            this.add("vine-mote", { left: lx + "px", top: ly + "px", "--fc": C.leaf, animationDelay: 0.05 + i * 0.05 + "s" });
          }
          for (let i = 1; i <= 4; i++) {
            const t = i / 5;
            const lx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
            const ly = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1;
            this.add("leaf", {
              left: lx + "px",
              top: ly + "px",
              background: i % 2 ? C.leaf : C.grass,
              transform: `rotate(${20 + i * 40}deg)`,
              animationDelay: 0.12 + i * 0.08 + "s"
            });
          }
          hitAt(450, () => {
            this.add("coil", { left: p1.x - 48 + "px", top: p1.y - 84 + "px", borderColor: C.grass });
            this.add("spiral", { left: p1.x - 62 + "px", top: p1.y - 102 + "px", borderColor: C.leaf, "--fc": rgba(C.leaf, 0.6) });
            this.spark(p1.x, p1.y - 40, C.leaf, 16, 70);
            for (let i = 0; i < 10; i++) this.add("leaf-fly", {
              left: p1.x - 20 + Math.random() * 40 + "px",
              top: p1.y - 60 + "px",
              background: C.leaf,
              "--dx": Math.random() * 100 - 50 + "px",
              "--dy": 20 + Math.random() * 44 + "px"
            });
          });
          break;
        }
        case "water": {
          const dx = p1.x - p0.x, dy = p1.y - 40 - (p0.y - 62);
          this.add("watertrail", { left: p0.x - 8 + "px", top: p0.y - 56 + "px", width: Math.abs(dx) + 20 + "px", "--fc": rgba(C.aqua, 0.8) });
          const d = this.add("waterball", { left: p0.x - 16 + "px", top: p0.y - 62 + "px" });
          d.innerHTML = '<i class="fx-wb-shine"></i><i class="fx-wb-ring"></i>';
          try {
            d.animate([
              { transform: "translate(0,0) scale(.7)", offset: 0 },
              { transform: `translate(${dx * 0.33}px,${dy * 0.33 - 46}px) scale(1)`, offset: 0.33 },
              { transform: `translate(${dx * 0.66}px,${dy * 0.66 - 22}px) scale(.94)`, offset: 0.66 },
              { transform: `translate(${dx}px,${dy}px) scale(1.12)`, offset: 1 }
            ], { duration: 520, easing: "ease-in-out", fill: "forwards" });
          } catch (e) {
          }
          for (let i = 0; i < 7; i++) this.later(() => this.add("droplet", {
            left: p0.x + dx * (0.1 + i * 0.12) + "px",
            top: p0.y - 56 - i * 4 + "px",
            background: C.aqua
          }), i * 76);
          hitAt(520, () => {
            this.add("crown", { left: p1.x - 52 + "px", top: p1.y - 74 + "px", "--fc": rgba(C.aqua, 0.85) });
            this.ripples(p1.x, p1.y + 8, C.sky);
            for (let i = 0; i < 6; i++) this.add("refract", {
              left: p1.x - 70 + Math.random() * 140 + "px",
              top: p1.y - 80 + Math.random() * 70 + "px",
              "--fc": C.aqua,
              animationDelay: Math.random() * 0.2 + "s"
            });
            for (let i = 0; i < 14; i++) this.add("splash", {
              left: p1.x - 6 + "px",
              top: p1.y - 44 + "px",
              background: i % 2 ? C.aqua : C.sky,
              "--dx": Math.random() * 120 - 60 + "px",
              "--dy": -20 - Math.random() * 66 + "px"
            });
          });
          break;
        }
        case "flame": {
          const dx = (p1.x - p0.x) * 0.8;
          this.add("firecarpet", { left: Math.min(p0.x, p1.x) - 30 + "px", top: p1.y + 20 + "px", width: Math.abs(dx) + 80 + "px", "--fc": rgba(C.flame, 0.7) });
          this.add("flame-aura", { left: p0.x - 54 + "px", top: p0.y - 100 + "px" });
          this.ghosts(side, dir, 2, 30);
          this.sprites[side].animate([
            { translate: "0 0", transform: "scale(1)", offset: 0 },
            { translate: `${-16 * dir}px 0`, transform: "scale(.93,1.08)", offset: 0.18 },
            { translate: `${dx}px 0`, transform: "scale(1.12,.9)", offset: 0.62 },
            { translate: `${dx * 0.9}px 0`, transform: "scale(1.02,.98)", offset: 0.78 },
            { translate: "0 0", transform: "scale(1)", offset: 1 }
          ], { duration: 620, easing: "ease-out" });
          for (let i = 0; i < 10; i++) this.later(() => {
            const t = i / 10, s = 40 - i * 2.6;
            this.add("flametrail", {
              left: p0.x + dx * t - s / 2 + "px",
              top: p0.y - 52 - t * 8 + "px",
              width: s + "px",
              height: s + "px",
              background: i % 2 ? C.gold : C.flame,
              boxShadow: `0 0 16px 4px ${rgba(C.flame, 0.7)}`
            });
          }, i * 42);
          hitAt(600, () => {
            this.add("firepillar", { left: p1.x - 36 + "px", top: p1.y - 196 + "px" });
            for (let i = 0; i < 3; i++) this.add("mushroom", {
              left: p1.x - 60 - i * 22 + "px",
              top: p1.y - 118 - i * 26 + "px",
              width: 120 + i * 44 + "px",
              height: 78 + i * 30 + "px",
              borderColor: i % 2 ? C.gold : C.flame,
              "--fc": rgba(C.flame, 0.6),
              animationDelay: i * 90 + "ms"
            });
            this.ring(p1.x, p1.y - 40, C.flame, 124, 7);
            this.ring(p1.x, p1.y - 40, C.gold, 76, 4);
            this.spark(p1.x, p1.y - 40, "#ff7a30", 30, 110);
            this.add("flash", {});
            for (let i = 0; i < 14; i++) this.add("ember-rise", {
              left: p1.x - 70 + Math.random() * 140 + "px",
              top: p1.y - 20 + "px",
              background: C.ember,
              "--dx": Math.random() * 40 - 20 + "px",
              animationDelay: Math.random() * 0.5 + "s"
            });
          });
          break;
        }
        case "hammer": {
          this.add("pressure", { left: p1.x - 110 + "px", top: p1.y - 200 + "px" });
          const h = this.add("mallet", { left: p1.x - 26 + "px", top: p1.y - 128 + "px" });
          h.innerHTML = '<i class="fx-mallet-head"></i><i class="fx-mallet-handle"></i>';
          try {
            h.animate([
              { transform: "translateY(-86px) rotate(-55deg)", opacity: 0.9, offset: 0 },
              { transform: "translateY(0) rotate(0)", opacity: 1, offset: 0.72 },
              { transform: "translateY(7px) rotate(2deg)", opacity: 1, offset: 0.86 },
              { transform: "translateY(4px) rotate(1deg)", opacity: 0, offset: 1 }
            ], { duration: 520, easing: "ease-in", fill: "forwards" });
          } catch (e) {
          }
          hitAt(400, () => {
            this.add("starimpact", { left: p1.x - 72 + "px", top: p1.y - 68 + "px", "--fc": C.gold });
            const c = this.add("crack");
            c.innerHTML = `<svg width="100%" height="100%"><path class="fx-crack-line" d="M${p1.x} ${p1.y + 18} l-26 -12 l-18 8 M${p1.x} ${p1.y + 18} l30 -8 l20 10 M${p1.x} ${p1.y + 18} l-6 16" stroke="${C.woodDark}"/></svg>`;
            this.ring(p1.x, p1.y + 6, C.wood, 96, 5);
            for (let i = 0; i < 3; i++) this.add("quake", {
              left: p1.x - 60 - i * 30 + "px",
              top: p1.y + 6 - i * 5 + "px",
              width: 120 + i * 60 + "px",
              height: 30 + i * 12 + "px",
              borderColor: C.wood,
              animationDelay: i * 90 + "ms"
            });
            for (let i = 0; i < 18; i++) this.add("chip", {
              left: p1.x - 12 + Math.random() * 24 + "px",
              top: p1.y - 10 + "px",
              background: i % 2 ? C.wood : C.leaf,
              "--dx": Math.random() * 130 - 65 + "px",
              "--dy": -20 - Math.random() * 66 + "px"
            });
          });
          break;
        }
        case "surge": {
          const left = side === 0 ? p0.x - 30 : p1.x - 30;
          const width = Math.abs(p1.x - p0.x) + 140;
          this.add("tide", { "--fc": rgba(C.water, 0.35) });
          const w = this.add("surgewave", { left: left + "px", top: p1.y - 106 + "px", width: width + "px" });
          w.innerHTML = `<svg viewBox="0 0 600 140" preserveAspectRatio="none" width="100%" height="100%">
          <path class="fx-surge-p1" d="M0 88 Q60 26 120 72 T240 68 T360 76 T480 62 T600 78 L600 140 L0 140Z" fill="${C.water}" opacity=".55"/>
          <path class="fx-surge-p2" d="M0 104 Q70 52 140 90 T280 86 T420 94 T560 80 T600 94 L600 140 L0 140Z" fill="${C.sky}" opacity=".8"/>
          <path class="fx-surge-p3" d="M0 122 Q80 92 160 116 T320 112 T480 118 T600 110 L600 140 L0 140Z" fill="${C.aqua}" opacity=".7"/></svg>`;
          this.add("tidecrest", { left: left + "px", top: p1.y - 96 + "px", width: width + "px" });
          for (let i = 0; i < 24; i++) this.add("foam", {
            left: left + Math.random() * width + "px",
            top: p1.y - 96 + Math.random() * 80 + "px",
            width: 4 + Math.random() * 8 + "px",
            height: 4 + Math.random() * 8 + "px",
            animationDelay: Math.random() * 0.3 + "s"
          });
          hitAt(500, () => {
            this.add("whirl", { left: p1.x - 62 + "px", top: p1.y - 78 + "px", "--fc": rgba(C.aqua, 0.8), borderColor: C.aqua });
            this.add("waterpillar", { left: p1.x - 28 + "px", top: p1.y - 176 + "px" });
            this.ring(p1.x, p1.y - 40, C.water, 112, 5);
            this.ripples(p1.x, p1.y + 12, C.aqua);
            this.spark(p1.x, p1.y - 40, C.aqua, 26, 92);
            this.sprites[to].animate([
              { translate: "0 0", rotate: "0deg", offset: 0 },
              { translate: `${dir * 16}px 0`, rotate: `${dir * 4}deg`, offset: 0.4 },
              { translate: "0 0", rotate: "0deg", offset: 1 }
            ], { duration: 420 });
          });
          break;
        }
        case "claw": {
          this.freeze();
          this.ghosts(side, dir, 3, 18);
          this.sprites[side].animate([
            { translate: "0 0", offset: 0 },
            { translate: `${dir * 18}px 0`, offset: 0.3 },
            { translate: "0 0", offset: 1 }
          ], { duration: 260, easing: "ease-out" });
          for (let i = 0; i < 3; i++) this.later(() => {
            this.add("clawmark", {
              left: p1.x - 62 + i * 20 + "px",
              top: p1.y - 108 + i * 18 + "px",
              "--rot": -28 + i * 5 + "deg"
            });
            this.add("speedline", {
              left: p1.x - 130 + "px",
              top: p1.y - 100 + i * 22 + "px",
              width: "150px"
            });
          }, i * 68);
          this.add("cross", { left: p1.x - 88 + "px", top: p1.y - 128 + "px", "--fc": "#fff" });
          hitAt(300, () => {
            for (let i = 0; i < 10; i++) this.add("shard", {
              left: p1.x - 40 + Math.random() * 80 + "px",
              top: p1.y - 70 + Math.random() * 60 + "px",
              "--dx": Math.random() * 110 - 55 + "px",
              "--dy": -18 - Math.random() * 60 + "px",
              "--rot": Math.random() * 180 + "deg",
              animationDelay: Math.random() * 0.12 + "s"
            });
            this.spark(p1.x, p1.y - 40, "#eee0c8", 12, 60);
            this.add("flash", {});
          });
          break;
        }
        case "finalFlame": {
          this.add("inferno-field", { "--fc": rgba(C.flame, 0.55) });
          for (let i = 0; i < 16; i++) this.later(() => this.add("ember-rise", {
            left: p0.x - 140 + Math.random() * 280 + "px",
            top: p0.y + 10 + Math.random() * 46 + "px",
            background: i % 3 ? C.gold : C.flame,
            boxShadow: `0 0 12px 4px ${rgba(C.flame, 0.85)}`,
            "--dx": Math.random() * 60 - 30 + "px",
            width: "7px",
            height: "7px"
          }), i * 36);
          this.later(() => {
            for (let i = 0; i < 5; i++) this.add("flame-pillar", {
              left: p1.x - 74 + i * 30 + "px",
              top: p1.y - 226 + "px",
              "--fc": rgba(C.flame, 0.92),
              animationDelay: i * 55 + "ms"
            });
            this.add("sunwheel", { left: p1.x - 120 + "px", top: p1.y - 206 + "px", "--fc": C.gold });
            this.freeze();
          }, 400);
          hitAt(800, () => {
            this.add("flash", {});
            this.ring(p1.x, p1.y, C.flame, 190, 7);
            this.ring(p1.x, p1.y, C.gold, 250, 3);
            this.burst(p1.x, p1.y - 30, C.flame, 34, 150);
            this.dust(p1.x, p1.y + 28);
            for (let i = 0; i < 22; i++) this.add("dust", {
              left: p1.x - 60 + Math.random() * 120 + "px",
              top: p1.y - 70 + Math.random() * 90 + "px",
              background: i % 2 ? C.gold : C.fire,
              boxShadow: `0 0 10px 3px ${rgba(C.fire, 0.8)}`,
              "--dx": Math.random() * 150 - 75 + "px",
              "--dy": -40 - Math.random() * 80 + "px",
              width: "8px",
              height: "8px",
              animationDelay: Math.random() * 0.16 + "s"
            });
          });
          break;
        }
        case "finalBloom": {
          for (let i = 0; i < 7; i++) this.add("vine-grow", {
            left: p1.x - 96 + i * 30 + "px",
            top: p1.y - 30 + "px",
            "--fc": i % 2 ? C.leaf : C.grass,
            animationDelay: i * 62 + "ms"
          });
          this.later(() => {
            this.add("bloom-crown", { left: p1.x - 118 + "px", top: p1.y - 210 + "px", "--fc": C.leaf });
            this.add("light-pillar", { left: p1.x - 54 + "px", top: p1.y - 260 + "px", "--fc": rgba(C.leaf, 0.5) });
          }, 390);
          hitAt(780, () => {
            this.add("flash", { background: rgba(C.leaf, 0.5) });
            this.ring(p1.x, p1.y, C.grass, 200, 6);
            this.star(p1.x, p1.y - 40, C.leaf, 240);
            for (let i = 0; i < 30; i++) this.add("petal", {
              left: p1.x - 80 + Math.random() * 160 + "px",
              top: p1.y - 150 + Math.random() * 150 + "px",
              "--fc": i % 3 ? C.leaf : C.grass,
              "--dx": Math.random() * 200 - 100 + "px",
              "--dy": -30 - Math.random() * 110 + "px",
              "--rot": Math.random() * 360 + "deg",
              animationDelay: Math.random() * 0.2 + "s"
            });
            this.burst(p1.x, p1.y - 20, C.grass, 28, 130);
          });
          break;
        }
        case "finalTide": {
          this.add("tide-curtain", { "--fc": rgba(C.water, 0.38) });
          for (let i = 0; i < 3; i++) this.later(() => this.add("maelstrom", {
            left: p1.x - 130 + i * 26 + "px",
            top: p1.y - 150 + i * 18 + "px",
            "--fc": i % 2 ? C.aqua : C.water,
            animationDelay: i * 110 + "ms"
          }), 260 + i * 90);
          this.later(() => this.add("wave-crown", {
            left: p1.x - 140 + "px",
            top: p1.y - 120 + "px",
            "--fc": C.aqua
          }), 480);
          hitAt(800, () => {
            this.add("flash", { background: rgba(C.aqua, 0.48) });
            this.ring(p1.x, p1.y, C.water, 210, 7);
            this.ring(p1.x, p1.y, C.aqua, 270, 3);
            this.ripples(p1.x, p1.y + 24, C.aqua);
            for (let i = 0; i < 30; i++) this.add("splash", {
              left: p1.x - 70 + Math.random() * 140 + "px",
              top: p1.y - 80 + Math.random() * 90 + "px",
              background: i % 2 ? C.aqua : C.sky,
              boxShadow: `0 0 9px 3px ${rgba(C.water, 0.7)}`,
              "--dx": Math.random() * 170 - 85 + "px",
              "--dy": -30 - Math.random() * 90 + "px",
              width: "8px",
              height: "8px",
              animationDelay: Math.random() * 0.18 + "s"
            });
            this.burst(p1.x, p1.y - 20, C.water, 30, 140);
          });
          break;
        }
        case "meteor": {
          this.add("star-trail", { "--fc": rgba(C.claw, 0.7) });
          for (let i = 0; i < 12; i++) this.add("star-dust", {
            left: Math.random() * 100 + "%",
            top: Math.random() * 62 + "%",
            animationDelay: Math.random() * 0.5 + "s",
            "--fc": C.claw
          });
          this.later(() => {
            this.add("meteor-core", { left: p1.x - 46 + "px", top: p1.y - 420 + "px", "--fc": C.gold });
            this.add("meteor-tail", { left: p1.x - 46 + "px", top: p1.y - 420 + "px", "--fc": rgba(C.gold, 0.8) });
          }, 300);
          hitAt(760, () => {
            this.freeze();
            this.add("flash", {});
            this.add("crater", { left: p1.x - 130 + "px", top: p1.y - 10 + "px", "--fc": rgba(C.normal, 0.8) });
            this.ring(p1.x, p1.y, C.gold, 220, 6);
            this.rayburst(p1.x, p1.y, C.gold, 18);
            for (let i = 0; i < 26; i++) this.add("shard", {
              left: p1.x - 50 + Math.random() * 100 + "px",
              top: p1.y - 60 + Math.random() * 70 + "px",
              "--dx": Math.random() * 200 - 100 + "px",
              "--dy": -30 - Math.random() * 110 + "px",
              "--rot": Math.random() * 180 + "deg",
              animationDelay: Math.random() * 0.16 + "s"
            });
            this.shock(p1.x, p1.y, C.gold, 260);
          });
          break;
        }
        default: {
          const dx = (p1.x - p0.x) * 0.6;
          this.sprites[side].animate([
            { translate: "0 0", offset: 0 },
            { translate: `${dx}px 0`, offset: 0.55 },
            { translate: "0 0", offset: 1 }
          ], { duration: 520 });
          hitAt(360, () => {
            this.ring(p1.x, p1.y, C.normal, 70, 3);
            this.spark(p1.x, p1.y, C.normal, 10, 50);
          });
        }
      }
    }
    hit(side) {
      const el2 = this.sprites[side];
      el2.classList.remove("fx-hit");
      void el2.offsetWidth;
      el2.classList.add("fx-hit");
      this.later(() => el2.classList.remove("fx-hit"), 500);
    }
    /** 战斗反馈：伤害飘字、克制提示、暴击、升级、胜利 */
    damage(value, side, crit = false, mul = 1) {
      const p = this.center(side);
      const d = this.add("float", { left: p.x - 24 + "px", top: p.y - 92 + "px" });
      d.textContent = "-" + value;
      if (crit) {
        this.ring(p.x, p.y - 40, C.crit, 100, 6);
        this.star(p.x, p.y - 40, C.crit, 130);
        this.spark(p.x, p.y - 40, C.crit, 18, 76);
        this.shake();
        this.tag("暴击！", p.x - 50, p.y - 160, C.crit);
      }
      if (mul > 1) {
        this.tag("效果拔群！", p.x - 80, p.y - 170, "#e8a13a");
        this.spark(p.x, p.y - 40, C.gold, 24, 94);
        this.ring(p.x, p.y - 40, C.gold, 90, 3);
        this.rayburst(p.x, p.y - 40, C.gold, 8);
      }
    }
    text(text, side, kind) {
      const p = this.center(side);
      this.tag(text, p.x - 80, p.y - 175, kind === "crit" ? C.crit : kind === "super" ? "#e8a13a" : C.gold);
    }
    faint(side) {
      const el2 = this.sprites[side];
      el2.classList.add("fx-faint");
      this.later(() => el2.classList.remove("fx-faint"), 1400);
    }
    victory(side) {
      const cs = ["#f08a3c", "#5fa96a", "#4a9fd8", "#e0564f", "#f0c060"];
      for (let i = 0; i < 60; i++) this.add("confetti", {
        left: Math.random() * this.stage.clientWidth + "px",
        top: "-20px",
        background: cs[i % 5],
        animationDelay: Math.random() * 0.7 + "s",
        borderRadius: i % 3 ? "2px" : "50%"
      });
      this.star(this.stage.clientWidth / 2, 120, C.gold, 260);
      this.tag("VICTORY", this.stage.clientWidth / 2 - 80, 40, "#f08a3c");
      const el2 = this.sprites[side];
      el2.classList.remove("fx-jump");
      void el2.offsetWidth;
      el2.classList.add("fx-jump");
      this.later(() => el2.classList.remove("fx-jump"), 800);
    }
    levelUp(side) {
      const p = this.center(side);
      for (let i = 0; i < 3; i++) this.add("rays", { left: p.x - 110 + "px", top: p.y - 120 + "px", width: "220px", height: "220px", animationDelay: i * 0.18 + "s" });
      this.star(p.x, p.y - 60, C.gold, 180);
      this.tag("LEVEL UP!", p.x - 60, p.y - 190, "#f08a3c");
      this.spark(p.x, p.y - 60, C.gold, 22, 94);
    }
    clear() {
      this.timers.forEach((t) => window.clearTimeout(t));
      this.timers = [];
      this.layer.innerHTML = "";
      this.stage.classList.remove("fx-shake-stage", "fx-freeze");
      this.sprites.forEach((s) => s.classList.remove("fx-lunge", "fx-hit", "fx-faint", "fx-jump"));
    }
  };

  // effects.ts
  var tones = { normal: "#ffcd72", fire: "#ff6230", grass: "#a4fc59", water: "#5bbfff", bolt: "#ffd64b", ice: "#9fefff", wind: "#63ffca" };
  var TAU = Math.PI * 2;
  var clamp2 = (x) => Math.max(0, Math.min(1, x));
  var Theater = class {
    constructor(stage) {
      this.stage = stage;
      __publicField(this, "classic");
      __publicField(this, "canvas");
      // 光纹叠到舞台而非透明像素，对黑底图集保留透光效果。
      __publicField(this, "spirits");
      __publicField(this, "frame", 0);
      __publicField(this, "done");
      __publicField(this, "sprites");
      this.sprites = [stage.querySelector(".actor0"), stage.querySelector(".actor1")];
      this.canvas = stage.querySelector("canvas");
      this.spirits = stage.querySelector(".spiritLayer");
      this.spirits.style.mixBlendMode = "screen";
      this.classic = new FxPlayer(stage, stage.querySelector(".classic"), ...this.sprites);
    }
    /** 中止预览时一起清除延迟效果，避免快速切招时叠放。 */
    clear() {
      cancelAnimationFrame(this.frame);
      this.classic.clear();
      this.canvas.width = this.canvas.width;
      this.spirits.width = this.spirits.width;
      for (const e of this.sprites) {
        e.getAnimations().forEach((a) => a.cancel());
        e.style.translate = "";
      }
      this.done?.();
      this.done = void 0;
    }
    /** 旧招沿用原始效果；新招分为聚气、发射、命中和余光四段。 */
    play(s, side, missed = false) {
      this.clear();
      const old = s.element === "normal" && SKILLS.find((k) => k.id === s.id);
      if (old && !missed) this.classic.play(old.fx, side, () => {
      }, s.name);
      const w = this.stage.clientWidth, h = this.stage.clientHeight;
      const ctx = this.canvas.getContext("2d");
      const density = Math.min(2, devicePixelRatio);
      this.canvas.width = w * density;
      this.canvas.height = h * density;
      const spirits = this.spirits.getContext("2d");
      this.spirits.width = this.canvas.width;
      this.spirits.height = this.canvas.height;
      ctx.scale(density, density);
      if (side === 1) {
        ctx.translate(w, 0);
        ctx.scale(-1, 1);
      }
      const self = s.target === "self", from = w * 0.223, to = self ? from : w * 0.777;
      const y = h * 0.58, r = Math.min(w * 0.155, h * 0.295);
      const tint = tones[s.element], duration = thunderTime[s.id] ?? (s.element === "normal" ? s.unlock >= 40 ? 1420 : 1060 : castTime[s.unlock]);
      const seed = Array.from(s.id).reduce((n, c) => n + c.charCodeAt(0), 0);
      const start = performance.now();
      const line = (points, color2, size, alpha = 1) => {
        ctx.beginPath();
        points.forEach(([x, y2], i) => i ? ctx.lineTo(x, y2) : ctx.moveTo(x, y2));
        ctx.strokeStyle = color2;
        ctx.lineWidth = size;
        ctx.globalAlpha = clamp2(alpha);
        ctx.stroke();
      };
      const ring = (x, y2, radius, squash, tilt, c, a, lw = 2, arc = TAU) => {
        ctx.beginPath();
        ctx.ellipse(x, y2, Math.max(0.01, radius), Math.max(0.01, radius * squash), tilt, 0, arc);
        ctx.globalAlpha = clamp2(a);
        ctx.lineWidth = lw;
        ctx.strokeStyle = c;
        ctx.stroke();
      };
      const shard = (x, y2, angle, size, c, alpha) => {
        ctx.save();
        ctx.translate(x, y2);
        ctx.rotate(angle);
        ctx.scale(size, size);
        ctx.globalAlpha = clamp2(alpha);
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.moveTo(1, 0);
        ctx.lineTo(-0.45, 0.24);
        ctx.lineTo(-1, 0);
        ctx.lineTo(-0.45, -0.24);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.moveTo(1, 0);
        ctx.lineTo(-0.45, 0.16);
        ctx.lineTo(-0.9, 0);
        ctx.fill();
        ctx.restore();
      };
      return new Promise((resolve) => {
        this.done = resolve;
        const animate = (now) => {
          const t = clamp2((now - start) / duration);
          ctx.clearRect(0, 0, w, h);
          spirits.clearRect(0, 0, this.spirits.width, this.spirits.height);
          if (t >= 1) {
            this.done = void 0;
            resolve();
            return;
          }
          if (s.element === "bolt") {
            thunder(ctx, s.id, t, w, h, missed);
            this.frame = requestAnimationFrame(animate);
            return;
          }
          if (s.element !== "normal") {
            beastFx(ctx, s, t, w, h, spirits, missed);
            this.frame = requestAnimationFrame(animate);
            return;
          }
          const cast = clamp2(t / 0.28), flight = clamp2((t - 0.22) / 0.36), hit = clamp2((t - 0.56) / 0.44);
          const x = from + (to - from) * flight, dy = missed ? -r * flight * 1.6 : 0;
          const glow = Math.sin(Math.PI * t), burst = Math.sin(Math.PI * hit);
          ctx.globalCompositeOperation = "lighter";
          ctx.shadowColor = tint;
          ctx.shadowBlur = 10;
          ring(from, y + r * 0.92, r * cast, 0.21, 0, tint, glow, 2);
          for (let i = 0; i < 12; i++) {
            const a = i * TAU / 12 + t * 3;
            shard(from + Math.cos(a) * r * (1 - cast), y + Math.sin(a) * r * (1 - cast), a, 5, tint, 1 - cast);
          }
          if (!old || missed) {
            if (t > 0.18 && !self) {
              const wave = Math.sin(Math.PI * flight);
              const px = x, py = y + dy - wave * r * 0.36;
              const n = s.id === "double" ? 2 : s.id === "unity" ? 9 : 1;
              for (let i = 0; i < n; i++) {
                const a = i * TAU / n + t * 5;
                shard(px + Math.cos(a) * r * 0.24, py + Math.sin(a) * r * 0.24, Math.sin(a) * 0.5, r * 0.57, tint, glow);
              }
              if (s.id === "last" || s.id === "unity") {
                for (let j = 0; j < 2; j++) ring(px, py, r * 0.61, 0.99, flight * 7 + j * Math.PI, s.id === "last" ? "#ff4824" : j ? "#fff9ae" : "#77adff", glow, 8, 2.9);
              }
              if (s.id === "awe") for (const sign of [-1, 1]) shard(to + sign * r * 0.35, y - r * 0.4, -sign * 0.42, r * 0.22, "#ff8b32", glow);
              if (s.id === "ram" || s.id === "struggle") this.sprites[side].style.translate = (side ? -1 : 1) * wave * r * 0.6 + "px 0";
            }
            if (self) {
              const aid = ["heal", "purge"].includes(s.id);
              const guard = ["guard", "bubble", "volt", "breeze", "fort"].includes(s.id);
              const c = aid ? "#61ffad" : s.id === "rage" ? "#ff7040" : tint;
              const n = aid ? 10 : guard ? 5 : 7;
              if (s.id === "purge") for (let j = 0; j < 9; j++) {
                ring(from + r * 0.42 * Math.cos(j * TAU / 9), y + r * 0.42 * Math.sin(j * TAU / 9), r * 0.43, 0.32, j * TAU / 9, "#caffff", glow, 2);
              }
              if (s.id === "guard") {
                const edge = [[0, -1], [0.76, -0.64], [0.62, 0.38], [0, 0.94], [-0.62, 0.38], [-0.76, -0.64], [0, -1]];
                line(edge.map(([u, v]) => [from + u * r, y + v * r]), "#fff2b8", 4, glow);
              }
              if (s.id === "fort") for (let j = -2; j <= 2; j++) {
                line([[from + j * r * 0.36, y + r * 0.78], [from + j * r * 0.36, y - r * cast * 0.71]], "#b1d6ff", 11, glow * 0.67);
              }
              if (s.id === "counter") line([[from, y + r * 0.47], [from + r * 0.75, y], [from, y - r * 0.47]], "#ffd546", 7, glow);
              for (let i = 0; i < n; i++) {
                const a = TAU * i / n + t * 2;
                const px = from + Math.cos(a) * r * 0.9, py = y + r * (1 - 2 * ((i / n + t) % 1));
                if (aid) {
                  line([[px, py - 7], [px, py + 7]], c, 3, glow);
                  line([[px - 7, py], [px + 7, py]], c, 3, glow);
                } else if (guard) {
                  ring(from, y, r * (0.85 + 0.12 * cast), 0.34 + i * 0.16, a, c, glow * 0.86, 2);
                } else ring(from, y, r * (1 - hit), 0.48, a, c, glow, 4, 1.6);
              }
            }
          }
          if (!missed && hit > 0) {
            ring(to, y, r * (0.1 + hit * 1.33), 1, 0, tint, 1 - hit, 3);
            for (let i = 0; i < 12 + s.unlock / 2; i++) {
              const a = i * 2.4 + seed, radius = r * Math.sqrt(hit) * (0.65 + 0.65 * Math.abs(Math.cos(i + seed)));
              shard(to + Math.cos(a) * radius, y + Math.sin(a) * radius, a, 3 + 12 * burst, tint, 1 - hit);
            }
          }
          this.frame = requestAnimationFrame(animate);
        };
        this.frame = requestAnimationFrame(animate);
      });
    }
  };

  // app.ts
  var el = (id2) => document.getElementById(id2);
  var main = el("main");
  var overlay = el("overlay");
  var id = 9;
  var level = 50;
  var branch = "flame";
  var selected = "boltLv45";
  var filter = "all";
  var page = "learn";
  var slot = 0;
  var opponent = 10;
  var book = {};
  var match;
  var fx;
  var locked = false;
  var notice = 0;
  var slots = () => equipped(id, level, book);
  var player = () => example(id, level, branch, slots());
  var stageNames = { lv1: "幼年", lv5: "成长", lv10f: "烈焰型", lv10d: "铁壁型", lv15: "强化", lv20: "完全体", lv30: "觉醒", lv40: "极相", lv50: "终焉" };
  function toast(t) {
    clearTimeout(notice);
    el("notice").textContent = t;
    notice = window.setTimeout(() => el("notice").textContent = "", 2400);
  }
  function icon(s) {
    if (!s.icon) return '<span class="symbol">搏</span>';
    if (!s.icon.includes(":")) return `<img class="symbol" src="${s.icon}" alt="">`;
    const [key, num] = s.icon.split(":"), n = +num, isNew = key === "new";
    const src = isNew ? "new-skills.png" : "../shanhai-02/review/skills.png";
    const width = isNew ? 1536 : 1774, height = isNew ? 1024 : 887, cell = isNew ? 242 : 274;
    const x = isNew ? 7 + n % 6 * 256 : 13 + n % 6 * 295, y = isNew ? 7 + Math.floor(n / 6) * 256 : [13, 306, 601][Math.floor(n / 6)];
    return `<span class="symbol" style="background-image:url('${src}');background-size:${width * 100 / cell}% ${height * 100 / cell}%;background-position:${x * 100 / (width - cell)}% ${y * 100 / (height - cell)}%"></span>`;
  }
  var badge = (k) => `<span class="kind" style="--tone:${color[k]}">${label[k]}${k === "normal" ? "" : "系"}</span>`;
  var power = (s) => s.id === "double" ? "25×2" : s.power || "—";
  var chooser = (active) => pets.map((p) => `<option value="${p.id}" ${active === p.id ? "selected" : ""}>${p.name} · ${label[p.kind]}</option>`).join("");
  function controls() {
    return `<div class="controls"><label>宠物 <select id="pet">${chooser(id)}</select></label>
    <label>等级 <input id="level" min="1" max="50" type="range" value="${level}"><output>Lv.${level}</output></label>
    <label>进化 <select id="branch" ${level < 10 ? "disabled" : ""}><option value="flame">烈焰型</option><option value="armor" ${branch === "armor" ? "selected" : ""}>铁壁型</option></select></label>
    <small>仅供试配 · 不读写游戏存档</small></div>`;
  }
  function loadout() {
    const ids = slots();
    return `<div class="heading"><h2>出战技能 <em>${ids.length} / 4</em></h2><button class="outline" id="auto">✧ 一键推荐</button></div>
    <div class="slots">${[0, 1, 2, 3].map((i) => {
      const s = byId.get(ids[i]);
      return `<button class="slot ${i === slot ? "active" : ""}" data-slot="${i}"><small>0${i + 1}</small>
      ${s ? icon(s) + `<b>${s.name}</b>` : '<span class="plus">＋</span><b>空位</b>'}</button>`;
    }).join("")}</div><p class="hint">选择出战位，再从下方技能库选招。当前编辑第 ${slot + 1} 位。</p>`;
  }
  function detail(s) {
    const idx = slots().indexOf(s.id), can = legal(id, level, [s.id]);
    const text = idx >= 0 ? "卸下技能" : s.element !== "normal" && s.element !== pets[id].kind ? "仅" + label[s.element] + "系可学" : !can ? "Lv." + s.unlock + " 解锁" : slots()[slot] ? "替换第 " + (slot + 1) + " 位" : "装备技能";
    return `<section class="detail"><div class="item">${icon(s)}<div><h2>${s.name}</h2>${badge(s.element)} <small>Lv.${s.unlock} · ${s.target === "self" ? "自身" : "对手"} · 先制 +${s.priority}</small></div></div>
  <div class="metrics"><span>威力<b>${power(s)}</b></span><span>命中<b>${s.target === "self" ? "—" : s.accuracy + "%"}</b></span><span>PP<b>${s.pp}</b></span></div>
  <p>${s.desc}</p><div class="rowbtn"><button class="outline" id="play">▷ 特效预览</button><button class="primary" id="equip" ${!can || idx >= 0 && slots().length === 1 ? "disabled" : ""}>${text}</button></div>
  <small class="code">特效 ID　${s.fx}</small></section>`;
  }
  function library() {
    const kind = pets[id].kind, ids = slots();
    const list = moves.filter((s) => filter === "atlas" || (s.element === "normal" || s.element === kind) && (filter === "all" || filter === "locked" && s.unlock > level || filter === s.element));
    return `<div class="heading"><h2>技能库 <em>已学 ${available(id, level).length} / 24</em></h2><span class="hint">选中查看详情</span></div>
    <div class="filters">${[["all", "可学全部"], ["normal", "通用"], [kind, label[kind] + "系"], ["locked", "未解锁"], ["atlas", "全图鉴 · 64"]].map(([k, n]) => `<button data-filter="${k}" class="${k === filter ? "active" : ""}">${n}</button>`).join("")}</div>
    <div class="library">${list.map((s) => `<button class="tile ${s.id === selected ? "active" : ""} ${legal(id, level, [s.id]) ? "" : "locked"}" data-id="${s.id}">
      ${icon(s)}<span><b>${s.name}</b><small>${badge(s.element)} Lv.${s.unlock}</small></span>${ids.includes(s.id) ? "<i>✓</i>" : ""}</button>`).join("") || "<p>该等级已学会全部可用技能。</p>"}</div>`;
  }
  function learn() {
    const p = player(), s = byId.get(selected);
    return controls() + `<div class="columns"><aside class="panel"><div class="portrait"><div class="title"><h1>${p.name}</h1>${badge(p.kind)} <span>Lv.${level} · ${stageNames[p.form]}</span></div>
  <img class="pet" src="${p.image}" alt="${p.name}"><div class="numbers">${["生命", "攻击", "防御", "速度"].map((n, i) => `<span>${n}<b>${[p.hp, p.atk, p.def, p.spd][i]}</b></span>`).join("")}</div></div>
  ${detail(s)}</aside><article class="panel">${loadout()}${library()}</article></div>`;
  }
  function arena(a, b) {
    return `<div id="stage"><div class="actors"><div><img class="actor0" src="${a.image}" alt="${a.name}"></div><div><img class="actor1" src="${b.image}" alt="${b.name}"></div></div>
    <div class="classic"></div><canvas></canvas><canvas class="spiritLayer"></canvas><div id="caption"></div></div>`;
  }
  var beasts = pets.filter((p) => p.id >= 6);
  var demoPet;
  var ultimate = (k) => moves.find((s) => s.element === k && s.unlock === 45).id;
  async function preview(key = selected, preferred = id) {
    fx?.clear();
    const s = byId.get(key);
    const strip = s.element !== "normal" ? `<div class="thunder-strip" aria-label="本系招式切换">${moves.filter((k) => k.element === s.element).map((k) => `<button data-fxkey="${k.id}" ${s.element === "bolt" ? `data-thunder="${k.id}"` : ""} aria-pressed="${key === k.id}" title="Lv.${k.unlock} ${k.name}">${icon(k)}<span>${k.name}</span></button>`).join("")}</div>` : "";
    const caster = s.element === "normal" || s.element === pets[preferred]?.kind ? preferred : beasts.find((p) => p.kind === s.element).id;
    demoPet = caster;
    const lv = Math.max(level, s.unlock), a = example(caster, lv, branch), b = example(opponent === caster ? caster === 6 ? 9 : 6 : opponent, lv, branch);
    el("popup").innerHTML = `<div class="heading"><div class="item">${icon(s)}<div><h2>${s.name}</h2><small>${a.name} Lv.${lv} · ${s.target === "self" ? "对自身施放" : "对 " + b.name + " 施放"}</small></div></div>
    ${strip ? `<select id="performer" aria-label="查看其他异兽">${caster < 6 ? `<option value="" disabled selected>${a.name} · ${label[a.kind]}系</option>` : ""}${beasts.map((p) => `<option value="${ultimate(p.kind)}" ${p.id === caster ? "selected" : ""}>${p.name} · ${label[p.kind]}系</option>`).join("")}</select>` : ""}
    <button id="close" class="outline">关闭 ×</button></div>${arena(a, b)}${strip}<div class="heading"><p>${s.desc}</p><button id="replay" data-replay="${s.id}" class="primary">重新播放</button></div>`;
    if (!overlay.open) overlay.showModal();
    const scene = fx = new Theater(el("stage"));
    await Promise.all([...overlay.querySelectorAll("img")].map((img) => img.decode().catch(() => {
    })));
    if (overlay.open && fx === scene) void scene.play(s, 0);
  }
  function status(f) {
    return Object.entries(f.effects).map(([k, v]) => names[k] + (k === "shield" ? " " + f.barrier : k === "focus" ? "" : " " + v)).join(" · ") || "状态正常";
  }
  function test() {
    return controls() + `<section class="panel demo"><div class="heading"><label>陪练 <select id="enemy">${chooser(opponent)}</select></label>
    <small>同等级 · 对手使用推荐配招</small><button id="begin" class="primary">开始试打</button></div>
    <div id="meters"></div>${arena(player(), example(opponent, level, branch))}<div id="commands"></div><div id="history" aria-live="polite">选择陪练后开始。对战期间锁定等级、形象和配招。</div></section>`;
  }
  function meters(hp) {
    if (!match) return;
    el("meters").innerHTML = match.sides.map((f, i) => {
      const n = hp?.[i] ?? f.hp;
      return `<div><b>${f.pet.name} ${badge(f.pet.kind)}</b><span>${n} / ${f.pet.hp}</span>
      <meter value="${n}" max="${f.pet.hp}"></meter><small>${status(f)}</small></div>`;
    }).join("");
  }
  function commands() {
    if (!match) return;
    const f = match.sides[0];
    const over = match.winner !== null;
    el("commands").innerHTML = over ? "" : (options(f)[0] === -1 ? [struggle] : f.pet.skills).map((s, i) => `<button class="tile" data-cmd="${s === struggle ? -1 : i}" ${s !== struggle && !f.pp[i] ? "disabled" : ""}>${icon(s)}<span><b>${s.name}</b><small>威力 ${power(s)} · ${s === struggle ? "无限" : "PP " + f.pp[i] + "/" + s.pp}</small></span></button>`).join("");
    el("caption").textContent = over ? match.sides[match.winner].pet.name + " 获胜" : "第 " + match.turn + " 回合 · 选择招式";
    el("begin").textContent = over ? "重新试打" : "退出试打";
    if (over) lock(false);
  }
  function lock(value) {
    locked = value;
    document.querySelectorAll("nav button, .controls select,.controls input,#enemy").forEach((n) => n.disabled = value || n.id === "branch" && level < 10);
  }
  async function fight(i) {
    if (!match || !fx || match.winner !== null) return;
    const enemy = options(match.sides[1]);
    const turn = match.turn;
    const steps = round(match, [i, enemy[Math.floor(Math.random() * enemy.length)]]);
    el("commands").innerHTML = "";
    el("begin").disabled = true;
    for (const step2 of steps) {
      el("caption").textContent = step2.log;
      if (step2.skill) await fx.play(step2.skill, step2.side, step2.missed);
      meters(step2.hp);
      const log = document.createElement("div");
      log.textContent = "第 " + turn + " 回合　" + step2.log;
      el("history").prepend(log);
    }
    el("begin").disabled = false;
    commands();
  }
  function rules() {
    return controls() + `<section class="panel rules"><h2>属性相克 <em>行是攻击方，列是防守方</em></h2>
  <table><thead><tr><th>攻击 ↓</th>${types.map((k) => "<th>" + badge(k) + "</th>").join("")}</tr></thead>
  <tbody>${types.map((k) => `<tr><th>${badge(k)}</th>${types.map((t) => `<td class="${strong[k].includes(t) ? "up" : strong[t].includes(k) ? "down" : ""}">×${multiplier(k, t)}</td>`).join("")}</tr>`).join("")}</tbody></table>
  <p>通用技能不受克制。每只宠物可学 16 个通用技能和 8 个本系技能。出战可选 1–4 个不同技能，允许全部使用通用技能。PP 全空时开放「挣扎」。</p>
  <h2>试算参数 <em>待审核</em></h2><p>沿用游戏伤害公式、通用暴击率 15% 和属性暴击率 5%。雷、冰、风分别沿用图鉴的火、水、草成长曲线。护盾吸收 20% 最大生命，舍身反伤 25%，破甲冲忽略 20% 防御，挣扎威力 35。控制与持续效果的数值见各技能详情。</p>
  <p>同名状态刷新时长，不叠加。防御姿态和反击优先级 +2，先制爪 +1。冰冻只跳过一次行动，解冻后免疫 2 回合。模拟对战不结算经验与物品。</p>
  <h2>${pets[id].name} · 逐级成长 <em>零倾向 · ${branch === "flame" ? "烈焰型" : "铁壁型"}</em></h2>
  <div class="scroll"><table><thead><tr>${["等级", "阶段", "升级经验", "生命", "攻击", "防御", "速度", "新学会", "默认推荐"].map((t) => "<th>" + t + "</th>").join("")}</tr></thead>
  <tbody>${Array.from({ length: 50 }, (_, n) => {
      const p = example(id, n + 1, branch);
      return `<tr class="${p.level === level ? "current" : ""}">${[
        p.level,
        stageNames[p.form],
        n === 49 ? "满级" : expToNext(p.level),
        p.hp,
        p.atk,
        p.def,
        p.spd,
        available(id, p.level).filter((s) => s.unlock === p.level).map((s) => s.name).join("、") || "—",
        p.skills.map((s) => s.name).join("、")
      ].map((t) => "<td>" + t + "</td>").join("")}</tr>`;
    }).join("")}</tbody></table></div></section>`;
  }
  function render(reset = false) {
    const top = reset ? 0 : document.querySelector(".library")?.scrollTop || 0;
    document.querySelectorAll("[data-page]").forEach((b) => b.classList.toggle("active", b.dataset.page === page));
    main.innerHTML = page === "learn" ? learn() : page === "test" ? test() : rules();
    const list = document.querySelector(".library");
    if (list) list.scrollTop = top;
  }
  function choosePet() {
    filter = "all";
    slot = 0;
    selected = slots()[0];
    if (id === opponent) opponent = id === 10 ? 9 : 10;
  }
  document.addEventListener("input", (e) => {
    const t = e.target;
    if (t.id === "level") t.nextElementSibling.textContent = "Lv." + t.value;
  });
  document.addEventListener("change", (e) => {
    if (locked) return;
    const t = e.target;
    switch (t.id) {
      case "pet":
        id = +t.value;
        choosePet();
        break;
      case "level":
        level = +t.value;
        choosePet();
        break;
      case "branch":
        branch = t.value;
        break;
      case "enemy":
        opponent = +t.value;
        break;
      case "performer":
        return void preview(t.value, beasts.find((p) => ultimate(p.kind) === t.value).id);
      default:
        return;
    }
    render(true);
  });
  overlay.onclose = () => {
    fx?.clear();
    fx = void 0;
    el("popup").innerHTML = "";
  };
  document.addEventListener("click", (e) => {
    const t = e.target.closest("button");
    if (!t || t.disabled) return;
    const d = t.dataset;
    if (t.id === "close") return overlay.close();
    if (d.fxkey) return void preview(d.fxkey, demoPet);
    if (d.replay) return void fx?.play(byId.get(d.replay), 0);
    if (t.id === "play") return void preview();
    if (d.cmd !== void 0) return void fight(+d.cmd);
    if (t.id === "begin") {
      if (locked) {
        lock(false);
        fx?.clear();
        match = void 0;
        render();
        return;
      }
      match = duel(player(), example(opponent, level, branch), Date.now());
      fx?.clear();
      fx = new Theater(el("stage"));
      el("history").innerHTML = "";
      lock(true);
      meters();
      commands();
      return;
    }
    if (locked) return;
    if (d.page) {
      page = d.page;
      match = void 0;
      fx?.clear();
      render(true);
      return;
    }
    if (d.filter) {
      filter = d.filter;
      const first = moves.find((s) => s.element === filter || filter === "locked" && s.unlock > level && ["normal", pets[id].kind].includes(s.element));
      if (first) selected = first.id;
      render(true);
      return;
    }
    const ids = slots();
    if (d.slot !== void 0) {
      slot = Math.min(+d.slot, ids.length);
      selected = ids[slot] || selected;
    }
    if (d.id) selected = d.id;
    if (t.id === "auto") {
      delete book[id];
      choosePet();
      toast("已按当前等级推荐技能");
    }
    if (t.id === "equip") {
      const at = ids.indexOf(selected);
      if (at >= 0) ids.splice(at, 1);
      else ids[Math.min(slot, ids.length)] = selected;
      if (!legal(id, level, ids)) return toast("请选择本系或通用技能，至少保留一招");
      book[id] = ids;
      slot = Math.min(at >= 0 ? at : slot + 1, ids.length, 3);
      toast(at >= 0 ? "已卸下技能" : "已更新 " + pets[id].name + " 的配招");
    }
    render();
  });
  render();
  var direct = beasts.find((p) => location.hash === "#" + p.kind || p.kind === "bolt" && location.hash === "#thunder");
  if (direct) void preview(ultimate(direct.kind));
})();

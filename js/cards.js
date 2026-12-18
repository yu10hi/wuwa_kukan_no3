// --- CHARACTER CARDS (LV.0 INITIAL & LV.1/LV.2 VARIANTS) ---
const INITIAL_CHAR_LV0 = {
  rover: {
    id: 'CHAR_ROVER_M_0_A',
    code: 'CHAR-001-L0A',
    name: '漂泊者（男）',
    level: 0,
    effectVariant: 'A',
    leaderSkill: '対抗：自分が緑色のカードで対抗した場合、自分のデッキの上から2枚までを公開し、手札に加える。',
    skill: '【リーダー時】緑色のカードで対抗した際、山札の上から最大2枚公開して手札に加える。'
  },
  jinhsi: {
    id: 'CHAR_JINHSI_0_A',
    code: 'CHAR-002-L0A',
    name: '今汐',
    level: 0,
    effectVariant: 'A',
    leaderSkill: '対抗：自分が赤色のカードで対抗した場合、相手に1ダメージ与える。',
    skill: '【リーダー時】赤色のカードで対抗した際、相手に1ダメージを与える。'
  },
  sanhua: {
    id: 'CHAR_SANHUA_0_A',
    code: 'CHAR-003-L0A',
    name: '散華',
    level: 0,
    effectVariant: 'A',
    leaderSkill: '対抗：自分が青色のカードで対抗した場合、自分のデッキの上から1枚を協奏エリアに置いてもよい。',
    skill: '【リーダー時】青色のカードで対抗した際、山札の上から1枚を協奏エリアに置いてよい。'
  }
};

const LEADER_CARD_VARIANTS = {
  '今汐': {
    0: [
      {
        variant: 'A',
        codeSuffix: 'L0A',
        leaderSkill: '対抗：自分が赤色のカードで対抗した場合、相手に1ダメージ与える。'
      }
    ],
    1: [
      {
        variant: 'A',
        codeSuffix: 'L1A',
        leaderSkill: '判定：自分が赤色のカードで勝利した場合、相手に2ダメージ与える。'
      },
      {
        variant: 'B',
        codeSuffix: 'L1B',
        leaderSkill: '判定：自分が赤色のカードで青色のカードに敗北した場合、自分のデッキの上から1枚を公開し、手札に加えてもよい。'
      }
    ],
    2: [
      {
        variant: 'A',
        codeSuffix: 'L2A',
        leaderSkill: '自分の赤色は「連撃：このカードのダメージ＋１」を得る'
      },
      {
        variant: 'B',
        codeSuffix: 'L2B',
        leaderSkill: '判定：自分が自分のターン中に勝利した場合、自分のデッキの上から5枚を公開しても良い。その中からすべての『今汐』のカードを手札に加え、残りをトラッシュに置く。'
      }
    ]
  },
  '散華': {
    0: [
      {
        variant: 'A',
        codeSuffix: 'L0A',
        leaderSkill: '対抗：自分が青色のカードで対抗した場合、自分のデッキの上から1枚を協奏エリアに置いてもよい。'
      }
    ],
    1: [
      {
        variant: 'A',
        codeSuffix: 'L1A',
        leaderSkill: '登場/レベルアップ：トラッシュからカードを1枚協奏エリアに置いてもよい。'
      },
      {
        variant: 'B',
        codeSuffix: 'L1B',
        leaderSkill: '判定：自分が青色のカードで緑色のカードに敗北した場合、自分のデッキの上から1枚を公開し、手札に加えてもよい。'
      }
    ],
    2: [
      {
        variant: 'A',
        codeSuffix: 'L2A',
        leaderSkill: '判定：自分が青色のカードで勝利した場合、自分のリーダーを切り替えてもよい。「追撃：３」'
      },
      {
        variant: 'B',
        codeSuffix: 'L2B',
        leaderSkill: '各ターン終了時：自分のデッキの上から1枚を協奏エリアに置く。'
      }
    ]
  },
  '漂泊者（男）': {
    0: [
      {
        variant: 'A',
        codeSuffix: 'L0A',
        leaderSkill: '対抗：自分が緑色のカードで対抗した場合、自分のデッキの上から2枚までを公開し、手札に加える。'
      }
    ],
    1: [
      {
        variant: 'A',
        codeSuffix: 'L1A',
        leaderSkill: '判定：自分が緑色のカードで赤色のカードに敗北した場合、自分のデッキの上から1枚を公開し、手札に加えてもよい。'
      },
      {
        variant: 'B',
        codeSuffix: 'L1B',
        leaderSkill: '登場/レベルアップ：自分のデッキの上から1枚を公開し、手札に加えてもよい。'
      }
    ],
    2: [
      {
        variant: 'A',
        codeSuffix: 'L2A',
        leaderSkill: '判定：自分が緑色のカードで勝利した場合、「追撃：３」'
      },
      {
        variant: 'B',
        codeSuffix: 'L2B',
        leaderSkill: '各ターン終了時：カードを1枚引く。'
      }
    ]
  }
};

function normalizeCharDisplayName(name) {
  if (name === '漂泊者(男)' || name === '漂泊者（男）' || name === '漂泊者(男)' || name === '漂泊者（男）') {
    return '漂泊者（男）';
  }
  return name;
}

function getLeaderVariantMeta(charObj) {
  if (!charObj) return null;
  const normName = normalizeCharDisplayName(charObj.name);
  const lvList = LEADER_CARD_VARIANTS[normName]?.[charObj.level];
  if (!lvList || lvList.length === 0) return null;
  if (charObj.effectVariant) {
    const found = lvList.find(v => v.variant === charObj.effectVariant);
    if (found) return found;
  }
  return lvList[0];
}

function isNonLeaderEnterCard(charObj) {
  if (!charObj) return false;
  const normName = normalizeCharDisplayName(charObj.name);
  const variant = charObj.effectVariant || getLeaderVariantMeta(charObj)?.variant || 'A';
  const isRover = normName === '漂泊者（男）';
  return (normName === '散華' && charObj.level === 1 && variant === 'A') ||
         (isRover && charObj.level === 1 && variant === 'B');
}

// 1行＝1枚のカードとしてCHAR_DATABASEを構築
const CHAR_DATABASE = [
  // 今汐 Lv.1 (2枚)
  {
    id: 'CHAR_JINHSI_1_A',
    code: 'CHAR-002-L1A',
    name: '今汐',
    level: 1,
    effectVariant: 'A',
    leaderSkill: '判定：自分が赤色のカードで勝利した場合、相手に2ダメージ与える。',
    skill: '【リーダー時・判定】赤色のカードで勝利した時、与えるダメージ＋2。'
  },
  {
    id: 'CHAR_JINHSI_1_B',
    code: 'CHAR-002-L1B',
    name: '今汐',
    level: 1,
    effectVariant: 'B',
    leaderSkill: '判定：自分が赤色のカードで青色のカードに敗北した場合、自分のデッキの上から1枚を公開し、手札に加えてもよい。',
    skill: '【リーダー時・判定】赤カードで青カードに敗北した時、山札の上から1枚公開して手札に加えてよい。'
  },
  // 今汐 Lv.2 (2枚)
  {
    id: 'CHAR_JINHSI_2_A',
    code: 'CHAR-002-L2A',
    name: '今汐',
    level: 2,
    effectVariant: 'A',
    leaderSkill: '自分の赤色は「連撃：このカードのダメージ＋１」を得る',
    skill: '【リーダー時】自分の赤色カードは連撃時にダメージ＋1。'
  },
  {
    id: 'CHAR_JINHSI_2_B',
    code: 'CHAR-002-L2B',
    name: '今汐',
    level: 2,
    effectVariant: 'B',
    leaderSkill: '判定：自分が自分のターン中に勝利した場合、自分のデッキの上から5枚を公開しても良い。その中からすべての『今汐』のカードを手札に加え、残りをトラッシュに置く。',
    skill: '【リーダー時・判定】自ターン勝利時、山札の上から5枚公開し『今汐』をすべて手札へ、残りをトラッシュへ。'
  },

  // 散華 Lv.1 (2枚)
  {
    id: 'CHAR_SANHUA_1_A',
    code: 'CHAR-003-L1A',
    name: '散華',
    level: 1,
    effectVariant: 'A',
    leaderSkill: '登場/レベルアップ：トラッシュからカードを1枚協奏エリアに置いてもよい。',
    skill: '【登場/LVUP（リーダー以外でも可）】トラッシュから1枚を協奏エリアに置いてよい。'
  },
  {
    id: 'CHAR_SANHUA_1_B',
    code: 'CHAR-003-L1B',
    name: '散華',
    level: 1,
    effectVariant: 'B',
    leaderSkill: '判定：自分が青色のカードで緑色のカードに敗北した場合、自分のデッキの上から1枚を公開し、手札に加えてもよい。',
    skill: '【リーダー時・判定】青カードで緑カードに敗北した時、山札の上から1枚公開して手札に加えてよい。'
  },
  // 散華 Lv.2 (2枚)
  {
    id: 'CHAR_SANHUA_2_A',
    code: 'CHAR-003-L2A',
    name: '散華',
    level: 2,
    effectVariant: 'A',
    leaderSkill: '判定：自分が青色のカードで勝利した場合、自分のリーダーを切り替えてもよい。「追撃：３」',
    skill: '【リーダー時・判定】青色カードで勝利時、リーダー切替可＆「追撃：3」。'
  },
  {
    id: 'CHAR_SANHUA_2_B',
    code: 'CHAR-003-L2B',
    name: '散華',
    level: 2,
    effectVariant: 'B',
    leaderSkill: '各ターン終了時：自分のデッキの上から1枚を協奏エリアに置く。',
    skill: '【リーダー時・各ターン終了時】山札の上から1枚を協奏エリアに置く。'
  },

  // 漂泊者（男） Lv.1 (2枚)
  {
    id: 'CHAR_ROVER_M_1_A',
    code: 'CHAR-001-L1A',
    name: '漂泊者（男）',
    level: 1,
    effectVariant: 'A',
    leaderSkill: '判定：自分が緑色のカードで赤色のカードに敗北した場合、自分のデッキの上から1枚を公開し、手札に加えてもよい。',
    skill: '【リーダー時・判定】緑カードで赤カードに敗北した時、山札の上から1枚公開して手札に加えてよい。'
  },
  {
    id: 'CHAR_ROVER_M_1_B',
    code: 'CHAR-001-L1B',
    name: '漂泊者（男）',
    level: 1,
    effectVariant: 'B',
    leaderSkill: '登場/レベルアップ：自分のデッキの上から1枚を公開し、手札に加えてもよい。',
    skill: '【登場/LVUP（リーダー以外でも可）】山札の上から1枚公開して手札に加えてよい。'
  },
  // 漂泊者（男） Lv.2 (2枚)
  {
    id: 'CHAR_ROVER_M_2_A',
    code: 'CHAR-001-L2A',
    name: '漂泊者（男）',
    level: 2,
    effectVariant: 'A',
    leaderSkill: '判定：自分が緑色のカードで勝利した場合、「追撃：３」',
    skill: '【リーダー時・判定】緑色カードで勝利時、「追撃：3」。'
  },
  {
    id: 'CHAR_ROVER_M_2_B',
    code: 'CHAR-001-L2B',
    name: '漂泊者（男）',
    level: 2,
    effectVariant: 'B',
    leaderSkill: '各ターン終了時：カードを1枚引く。',
    skill: '【リーダー時・各ターン終了時】カードを1枚引く。'
  }
];

function applyLeaderCardVariants() {
  if (typeof INITIAL_CHAR_LV0 === 'object' && INITIAL_CHAR_LV0 !== null) {
    Object.values(INITIAL_CHAR_LV0).forEach(obj => {
      if (!obj) return;
      obj.name = normalizeCharDisplayName(obj.name);
      const meta = getLeaderVariantMeta(obj);
      if (meta) {
        obj.effectVariant = meta.variant;
        obj.leaderSkill = meta.leaderSkill;
        if (!obj.code.endsWith(meta.codeSuffix)) {
          obj.code = `${obj.code.split('-L')[0]}-${meta.codeSuffix}`;
        }
      }
    });
  }

  if (Array.isArray(CHAR_DATABASE)) {
    const expanded = [];
    CHAR_DATABASE.forEach(obj => {
      if (!obj) return;
      const normName = normalizeCharDisplayName(obj.name);
      const lvList = LEADER_CARD_VARIANTS[normName]?.[obj.level];
      if (lvList && lvList.length > 1) {
        lvList.forEach((v, idx) => {
          expanded.push({
            ...obj,
            id: `${obj.id || normName}_${v.variant}_${idx}`,
            name: normName,
            effectVariant: v.variant,
            leaderSkill: v.leaderSkill
          });
        });
      } else {
        const meta = lvList ? lvList[0] : null;
        expanded.push({
          ...obj,
          name: normName,
          effectVariant: obj.effectVariant || (meta ? meta.variant : 'A'),
          leaderSkill: meta ? meta.leaderSkill : obj.leaderSkill
        });
      }
    });

    const seen = new Set();
    const unique = [];
    expanded.forEach(item => {
      const key = `${normalizeCharDisplayName(item.name)}_${item.level}_${item.effectVariant || 'A'}_${item.leaderSkill}`;
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(item);
      }
    });
    CHAR_DATABASE.length = 0;
    unique.forEach(item => CHAR_DATABASE.push(item));
  }
}

// --- ACTION CARD EFFECT HANDLERS ---
const EFFECT_HANDLERS = {
  speedUp: (ctx, amount, label) => {
    ctx.addSpeed(amount);
    log(`【${label || ctx.card.name}】 ${ctx.actorName} の速度が +${amount} されました！`, 'highlight');
  },
  bonusDamage: (ctx, amount, label, logType = 'highlight') => {
    ctx.addBonusDamage(amount);
    log(`【${label || ctx.card.name}】 ${ctx.actorName} のダメージが +${amount} されました！`, logType);
  },
  forceDraw: (ctx, _amount, label) => {
    ctx.setForceDraw(true);
    log(`【${label || ctx.card.name}】 判定が引き分けになります。`, 'highlight');
  }
};

// --- 40-CARD ACTION DECK TEMPLATES (SCREENSHOT TABLE / 40 CARDS TOTAL) ---
const ACTION_CARD_TEMPLATES = [
  {
    code: 'WU-001',
    name: '音の形・重撃',
    chara: '漂泊者（男）',
    color: '赤',
    cost: 0,
    speed: 6,
    damage: 1,
    count: 2,
    tags: ['基本攻撃', '重撃'],
    leaderSkillRequired: false,
    skill: '「連撃：自分の手札を1枚捨ててもよい。そうした場合、このカードのダメージ＋1。」',
    effects: []
  },
  {
    code: 'WU-002',
    name: '音の形・通常攻撃',
    chara: '漂泊者（男）',
    color: '赤',
    cost: 0,
    speed: 8,
    damage: 1,
    count: 2,
    tags: ['基本攻撃', '通常攻撃', '回折'],
    leaderSkillRequired: false,
    skill: '効果なし',
    effects: []
  },
  {
    code: 'WU-003',
    name: '轟音',
    chara: '漂泊者（男）',
    color: '赤',
    cost: 0,
    speed: 0,
    damage: 0,
    count: 2,
    tags: ['変奏スキル'],
    leaderSkillRequired: false,
    skill: '「連撃：自分のリーダーを切り替える。『漂泊者（男）』に切り替えされた場合、カードを1枚引く。」',
    effects: []
  },
  {
    code: 'WU-004',
    name: 'スキャン',
    chara: '漂泊者（男）',
    color: '緑',
    cost: 0,
    speed: 5,
    damage: 0,
    count: 3,
    tags: ['探索モジュール'],
    leaderSkillRequired: false,
    skill: '「判定：自分が勝利した場合、カードを1枚引き、相手の手札を確認する。」',
    effects: []
  },
  {
    code: 'WU-005',
    name: '鉤縄',
    chara: '漂泊者（男）',
    color: '緑',
    cost: 1,
    speed: 8,
    damage: 0,
    count: 3,
    tags: ['探索モジュール', '滞空'],
    leaderSkillRequired: false,
    skill: '「判定：自分が勝利した場合、カードを1枚引き、『追撃：2』。」',
    effects: []
  },
  {
    code: 'WU-006',
    name: '音の刃',
    chara: '漂泊者（男）',
    color: '赤',
    cost: 1,
    speed: 13,
    damage: 3,
    count: 2,
    tags: ['共鳴スキル', '回折'],
    leaderSkillRequired: true,
    skill: '「リーダースキル」',
    effects: []
  },
  {
    code: 'WU-007',
    name: '奏鳴',
    chara: '漂泊者（男）',
    color: '赤',
    cost: 2,
    speed: 13,
    damage: 5,
    count: 2,
    tags: ['共鳴解放', '回折'],
    leaderSkillRequired: true,
    skill: '「リーダースキル」',
    effects: []
  },
  {
    code: 'WU-008',
    name: '寒風散らす光・重撃',
    chara: '今汐',
    color: '赤',
    cost: 0,
    speed: 5,
    damage: 1,
    count: 1,
    tags: ['基本攻撃', '重撃', '回折'],
    leaderSkillRequired: false,
    skill: '「判定：自分が勝利した場合、カードを1枚引く。」',
    effects: []
  },
  {
    code: 'WU-009',
    name: '蟠龍の輝き',
    chara: '今汐',
    color: '赤',
    cost: 0,
    speed: 0,
    damage: 0,
    count: 2,
    tags: ['変奏スキル', '回折'],
    leaderSkillRequired: false,
    skill: '「連撃：自分のリーダーを切り替える。『今汐』か切り返された場合、このカードのダメージ＋2。」',
    effects: []
  },
  {
    code: 'WU-010',
    name: '遠く照らす神光',
    chara: '今汐',
    color: '赤',
    cost: 1,
    speed: 13,
    damage: 1,
    count: 2,
    tags: ['共鳴スキル', '回折'],
    leaderSkillRequired: true,
    skill: '「リーダースキル」「判定：自分が勝利した場合、自分のデッキから『龍憑の天舞』1枚を手札に加える。その後、デッキをシャッフルする。」',
    effects: []
  },
  {
    code: 'WU-011',
    name: '天幕を突き破る驚龍',
    chara: '今汐',
    color: '赤',
    cost: 1,
    speed: 11,
    damage: 0,
    count: 2,
    tags: ['共鳴回路', '共鳴スキル', '回折'],
    leaderSkillRequired: true,
    skill: '「リーダースキル」「連撃：自分のアクションエリアのカード1枚につき、このカードのダメージ＋1。」「対抗/連撃：このターン中、自分は連撃できない。」',
    effects: []
  },
  {
    code: 'WU-012',
    name: '邪を潰す歳月の重さ',
    chara: '今汐',
    color: '赤',
    cost: 3,
    speed: 13,
    damage: 5,
    count: 2,
    tags: ['共鳴解放', '回折'],
    leaderSkillRequired: true,
    skill: '「リーダースキル」「連撃：自分のアクションエリアにカードが3枚以上ある場合、このカードのダメージ＋3。」',
    effects: []
  },
  {
    code: 'WU-013',
    name: '寒風散らす光・回避反撃',
    chara: '今汐',
    color: '青',
    cost: 0,
    speed: 0,
    damage: 3,
    count: 3,
    tags: ['回避反撃', '回折'],
    leaderSkillRequired: false,
    skill: '効果なし',
    effects: []
  },
  {
    code: 'WU-014',
    name: '龍憑の天舞',
    chara: '今汐',
    color: '緑',
    cost: 1,
    speed: 13,
    damage: 0,
    count: 2,
    tags: ['共鳴回路'],
    leaderSkillRequired: true,
    skill: '「リーダースキル」「対抗：このターン中、自分はリーダーを入れ替えることができない。」「判定：自分が勝利した場合、カードを3枚引き、『追撃：8』。」',
    effects: []
  },
  {
    code: 'WU-015',
    name: '赤瞳凍土',
    chara: '散華',
    color: '赤',
    cost: 2,
    speed: 13,
    damage: 4,
    count: 2,
    tags: ['共鳴解放', '凝縮'],
    leaderSkillRequired: true,
    skill: '「リーダースキル」「判定：自分が勝利した場合、次のターン中、相手は連撃できない。」',
    effects: []
  },
  {
    code: 'WU-016',
    name: '冷徹な光・回避',
    chara: '散華',
    color: '青',
    cost: 0,
    speed: 0,
    damage: 0,
    count: 3,
    tags: ['回避'],
    leaderSkillRequired: false,
    skill: '「判定：自分が勝利した場合、『追撃：2』。」',
    effects: []
  },
  {
    code: 'WU-017',
    name: '凛然浄化',
    chara: '散華',
    color: '赤',
    cost: 0,
    speed: 0,
    damage: 0,
    count: 2,
    tags: ['変奏スキル'],
    leaderSkillRequired: false,
    skill: '「連撃：自分のリーダーを切り替える。『散華』が切り替えされた場合、自分のデッキの上から1枚を協奏エリアに置く。」',
    effects: []
  },
  {
    code: 'WU-018',
    name: '凛然穿撃',
    chara: '散華',
    color: '青',
    cost: 1,
    speed: 0,
    damage: 0,
    count: 3,
    tags: ['回避'],
    leaderSkillRequired: false,
    skill: '「対抗：自分のリーダーを『散華』切り替えてもよい。」「判定：自分が勝利し、かつ自分のリーダーが『散華』の場合、自分の『散華』をレベルアップする。」',
    effects: []
  }
];

applyLeaderCardVariants();
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.Jianghu = root.Jianghu || {};
    Object.assign(root.Jianghu, factory());
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const CURRENCY_WEN_PER_LIANG = 1000;
  const DRAWER_SLOTS_2_5_4 = Object.freeze([2, 5, 4]);

  const SUBSTEP_FREE_PER_SHICHEN = 6;
  const DWELL_WARN_COUNT = 5;
  const DWELL_STAMINA_COST = Object.freeze({
    stroll: 0,
    inspect: 1,
    stealth: 1,
    everyThreeStepPenalty: 1,
  });

  const SLUM_SLEEP_RECOVER = Object.freeze({
    costWen: 0,
    hours: 3,
    staminaAdd: 6,
    staminaCap: 8,
    chillChance: 0.25,
    chillTraumaAdd: 4,
  });

    const SLUM_SLEEP_CHILL_CHANCE = 0.25;
  const SLUM_SLEEP_STAMINA_CAP = 8;
  const SLUM_SLEEP_STAMINA_GAIN = 6;
  const SLUM_SLEEP_TRAUMA_GAIN = 4;
  const SLUM_SLEEP_HOURS = 3;

  const SPRAIN_AUTO_HEAL_HR = 36;
  const FERRY_LOCK_INITIAL_HR = 36;
  const SHICHEN_PER_DAY = 12;
  const DAYS_PER_DECADE = 10;
  const SHICHEN_PER_DECADE = SHICHEN_PER_DAY * DAYS_PER_DECADE; // 120

  const UPKEEP_PER_DECADE_WEN = Object.freeze({
    0: 0,
    1: 1000, // 糊口 1两/旬
    2: 5000, // 安身 5两/旬（绝不自动修刀，开放1~2名学徒）
  });

  const SETTLE_UPKEEP = Object.freeze({
    hukou: Object.freeze({ wenPerDecade: 1000, maxDisciples: 0, studyBonus: 0, autoRepairsWeapon: false }),
    anshen: Object.freeze({ wenPerDecade: 5000, maxDisciples: 2, studyBonus: 0.25, autoRepairsWeapon: false }),
  });

  const TIER2_GROSS_INCOME_RANGE_WEN = Object.freeze([6500, 7500]);
  const TRIVIAL_INTERRUPT_COOLDOWN_DECADES = 2;
  const TRIVIAL_COOLDOWN_DECADES = 2;

  const HEAT_TIER_THRESHOLDS = Object.freeze([0, 30, 70, 100]);
  const LICENSE_IMMUNITY_CAP = 29;
  const FLEE_CROSS_REGION_DAYS = Object.freeze([3, 7]);
  const FLEE_DAILY_COST_WEN = 39;

  const FAST_TRACK_PENALTY = -3;
  const FAST_TRACK_ODD_RATE = 0.05;
  const FAST_TRACK_ODD_CASE_RATE = 0.05;

  const MIND_SLOT_COST = Object.freeze({
    tier0Wild: 1,
    tier1Orthodox: 2,
    tier2Orthodox: 2,
    tier3Master: 3,
    operatorMount: 1,
  });

  const ODD_DINGLI_RESIST_BONUS = 0.05;
  const WILD_TRIAL_BASE_THRESHOLD = 3;

  const COMBAT_QI_FLOW = Object.freeze({
    init: 2,
    onParry: 1,
    onFeint: 1,
    onCounter: 1,
    initial: 2,
    parryGain: 1,
    feintGain: 1,
    counterBonus: 1,
    op04MinQi: 5,
    op04BackfireFlaw: 2,
  });

  const CLIFF_FLAW_GATE = 2;
  const CLIFF_QI_GATE = 4;
  const MID_FIGHT_SWAP_FLAW_PENALTY = 1;
  const OLD_FORCE_FLAW_PENALTY = 1;
  const OP04_MIN_QI = 5;
  const OP04_FAIL_FLAW_BACKFIRE = 2;

  const MID_FIGHT_SWAP_PENALTY = Object.freeze({
    consumesBeat: true,
    flawAdd: 1,
    overLoadPenetrationRate: 0.5,
  });

  const OP01_COUNTER_RATE = Object.freeze({
    tier0: 0.35,
    orthodox: 0.5,
  });
  const OP01_COUNTER_WEAR_RATIO = Object.freeze({
    tier0Wild: 0.35,
    orthodox: 0.5,
  });

  const PROTO_B_WINDOW_W = Object.freeze({
    0: 4,
    1: 3,
    2: 3,
    3: 2,
  });
  const PROTO_B_WINDOWS = PROTO_B_WINDOW_W;
  const PROTO_B_MILD_DOSE_HOURS = 3;

  const PROTO_C_SMAX_BAND = Object.freeze([70, 88]);
  const PROTO_C_S_MAX_RANGE = PROTO_C_SMAX_BAND;
  const PROTO_C_FUZZY_HALF_WIDTH = 20;
  const PROTO_C_BASE_BAND = 20;
  const PROTO_C_OP05_NARROW_RATE = 0.7; // ±20 -> ±6
  const OP05_BAND_NARROW_RATIO = 0.7;
  const PROTO_C_RELIEF_MAX_USES = 2;
  const PROTO_C_BEATS = Object.freeze({
    gentle: Object.freeze({ qMin: 24, qMax: 30, sMin: 20, sMax: 26 }),
    fierce: Object.freeze({ qMin: 32, qMax: 40, sMin: 30, sMax: 38 }),
    relief: Object.freeze({ qMin: 4, qMax: 8, sMin: -10, sMax: -6 }),
  });
  const PROTO_C_FIRE_STEP = Object.freeze({
    gentle: { qRange: [24, 30], sRange: [20, 26] },
    fierce: { qRange: [32, 40], sRange: [30, 38] },
    relief: { qRange: [4, 8], sRange: [-10, -6] },
    op04Surge: { qRange: [25, 32], sRange: [11, 16] },
  });

  const FERRY_XP_CURVE = Object.freeze({
    calmPerDecade: 30,
    rapidsHighQThreshold: 80,
    rapidsHighQBonus: 45,
    rapidsNormalBonus: 25,
  });

  const INTEL_TTL_TRIVIAL_TICKS = Object.freeze([6, 12]);
  const INTEL_TTL_LEVERAGE_TICKS = Object.freeze([36, 72]);
  const INTEL_RESALE_MULT_LEAK = Object.freeze([0.4, 0.75]);
  const INTEL_SECOND_SALE_DISCOUNT = 0.4;
  const INTEL_SECOND_SALE_LEAK_RATE = 0.75;
  const OP02_LONGTAIL_DECADES = 18;
  const OP02_D_LONG_TAIL_DECADES = 18;
  const LEVERAGE_TAG_MAX_CHARS = 6;

  const IMPRINT_TOP_K_WEIGHTS = Object.freeze([100, 70, 40]);
  const IMPRINT_RING_CAPACITY = 5;

  const GC_EXEMPT_TAGS = Object.freeze([
    'lethal_vendetta',
    'CrossSeasonPlague',
    'LongTailLeverage',
    'HeirloomFlaw',
  ]);
  const TRIVIAL_TRIGGER_GC_DECADES = 12;
  const RUMOR_TRIVIAL_TTL_DECADES = 3;

  const SHICHEN_NAMES = Object.freeze([
    '子时', '丑时', '寅时', '卯时', '辰时', '巳时',
    '午时', '未时', '申时', '酉时', '戌时', '亥时',
  ]);

  const SEASON_NAMES = Object.freeze([
    '孟秋', '仲秋', '季秋', '孟冬',
    '仲冬', '季冬', '孟春', '仲春',
    '季春', '孟夏', '仲夏', '季夏',
  ]);

  const DOMAIN_NAMES = Object.freeze({
    martial: '武艺交手',
    medicine: '看病救人',
    smith: '铁匠打铁',
    ferry: '渡口行船',
    intel: '茶馆周旋',
  });
  const DOMAINS = Object.freeze(['martial', 'medicine', 'smith', 'ferry', 'intel']);

  const BANNED_OBSCURE_WORDS = Object.freeze([
    '舟楫', '皂隶', '酽茶', '裕如无虞', '篾片', '冷隔', '罅隙', '诘问',
    '促狭', '泥淖', '皲裂', '粗粝', '佝偻', '跋扈', '展匣', '坊市微澜',
    '半刻察微', '单步一旬', '弄潮舟楫', '杏林岐黄',
    '驻足层', '周旋层', '沉淀层', '键壹至玖',
  ]);

  const PRICE_TABLE = Object.freeze({
    slum_sleep: { id: 'slum_sleep', name: '破庙歇脚·扛包赚食', wen: 0, priceWen: 0, hours: 3, category: 'survival', desc: '不花铜钱歇 3 时辰恢复 6 点精力，偶尔受点风寒' },
    ginger_soup: { id: 'ginger_soup', name: '热辣姜汤', wen: 7, priceWen: 7, hours: 0, category: 'food', desc: '喝一碗驱散寒气，提振精神' },
    hot_noodles: { id: 'hot_noodles', name: '阳春热面', wen: 8, priceWen: 8, hours: 0, category: 'food', desc: '热腾腾一碗汤面，恢复 4 点精力与 8 点气血' },
    plain_noodles: { id: 'plain_noodles', name: '阳春热面', wen: 8, priceWen: 8, hours: 0, category: 'food', desc: '热腾腾一碗汤面，恢复 4 点精力与 8 点气血' },
    coarse_cake: { id: 'coarse_cake', name: '糙米干粮饼', wen: 15, priceWen: 15, hours: 0, category: 'pack_food', slotType: 'pack', desc: '顶饿干粮，恢复 2 点精力与 3 点气血' },
    teahouse_probe: { id: 'teahouse_probe', name: '茶馆请茶打听', wen: 20, priceWen: 20, hours: 0, category: 'intel', desc: '请茶客喝碗浓茶，打听渡口最新消息' },
    calm_ferry: { id: 'calm_ferry', name: '官渡过江船票', wen: 25, priceWen: 25, hours: 2, category: 'travel', desc: '渡口解封后坐稳当官船过江的船钱' },
    bruise_plaster: { id: 'bruise_plaster', name: '跌打散瘀敷药', wen: 25, priceWen: 25, hours: 1, category: 'medicine', slotType: 'pack', desc: '立刻治好右脚踝扭伤，并恢复 12 点气血' },
    inn_bunk: { id: 'inn_bunk', name: '客栈大通铺', wen: 30, priceWen: 30, hours: 3, category: 'lodging', desc: '睡 3 时辰回满 10 点精力，恢复 10 点气血' },
    coarse_grind: { id: 'coarse_grind', name: '河滩粗磨刀口', wen: 35, priceWen: 35, hours: 1, category: 'smith', desc: '花 1 时辰磨去随身兵刃大半磨损（最低磨到 15）' },
    wound_salve: { id: 'wound_salve', name: '金疮止血药', wen: 60, priceWen: 60, hours: 3, category: 'medicine', slotType: 'pack', desc: '外敷刀剑皮肉外伤，放入行囊备用' },
    coarse_chopper: { id: 'coarse_chopper', name: '粗铁柴刀', wen: 90, priceWen: 90, hours: 0, category: 'weapon', slotType: 'pendant', maxLoad: 18, desc: '防身粗铁刀（承重 18），接重刀容易震伤手腕' },
    inn_quiet_room: { id: 'inn_quiet_room', name: '客栈独院客房', wen: 120, priceWen: 120, hours: 4, category: 'lodging', desc: '睡 4 时辰回满精力、恢复 20 点气血并减轻 5 点内伤' },
    inn_suite: { id: 'inn_suite', name: '客栈独院客房', wen: 120, priceWen: 120, hours: 4, category: 'lodging', desc: '睡 4 时辰回满精力、恢复 20 点气血并减轻 5 点内伤' },
    cleanse_decoction: { id: 'cleanse_decoction', name: '活血化瘀汤', wen: 150, priceWen: 150, hours: 1, category: 'medicine', slotType: 'pack', desc: '热汤药下肚，消除 20 点体内暗伤并清解余毒' },
    fine_decoction: { id: 'fine_decoction', name: '活血化瘀汤', wen: 150, priceWen: 150, hours: 1, category: 'medicine', slotType: 'pack', desc: '热汤药下肚，消除 20 点体内暗伤并清解余毒' },
    blade_reforge: { id: 'blade_reforge', name: '铁铺开炉精修', wen: 250, priceWen: 250, hours: 4, category: 'smith', desc: '重新入炉淬火校直，彻底修复刀剑暗伤' },
    standard_saber: { id: 'standard_saber', name: '凡铁制式腰刀', wen: 800, priceWen: 800, hours: 0, category: 'weapon', slotType: 'pendant', maxLoad: 35, desc: '厚背百锻腰刀（承重 35），结实耐用好劈砍' },
    broker_license: { id: 'broker_license', name: '官发青溪牙帖', wen: 1000, priceWen: 1000, hours: 2, category: 'license', desc: '县衙红印凭证，风声 29 以内差役不敢勒索铜钱' },
    smuggle_cabin: { id: 'smuggle_cabin', name: '封江暗舱偷渡', wen: 1000, priceWen: 1000, hours: 4, category: 'travel', desc: '封航戒严或被追查时花重金躲进暗舱过江' },
  });

  const CN_DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

  function intToClassical(n) {
    const num = Math.max(0, Math.floor(Number(n) || 0));
    if (num === 0) return '零';
    if (num < 10) return CN_DIGITS[num];
    if (num < 20) return num === 10 ? '十' : '十' + CN_DIGITS[num % 10];
    if (num < 100) {
      const tens = Math.floor(num / 10);
      const rem = num % 10;
      return CN_DIGITS[tens] + '十' + (rem ? CN_DIGITS[rem] : '');
    }
    if (num < 1000) {
      const hundreds = Math.floor(num / 100);
      const rem = num % 100;
      if (rem === 0) return CN_DIGITS[hundreds] + '百';
      if (rem < 10) return CN_DIGITS[hundreds] + '百零' + CN_DIGITS[rem];
      return CN_DIGITS[hundreds] + '百' + intToClassical(rem);
    }
    const thousands = Math.floor(num / 1000);
    const rem = num % 1000;
    if (rem === 0) return intToClassical(thousands) + '千';
    if (rem < 100) return intToClassical(thousands) + '千零' + intToClassical(rem);
    return intToClassical(thousands) + '千' + intToClassical(rem);
  }

  function formatClassicalSilver(wen) {
    const total = Math.max(0, Math.floor(Number(wen) || 0));
    if (total === 0) return '囊空如洗';
    const liang = Math.floor(total / CURRENCY_WEN_PER_LIANG);
    const remWen = total % CURRENCY_WEN_PER_LIANG;
    if (liang === 0) {
      return '囊存' + intToClassical(remWen) + '文';
    }
    if (remWen === 0) {
      return '囊存' + intToClassical(liang) + '两整';
    }
    return '囊存' + intToClassical(liang) + '两又' + intToClassical(remWen) + '文';
  }

  function formatSilverAmount(wen) {
    const total = Math.max(0, Math.floor(Number(wen) || 0));
    if (total === 0) return '分文不取';
    const liang = Math.floor(total / CURRENCY_WEN_PER_LIANG);
    const remWen = total % CURRENCY_WEN_PER_LIANG;
    if (liang === 0) return intToClassical(remWen) + '文';
    if (remWen === 0) return intToClassical(liang) + '两';
    return intToClassical(liang) + '两' + intToClassical(remWen) + '文';
  }

  function getShichenTimeBand(shichenIdx) {
    const idx = ((shichenIdx % 12) + 12) % 12;
    if (idx >= 3 && idx <= 5) return 'morning';   // 卯辰巳
    if (idx >= 6 && idx <= 7) return 'noon';      // 午未
    if (idx >= 8 && idx <= 9) return 'dusk';      // 申酉
    return 'night';                                // 戌亥子丑寅
  }

  function getSeasonBucket(seasonIdx) {
    const idx = ((seasonIdx % 12) + 12) % 12;
    if (idx <= 2) return 'autumn';
    if (idx <= 5) return 'winter';
    if (idx <= 8) return 'spring';
    return 'summer';
  }

  return {
    CURRENCY_WEN_PER_LIANG,
    DRAWER_SLOTS_2_5_4,
    SUBSTEP_FREE_PER_SHICHEN,
    DWELL_WARN_COUNT,
    DWELL_STAMINA_COST,
    SLUM_SLEEP_RECOVER,
    SLUM_SLEEP_CHILL_CHANCE,
    SLUM_SLEEP_STAMINA_CAP,
    SLUM_SLEEP_STAMINA_GAIN,
    SLUM_SLEEP_TRAUMA_GAIN,
    SLUM_SLEEP_HOURS,
    SPRAIN_AUTO_HEAL_HR,
    FERRY_LOCK_INITIAL_HR,
    SHICHEN_PER_DAY,
    DAYS_PER_DECADE,
    SHICHEN_PER_DECADE,
    UPKEEP_PER_DECADE_WEN,
    SETTLE_UPKEEP,
    TIER2_GROSS_INCOME_RANGE_WEN,
    TRIVIAL_INTERRUPT_COOLDOWN_DECADES,
    TRIVIAL_COOLDOWN_DECADES,
    HEAT_TIER_THRESHOLDS,
    LICENSE_IMMUNITY_CAP,
    FLEE_CROSS_REGION_DAYS,
    FLEE_DAILY_COST_WEN,
    FAST_TRACK_PENALTY,
    FAST_TRACK_ODD_RATE,
    FAST_TRACK_ODD_CASE_RATE,
    MIND_SLOT_COST,
    ODD_DINGLI_RESIST_BONUS,
    WILD_TRIAL_BASE_THRESHOLD,
    COMBAT_QI_FLOW,
    CLIFF_FLAW_GATE,
    CLIFF_QI_GATE,
    MID_FIGHT_SWAP_FLAW_PENALTY,
    OLD_FORCE_FLAW_PENALTY,
    OP04_MIN_QI,
    OP04_FAIL_FLAW_BACKFIRE,
    MID_FIGHT_SWAP_PENALTY,
    OP01_COUNTER_RATE,
    OP01_COUNTER_WEAR_RATIO,
    PROTO_B_WINDOW_W,
    PROTO_B_WINDOWS,
    PROTO_B_MILD_DOSE_HOURS,
    PROTO_C_SMAX_BAND,
    PROTO_C_S_MAX_RANGE,
    PROTO_C_FUZZY_HALF_WIDTH,
    PROTO_C_BASE_BAND,
    PROTO_C_OP05_NARROW_RATE,
    OP05_BAND_NARROW_RATIO,
    PROTO_C_RELIEF_MAX_USES,
    PROTO_C_BEATS,
    PROTO_C_FIRE_STEP,
    FERRY_XP_CURVE,
    INTEL_TTL_TRIVIAL_TICKS,
    INTEL_TTL_LEVERAGE_TICKS,
    INTEL_RESALE_MULT_LEAK,
    INTEL_SECOND_SALE_DISCOUNT,
    INTEL_SECOND_SALE_LEAK_RATE,
    OP02_LONGTAIL_DECADES,
    OP02_D_LONG_TAIL_DECADES,
    LEVERAGE_TAG_MAX_CHARS,
    IMPRINT_TOP_K_WEIGHTS,
    IMPRINT_RING_CAPACITY,
    GC_EXEMPT_TAGS,
    TRIVIAL_TRIGGER_GC_DECADES,
    RUMOR_TRIVIAL_TTL_DECADES,
    SHICHEN_NAMES,
    SEASON_NAMES,
    DOMAIN_NAMES,
    DOMAINS,
    BANNED_OBSCURE_WORDS,
    PRICE_TABLE,
    intToClassical,
    formatClassicalSilver,
    formatSilverAmount,
    getShichenTimeBand,
    getSeasonBucket,
  };
});

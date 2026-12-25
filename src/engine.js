(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(
      require('./constants'),
      require('./prng'),
      require('./schemas'),
      require('./text_bank'),
      require('./lens_projector'),
      require('./encounters_data'),
      require('./mechanics')
    );
  } else {
    root.Jianghu = root.Jianghu || {};
    Object.assign(
      root.Jianghu,
      factory(
        root.Jianghu,
        root.Jianghu,
        root.Jianghu,
        root.Jianghu,
        root.Jianghu,
        root.Jianghu,
        root.Jianghu
      )
    );
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (C, PRNG, S, TB, LP, ED, M) {
  'use strict';

  /**
   * Initialize a brand new V2.1 Phase 1 Qingxidu game session
   */
  function createNewGame(opts) {
    const o = opts || {};
    const seed = PRNG.normalizeSeed(o.seed != null ? o.seed : 0x51a9c3);
    const rng = PRNG.createPRNG(seed, 0);

    // Apply 2 zero-skill prelude trace choices
    let jingu = 4;
    let lingjue = 4;
    let dingli = 4;
    const pickedTraces = [];

    const step1 = TB.PRELUDE_TRACES[0].choices.find((c) => c.id === o.trace1Id) || TB.PRELUDE_TRACES[0].choices[0];
    const step2 = TB.PRELUDE_TRACES[1].choices.find((c) => c.id === o.trace2Id) || TB.PRELUDE_TRACES[1].choices[0];
    [step1, step2].forEach((choice) => {
      pickedTraces.push(choice.id);
      if (choice.delta.jingu) jingu += choice.delta.jingu;
      if (choice.delta.lingjue) lingjue += choice.delta.lingjue;
      if (choice.delta.dingli) dingli += choice.delta.dingli;
    });

    // Pick opening micro-dilemma
    const dilemma = o.dilemmaId
      ? (TB.OPENING_DILEMMAS.find((d) => d.id === o.dilemmaId) || TB.OPENING_DILEMMAS[0])
      : rng.pick(TB.OPENING_DILEMMAS);

    const startWen = o.startWen != null
      ? o.startWen
      : rng.nextInt(dilemma.minWen, dilemma.maxWen);

    const maxHp = 70 + S.clamp(jingu, 1, 10) * 6;
    const actor = S.createActorSheet({
      name: o.actorName || '沈孤舟',
      face: o.face != null ? o.face : 0,
      jingu,
      lingjue,
      dingli,
      max_hp: maxHp,
      hp: maxHp - dilemma.hpLoss,
      stamina: dilemma.stamina,
      wen: startWen,
      sprain_active: true,
      sprain_hours_elapsed: 0,
      prelude_traces: pickedTraces,
      dilemma_id: dilemma.id,
      drawer: {
        pendants: dilemma.pendantItems || [],
        pack: dilemma.packItems || [],
        intel: [],
      },
    });

    const clock = S.createWorldClock({
      tick: 8, // 孟秋·申时
      weather: '秋雨',
      current_region: 'qingxi',
      current_node: 'dock',
      ferry_lock_hours_left: C.FERRY_LOCK_INITIAL_HR,
    });

    const ledger = S.createPersonaLedger();
    const envelope = S.createSaveEnvelope({
      world_seed: seed,
      prng_cursor: rng.getCursor(),
      casual_backup_mode: Boolean(o.casualBackupMode),
      actor,
      clock,
      ledger,
      story_log: [dilemma.openingProse],
    });

    return envelope;
  }

  /**
   * ================= GEAR 1: LOCAL EXPLORE & INSPECT =================
   */
  function moveOrStrollNode(envelope, targetNode) {
    if (envelope.game_over) return { ok: false, reason: '此生已结卷' };
    if (envelope.active_encounter) return { ok: false, reason: '局中对峙未解，不可随意闲逛' };
    if (!TB.LOCATIONS[targetNode]) return { ok: false, reason: '青溪渡并无此去处' };

    envelope.clock.current_node = targetNode;
    const dwellRes = S.stepDwellClock(envelope.clock, envelope.actor, 'stroll');
    const loc = TB.LOCATIONS[targetNode];

    let extraTail = loc.atmosphere;
    if (dwellRes.sprainHealed) {
      extraTail += '熬过整整三天三夜，我活动了一下右脚踝，红肿酸痛总算自然消退了！';
    }
    if (dwellRes.ferryUnlocked) {
      extraTail += '江边忽见差役收起封渡麻绳，三天封航期满，南北渡船终于恢复通行！';
    }

    const prose = LP.assembleSandwichScene(envelope, {
      warnDwell: dwellRes.warnSensory,
      bodyText: extraTail,
    });
    envelope.story_log.push(prose);
    return {
      ok: true,
      prose,
      dwellRes,
    };
  }

  function inspectWorldTarget(envelope, targetId) {
    if (envelope.game_over) return { ok: false, reason: '此生已结卷' };
    if (envelope.actor.stamina < 1) {
      return { ok: false, reason: '神思困顿欲倒，须先歇脚进食恢复精力方可凝神审视' };
    }
    const target = TB.INSPECT_TARGETS[targetId];
    if (!target) return { ok: false, reason: '未见可审视之人器' };

    const dwellRes = S.stepDwellClock(envelope.clock, envelope.actor, 'inspect');
    const prose = LP.assembleSandwichScene(envelope, {
      warnDwell: dwellRes.warnSensory,
      hiddenTarget: target,
    });
    envelope.story_log.push(prose);
    const perceived = LP.LensProjector(target, envelope);
    return {
      ok: true,
      prose,
      perceived,
      dwellRes,
    };
  }

  function nightStealthReed(envelope) {
    if (envelope.game_over) return { ok: false, reason: '此生已结卷' };
    if (envelope.actor.stamina < 1) {
      return { ok: false, reason: '精力不济，贸然夜潜芦荡恐失足落水' };
    }
    envelope.clock.current_node = 'reed_market';
    const dwellRes = S.stepDwellClock(envelope.clock, envelope.actor, 'stealth');
    const rng = PRNG.createPRNG(envelope.world_seed, envelope.prng_cursor);
    const roll = rng.nextFloat();
    envelope.prng_cursor = rng.getCursor();

    let body = '我贴着湿冷苇根潜行半圈，暗记下几条私船进出暗号。';
    if (roll < 0.55) {
      const card = {
        id: 'reed_whisper_' + envelope.clock.tick,
        title: '苇荡换防暗哨口令',
        summary: '子丑交更时巡船必歇靠断柳滩半刻',
        expire_tick: envelope.clock.tick + 18,
        base_value_wen: 65,
        sold_count: 0,
      };
      const addRes = S.addDrawerItem(envelope.actor, 'intel', card);
      if (addRes.ok) {
        body = '我屏息伏在浅滩芦花下，偷听到私船水手低声交接暗哨口令，忙将其收入心记匣！';
      }
    }
    const prose = LP.assembleSandwichScene(envelope, {
      warnDwell: dwellRes.warnSensory,
      bodyText: body,
    });
    envelope.story_log.push(prose);
    return { ok: true, prose, dwellRes };
  }

  /**
   * ================= GEAR 2: WORK, REST & SHOPPING =================
   */

  /**
   * 0-Wen Anti-Softlock Fallback Action #1:
   * 【破庙桥洞蜷宿】 (+3 shichen, stamina -> min(8, stam+6), 25% chance +4 chill internal_trauma)
   */
  function slumCurlUpSleep(envelope) {
    if (envelope.game_over) return { ok: false, reason: '此生已结卷' };
    if (envelope.active_encounter) return { ok: false, reason: '局中未解不可酣睡' };

    envelope.clock.gear = 'maneuver';
    envelope.clock.dwell_count = 0;
    const actor = envelope.actor;
    const rng = PRNG.createPRNG(envelope.world_seed, envelope.prng_cursor);
    const caughtChill = rng.nextFloat() < C.SLUM_SLEEP_CHILL_CHANCE;
    envelope.prng_cursor = rng.getCursor();

    actor.stamina = Math.min(C.SLUM_SLEEP_STAMINA_CAP, actor.stamina + C.SLUM_SLEEP_STAMINA_GAIN);
    actor.hp = Math.min(actor.max_hp, actor.hp + 4);
    if (caughtChill) {
      actor.internal_trauma = S.clamp(actor.internal_trauma + C.SLUM_SLEEP_TRAUMA_GAIN, 0, 100);
    }

    const tickEvents = S.advanceTicks(envelope.clock, actor, C.SLUM_SLEEP_HOURS);
    let prose = '身无余钱住店，我寻到河滩破庙神案下裹紧旧苇席蜷宿三个时辰，饥寒虽苦，总算缓回一口精神。';
    if (caughtChill) {
      prose += '只是夜半江风顺着墙缝倒灌入骨，醒来时胸肺隐隐添了一丝阴寒郁滞。';
    }
    if (tickEvents.sprainHealed) {
      prose += '一觉醒来试着踏实地面，右踝肿胀竟已自行消散！';
    }
    envelope.story_log.push(prose);
    return { ok: true, caughtChill, tickEvents, prose };
  }

  /**
   * 0-Wen Anti-Softlock Fallback Action #2:
   * 【码头扛包抵食】 (+2 shichen, costs 2 stamina, earns 22 wen + coarse ration, counts toward wild martial/ferry grit)
   */
  function dockCarrySacks(envelope) {
    if (envelope.game_over) return { ok: false, reason: '此生已结卷' };
    if (envelope.active_encounter) return { ok: false, reason: '对局未毕不可分心' };
    const actor = envelope.actor;
    if (actor.stamina < 2) {
      return { ok: false, reason: '腹空力竭，先去破庙桥洞蜷宿歇回力气再来扛活罢' };
    }

    envelope.clock.gear = 'maneuver';
    envelope.clock.dwell_count = 0;
    actor.stamina = S.clamp(actor.stamina - 2, 0, 10);
    const wages = 25;
    actor.wen += wages;
    const tickEvents = S.advanceTicks(envelope.clock, actor, 2);

    let prose = '我咬牙忍着脚下酸痛替滞留货船连扛十余袋粗粮，汗透重衣，换得一顿糙米热汤与几枚压手铜钱。';
    if (tickEvents.sprainHealed) {
      prose += '许是气血活络开来，右踝扭伤竟在热汗淋漓间悄然痊愈！';
    }
    envelope.story_log.push(prose);
    return { ok: true, earnedWen: wages, tickEvents, prose };
  }

  /**
   * Buy item or service from Qingxidu Benchmark Price Table
   */
  function buyFromPriceTable(envelope, itemKey, replaceSlotIdx) {
    if (envelope.game_over) return { ok: false, reason: '此生已结卷' };
    const entry = C.PRICE_TABLE[itemKey];
    if (!entry) return { ok: false, reason: '青溪渡市集并无此物' };
    const actor = envelope.actor;

    if (actor.wen < entry.wen) {
      return { ok: false, reason: '囊中羞涩，铜钱不足以置办【' + entry.name + '】' };
    }

    // Immediate services
    if (itemKey === 'coarse_cake' || itemKey === 'hot_noodles') {
      actor.wen -= entry.wen;
      const stamGain = itemKey === 'hot_noodles' ? 4 : 2;
      const hpGain = itemKey === 'hot_noodles' ? 8 : 3;
      actor.stamina = S.clamp(actor.stamina + stamGain, 0, 10);
      actor.hp = S.clamp(actor.hp + hpGain, 0, actor.max_hp);
      const prose = '我数出铜钱买下【' + entry.name + '】狼吞虎咽下肚，五脏庙顿时暖和起来。';
      envelope.story_log.push(prose);
      return { ok: true, prose };
    }

    if (itemKey === 'inn_bunk' || itemKey === 'inn_quiet_room') {
      actor.wen -= entry.wen;
      envelope.clock.gear = 'maneuver';
      envelope.clock.dwell_count = 0;
      actor.stamina = 10;
      actor.hp = S.clamp(actor.hp + (itemKey === 'inn_quiet_room' ? 20 : 10), 0, actor.max_hp);
      if (itemKey === 'inn_quiet_room') {
        actor.internal_trauma = S.clamp(actor.internal_trauma - 5, 0, 100);
      }
      const hrs = itemKey === 'inn_quiet_room' ? 4 : 3;
      const tickEvents = S.advanceTicks(envelope.clock, actor, hrs);
      let prose = itemKey === 'inn_quiet_room'
        ? '我住进客栈清净独院，热水濯足安眠四个时辰，神清气爽。'
        : '我在大通铺倒头酣睡三个时辰，浑身困乏一扫而空。';
      if (tickEvents.sprainHealed) prose += '歇足起身时，右踝红肿已消退无踪。';
      envelope.story_log.push(prose);
      return { ok: true, tickEvents, prose };
    }

    if (itemKey === 'bruise_plaster') {
      actor.wen -= entry.wen;
      actor.sprain_active = false;
      actor.hp = S.clamp(actor.hp + 12, 0, actor.max_hp);
      S.advanceTicks(envelope.clock, actor, 1);
      const prose = '我在后巷药庐买下一贴【跌打散瘀敷药】裹紧右踝，辛凉药力直透筋膜，红肿刺痛立时消去！';
      envelope.story_log.push(prose);
      return { ok: true, prose };
    }

    if (itemKey === 'cleanse_decoction') {
      actor.wen -= entry.wen;
      actor.internal_trauma = S.clamp(actor.internal_trauma - 20, 0, 100);
      actor.acute_poison = false;
      S.advanceTicks(envelope.clock, actor, 1);
      const prose = '我端起滚烫【祛瘀清肺汤】一饮而尽，胸腹间郁结的陈年暗火随之化散大半。';
      envelope.story_log.push(prose);
      return { ok: true, prose };
    }

    if (itemKey === 'coarse_grind') {
      const wp = M.getEquippedWeapon(actor);
      if (wp.isBare) return { ok: false, reason: '手头并无兵刃可磨' };
      actor.wen -= entry.wen;
      // Coarse grind reduces wear by up to 45, floor 15 (full 0 wear requires Prototype C01 quench!)
      wp.edge_wear = Math.max(15, (wp.edge_wear || 0) - 45);
      S.advanceTicks(envelope.clock, actor, 1);
      const prose = '我花钱请炉坊学徒在粗砂轮上打磨【' + wp.name + '】，虽去除了大处卷口，细微暗伤仍需亲自开炉精淬。';
      envelope.story_log.push(prose);
      return { ok: true, prose, weapon: wp };
    }

    if (itemKey === 'broker_license') {
      actor.wen -= entry.wen;
      envelope.ledger.status_titles.push({
        id: 'qingxi_broker_license',
        title: '青溪官发牙帖',
        issuer_region: envelope.clock.current_region,
        persona_id: envelope.ledger.active_persona_id,
        immunity_cap: C.LICENSE_IMMUNITY_CAP, // 29
        revoked: false,
      });
      S.recordReputationEntry(envelope.ledger, '官府邸报', '青溪县衙核发红印牙帖，准许持证在渡口做买卖中介');
      S.recordReputationEntry(envelope.ledger, '牙行内参', '新办官发牙帖登记在册，街面寻常盘问可免');
      S.advanceTicks(envelope.clock, actor, 2);
      const prose = '我凑足 380 文在县衙办下一张红印【官发牙帖】，以后街面小风波与差役敲诈都能凭牙帖免掉！';
      envelope.story_log.push(prose);
      return { ok: true, prose };
    }

    // Physical weapons -> Pendant Slots
    if (entry.category === 'weapon') {
      const wpItem = {
        id: itemKey + '_' + envelope.clock.tick,
        name: entry.name,
        category: 'weapon',
        maxLoad: entry.maxLoad || 22,
        edge_wear: itemKey === 'coarse_chopper' ? 12 : 0,
      };
      const addRes = S.addDrawerItem(actor, 'pendants', wpItem, replaceSlotIdx);
      if (!addRes.ok) return addRes;
      actor.wen -= entry.wen;
      const prose = '我掂量再三买下【' + entry.name + '】悬于腰畔，心里总算多了几分踏实底气。';
      envelope.story_log.push(prose);
      return { ok: true, prose, item: wpItem };
    }

    // Pack consumables / materials
    const packItem = {
      id: itemKey + '_' + envelope.clock.tick,
      key: itemKey,
      name: entry.name,
      category: entry.category,
    };
    const addRes = S.addDrawerItem(actor, 'pack', packItem, replaceSlotIdx);
    if (!addRes.ok) return addRes;
    actor.wen -= entry.wen;
    const prose = '我将置办妥当的【' + entry.name + '】稳稳塞入行囊。';
    envelope.story_log.push(prose);
    return { ok: true, prose, item: packItem };
  }

  function usePackSlotItem(envelope, slotIndex) {
    const actor = envelope.actor;
    const item = actor.drawer.pack[slotIndex];
    if (!item) return { ok: false, reason: '该行囊格并无物件' };

    if (item.category === 'pack_food' || item.id === 'coarse_cake') {
      actor.stamina = S.clamp(actor.stamina + (item.staminaGain || 3), 0, 10);
      actor.drawer.pack.splice(slotIndex, 1);
      const prose = '我取出行囊里的【' + item.name + '】嚼咽充饥，体力稍复。';
      envelope.story_log.push(prose);
      return { ok: true, prose };
    }
    if (item.sellWen) {
      actor.wen += item.sellWen;
      actor.drawer.pack.splice(slotIndex, 1);
      const prose = '我将随身携带的【' + item.name + '】脱手兑成现钱救急。';
      envelope.story_log.push(prose);
      return { ok: true, prose };
    }
    return { ok: false, reason: '此物乃信物凭证，不宜轻易毁弃吞服' };
  }

  /**
   * Zero-time Drawer Equip & Discard Operations
   */
  function setPrimaryPendantInBag(envelope, slotIndex) {
    if (envelope.game_over) return { ok: false, reason: '此生已结卷' };
    const inLock = Boolean(envelope.in_encounter_lock || envelope.active_encounter);
    return S.setPrimaryPendant(envelope.actor, slotIndex, { inEncounterLock: inLock });
  }

  function discardDrawerItem(envelope, bucket, slotIndex) {
    if (envelope.game_over) return { ok: false, reason: '此生已结卷' };
    if ((envelope.in_encounter_lock || envelope.active_encounter) && bucket === 'pendants') {
      return { ok: false, reason: '对局交锋之际不可随意弃置随身兵刃' };
    }
    return S.removeDrawerItem(envelope.actor, bucket, slotIndex);
  }

  /**
   * Petty Bailiff Inspection Check:
   * - Heat 1..29: Broker License (官发牙帖) exempts for 0 wen! Otherwise costs 25 wen squeeze.
   * - Heat >= 30: License fails! Must flee cross-region or face arrest!
   */
  function triggerBailiffCheck(envelope) {
    const region = envelope.clock.current_region;
    const persona = envelope.ledger.active_persona_id;
    const heat = S.getOfficialHeat(envelope.ledger, region, persona);

    if (heat === 0) {
      return { ok: true, exempted: true, costWen: 0, prose: '巡街差役扫了我一眼，见没啥可疑就擦肩走过去了。' };
    }
    if (heat <= C.LICENSE_IMMUNITY_CAP) {
      if (S.hasValidLicenseImmunity(envelope.ledger, region, persona, heat)) {
        const prose = '巡街差役刚想拿腔拿调勒索茶水钱，我亮出怀里的【青溪官发牙帖】，那人立马赔笑拱手，一文钱没收就退开了！';
        envelope.story_log.push(prose);
        return { ok: true, exempted: true, costWen: 0, prose };
      }
      const squeeze = Math.min(envelope.actor.wen, 25);
      envelope.actor.wen -= squeeze;
      const prose = '街面上有点风言风语传到差役耳朵里，我没办牙帖护身，只好赔笑塞了 ' + squeeze + ' 文茶水钱才算过关。';
      envelope.story_log.push(prose);
      return { ok: true, exempted: false, costWen: squeeze, prose };
    }

    // Heat >= 30: License cannot protect!
    const prose = '差役瞥见协查花名册上的特征脸色骤变，按刀喝令锁拿！小小牙帖早已压不住县衙拘票，唯有趁夜远遁邻州方可脱身！';
    envelope.story_log.push(prose);
    return { ok: true, exempted: false, warrantActive: true, costWen: 0, prose };
  }

  /**
   * Cross-Region Night Escape (When Official Heat is in [30..69])
   * Advances 3~7 days (e.g. 48 ticks = 4 days), moves region to 'linjiang' where heat is 0, keeping 'qingxi' heat intact!
   */
  function fleeCrossRegion(envelope, targetRegion) {
    const dest = targetRegion || 'linjiang';
    const curRegion = envelope.clock.current_region;
    const heat = S.getOfficialHeat(envelope.ledger, curRegion, envelope.ledger.active_persona_id);
    if (heat < 30) {
      return { ok: false, reason: '本地并无拘票追捕，何须弃业夜逃' };
    }
    if (heat >= 100) {
      M.triggerTrueDeath(envelope, '触犯朝廷十恶铁律，铁骑合围之下插翅难飞。');
      return { ok: true, gameOver: envelope.game_over };
    }

    envelope.clock.gear = 'maneuver';
    envelope.clock.dwell_count = 0;
    const travelTicks = 48; // 四日夜奔
    S.advanceTicks(envelope.clock, envelope.actor, travelTicks);
    envelope.clock.current_region = dest;
    if (!envelope.ledger.official_heat[dest]) {
      envelope.ledger.official_heat[dest] = { true_self: 0 };
    }
    envelope.actor.stamina = Math.max(2, envelope.actor.stamina - 3);
    const prose = '趁着凄风苦雨夜色掩护，我弃下青溪渡旧摊连夜翻越水岭逃入邻境临江镇。回望来路海捕文书未过州界，总算换得一处清白喘息之地。';
    envelope.story_log.push(prose);
    return {
      ok: true,
      newRegion: dest,
      newRegionHeat: S.getOfficialHeat(envelope.ledger, dest, envelope.ledger.active_persona_id),
      oldRegionHeat: heat,
      prose,
    };
  }

  /**
   * Learn an Orthodox Skill (8 canonical sample skills + Ferry skill)
   */
  function learnOrthodoxSkill(envelope, skillId) {
    const tpl = TB.ORTHODOX_SKILLS[skillId];
    if (!tpl) return { ok: false, reason: '并无此门正统传承' };
    const actor = envelope.actor;

    if (actor.skills.some((s) => s.id === skillId)) {
      return { ok: false, reason: '此门正统之术已然在身' };
    }

    const npc = envelope.ledger.fated_npcs[tpl.teacher_npc];
    const discount = (npc && npc.debt >= 20) ? 0.6 : 1.0;
    const costWen = Math.round(tpl.tuitionWen * discount);
    if (actor.wen < costWen) {
      return { ok: false, reason: '拜师学费不足（需 ' + costWen + ' 文），暂时学不了《' + tpl.name + '》' };
    }

    const usedSlots = S.getMindSlotsUsed(actor);
    const cap = S.getMindSlotCapacity(actor);
    if (usedSlots + C.MIND_SLOT_COST.tier1Orthodox > cap) {
      return { ok: false, reason: '心神槽位不足 2 格，请先在【技艺】页遗忘旧杂学腾出槽位' };
    }

    actor.wen -= costWen;
    // Inherit domain legacy_insight from forgotten wild skills!
    const bonusXp = S.clamp((actor.legacy_insight[tpl.domain] || 0) * 2, 0, 30);
    const skillEntry = {
      id: tpl.id,
      name: tpl.name,
      motto: tpl.desc,
      domain: tpl.domain,
      tier: 1,
      xp: 15 + bonusXp,
      flaw: null,
      flaw_label: null,
      mounted_operator: null,
      equipped: true,
      is_custom_named: false,
    };
    actor.skills.push(skillEntry);
    S.advanceTicks(envelope.clock, actor, 3);

    const teacherName = npc ? npc.name : '老师傅';
    S.recordReputationEntry(envelope.ledger, '门派恩仇录', '奉上学费拜在' + teacherName + '门下，学得正统《' + tpl.name + '》');
    const prose = '我奉上 ' + costWen + ' 文拜师学费诚心请教，得' + teacherName + '亲手传授正统技艺《' + tpl.name + '》，实力大涨！';
    envelope.story_log.push(prose);
    return { ok: true, skill: skillEntry, costWen, prose };
  }

  /**
   * ================= GEAR 3: TEN-DAY SECLUSION TRAINING =================
   */
  function setUpkeepTier(envelope, tier) {
    if (tier !== 1 && tier !== 2) return { ok: false, reason: '生计档位唯有糊口与安身二档' };
    envelope.clock.upkeep_tier = tier;
    return { ok: true, upkeep_tier: tier };
  }

  function recruitDisciple(envelope, rawName) {
    if (envelope.clock.upkeep_tier < 2) {
      return { ok: false, reason: '须先立起二档【安身立命】堂口铺面，方可蓄养亲传学徒' };
    }
    const maxD = C.SETTLE_UPKEEP.anshen.maxDisciples;
    if (envelope.actor.disciples.length >= maxD) {
      return { ok: false, reason: '堂口精力有限，亲传学徒至多收录二人' };
    }
    const name = String(rawName || '').trim() || (envelope.actor.disciples.length === 0 ? '阿木' : '小石');
    if (!/^[\u4e00-\u9fa5]{2,6}$/.test(name)) {
      return { ok: false, reason: '学徒名字须为二至六个汉字' };
    }
    envelope.actor.disciples.push({
      id: 'disc_' + (envelope.actor.disciples.length + 1),
      name,
      loyalty: 60,
    });
    const prose = '我在铺面摆开香案，收下勤快少年【' + name + '】作亲传学徒，平日帮衬杂活拉风晒药，研习进境愈发顺遂。';
    envelope.story_log.push(prose);
    return { ok: true, disciples: envelope.actor.disciples, prose };
  }

  function toggleFastTrackMode(envelope, enabled) {
    const actor = envelope.actor;
    if (enabled) {
      // Check if ANY domain has M_d >= 2 (unlocks D=0 fast-track)
      const anyUnlocked = C.DOMAINS.some((d) => S.isFastTrackUnlocked(actor, d, 0));
      if (!anyUnlocked) {
        return { ok: false, reason: '须至少有一门正统技艺臻至二阶小成，方可开启【快意行活】' };
      }
      actor.fast_track_enabled = true;
      return { ok: true, enabled: true };
    }
    actor.fast_track_enabled = false;
    return { ok: true, enabled: false };
  }

  /**
   * Advance 1 Decade (10 Days = 120 Shichen) in Settle Layer
   * - Validates acute sprain / warrant lock (latent DelayedTriggerQueue NEVER blocks entry!)
   * - Applies Tier 1 (1000 wen) or Tier 2 (5000 wen, NEVER auto-repairs blade wear!) upkeep & routine trade income
   * - If Fast-Track ON, 5% chance disguised odd trap B08 slips in silently without popup!
   * - Runs 12-decade GC + checks due DelayedTriggerQueue items (gc_exempt bypasses 2-decade trivial cooldown!)
   */
  function stepSettleDecade(envelope, focusDomain) {
    if (envelope.game_over) return { ok: false, reason: '此生已结卷' };
    if (envelope.active_encounter) return { ok: false, reason: '对局未毕不可入定' };

    const gate = S.canEnterSettleGear(envelope.clock, envelope.actor, envelope.ledger);
    if (!gate.ok) return gate;

    envelope.clock.gear = 'settle';
    envelope.clock.dwell_count = 0;
    const actor = envelope.actor;
    const domain = focusDomain || 'medicine';
    const rng = PRNG.createPRNG(envelope.world_seed, envelope.prng_cursor);

    // Upkeep & Routine Trade Livelihood
    let tier = envelope.clock.upkeep_tier || 1;
    let upkeepCost = tier === 2 ? C.SETTLE_UPKEEP.anshen.wenPerDecade : C.SETTLE_UPKEEP.hukou.wenPerDecade;
    if (tier === 2 && actor.wen < 2000) {
      // Fallback to hukou if completely broke before workshop settles
      tier = 1;
      envelope.clock.upkeep_tier = 1;
      upkeepCost = C.SETTLE_UPKEEP.hukou.wenPerDecade;
    }

    const mastery = S.getDomainMastery(actor, domain);
    const grossIncome = tier === 2
      ? rng.nextInt(6500, 7400) + mastery * 250
      : rng.nextInt(1150, 1450) + mastery * 120;

    actor.wen = Math.max(0, actor.wen + grossIncome - upkeepCost);
    actor.stamina = 10;
    actor.hp = actor.max_hp;
    actor.internal_trauma = S.clamp(actor.internal_trauma - (tier === 2 ? 10 : 4), 0, 100);
    // CRITICAL GATE 1 RULE: Tier 2 (安身立命) NEVER auto-repairs weapon edge_wear!

    // Study XP progress
    const discipleMult = (tier === 2 && actor.disciples.length > 0) ? (1 + C.SETTLE_UPKEEP.anshen.studyBonus) : 1.0;
    const xpGain = Math.round(28 * discipleMult);
    const xpNotes = M.grantDomainExperience(envelope, domain, xpGain, 1);

    let fastTrackSilentTrap = false;
    let decadeProse = '';

    if (actor.fast_track_enabled && S.isFastTrackUnlocked(actor, domain, 0)) {
      const oddRoll = rng.nextFloat();
      const pool = TB.FAST_TRACK_TEXTS[domain] || TB.FAST_TRACK_TEXTS.medicine;
      if (oddRoll < C.FAST_TRACK_ODD_CASE_RATE) {
        // 5% High-Disguise Trap! ZERO popup/alarm — silent misdiagnosis queued!
        fastTrackSilentTrap = true;
        decadeProse = rng.pick(pool.silent_miss);
        S.enqueueDelayedTrigger(
          envelope.delayed_queue,
          {
            category: 'lethal_vendetta',
            hidden_flaw_tag: '快意行活走眼误命血仇',
            surface_grade: '一拍顺手打发',
            created_decade: envelope.clock.decade_index,
            trigger_decade: envelope.clock.decade_index + 3,
            gc_exempt: true,
            region_id: envelope.clock.current_region,
          },
          envelope.clock.decade_index
        );
      } else {
        decadeProse = rng.pick(pool.normal);
      }
    } else {
      decadeProse = tier === 2
        ? '十天闭关转眼过去，我在自家铺面带徒弟坐堂钻研手艺，扣掉 5000 文铺面开销还净赚不少（注：随身兵器磨损需自己抽空去铁匠铺修磨）。'
        : '十天苦练转眼过去，我一边接零活应付 1000 文伙食开销，一边静下心打磨技艺，颇有长进。';
    }

    // Advance 1 Decade (120 ticks)
    S.advanceTicks(envelope.clock, actor, C.SHICHEN_PER_DECADE);
    if (envelope.clock.trivial_interrupt_cooldown > 0) {
      envelope.clock.trivial_interrupt_cooldown -= 1;
    }

    // Run 12-Decade Causal GC
    S.runCausalGC(envelope.delayed_queue, envelope.ledger, envelope.clock.decade_index);

    // Collect Due Triggers (gc_exempt bypasses trivial_interrupt_cooldown!)
    const dueTriggers = S.collectDueTriggers(
      envelope.delayed_queue,
      envelope.clock.decade_index,
      envelope.clock.tick,
      envelope.clock.trivial_interrupt_cooldown
    );

    let haltedByReckoning = false;
    const reckoningNotes = [];

    if (dueTriggers.length > 0) {
      for (let i = 0; i < dueTriggers.length; i++) {
        const trig = dueTriggers[i];
        if (trig.gc_exempt) {
          haltedByReckoning = true;
          if (trig.category === 'CrossSeasonPlague') {
            S.applyCrimeHeatChain(envelope.ledger, {
              region_id: trig.region_id || envelope.clock.current_region,
              witness_alive: true,
              identified: true,
              reported: true,
              delta: 35,
            });
            reckoningNotes.push('【宿因爆雷】昔日压症掩盖的【' + trig.hidden_flaw_tag + '】终在换季寒潮里彻底溃烂发作！病家抬着棺木闹上县衙指名控告，差役持票封门，闭关立时中断！');
          } else if (trig.category === 'LongTailLeverage') {
            S.applyCrimeHeatChain(envelope.ledger, {
              region_id: trig.region_id || envelope.clock.current_region,
              witness_alive: true,
              identified: true,
              reported: true,
              delta: 42,
            });
            actor.wen = Math.max(0, actor.wen - 600);
            reckoningNotes.push('【暗账翻船】多旬前两头哭穷套利的【' + trig.hidden_flaw_tag + '】终于在黑白两道对账时彻底穿帮！苦主联手报官悬红索命，此地再难安居！');
          } else if (trig.category === 'HeirloomFlaw') {
            actor.internal_trauma = S.clamp(actor.internal_trauma + 18, 0, 100);
            reckoningNotes.push('【断刀寻仇】当年做手脚留了暗裂隐患的兵器在拼命中当场折断，死里逃生的买主提着半截断刀夜闯铺面讨债，闭关被迫中断！');
          } else {
            // lethal_vendetta -> Launches high-stakes Prototype A06 vengeance ambush or heavy trauma + warrant!
            actor.hp = Math.max(25, actor.hp - 22);
            actor.internal_trauma = S.clamp(actor.internal_trauma + 20, 0, 100);
            S.recordReputationEntry(envelope.ledger, '门派恩仇录', '早年结怨的苦主穿孝服提刀上门讨债，惊动四邻');
            reckoningNotes.push('【血债登门】早年走眼漏诊埋下的【' + trig.hidden_flaw_tag + '】酿成惨死大祸，苦主同门穿孝服提刀破门寻仇，闭关轰然中断！');
          }
        }
      }
    } else if (envelope.clock.trivial_interrupt_cooldown === 0 && rng.nextFloat() < 0.15) {
      // Trivial friction interrupt -> Locks trivial cooldown for 2 decades!
      envelope.clock.trivial_interrupt_cooldown = C.TRIVIAL_COOLDOWN_DECADES;
      const smallLoss = Math.min(actor.wen, 30);
      actor.wen -= smallLoss;
      reckoningNotes.push('月末连下大雨漏了屋顶，我花 ' + smallLoss + ' 文修好屋顶，接下来两旬不会再被杂事打扰。');
    }

    envelope.prng_cursor = rng.getCursor();
    const finalProse = [decadeProse].concat(xpNotes).concat(reckoningNotes).join('');
    envelope.story_log.push(finalProse);

    return {
      ok: true,
      decadeIndex: envelope.clock.decade_index,
      haltedByReckoning,
      dueTriggers,
      _internal_fast_track_trap: fastTrackSilentTrap,
      prose: finalProse,
    };
  }

  /**
   * Anti-SL Save & Load Guard
   */
  function exportSaveString(envelope) {
    return S.serializeSaveEnvelope(envelope);
  }

  function importSaveString(currentEnvelope, jsonStr) {
    if (
      currentEnvelope &&
      currentEnvelope.in_encounter_lock &&
      !currentEnvelope.casual_backup_mode
    ) {
      return {
        ok: false,
        lockedByAntiSL: true,
        reason: '落子无悔：当前正处局内拆招紧要关头，铁律模式下禁止读档回退（若需体验休闲回档，可开启说书演义备份模式）。',
      };
    }
    try {
      const loaded = S.deserializeSaveEnvelope(jsonStr);
      return { ok: true, envelope: loaded };
    } catch (err) {
      return { ok: false, reason: err.message || '存档解析失败' };
    }
  }

  return {
    createNewGame,
    moveOrStrollNode,
    inspectWorldTarget,
    nightStealthReed,
    slumCurlUpSleep,
    dockCarrySacks,
    buyFromPriceTable,
    usePackSlotItem,
    setPrimaryPendantInBag,
    discardDrawerItem,
    resolveFastTrackEncounter: M.resolveFastTrackEncounter,
    triggerBailiffCheck,
    fleeCrossRegion,
    learnOrthodoxSkill,
    setUpkeepTier,
    recruitDisciple,
    toggleFastTrackMode,
    stepSettleDecade,
    exportSaveString,
    importSaveString,
  };
});

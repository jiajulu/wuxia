(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(
      require('./constants'),
      require('./prng'),
      require('./schemas'),
      require('./text_bank'),
      require('./lens_projector'),
      require('./encounters_data')
    );
  } else {
    root.Jianghu = root.Jianghu || {};
    Object.assign(
      root.Jianghu,
      factory(root.Jianghu, root.Jianghu, root.Jianghu, root.Jianghu, root.Jianghu, root.Jianghu)
    );
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (C, PRNG, S, TB, LP, ED) {
  'use strict';

  function getEquippedWeapon(actor) {
    const pendants = actor.drawer && Array.isArray(actor.drawer.pendants) ? actor.drawer.pendants : [];
    const weapon = pendants.find((p) => p && p.category === 'weapon');
    if (!weapon) {
      return {
        id: 'bare_fists',
        name: '赤手肉掌',
        maxLoad: 10,
        edge_wear: 0,
        isBare: true,
      };
    }
    return weapon;
  }

  function getWeaponEffectiveMaxLoad(weapon) {
    if (!weapon || weapon.isBare) return 10;
    const base = weapon.maxLoad || 22;
    if ((weapon.edge_wear || 0) >= 100) {
      return Math.max(8, Math.floor(base * 0.5));
    }
    return base;
  }

  /**
   * Grant Domain XP & Wild Trial Progress
   * - Unlearned white-body after 2~3 trials awakens Tier-0 Wild Skill (and sets pending_inscription!)
   * - Orthodox Tier 1 skill at XP >= 100 promotes to Tier 2 and unlocks its Meta-Operator!
   */
  function grantDomainExperience(envelope, domain, xpGain, trialCount) {
    const actor = envelope.actor;
    const events = [];
    const activeSkill = S.getDomainActiveSkill(actor, domain);

    if (activeSkill) {
      activeSkill.xp = (activeSkill.xp || 0) + xpGain;
      if (activeSkill.tier === 1 && activeSkill.xp >= 100) {
        activeSkill.tier = 2;
        activeSkill.xp = 100;
        actor.unread_insights = (actor.unread_insights || 0) + 1;
        S.recordReputationEntry(envelope.ledger, '瓦舍说书', '茶馆闲聊提起青溪渡新出了一位手艺精通的人物');
        const tpl = TB.ORTHODOX_SKILLS[activeSkill.id];
        if (tpl && tpl.unlock_op_at_tier2 && !actor.unlocked_operators.includes(tpl.unlock_op_at_tier2)) {
          actor.unlocked_operators.push(tpl.unlock_op_at_tier2);
          const opMeta = TB.OPERATORS_CATALOG[tpl.unlock_op_at_tier2];
          events.push('【技艺精进】《' + activeSkill.name + '》升至正统 2 阶，并领悟跨行当算子【' + (opMeta ? opMeta.name : '') + '】（可在【技艺】页装配）！');
        } else {
          events.push('【技艺精进】《' + activeSkill.name + '》升至正统 2 阶！');
        }
      }
      return events;
    }

    // No active skill in this domain -> accumulate wild_trials!
    const inc = trialCount != null ? trialCount : 1;
    actor.wild_trials[domain] = (actor.wild_trials[domain] || 0) + inc;
    const hasAnyDomainSkill = actor.skills.some((s) => s.domain === domain);

    if (!hasAnyDomainSkill && actor.wild_trials[domain] >= 2) {
      const wildTpl = TB.WILD_SKILL_TEMPLATES[domain];
      if (wildTpl) {
        const usedSlots = S.getMindSlotsUsed(actor);
        const cap = S.getMindSlotCapacity(actor);
        const canEquip = (usedSlots + C.MIND_SLOT_COST.tier0Wild) <= cap;
        const newSkill = {
          id: wildTpl.template_id,
          name: wildTpl.default_name,
          motto: wildTpl.default_motto,
          domain,
          tier: 0,
          xp: 20,
          flaw: wildTpl.flaw_id,
          flaw_label: wildTpl.flaw_label,
          mounted_operator: null,
          equipped: canEquip,
          is_custom_named: false,
        };
        actor.skills.push(newSkill);
        actor.unread_insights = (actor.unread_insights || 0) + 1;
        S.recordReputationEntry(envelope.ledger, '瓦舍说书', '渡口传闻有外乡人在实战摸爬滚打中自己悟出了实用野路招数');
        envelope.pending_inscription = {
          kind: 'wild_skill',
          target_id: newSkill.id,
          domain,
          default_name: wildTpl.default_name,
          default_motto: wildTpl.default_motto,
          random_names: wildTpl.random_names,
        };
        events.push('【实战自悟】几番摸爬滚打下来，我琢磨出野路子技艺《' + newSkill.name + '》（附小毛病【' + wildTpl.flaw_label + '】），可为它起个顺手名字！');
      }
    }
    return events;
  }

  /**
   * Validate & Apply Custom Inscription (2~8 Chinese characters + <=20 chars motto, ZERO stat effect!)
   */
  function validateAndApplyInscription(envelope, rawName, rawMotto, useRandom) {
    const pending = envelope.pending_inscription;
    if (!pending) return { ok: false, reason: '当前并无待铭刻之术器' };

    let chosenRawName = rawName;
    if (useRandom && Array.isArray(pending.random_names) && pending.random_names.length > 0) {
      const rng = PRNG.createPRNG(envelope.world_seed, envelope.prng_cursor);
      chosenRawName = rng.pick(pending.random_names);
      envelope.prng_cursor = rng.getCursor();
    }

    const name = String(chosenRawName || '').trim();
    const motto = String(rawMotto || '').trim();
    if (!/^[\u4e00-\u9fa5]{2,8}$/.test(name)) {
      return { ok: false, reason: '名号须为二至八个纯汉字，不可夹杂数字或异符' };
    }
    if (motto.length > 20 || /你/.test(motto) || /[0-9]/.test(motto)) {
      return { ok: false, reason: '立意箴言须在二十字以内，且守第一人称古风规制' };
    }

    if (pending.kind === 'wild_skill' || pending.kind === 'graft_skill') {
      const sk = envelope.actor.skills.find((s) => s.id === pending.target_id);
      if (sk) {
        sk.name = name;
        sk.motto = motto || pending.default_motto;
        sk.is_custom_named = true;
      }
    } else if (pending.kind === 'forged_weapon') {
      const wp = envelope.actor.drawer.pendants.find((p) => p.id === pending.target_id);
      if (wp) {
        wp.name = name;
        wp.motto = motto || '寒芒敛匣，寸险护身';
        wp.is_custom_named = true;
      }
    }

    envelope.pending_inscription = null;
    return { ok: true, name, motto };
  }

  /**
   * Start any of the 25 Encounters (A / B / C / D)
   * Note: Prototype A NEVER skips under Fast-Track!
   * For B / C / D, if actor.fast_track_enabled && isFastTrackUnlocked(actor, domain, difficulty),
   * caller can invoke resolveFastTrackEncounter instead, or run full encounter.
   */
  function startEncounter(envelope, encounterId, instanceSuffix) {
    const tpl = ED.getEncounterById(encounterId);
    if (!tpl) return { ok: false, reason: '未寻见对应局盘' };

    const instanceId = encounterId + '_' + (instanceSuffix != null ? instanceSuffix : envelope.clock.tick);
    envelope.in_encounter_lock = true;

    if (tpl.type === 'A') {
      const state = {
        instance_id: instanceId,
        encounter_id: tpl.id,
        type: 'A',
        title: tpl.title,
        domain: 'martial',
        stakes_tier: tpl.stakes_tier,
        beat: 1,
        distance: tpl.init_distance,
        optimal_distance: tpl.optimal_distance,
        retreat: tpl.init_retreat,
        qi: C.COMBAT_QI_FLOW.init, // 2
        self_flaw: 0,
        last_move: null,
        repeat_count: 0,
        crisis_prompt: false,
        enemy: {
          name: tpl.enemy.name,
          tier: tpl.enemy.tier,
          hp: tpl.enemy.hp,
          max_hp: tpl.enemy.max_hp,
          attack_force: tpl.enemy.attack_force,
          max_load: tpl.enemy.max_load,
          edge_wear: tpl.enemy.edge_wear,
          eye: tpl.enemy.eye,
          flaw: 0,
          retreat: 2,
          last_move: null,
        },
        next_enemy_intent: null,
        op05_hint: null,
        log: [tpl.intro_prose],
      };
      prepareProtoANextBeat(envelope, tpl, state);
      envelope.active_encounter = state;
      return { ok: true, state };
    }

    if (tpl.type === 'B') {
      // Pin true cause T via hash(world_seed, instance_id)!
      const trueIdx = PRNG.hashRangeInt(envelope.world_seed, instanceId + ':T', 0, tpl.candidates.length - 1);
      const maxW = C.PROTO_B_WINDOWS[tpl.difficulty] != null ? C.PROTO_B_WINDOWS[tpl.difficulty] : 3;
      const state = {
        instance_id: instanceId,
        encounter_id: tpl.id,
        type: 'B',
        title: tpl.title,
        domain: tpl.domain,
        difficulty: tpl.difficulty,
        window_left: maxW,
        max_window: maxW,
        true_cause_id: tpl.candidates[trueIdx].id, // Hidden from LensProjector!
        remaining_candidate_ids: tpl.candidates.map((c) => c.id),
        probed: false,
        dosed: false,
        discovered_clues: [],
        log: [tpl.intro_prose],
      };
      envelope.active_encounter = state;
      return { ok: true, state };
    }

    if (tpl.type === 'C') {
      // Pin S_max in [70, 88] via hash(world_seed, instance_id)!
      const sMax = PRNG.hashRangeInt(
        envelope.world_seed,
        instanceId + ':SMAX',
        C.PROTO_C_S_MAX_RANGE[0],
        C.PROTO_C_S_MAX_RANGE[1]
      );
      const bandOffset = PRNG.hashRangeInt(envelope.world_seed, instanceId + ':BOFF', 0, 10);
      const state = {
        instance_id: instanceId,
        encounter_id: tpl.id,
        type: 'C',
        title: tpl.title,
        domain: tpl.domain,
        difficulty: tpl.difficulty,
        quality: 0,
        stress: 0,
        s_max: sMax, // Hidden from UI; projected via LensProjector fuzzy_band!
        band_offset: bandOffset,
        target_q: tpl.target_q,
        master_q: tpl.master_q,
        relief_used: 0,
        op01_used: false,
        op04_used: false,
        op04_lock_this_beat: false,
        beat: 1,
        log: [tpl.intro_prose],
      };
      envelope.active_encounter = state;
      return { ok: true, state };
    }

    if (tpl.type === 'D') {
      const state = {
        instance_id: instanceId,
        encounter_id: tpl.id,
        type: 'D',
        title: tpl.title,
        domain: 'intel',
        difficulty: tpl.difficulty,
        probed: false,
        intel_recorded: false,
        parties: S.deepClone(tpl.parties), // Exposed in 2+5+4 drawer with <=6 char demand_tag!
        log: [tpl.intro_prose],
      };
      envelope.active_encounter = state;
      return { ok: true, state };
    }

    return { ok: false, reason: '未知拓扑类型' };
  }

  /**
   * Manual Fast-Track (【快意行活】) One-Beat Resolution for B / C / D
   * - Never triggers on Prototype A!
   * - Eye suffers -3 penalty & active operators disabled.
   * - If encounter.disguise > fastEye (or 5% disguised odd trap B08 slips in),
   *   NO popup warning! Silently misjudges, collects surface copper, and pushes gc_exempt trigger into DelayedTriggerQueue!
   */
  function resolveFastTrackEncounter(envelope, encounterId) {
    const tpl = ED.getEncounterById(encounterId);
    if (!tpl) return { ok: false, reason: '未寻见局盘' };
    if (tpl.type === 'A') {
      return { ok: false, reason: '贴身拆招凶险万分，绝不可快意略过' };
    }
    const actor = envelope.actor;
    if (!actor.fast_track_enabled || !S.isFastTrackUnlocked(actor, tpl.domain, tpl.difficulty)) {
      return { ok: false, reason: '当前未满足快意行活开启条件' };
    }

    const rng = PRNG.createPRNG(envelope.world_seed, envelope.prng_cursor);
    const fastEye = S.getEffectiveEye(actor, tpl.domain, { fastTrack: true });
    const disguise = tpl.disguise != null ? tpl.disguise : 0;
    const pool = TB.FAST_TRACK_TEXTS[tpl.domain] || TB.FAST_TRACK_TEXTS.medicine;

    let silentMiss = false;
    if (disguise > fastEye) {
      silentMiss = true;
    }

    let line;
    let earnedWen = tpl.reward_wen || 100;
    if (silentMiss) {
      line = rng.pick(pool.silent_miss);
      earnedWen = tpl.coverup_wen || earnedWen;
      const dark = tpl.dark_door || {
        category: 'lethal_vendetta',
        hidden_flaw_tag: '快意走眼暗门反噬',
        delay_decades: 3,
      };
      S.enqueueDelayedTrigger(
        envelope.delayed_queue,
        {
          category: dark.category,
          hidden_flaw_tag: dark.hidden_flaw_tag,
          surface_grade: '快意顺手结清',
          created_decade: envelope.clock.decade_index,
          trigger_decade: envelope.clock.decade_index + (dark.delay_decades || 3),
          gc_exempt: true,
          region_id: envelope.clock.current_region,
        },
        envelope.clock.decade_index
      );
    } else {
      line = rng.pick(pool.normal);
    }

    actor.wen += earnedWen;
    S.advanceTicks(envelope.clock, actor, 1);
    envelope.prng_cursor = rng.getCursor();
    envelope.story_log.push(line);

    return {
      ok: true,
      fastTracked: true,
      // Note: silentMiss is returned ONLY for headless test assertions; UI renders ONLY `line` without any warning!
      _internal_silent_miss: silentMiss,
      prose: line,
      earnedWen,
    };
  }

  /**
   * ================= PROTOTYPE A: DUAL-BLIND EXCHANGE =================
   */
  function getValidEnemyMoves(state) {
    const moves = state.distance >= 3 ? ['parry', 'feint'] : ['rush', 'parry', 'feint'];
    if (state.enemy.retreat > 0 && state.distance < 3) {
      moves.push('reposition');
    }
    return moves;
  }

  function prepareProtoANextBeat(envelope, tpl, state) {
    const rng = PRNG.createPRNG(envelope.world_seed, envelope.prng_cursor);
    const validMoves = getValidEnemyMoves(state);
    const weights = validMoves.map((m) => {
      let w = (tpl.enemy.weights && tpl.enemy.weights[m]) || 20;
      // Avoid stale repeat slightly unless aggressive
      if (state.enemy.last_move === m) w = Math.max(5, Math.floor(w * 0.6));
      // If player has Old Force flaw, enemy leans toward countering player's repeated move!
      if (state.repeat_count >= 1 && state.last_move) {
        const counterMap = { rush: 'parry', parry: 'feint', feint: 'rush', reposition: 'rush' };
        if (counterMap[state.last_move] === m) w = Math.floor(w * 1.6);
      }
      return w;
    });

    const totalW = weights.reduce((a, b) => a + b, 0);
    let roll = rng.nextInt(1, totalW);
    let chosen = validMoves[0];
    for (let i = 0; i < validMoves.length; i++) {
      roll -= weights[i];
      if (roll <= 0) {
        chosen = validMoves[i];
        break;
      }
    }
    state.next_enemy_intent = chosen;

    // Plain-spoken pre-beat intent warning for UI .opponent overlay
    const myEye = S.getEffectiveEye(envelope.actor, 'martial');
    const counterHints = {
      rush: '用【横刀格挡】可克制',
      parry: '用【虚晃变招】可破防',
      feint: '用【猛扑抢攻】可克制',
      reposition: '正要后退，可【猛扑抢攻】贴近',
    };
    if (myEye >= state.enemy.eye || state.enemy.flaw >= 1) {
      const rawTell = (tpl.enemy.tells && tpl.enemy.tells[chosen]) || (state.enemy.name + '准备出招');
      state.intent_warning = rawTell + '！' + (counterHints[chosen] || '');
    } else {
      state.intent_warning = state.enemy.name + '招式老辣（眼力 ' + state.enemy.eye + ' 高于我的 ' + myEye + '），看不清起手虚实，建议先格挡或试探！';
    }

    // OP-05 听微知著 pre-beat perception guardrail!
    state.op05_hint = null;
    if (S.hasMountedOperator(envelope.actor, 'martial', 'OP-05')) {
      if (validMoves.length >= 3) {
        const wrongOptions = validMoves.filter((m) => m !== chosen);
        const ruledOut = rng.pick(wrongOptions);
        const moveNames = { rush: '猛扑抢攻', parry: '横刀格挡', feint: '虚晃变招', reposition: '调整步位' };
        state.op05_hint = '【听微知著】看呼吸步法，对手这回合肯定不会用【' + moveNames[ruledOut] + '】。';
      } else {
        // <= 2 valid moves guardrail: ONLY tendency word, NEVER 100% deterministic exclusion!
        state.op05_hint = (chosen === 'rush' || chosen === 'feint')
          ? '【听微知著】对手退路已尽，气机似偏于主动抢攻或虚晃。'
          : '【听微知著】对手架势收敛，气机似在防守格挡与变招之间。';
      }
    }

    envelope.prng_cursor = rng.getCursor();
  }

  function isCliffFinisherReady(actor, state) {
    if (Math.abs(state.distance - state.optimal_distance) > 1) return false;
    const myTier = S.getDomainMastery(actor, 'martial');
    const crossTierHigher = state.enemy.tier > myTier + 1;
    if (crossTierHigher) {
      return state.enemy.flaw >= 4 || (state.enemy.flaw >= 3 && state.qi >= 5);
    }
    return (state.enemy.flaw >= C.CLIFF_FLAW_GATE && state.qi >= C.CLIFF_QI_GATE) || state.enemy.flaw >= 3;
  }

  function stepProtoA(envelope, action, actionParam) {
    const state = envelope.active_encounter;
    if (!state || state.type !== 'A') return { ok: false, reason: '当前不在双盲拆招局中' };
    const tpl = ED.getEncounterById(state.encounter_id);
    const actor = envelope.actor;
    const weapon = getEquippedWeapon(actor);
    const effMaxLoad = getWeaponEffectiveMaxLoad(weapon);

    // Handle Tier-2 Crisis Survival Choice (认栽求活 vs 死战到底)
    if (state.crisis_prompt) {
      if (action === 'yield_survive') {
        const lostWen = Math.floor(actor.wen * 0.5);
        actor.wen = Math.max(0, actor.wen - lostWen);
        actor.hp = Math.max(15, actor.hp);
        actor.internal_trauma = S.clamp(actor.internal_trauma + 18, 0, 100);
        const msg = tpl.yield_prose || '我拼着脏腑受创弃财滚入暗水，总算捡回一条性命。';
        const xpNotes = grantDomainExperience(envelope, 'martial', 15, 1);
        finishEncounterCleanly(envelope, msg, xpNotes);
        return { ok: true, finished: true, outcome: 'yield_survived', prose: msg };
      }
      if (action === 'fight_to_death') {
        state.crisis_prompt = false;
        state.stakes_tier = 3; // Escalated to fight to the death!
        actor.hp = Math.max(12, actor.hp);
        state.log.push('我抹去嘴角鲜血死死攥紧兵刃，今日纵是横尸当场亦绝不退让半步！');
        return { ok: true, finished: false, state };
      }
      return { ok: false, reason: '生死一线，须先抉择认栽求活抑或死战到底' };
    }

    // Voluntary Tier-1 / Tier-2 surrender mid-fight
    if (action === 'yield_survive' && state.stakes_tier <= 2) {
      if (state.stakes_tier === 1) {
        const lost = Math.min(actor.wen, 18);
        actor.wen -= lost;
        const msg = tpl.lose_tier1_prose || '我自知势弱，丢下几枚铜钱抽身退开。';
        const xpNotes = grantDomainExperience(envelope, 'martial', 10, 1);
        finishEncounterCleanly(envelope, msg, xpNotes);
        return { ok: true, finished: true, outcome: 'tier1_concede', prose: msg };
      }
      const lost = Math.floor(actor.wen * 0.5);
      actor.wen -= lost;
      actor.internal_trauma = S.clamp(actor.internal_trauma + 16, 0, 100);
      actor.hp = Math.max(15, actor.hp);
      const msg = tpl.yield_prose || '我弃下财物翻身滚落暗滩，忍着内腑剧痛脱身保命。';
      const xpNotes = grantDomainExperience(envelope, 'martial', 15, 1);
      finishEncounterCleanly(envelope, msg, xpNotes);
      return { ok: true, finished: true, outcome: 'yield_survived', prose: msg };
    }

    // Cliff Finisher!
    if (action === 'cliff_finish') {
      if (!isCliffFinisherReady(actor, state)) {
        return { ok: false, reason: '敌方破绽或自身气机未足，尚难一击断崖破局' };
      }
      state.enemy.hp = 0;
      actor.wen += tpl.reward_wen;
      S.advanceTicks(envelope.clock, actor, 1);
      if (tpl.npc_id) {
        S.recordNpcImprint(
          envelope.ledger,
          tpl.npc_id,
          { tag: tpl.title + '破局', detail: '于' + tpl.title + '干净利落破敌解围', weight: 70 },
          18,
          12,
          envelope.clock.tick
        );
      }
      const xpNotes = grantDomainExperience(envelope, 'martial', 40, 1);
      const winMsg = '断崖破局！趁敌连露破绽气机溃散，我欺入寸许死角雷霆一击定鼎胜局！' + tpl.win_prose;
      finishEncounterCleanly(envelope, winMsg, xpNotes);
      return { ok: true, finished: true, outcome: 'victory_cliff', prose: winMsg };
    }

    const enemyMove = state.next_enemy_intent || 'rush';
    const beatLines = [];

    // Mid-fight weapon swap: consumes entire beat & adds flaw +1!
    if (action === 'swap_weapon') {
      const pendants = actor.drawer.pendants;
      if (pendants.length < 2) {
        return { ok: false, reason: '随身佩挂并无备用兵刃可换' };
      }
      pendants.reverse();
      const newWp = getEquippedWeapon(actor);
      state.self_flaw += C.MID_FIGHT_SWAP_FLAW_PENALTY;
      state.last_move = 'swap_weapon';
      state.repeat_count = 0;
      beatLines.push('我仓促探手掣出【' + newWp.name + '】，换刃空当门户微敞，自身显露一重破绽！');
      if (enemyMove === 'rush') {
        const dmg = Math.max(6, Math.floor(state.enemy.attack_force * 0.55));
        actor.hp = Math.max(0, actor.hp - dmg);
        beatLines.push(state.enemy.name + '趁隙抢攻欺近，劲风扫中我肩肋！');
      }
      return finalizeProtoABeat(envelope, tpl, state, enemyMove, beatLines);
    }

    // OP-04 孤注破釜 check
    let usingOp04 = false;
    if (action === 'op04_all_in') {
      if (!S.hasMountedOperator(actor, 'martial', 'OP-04')) {
        return { ok: false, reason: '尚未在武道之术上挂载【孤注破釜】' };
      }
      if (state.qi < C.OP04_MIN_QI) {
        return { ok: false, reason: '气机未盈，强催孤注破釜必致走火，需先蓄势周旋' };
      }
      if (state.retreat < 1) {
        return { ok: false, reason: '脚下已无退路可封' };
      }
      usingOp04 = true;
      state.retreat -= 1;
      action = 'rush';
    }

    const validMoves = ['rush', 'parry', 'feint', 'reposition'];
    if (!validMoves.includes(action)) {
      return { ok: false, reason: '未知拆招指令' };
    }
    if (action === 'reposition' && state.retreat <= 0 && state.distance >= 3) {
      return { ok: false, reason: '身后已是悬崖绝水，退无可退' };
    }

    // Check 【旧力已老】 consecutive repeat penalty!
    if (state.last_move === action) {
      state.repeat_count += 1;
      state.self_flaw += C.OLD_FORCE_FLAW_PENALTY;
      beatLines.push('【旧力已老】连使同路招法，发力轨迹已被对手瞧出端倪，自身添上一重破绽！');
    } else {
      state.last_move = action;
      state.repeat_count = 0;
    }

    // Distance & Retreat adjustment
    if (action === 'rush') {
      state.distance = Math.max(0, state.distance - 1);
    } else if (action === 'reposition') {
      state.distance = Math.min(3, state.distance + 1);
      if (state.retreat > 0) state.retreat -= 1;
      state.self_flaw = Math.max(0, state.self_flaw - 1);
    }
    if (enemyMove === 'rush') {
      state.distance = Math.max(0, state.distance - 1);
    } else if (enemyMove === 'reposition' && state.enemy.retreat > 0) {
      state.distance = Math.min(3, state.distance + 1);
      state.enemy.retreat -= 1;
    }

    // Qi flow base gain
    if (action === 'parry') state.qi += C.COMBAT_QI_FLOW.onParry;
    if (action === 'feint') state.qi += C.COMBAT_QI_FLOW.onFeint;

    // Active martial skill & flaws
    const activeMartial = S.getDomainActiveSkill(actor, 'martial');
    const hasSkewedFlaw = activeMartial && activeMartial.flaw === 'skewed_chip_edge';
    const martialMastery = S.getDomainMastery(actor, 'martial');
    const myPower = 14 + actor.jingu * 2 + martialMastery * 6 + (weapon.isBare ? 0 : 6) + (hasSkewedFlaw ? 4 : 0);

    // RPS Resolution: rush > feint > parry > rush
    const tellText = (tpl.enemy.tells && tpl.enemy.tells[enemyMove]) || (state.enemy.name + '招势骤变');
    beatLines.push(tellText + '。');

    let counteredEnemy = false;
    let counteredByEnemy = false;
    if (action === 'rush' && enemyMove === 'feint') counteredEnemy = true;
    else if (action === 'feint' && enemyMove === 'parry') counteredEnemy = true;
    else if (action === 'parry' && enemyMove === 'rush') counteredEnemy = true;
    else if (enemyMove === 'rush' && action === 'feint') counteredByEnemy = true;
    else if (enemyMove === 'feint' && action === 'parry') counteredByEnemy = true;
    else if (enemyMove === 'parry' && action === 'rush') counteredByEnemy = true;

    // Odd Dingli composure resist (+5%) against enemy feint!
    if (counteredByEnemy && enemyMove === 'feint') {
      const resistBonus = S.getComposureResistBonus(actor);
      const rng = PRNG.createPRNG(envelope.world_seed, envelope.prng_cursor);
      const resistRoll = rng.nextFloat();
      envelope.prng_cursor = rng.getCursor();
      if (resistRoll < (0.12 + resistBonus)) {
        counteredByEnemy = false;
        beatLines.push('定境守心：对手虚招晃眼之际我心神不摇，稳稳收住门户未被骗开架势！');
      }
    }

    if (counteredEnemy) {
      state.qi += C.COMBAT_QI_FLOW.onCounter;
      state.enemy.flaw += 1;

      if (action === 'parry' && enemyMove === 'rush') {
        // Parry counters Rush! Check Weapon Overload Penetration FIRST (Gate 1 rule: excess force still penetrates 50%!)
        if (state.enemy.attack_force > effMaxLoad) {
          const pen = Math.ceil((state.enemy.attack_force - effMaxLoad) * 0.5);
          actor.hp = Math.max(0, actor.hp - pen);
          actor.internal_trauma = S.clamp(actor.internal_trauma + Math.ceil(pen * 0.4), 0, 100);
          if (!weapon.isBare) weapon.edge_wear = S.clamp((weapon.edge_wear || 0) + 14, 0, 100);
          beatLines.push('敌刃劲力沉猛逾越我手中兵刃承重极限，余劲透刃震入经脉！');
        } else if (!weapon.isBare) {
          weapon.edge_wear = S.clamp((weapon.edge_wear || 0) + 4, 0, 100);
        }

        // Check OP-01 顺势借力!
        if (S.hasMountedOperator(actor, 'martial', 'OP-01')) {
          const ratio = (activeMartial && activeMartial.tier === 0)
            ? C.OP01_COUNTER_WEAR_RATIO.tier0Wild
            : C.OP01_COUNTER_WEAR_RATIO.orthodox;
          const reflectShock = Math.round(state.enemy.attack_force * ratio);
          state.enemy.edge_wear = S.clamp(state.enemy.edge_wear + reflectShock, 0, 100);
          state.enemy.hp = Math.max(0, state.enemy.hp - Math.ceil(reflectShock * 0.8));
          state.enemy.flaw += 1;
          beatLines.push('【顺势借力】我顺着来刀猛劲斜引一卸，把力道反震回对手刀口与手腕，震得对手再添破绽！');
        } else {
          state.enemy.hp = Math.max(0, state.enemy.hp - Math.floor(myPower * 0.45));
          beatLines.push('我稳稳横刀格挡架开猛攻，震得对手脚步发虚露出 1 层破绽。');
        }
      } else if (action === 'feint' && enemyMove === 'parry') {
        // OP-02 藏锋示弱 check
        if (S.hasMountedOperator(actor, 'martial', 'OP-02')) {
          const myDeceive = S.getEffectiveEye(actor, 'martial') + Math.floor(actor.dingli / 2);
          if (myDeceive >= state.enemy.eye) {
            state.enemy.flaw += 1;
            state.enemy.hp = Math.max(0, state.enemy.hp - Math.floor(myPower * 0.7));
            beatLines.push('【藏锋示弱】我假装脚滑骗开对手防守，反手一刀削中空当，对手连露破绽！');
          } else {
            state.self_flaw += 1;
            beatLines.push('我想装弱骗招，却被对手老辣眼神看穿，自己反而慢了半拍！');
          }
        } else {
          state.enemy.hp = Math.max(0, state.enemy.hp - Math.floor(myPower * 0.55));
          beatLines.push('我虚晃一招绕过对手死板格挡，切入侧面打中一记！');
        }
      } else if (action === 'rush' && enemyMove === 'feint') {
        const mult = usingOp04 ? 2.0 : 1.15;
        const dmg = Math.round(myPower * mult);
        state.enemy.hp = Math.max(0, state.enemy.hp - dmg);
        if (usingOp04) state.enemy.flaw += 2;
        if (!weapon.isBare) {
          weapon.edge_wear = S.clamp((weapon.edge_wear || 0) + (hasSkewedFlaw ? 11 : 5), 0, 100);
        }
        beatLines.push(usingOp04
          ? '【孤注破釜】我拼上全部力气迎头猛劈，一举砸碎对手花哨虚招！'
          : '我不理会对手花哨虚晃，大步抢进正面重重劈中！');
      }
    } else if (counteredByEnemy) {
      state.self_flaw += 1;
      if (enemyMove === 'rush') {
        let dmg = state.enemy.attack_force;
        if (state.enemy.edge_wear >= 100) dmg = Math.floor(dmg * 0.65);
        actor.hp = Math.max(0, actor.hp - dmg);
        actor.internal_trauma = S.clamp(actor.internal_trauma + 4, 0, 100);
        beatLines.push('我虚晃变招还没使完就被对手正面猛攻撞破，胸口结结实实挨了一下！');
      } else if (enemyMove === 'parry') {
        const recoil = Math.max(5, Math.floor(state.enemy.attack_force * 0.4));
        actor.hp = Math.max(0, actor.hp - recoil);
        if (!weapon.isBare) {
          weapon.edge_wear = S.clamp((weapon.edge_wear || 0) + (hasSkewedFlaw ? 14 : 8), 0, 100);
        }
        beatLines.push('我猛扑抢攻正好撞在对手严密格挡上，反震得虎口发麻！');
      } else if (enemyMove === 'feint') {
        const dmg = Math.max(7, Math.floor(state.enemy.attack_force * 0.65));
        actor.hp = Math.max(0, actor.hp - dmg);
        beatLines.push('我专心死守格挡却中了对手虚招，肋下空当被划出一道伤口！');
      }
    } else {
      // Neutral clash or reposition
      if (action === 'rush' && enemyMove === 'rush') {
        const myDmg = Math.round(myPower * (usingOp04 ? 1.8 : 0.85));
        let enDmg = Math.round(state.enemy.attack_force * 0.75);
        if (state.enemy.attack_force > effMaxLoad) {
          const pen = Math.ceil((state.enemy.attack_force - effMaxLoad) * 0.5);
          enDmg += pen;
          actor.internal_trauma = S.clamp(actor.internal_trauma + Math.ceil(pen * 0.4), 0, 100);
        }
        state.enemy.hp = Math.max(0, state.enemy.hp - myDmg);
        actor.hp = Math.max(0, actor.hp - enDmg);
        if (!weapon.isBare) {
          weapon.edge_wear = S.clamp((weapon.edge_wear || 0) + (hasSkewedFlaw ? 12 : 7), 0, 100);
        }
        beatLines.push('两刃迎面硬撼火星四溅，凶悍劲风擦身互换一记实招！');
      } else if (action === 'reposition') {
        if (enemyMove === 'rush') {
          const graze = Math.max(3, Math.floor(state.enemy.attack_force * 0.25));
          actor.hp = Math.max(0, actor.hp - graze);
          beatLines.push('我急退一步避开锋芒要害，衣摆仍被劲风撕开一道裂口。');
        } else {
          beatLines.push('我借地势腾挪拉开半步喘息之机，重稳脚下桩步。');
        }
      } else {
        state.qi += 1;
        beatLines.push('双方试探交错一合，各自敛刃蓄势，暗寻下一拍杀机。');
      }
    }

    // OP-04 Backfire check if enemy was NOT defeated on this beat!
    if (usingOp04 && state.enemy.hp > 0) {
      state.self_flaw += C.OP04_FAIL_FLAW_BACKFIRE; // +2 flaw!
      state.qi = 1;
      beatLines.push('【破釜反噬】倾力一掷未能当场毙敌，我旧力枯竭门户大开，骤添两重破绽！');
    }

    return finalizeProtoABeat(envelope, tpl, state, enemyMove, beatLines);
  }

  function finalizeProtoABeat(envelope, tpl, state, enemyMove, beatLines) {
    const actor = envelope.actor;
    state.enemy.last_move = enemyMove;
    state.beat += 1;
    const joined = beatLines.join('');
    state.log.push(joined);

    // Check enemy defeat
    if (state.enemy.hp <= 0) {
      actor.wen += tpl.reward_wen;
      S.advanceTicks(envelope.clock, actor, 1);
      if (tpl.npc_id) {
        S.recordNpcImprint(
          envelope.ledger,
          tpl.npc_id,
          { tag: tpl.title + '胜出', detail: '在' + tpl.title + '正面挫败强敌', weight: 70 },
          15,
          10,
          envelope.clock.tick
        );
      }
      const xpNotes = grantDomainExperience(envelope, 'martial', 35, 1);
      const winMsg = joined + tpl.win_prose;
      finishEncounterCleanly(envelope, winMsg, xpNotes);
      return { ok: true, finished: true, outcome: 'victory', prose: winMsg };
    }

    // Check player defeat / 3-Tier Exit!
    if (actor.hp <= 0 || (state.stakes_tier === 1 && actor.hp <= 15)) {
      if (state.stakes_tier === 1) {
        const lost = Math.min(actor.wen, 18);
        actor.wen = Math.max(0, actor.wen - lost);
        actor.hp = Math.max(20, actor.hp);
        S.advanceTicks(envelope.clock, actor, 1);
        const xpNotes = grantDomainExperience(envelope, 'martial', 15, 1);
        const loseMsg = joined + (tpl.lose_tier1_prose || '我招架不住退下阵来，破财消灾保住周全。');
        finishEncounterCleanly(envelope, loseMsg, xpNotes);
        return { ok: true, finished: true, outcome: 'tier1_defeat', prose: loseMsg };
      }

      if (state.stakes_tier === 2) {
        // Trigger Tier-2 life-or-death exit choice!
        actor.hp = 8;
        state.crisis_prompt = true;
        const crisisMsg = joined + '生死一线：我气血将竭被逼至绝境，唯有当机立断弃财滚水认栽求活，抑或死战到底！';
        state.log.push('生死抉择：认栽留暗伤保命，还是拼死一搏？');
        return { ok: true, finished: false, crisis: true, prose: crisisMsg, state };
      }

      // Stakes Tier 3: True Death & Epitaph!
      triggerTrueDeath(envelope, '命陨于【' + tpl.title + '】，刀冷江寒，终未退後半步。');
      return { ok: true, finished: true, outcome: 'true_death', gameOver: envelope.game_over };
    }

    prepareProtoANextBeat(envelope, tpl, state);
    return { ok: true, finished: false, prose: joined, state };
  }

  /**
   * ================= PROTOTYPE B: BLACK-BOX PRUNING =================
   */
  function stepProtoB(envelope, action, candidateId) {
    const state = envelope.active_encounter;
    if (!state || state.type !== 'B') return { ok: false, reason: '当前不在黑箱排错局中' };
    const tpl = ED.getEncounterById(state.encounter_id);
    const actor = envelope.actor;
    const trueCand = tpl.candidates.find((c) => c.id === state.true_cause_id) || tpl.candidates[0];

    // 1. Low-cost Probe (望闻探查): costs W=1
    if (action === 'probe') {
      if (state.window_left <= 0) {
        return { ok: false, reason: '病势器机容错已尽，须当即决断结案' };
      }
      state.window_left -= 1;
      state.probed = true;

      const hasOp05 = S.hasMountedOperator(actor, state.domain, 'OP-05');
      const pruneCount = hasOp05 ? 2 : 1;
      let pruned = 0;
      state.remaining_candidate_ids = state.remaining_candidate_ids.filter((id) => {
        if (id === trueCand.id) return true;
        if (pruned < pruneCount && state.remaining_candidate_ids.length - pruned > 1) {
          pruned += 1;
          return false;
        }
        return true;
      });

      const clue = trueCand.probe_clue + (hasOp05 ? '（听微知著：多剥去一层似是而非的伪象！）' : '');
      state.discovered_clues.push(clue);
      state.log.push('我凝神细察：' + clue + '。');
      return { ok: true, finished: false, prose: clue, state };
    }

    // 2. Mild Trial Dose / Test (轻剂试探): costs W=1 AND advances +3 shichen!
    if (action === 'mild_dose') {
      if (state.window_left <= 0) {
        return { ok: false, reason: '容错窗口已尽，无暇再试轻剂' };
      }
      state.window_left -= 1;
      state.dosed = true;
      // Advance maneuver clock +3 shichen!
      S.advanceTicks(envelope.clock, actor, 3);

      const activeSk = S.getDomainActiveSkill(actor, state.domain);
      const hasOp01 = S.hasMountedOperator(actor, state.domain, 'OP-01');
      if (activeSk && activeSk.flaw === 'parched_herb_stasis' && !hasOp01) {
        actor.internal_trauma = S.clamp(actor.internal_trauma + 2, 0, 100);
      }
      if (hasOp01 && state.window_left === 0) {
        // OP-01 gentle buffer preserves 1 window margin
        state.window_left = 1;
      }

      // Lock down to true candidate!
      state.remaining_candidate_ids = [trueCand.id];
      const reaction = '静候三时辰观其后效：' + trueCand.dose_reaction + '。真因已然水落石出！';
      state.discovered_clues.push(reaction);
      state.log.push(reaction);
      return { ok: true, finished: false, prose: reaction, state };
    }

    // 3. Root Cure Settlement (去根正治)
    if (action === 'root_cure') {
      const pickedId = candidateId || state.remaining_candidate_ids[0];
      const hasOp04 = S.hasMountedOperator(actor, state.domain, 'OP-04');
      S.advanceTicks(envelope.clock, actor, 1);

      if (pickedId === trueCand.id) {
        const bonus = hasOp04 ? Math.round(tpl.reward_wen * 0.35) : 0;
        actor.wen += tpl.reward_wen + bonus;
        if (tpl.npc_id) {
          S.recordNpcImprint(
            envelope.ledger,
            tpl.npc_id,
            { tag: tpl.title + '正治', detail: '于' + tpl.title + '去根除患不留暗门', weight: 100 },
            22,
            20,
            envelope.clock.tick
          );
        }
        const xpNotes = grantDomainExperience(envelope, state.domain, 40, 1);
        const msg = trueCand.cure_prose;
        finishEncounterCleanly(envelope, msg, xpNotes);
        return { ok: true, finished: true, outcome: 'root_cured', prose: msg };
      }

      // Wrong diagnosis!
      const penaltyTrauma = hasOp04 ? 14 : 6;
      actor.internal_trauma = S.clamp(actor.internal_trauma + penaltyTrauma, 0, 100);
      if (tpl.npc_id) {
        S.recordNpcImprint(envelope.ledger, tpl.npc_id, null, -10, -15, envelope.clock.tick);
      }
      const xpNotes = grantDomainExperience(envelope, state.domain, 15, 1);
      const failMsg = '看走了眼！药喝下去病人反而呕吐不止，我丢了脸面一文钱没拿到，还窝了一肚子闷气。';
      finishEncounterCleanly(envelope, failMsg, xpNotes);
      return { ok: true, finished: true, outcome: 'misdiagnosed', prose: failMsg };
    }

    // 4. Surface Cover-up / Dark Door (压症掺假·留表里暗门)
    if (action === 'dark_door') {
      const dark = tpl.dark_door;
      actor.wen += tpl.coverup_wen;
      S.advanceTicks(envelope.clock, actor, 1);
      if (tpl.npc_id) {
        S.recordNpcImprint(
          envelope.ledger,
          tpl.npc_id,
          { tag: tpl.title + '留患', detail: '在' + tpl.title + '贪图快钱留下隐患', weight: 70 },
          -8,
          -22,
          envelope.clock.tick
        );
      }
      S.enqueueDelayedTrigger(
        envelope.delayed_queue,
        {
          category: dark.category,
          hidden_flaw_tag: dark.hidden_flaw_tag,
          surface_grade: '表面暂时压住',
          created_decade: envelope.clock.decade_index,
          trigger_decade: envelope.clock.decade_index + (dark.delay_decades || 4),
          gc_exempt: true,
          region_id: envelope.clock.current_region,
        },
        envelope.clock.decade_index
      );
      S.recordReputationEntry(envelope.ledger, '门派恩仇录', '同行暗记有人用猛药硬压重病骗钱，迟早惹出祸事');
      const xpNotes = grantDomainExperience(envelope, state.domain, 20, 1);
      finishEncounterCleanly(envelope, dark.prose, xpNotes);
      return { ok: true, finished: true, outcome: 'dark_door_planted', prose: dark.prose };
    }

    return { ok: false, reason: '未知排错指令' };
  }

  /**
   * ================= PROTOTYPE C: THRESHOLD APPROACHING =================
   */
  function stepProtoC(envelope, action, opts) {
    const state = envelope.active_encounter;
    if (!state || state.type !== 'C') return { ok: false, reason: '当前不在阈值逼近局中' };
    const tpl = ED.getEncounterById(state.encounter_id);
    const actor = envelope.actor;
    const rng = PRNG.createPRNG(envelope.world_seed, envelope.prng_cursor);
    const activeSk = S.getDomainActiveSkill(actor, state.domain);
    const wildFlawExtraStress = (activeSk && (activeSk.flaw === 'uneven_quench_shock' || activeSk.flaw === 'strained_oar_rib')) ? 3 : 0;

    if (action === 'stop_collect') {
      if (state.op04_lock_this_beat) {
        return { ok: false, reason: '孤注破釜余势未歇，本拍无法中途收手' };
      }
      S.advanceTicks(envelope.clock, actor, 1);
      const options = opts || {};
      let outcome = 'partial';
      let earned = Math.floor(tpl.reward_wen * 0.35);
      let prose = '火候未足我便匆匆收手，器物虽未损毁，成色却只堪勉强糊弄，仅换回少许辛苦铜钱。';
      let xp = 18;

      if (state.quality >= state.master_q) {
        outcome = 'masterwork';
        earned = tpl.master_wen;
        prose = tpl.master_prose;
        xp = 65;
      } else if (state.quality >= state.target_q) {
        outcome = 'success';
        earned = tpl.reward_wen;
        prose = tpl.success_prose;
        xp = 50;
      }

      if (outcome !== 'partial') {
        if (tpl.repairs_weapon) {
          const wp = getEquippedWeapon(actor);
          if (!wp.isBare) wp.edge_wear = 0;
        }
        if (tpl.heals_internal_trauma) {
          actor.internal_trauma = S.clamp(actor.internal_trauma - tpl.heals_internal_trauma, 0, 100);
        }
        if (tpl.grants_intel) {
          S.addDrawerItem(actor, 'intel', {
            id: tpl.grants_intel.id,
            title: tpl.grants_intel.title,
            summary: tpl.grants_intel.summary,
            expire_tick: envelope.clock.tick + tpl.grants_intel.ttl_ticks,
            base_value_wen: tpl.grants_intel.base_value_wen,
            sold_count: 0,
          }, 0);
        }
        if (outcome === 'masterwork') {
          S.recordReputationEntry(envelope.ledger, '瓦舍说书', '青溪渡口盛传有人拿捏极境火候，成就不世绝活');
        }
        if (tpl.forges_weapon) {
          const newWp = Object.assign({}, tpl.forges_weapon);
          if (outcome === 'masterwork') newWp.maxLoad += 10;
          S.addDrawerItem(actor, 'pendants', newWp, 0);
          envelope.pending_inscription = {
            kind: 'forged_weapon',
            target_id: newWp.id,
            domain: state.domain,
            default_name: newWp.default_name,
            default_motto: '秋水敛芒，破浪无声',
            random_names: ['断浪寒星刺', '芦月分水棱', '乌篷定风针', '青溪秋水刃'],
          };
          newWp.name = newWp.default_name;
        }
        if (options.buryHeirloomFlaw && tpl.allows_heirloom_flaw) {
          earned += 160;
          S.enqueueDelayedTrigger(
            envelope.delayed_queue,
            {
              category: 'HeirloomFlaw',
              hidden_flaw_tag: '夹灰暗裂兵器隐患',
              surface_grade: '表面光亮如新',
              created_decade: envelope.clock.decade_index,
              trigger_decade: envelope.clock.decade_index + 5,
              gc_exempt: true,
              region_id: envelope.clock.current_region,
            },
            envelope.clock.decade_index
          );
          prose += '我暗中在铁胎内部留下一道外人看不出的夹灰暗伤，多赚了一笔 160 文黑心钱。';
        }
        if (tpl.npc_id) {
          S.recordNpcImprint(
            envelope.ledger,
            tpl.npc_id,
            { tag: tpl.title + '成器', detail: '于' + tpl.title + '拿捏火候稳妥成事', weight: 70 },
            15,
            15,
            envelope.clock.tick
          );
        }
      }

      actor.wen += earned;
      const xpNotes = grantDomainExperience(envelope, state.domain, xp, 1);
      finishEncounterCleanly(envelope, prose, xpNotes);
      return { ok: true, finished: true, outcome, earnedWen: earned, prose };
    }

    // Beat progression actions
    state.op04_lock_this_beat = false;
    let dq = 0;
    let ds = 0;
    let beatNote = '';

    if (action === 'gentle_push') {
      dq = rng.nextInt(C.PROTO_C_BEATS.gentle.qMin, C.PROTO_C_BEATS.gentle.qMax);
      ds = rng.nextInt(C.PROTO_C_BEATS.gentle.sMin, C.PROTO_C_BEATS.gentle.sMax) + wildFlawExtraStress;
      beatNote = state.domain === 'ferry'
        ? '我稳稳斜推木橹顺流借势，船速与水压寸寸攀升。'
        : '我匀拉风箱慢催文火，锤点绵密落于铁胎正脊。';
    } else if (action === 'fierce_push') {
      dq = rng.nextInt(C.PROTO_C_BEATS.fierce.qMin, C.PROTO_C_BEATS.fierce.qMax);
      ds = rng.nextInt(C.PROTO_C_BEATS.fierce.sMin, C.PROTO_C_BEATS.fierce.sMax) + wildFlawExtraStress;
      beatNote = state.domain === 'ferry'
        ? '我咬牙满帆硬闯急流漩口，船骨在浊浪挤压下剧烈呻吟！'
        : '我猛拉风箱催起白炽烈焰，重锤挟风雷之势连砸铁胎！';
    } else if (action === 'relief') {
      if (state.relief_used >= C.PROTO_C_RELIEF_MAX_USES) {
        return { ok: false, reason: '泄压退火之机单局至多两回，不可无度拖延' };
      }
      state.relief_used += 1;
      dq = rng.nextInt(C.PROTO_C_BEATS.relief.qMin, C.PROTO_C_BEATS.relief.qMax);
      ds = rng.nextInt(C.PROTO_C_BEATS.relief.sMin, C.PROTO_C_BEATS.relief.sMax);
      beatNote = state.domain === 'ferry'
        ? '我急点竹篙斜擦回水浅湾，卸去一截狂暴水压。'
        : '我蘸起湿泥轻扫刃脊泄去燥火，紧绷铁胎稍得喘息。';
    } else if (action === 'op01_flow') {
      if (!S.hasMountedOperator(actor, state.domain, 'OP-01') || state.op01_used) {
        return { ok: false, reason: '当前无法施展【顺势借力】' };
      }
      state.op01_used = true;
      dq = rng.nextInt(19, 25);
      ds = rng.nextInt(8, 12);
      beatNote = '顺势借力：我不耗半分蛮劲，顺着炉温回流与潮汐拍力轻巧一引，成色陡涨而张力温和！';
    } else if (action === 'op04_surge') {
      if (!S.hasMountedOperator(actor, state.domain, 'OP-04') || state.op04_used) {
        return { ok: false, reason: '当前无法施展【孤注破釜】' };
      }
      state.op04_used = true;
      state.op04_lock_this_beat = false; // Resolves immediately on this surge beat
      dq = rng.nextInt(26, 34);
      ds = rng.nextInt(12, 16);
      beatNote = '孤注破釜：我封死退路强催最后一分潜能，器胎华光暴涨直逼极境！';
    } else {
      return { ok: false, reason: '未知控火行舟指令' };
    }

    envelope.prng_cursor = rng.getCursor();
    state.quality += dq;
    state.stress = Math.max(0, state.stress + ds);
    state.beat += 1;

    // Check Catastrophe: S > S_max!
    if (state.stress > state.s_max) {
      actor.hp = Math.max(8, actor.hp - 16);
      actor.internal_trauma = S.clamp(actor.internal_trauma + 14, 0, 100);
      const wp = getEquippedWeapon(actor);
      if (!wp.isBare) wp.edge_wear = S.clamp((wp.edge_wear || 0) + 25, 0, 100);
      S.advanceTicks(envelope.clock, actor, 1);
      const xpNotes = grantDomainExperience(envelope, state.domain, 15, 1);
      const boomMsg = beatNote + tpl.catastrophe_prose;
      finishEncounterCleanly(envelope, boomMsg, xpNotes);
      return { ok: true, finished: true, outcome: 'catastrophe', prose: boomMsg };
    }

    // Project non-spoiler physical sensory sign via LensProjector!
    const proj = LP.LensProjector(
      {
        domain: state.domain,
        s_max: state.s_max,
        current_stress: state.stress,
        band_offset: state.band_offset,
      },
      envelope
    );
    const fullBeat = beatNote + (proj.fuzzy_band ? proj.fuzzy_band.stressSign : '');
    state.log.push(fullBeat);
    return { ok: true, finished: false, prose: fullBeat, fuzzyBand: proj.fuzzy_band, state };
  }

  /**
   * ================= PROTOTYPE D: MULTI-PARTY LEVERAGE =================
   */
  function stepProtoD(envelope, action) {
    const state = envelope.active_encounter;
    if (!state || state.type !== 'D') return { ok: false, reason: '当前不在多方杠杆盘中' };
    const tpl = ED.getEncounterById(state.encounter_id);
    const actor = envelope.actor;

    if (action === 'probe_motive') {
      if (state.probed) return { ok: false, reason: '在场各方底细已然摸清' };
      state.probed = true;
      if (tpl.intel_drop && !state.intel_recorded) {
        state.intel_recorded = true;
        S.addDrawerItem(actor, 'intel', {
          id: tpl.intel_drop.id,
          title: tpl.intel_drop.title,
          summary: tpl.intel_drop.summary,
          expire_tick: envelope.clock.tick + tpl.intel_drop.ttl_ticks,
          base_value_wen: tpl.intel_drop.base_value_wen,
          sold_count: 0,
        }, 0);
      }
      const msg = '我借添茶敬烟之机细察三方神色，已将核心把柄【' + (tpl.intel_drop ? tpl.intel_drop.title : '密信') + '】悄然记入心记匣。';
      state.log.push(msg);
      return { ok: true, finished: false, prose: msg, state };
    }

    if (action === 'clean_broker') {
      const avgWen = Math.round(tpl.parties.reduce((s, p) => s + p.offer_wen, 0) / tpl.parties.length);
      const hasOp01 = S.hasMountedOperator(actor, 'intel', 'OP-01');
      const earned = avgWen + (hasOp01 ? 80 : 0);
      actor.wen += earned;
      S.advanceTicks(envelope.clock, actor, 1);
      // Zero live betrayed witness -> official_heat +0!
      S.applyCrimeHeatChain(envelope.ledger, {
        region_id: envelope.clock.current_region,
        witness_alive: false,
        identified: false,
        reported: false,
        delta: 0,
      });
      S.recordReputationEntry(envelope.ledger, '牙行内参', '青溪茶寮居间调停三方口风，处事稳妥守信');
      const xpNotes = grantDomainExperience(envelope, 'intel', 35, 1);
      finishEncounterCleanly(envelope, tpl.clean_prose, xpNotes);
      return { ok: true, finished: true, outcome: 'clean_broker', earnedWen: earned, prose: tpl.clean_prose };
    }

    if (action === 'favor_npc') {
      const earned = 130;
      actor.wen += earned;
      S.advanceTicks(envelope.clock, actor, 1);
      if (tpl.npc_id) {
        S.recordNpcImprint(
          envelope.ledger,
          tpl.npc_id,
          { tag: tpl.title + '护持', detail: '于' + tpl.title + '力保其周全', weight: 100 },
          26,
          20,
          envelope.clock.tick
        );
      }
      const xpNotes = grantDomainExperience(envelope, 'intel', 35, 1);
      finishEncounterCleanly(envelope, tpl.favor_prose, xpNotes);
      return { ok: true, finished: true, outcome: 'favor_npc', earnedWen: earned, prose: tpl.favor_prose };
    }

    if (action === 'op02_bluff') {
      const hasOp02 = S.hasMountedOperator(actor, 'intel', 'OP-02');
      const eye = S.getEffectiveEye(actor, 'intel');
      if (!hasOp02 && eye < 8) {
        return { ok: false, reason: '需挂载【藏锋示弱】算子或具备极高耳目眼力方可两头做局哭穷' };
      }
      const earned = 2000;
      actor.wen += earned;
      S.advanceTicks(envelope.clock, actor, 1);
      // Enqueue 18-decade LongTailLeverage (gc_exempt = true)!
      S.enqueueDelayedTrigger(
        envelope.delayed_queue,
        {
          category: 'LongTailLeverage',
          hidden_flaw_tag: tpl.title + '两头欺瞒死账',
          surface_grade: '三方暂被蒙在鼓里',
          created_decade: envelope.clock.decade_index,
          trigger_decade: envelope.clock.decade_index + C.OP02_D_LONG_TAIL_DECADES,
          gc_exempt: true,
          region_id: envelope.clock.current_region,
        },
        envelope.clock.decade_index
      );
      S.recordReputationEntry(envelope.ledger, '牙行内参', '暗市密传有人两头哭穷做局套利，同行暗自留心');
      const xpNotes = grantDomainExperience(envelope, 'intel', 45, 1);
      finishEncounterCleanly(envelope, tpl.op02_bluff_prose, xpNotes);
      return { ok: true, finished: true, outcome: 'op02_bluff', earnedWen: earned, prose: tpl.op02_bluff_prose };
    }

    if (action === 'double_sell') {
      const baseOffer = tpl.parties[0].offer_wen;
      const secondOffer = Math.round(baseOffer * C.INTEL_SECOND_SALE_DISCOUNT); // 0.4x!
      const earned = baseOffer + secondOffer;
      actor.wen += earned;
      S.advanceTicks(envelope.clock, actor, 1);

      // Mark stored intel card as sold_count >= 1
      if (tpl.intel_drop) {
        const existing = actor.drawer.intel.find((x) => x.id === tpl.intel_drop.id);
        if (existing) existing.sold_count = (existing.sold_count || 0) + 2;
      }

      // 75% leak probability -> Witness -> Identify -> Report -> Official Heat +38!
      const rng = PRNG.createPRNG(envelope.world_seed, envelope.prng_cursor);
      const roll = rng.nextFloat();
      envelope.prng_cursor = rng.getCursor();
      const leaked = roll < C.INTEL_SECOND_SALE_LEAK_RATE;
      let heatRes = null;
      if (leaked) {
        heatRes = S.applyCrimeHeatChain(envelope.ledger, {
          region_id: envelope.clock.current_region,
          witness_alive: true,
          identified: true,
          reported: true,
          delta: 38,
        });
      }
      const xpNotes = grantDomainExperience(envelope, 'intel', 25, 1);
      const prose = leaked
        ? tpl.double_sell_prose
        : '我冒险将风声一信二卖折价套现，侥幸趁夜雾浓重溜之大吉，暂未被人抓到实据。';
      finishEncounterCleanly(envelope, prose, xpNotes);
      return { ok: true, finished: true, outcome: 'double_sell', leaked, heatRes, earnedWen: earned, prose };
    }

    return { ok: false, reason: '未知盘道指令' };
  }

  /**
   * Sell an Intel Card directly from the 4-slot Mind-Box Drawer!
   * - First sale: 1.0x base_value_wen, sold_count -> 1, marked [已售一次·再售败露高危], 0 heat
   * - Second sale: 0.4x base_value_wen, 75% leak rate -> official_heat +35!
   */
  function sellDrawerIntelCard(envelope, slotIndex) {
    const actor = envelope.actor;
    const card = actor.drawer.intel[slotIndex];
    if (!card) return { ok: false, reason: '心记匣此格空空如也' };
    if (card.expire_tick != null && envelope.clock.tick > card.expire_tick) {
      S.pruneExpiredIntel(actor, envelope.clock.tick);
      return { ok: false, reason: '此桩风声早已过时作废' };
    }

    const baseVal = card.base_value_wen || 120;
    if ((card.sold_count || 0) === 0) {
      card.sold_count = 1;
      card.high_risk_resale = true;
      actor.wen += baseVal;
      const msg = '我在暗处将【' + card.title + '】独家脱手换回纹银，此信已入买主耳中，若再转售旁人恐招败露杀身之祸！';
      envelope.story_log.push(msg);
      return { ok: true, saleNumber: 1, earnedWen: baseVal, leaked: false, prose: msg };
    }

    // Second sale: 0.4x discount + 75% witness leak!
    const secondVal = Math.round(baseVal * C.INTEL_SECOND_SALE_DISCOUNT);
    actor.wen += secondVal;
    actor.drawer.intel.splice(slotIndex, 1);

    const rng = PRNG.createPRNG(envelope.world_seed, envelope.prng_cursor);
    const leaked = rng.nextFloat() < C.INTEL_SECOND_SALE_LEAK_RATE;
    envelope.prng_cursor = rng.getCursor();

    let msg = '我贪图余利将【' + card.title + '】以四成折价二卖旁家。';
    if (leaked) {
      S.applyCrimeHeatChain(envelope.ledger, {
        region_id: envelope.clock.current_region,
        witness_alive: true,
        identified: true,
        reported: true,
        delta: 36,
      });
      msg += '不料前后两家买主当街撞破对质，活口扭送县衙供出卖信之人，本县捕快即刻悬牌缉拿！';
    } else {
      msg += '幸而两拨买主隔水错船未曾照面，侥幸混过这一关。';
    }
    envelope.story_log.push(msg);
    return { ok: true, saleNumber: 2, earnedWen: secondVal, leaked, prose: msg };
  }

  function finishEncounterCleanly(envelope, finalProse, xpNotes) {
    const encId = envelope.active_encounter ? envelope.active_encounter.encounter_id : null;
    if (encId && !envelope.completed_encounters.includes(encId)) {
      envelope.completed_encounters.push(encId);
    }
    envelope.active_encounter = null;
    envelope.in_encounter_lock = false;
    const full = [finalProse].concat(xpNotes || []).join('');
    envelope.story_log.push(full);
  }

  function triggerTrueDeath(envelope, causeSummary) {
    envelope.active_encounter = null;
    envelope.in_encounter_lock = false;
    const actor = envelope.actor;
    const bd = S.getClockBreakdown(envelope.clock);
    const skillNames = actor.skills.map((s) => '《' + s.name + '》').join('、') || '寸术未立';
    const epitaph = '【市井列传】' + actor.name + '，于' + bd.seasonName + '流落青溪渡。平生习艺：' + skillNames + '。' + causeSummary + '江涛滚滚，唯余渡口茶寮半盏冷茶与几句坊间闲谈。';
    envelope.game_over = {
      dead: true,
      epitaph,
    };
    envelope.story_log.push(epitaph);
  }

  return {
    getEquippedWeapon,
    getWeaponEffectiveMaxLoad,
    grantDomainExperience,
    validateAndApplyInscription,
    startEncounter,
    resolveFastTrackEncounter,
    isCliffFinisherReady,
    stepProtoA,
    stepProtoB,
    stepProtoC,
    stepProtoD,
    sellDrawerIntelCard,
    triggerTrueDeath,
  };
});

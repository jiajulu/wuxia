(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./constants'), require('./prng'));
  } else {
    root.Jianghu = root.Jianghu || {};
    Object.assign(root.Jianghu, factory(root.Jianghu, root.Jianghu));
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (C, PRNG) {
  'use strict';

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  /**
   * 1. ActorSheet Schema
   */
  function createActorSheet(opts) {
    const o = opts || {};
    const jingu = clamp(Math.round(o.jingu != null ? o.jingu : 4), 1, 10);
    const lingjue = clamp(Math.round(o.lingjue != null ? o.lingjue : 4), 1, 10);
    const dingli = clamp(Math.round(o.dingli != null ? o.dingli : 4), 1, 10);
    const maxHp = o.max_hp != null ? o.max_hp : (70 + jingu * 6);

    return {
      name: o.name || '沈孤舟',
      face: clamp(Math.floor(o.face != null ? o.face : 0), 0, 3),
      age: o.age || 18,
      jingu,
      lingjue,
      dingli,
      hp: clamp(o.hp != null ? o.hp : maxHp, 0, maxHp),
      max_hp: maxHp,
      stamina: clamp(o.stamina != null ? o.stamina : 6, 0, 10),
      internal_trauma: clamp(o.internal_trauma != null ? o.internal_trauma : 0, 0, 100),
      wen: Math.max(0, Math.floor(o.wen != null ? o.wen : 42)),
      unread_insights: Math.max(0, Math.floor(o.unread_insights || 0)),

      // Acute injuries & locks
      sprain_active: o.sprain_active != null ? Boolean(o.sprain_active) : true,
      sprain_hours_elapsed: Math.max(0, Math.floor(o.sprain_hours_elapsed || 0)),
      acute_poison: Boolean(o.acute_poison),

      // Skills & Operators
      // Each skill: { id, name, motto, domain, tier: 0|1|2|3, xp: 0..100, flaw: string|null, mounted_operator: string|null, equipped: boolean, is_custom_named: boolean }
      skills: Array.isArray(o.skills) ? deepClone(o.skills) : [],
      forgotten_skills: Array.isArray(o.forgotten_skills) ? deepClone(o.forgotten_skills) : [],
      unlocked_operators: Array.isArray(o.unlocked_operators) ? deepClone(o.unlocked_operators) : [],

      // Domain trial counters for Tier-0 Wild Skill awakening & forgotten legacy insight
      wild_trials: Object.assign(
        { martial: 0, medicine: 0, smith: 0, ferry: 0, intel: 0 },
        o.wild_trials || {}
      ),
      legacy_insight: Object.assign(
        { martial: 0, medicine: 0, smith: 0, ferry: 0, intel: 0 },
        o.legacy_insight || {}
      ),

      // 2+5+4 Zero-time Drawer
      drawer: {
        pendants: Array.isArray(o.drawer && o.drawer.pendants) ? deepClone(o.drawer.pendants).slice(0, C.DRAWER_SLOTS_2_5_4[0]) : [],
        pack: Array.isArray(o.drawer && o.drawer.pack) ? deepClone(o.drawer.pack).slice(0, C.DRAWER_SLOTS_2_5_4[1]) : [],
        intel: Array.isArray(o.drawer && o.drawer.intel) ? deepClone(o.drawer.intel).slice(0, C.DRAWER_SLOTS_2_5_4[2]) : [],
      },

      // Manual Fast-Track switch & Upkeep / Disciples
      fast_track_enabled: Boolean(o.fast_track_enabled),
      disciples: Array.isArray(o.disciples) ? deepClone(o.disciples) : [],
      prelude_traces: Array.isArray(o.prelude_traces) ? deepClone(o.prelude_traces) : [],
      dilemma_id: o.dilemma_id || 'rain_ferry_sprain',
    };
  }

  function getMindSlotCapacity(actor) {
    return 4 + Math.floor((actor.dingli || 4) / 2);
  }

  function getComposureResistBonus(actor) {
    return (actor.dingli % 2 === 1) ? C.ODD_DINGLI_RESIST_BONUS : 0;
  }

  function getSkillSlotCost(skill) {
    if (!skill || !skill.equipped) return 0;
    let base = C.MIND_SLOT_COST.tier1Orthodox;
    if (skill.tier === 0) base = C.MIND_SLOT_COST.tier0Wild;
    else if (skill.tier === 1 || skill.tier === 2) base = C.MIND_SLOT_COST.tier1Orthodox;
    else if (skill.tier >= 3) base = C.MIND_SLOT_COST.tier3Master;
    if (skill.mounted_operator) {
      base += C.MIND_SLOT_COST.operatorMount;
    }
    return base;
  }

  function getMindSlotsUsed(actor) {
    if (!actor || !Array.isArray(actor.skills)) return 0;
    return actor.skills.reduce((sum, s) => sum + getSkillSlotCost(s), 0);
  }

  /**
   * M_d in [0..3]: Tier-0 wild skill gives M_d = 0; orthodox Tier 1..3 gives 1..3.
   */
  function getDomainMastery(actor, domain) {
    if (!actor || !Array.isArray(actor.skills)) return 0;
    let maxTier = 0;
    for (let i = 0; i < actor.skills.length; i++) {
      const s = actor.skills[i];
      if (s.equipped && s.domain === domain && s.tier >= 1) {
        if (s.tier > maxTier) maxTier = s.tier;
      }
    }
    return clamp(maxTier, 0, 3);
  }

  function getDomainActiveSkill(actor, domain) {
    if (!actor || !Array.isArray(actor.skills)) return null;
    let best = null;
    for (let i = 0; i < actor.skills.length; i++) {
      const s = actor.skills[i];
      if (s.equipped && s.domain === domain) {
        if (!best || s.tier > best.tier) best = s;
      }
    }
    return best;
  }

  function hasMountedOperator(actor, domain, opId) {
    if (!actor || !Array.isArray(actor.skills)) return false;
    return actor.skills.some((s) => s.equipped && (!domain || s.domain === domain) && s.mounted_operator === opId);
  }

  /**
   * Effective Eye Formula:
   * 有效眼力(d) = 灵觉 + 2 * M_d + 算子修正
   * Under manual Fast-Track (快意行活): -3 eye penalty and active operator bonus disabled!
   */
  function getEffectiveEye(actor, domain, opts) {
    const options = opts || {};
    const fastTrack = Boolean(options.fastTrack);
    const md = getDomainMastery(actor, domain);
    let opBonus = 0;
    if (!fastTrack) {
      if (hasMountedOperator(actor, domain, 'OP-05')) {
        opBonus += 2;
      }
      if (typeof options.extraOperatorBonus === 'number') {
        opBonus += options.extraOperatorBonus;
      }
    }
    const base = (actor.lingjue || 4) + 2 * md + opBonus + (fastTrack ? C.FAST_TRACK_PENALTY : 0);
    return Math.max(0, base);
  }

  function isFastTrackUnlocked(actor, domain, difficulty) {
    const d = Math.max(0, Math.floor(Number(difficulty) || 0));
    const md = getDomainMastery(actor, domain);
    return md >= d + 2;
  }

  /**
   * 【荒疏忘却】: For 0~2 tier skills, release 100% mind slots, convert 25% XP into domain legacy_insight,
   * and NEVER retain standalone operators (mounted_operator is detached cleanly without creating extra operator).
   */
  function forgetLowTierSkill(actor, skillId) {
    const idx = actor.skills.findIndex((s) => s.id === skillId);
    if (idx === -1) return { ok: false, reason: '未寻见此门杂学' };
    const skill = actor.skills[idx];
    if (skill.tier >= 3) {
      return { ok: false, reason: '大成绝艺须入静室归真，不可草率荒疏' };
    }
    const freedSlots = getSkillSlotCost(skill);
    const insightGain = Math.floor((skill.xp || 20) * 0.25);
    actor.legacy_insight[skill.domain] = (actor.legacy_insight[skill.domain] || 0) + insightGain;
    const archived = Object.assign({}, skill, {
      equipped: false,
      mounted_operator: null,
    });
    actor.skills.splice(idx, 1);
    actor.forgotten_skills.push(archived);
    return {
      ok: true,
      freedSlots,
      insightGain,
      skillName: skill.name,
    };
  }

  function mountOperatorToSkill(actor, skillId, opId) {
    if (opId && !actor.unlocked_operators.includes(opId)) {
      return { ok: false, reason: '尚未领悟此道算子之理' };
    }
    const target = actor.skills.find((s) => s.id === skillId);
    if (!target || !target.equipped) {
      return { ok: false, reason: '须先将底盘之术纳入心神方可挂载' };
    }
    if (!opId) {
      target.mounted_operator = null;
      return { ok: true, detached: true };
    }
    // Detach same operator from any other skill first so 1 operator instance isn't duplicated
    const prevHolder = actor.skills.find((s) => s.id !== skillId && s.mounted_operator === opId);
    const prevOperatorOnTarget = target.mounted_operator;
    if (prevHolder) prevHolder.mounted_operator = null;
    target.mounted_operator = opId;

    const used = getMindSlotsUsed(actor);
    const cap = getMindSlotCapacity(actor);
    if (used > cap) {
      // Rollback
      target.mounted_operator = prevOperatorOnTarget;
      if (prevHolder) prevHolder.mounted_operator = opId;
      return { ok: false, reason: '心神槽位已满，需先卸下算子或荒疏旧术' };
    }
    return { ok: true, usedSlots: used, capacity: cap };
  }

  /**
   * 2+5+4 Drawer Operations (Zero time cost)
   */
  function addDrawerItem(actor, bucket, item, replaceIdx) {
    const limits = {
      pendants: C.DRAWER_SLOTS_2_5_4[0],
      pack: C.DRAWER_SLOTS_2_5_4[1],
      intel: C.DRAWER_SLOTS_2_5_4[2],
    };
    const maxSlots = limits[bucket];
    if (!maxSlots) return { ok: false, reason: '未知分仓' };
    const list = actor.drawer[bucket];
    if (list.length < maxSlots) {
      list.push(deepClone(item));
      return { ok: true, replaced: null };
    }
    if (typeof replaceIdx === 'number' && replaceIdx >= 0 && replaceIdx < maxSlots) {
      const removed = list[replaceIdx];
      list[replaceIdx] = deepClone(item);
      return { ok: true, replaced: removed };
    }
    return { ok: false, full: true, reason: '随身格子已满，请先在【行囊】里丢弃或腾出空位' };
  }

  function removeDrawerItem(actor, bucket, slotIdx) {
    if (!actor || !actor.drawer || !Array.isArray(actor.drawer[bucket])) {
      return { ok: false, reason: '未知行囊分栏' };
    }
    const list = actor.drawer[bucket];
    if (typeof slotIdx !== 'number' || slotIdx < 0 || slotIdx >= list.length) {
      return { ok: false, reason: '这个格子里没有物品可丢弃' };
    }
    const removed = list.splice(slotIdx, 1)[0];
    return { ok: true, removed };
  }

  function setPrimaryPendant(actor, slotIdx, opts) {
    const options = opts || {};
    if (options.inEncounterLock) {
      return {
        ok: false,
        lockedInEncounter: true,
        reason: '交手途中不能在行囊免费换刀，战斗里换刀需消耗 1 回合并露 1 层破绽',
      };
    }
    const list = actor && actor.drawer && Array.isArray(actor.drawer.pendants) ? actor.drawer.pendants : null;
    if (!list || typeof slotIdx !== 'number' || slotIdx < 0 || slotIdx >= list.length) {
      return { ok: false, reason: '所选腰佩格没有武器' };
    }
    if (slotIdx === 0) {
      return { ok: true, primary: list[0] };
    }
    const chosen = list.splice(slotIdx, 1)[0];
    list.unshift(chosen);
    return { ok: true, primary: list[0] };
  }

  function pruneExpiredIntel(actor, currentTick) {
    const before = actor.drawer.intel.length;
    const expired = [];
    actor.drawer.intel = actor.drawer.intel.filter((entry) => {
      if (entry.expire_tick != null && currentTick > entry.expire_tick) {
        expired.push(entry);
        return false;
      }
      return true;
    });
    return { removedCount: before - actor.drawer.intel.length, expired };
  }

  /**
   * 2. WorldClock Schema
   */
  function createWorldClock(opts) {
    const o = opts || {};
    // Default Day 1 Shen-shi (申时 = index 8), tick = 8
    const tick = o.tick != null ? Math.max(0, Math.floor(o.tick)) : 8;
    return {
      tick,                                 // 1 tick = 1 shichen
      dwell_count: clamp(Math.floor(o.dwell_count || 0), 0, C.SUBSTEP_FREE_PER_SHICHEN),
      dwell_total_steps: Math.max(0, Math.floor(o.dwell_total_steps || 0)),
      gear: o.gear || 'dwell',              // 'dwell' | 'maneuver' | 'settle'
      decade_index: Math.floor(tick / C.SHICHEN_PER_DECADE) + 1,
      season_index: o.season_index != null ? o.season_index : 0, // 0 = 孟秋
      weather: o.weather || '秋雨',
      current_region: o.current_region || 'qingxi',
      current_node: o.current_node || 'dock',
      ferry_lock_hours_left: o.ferry_lock_hours_left != null ? o.ferry_lock_hours_left : C.FERRY_LOCK_INITIAL_HR,
      upkeep_tier: o.upkeep_tier != null ? o.upkeep_tier : 1, // 1=糊口(1000), 2=安身(5000)
      trivial_interrupt_cooldown: Math.max(0, Math.floor(o.trivial_interrupt_cooldown || 0)),
    };
  }

  function getClockBreakdown(clock) {
    const shichenIndex = clock.tick % C.SHICHEN_PER_DAY;
    const totalDays = Math.floor(clock.tick / C.SHICHEN_PER_DAY);
    const decadeIndex = Math.floor(totalDays / C.DAYS_PER_DECADE) + 1;
    const dayInDecade = (totalDays % C.DAYS_PER_DECADE) + 1;
    const seasonIndex = Math.floor((decadeIndex - 1) / 3) % C.SEASON_NAMES.length;
    return {
      tick: clock.tick,
      shichenIndex,
      shichenName: C.SHICHEN_NAMES[shichenIndex],
      timeBand: C.getShichenTimeBand(shichenIndex),
      dayNumber: totalDays + 1,
      dayInDecade,
      decadeIndex,
      seasonIndex,
      seasonName: C.SEASON_NAMES[seasonIndex],
      seasonBucket: C.getSeasonBucket(seasonIndex),
    };
  }

  function advanceTicks(clock, actor, ticksToAdd) {
    const dt = Math.max(0, Math.floor(Number(ticksToAdd) || 0));
    if (dt === 0) return { sprainHealed: false, ferryUnlocked: false, expiredIntel: [] };

    clock.tick += dt;
    clock.decade_index = Math.floor(clock.tick / C.SHICHEN_PER_DECADE) + 1;
    clock.season_index = Math.floor((clock.decade_index - 1) / 3) % C.SEASON_NAMES.length;

    let ferryUnlocked = false;
    if (clock.ferry_lock_hours_left > 0) {
      clock.ferry_lock_hours_left = Math.max(0, clock.ferry_lock_hours_left - dt);
      if (clock.ferry_lock_hours_left === 0) ferryUnlocked = true;
    }

    let sprainHealed = false;
    if (actor && actor.sprain_active) {
      actor.sprain_hours_elapsed += dt;
      if (actor.sprain_hours_elapsed >= C.SPRAIN_AUTO_HEAL_HR) {
        actor.sprain_active = false;
        sprainHealed = true;
      }
    }

    const pruned = actor ? pruneExpiredIntel(actor, clock.tick) : { expired: [] };
    return {
      sprainHealed,
      ferryUnlocked,
      expiredIntel: pruned.expired,
    };
  }

  /**
   * Step Dwell Sub-gear:
   * First 6 substeps in the same shichen advance 0 ticks;
   * 5th~6th flag dusk/lamp sensory warning;
   * 7th substep carries over +1 shichen and resets dwell_count to 0!
   * Stamina: stroll=0, inspect/stealth=1, plus every 3rd dwell step costs 1 stamina.
   */
  function stepDwellClock(clock, actor, actionKind) {
    clock.gear = 'dwell';
    clock.dwell_count += 1;
    clock.dwell_total_steps += 1;

    let staminaCost = 0;
    if (actionKind === 'inspect') staminaCost += C.DWELL_STAMINA_COST.inspect;
    else if (actionKind === 'stealth') staminaCost += C.DWELL_STAMINA_COST.stealth;
    else staminaCost += C.DWELL_STAMINA_COST.stroll;

    if (clock.dwell_count % 3 === 0) {
      staminaCost += C.DWELL_STAMINA_COST.everyThreeStepPenalty;
    }

    if (actor) {
      actor.stamina = clamp(actor.stamina - staminaCost, 0, 10);
    }

    let carriedOver = false;
    let tickEvents = { sprainHealed: false, ferryUnlocked: false, expiredIntel: [] };
    if (clock.dwell_count > C.SUBSTEP_FREE_PER_SHICHEN) {
      clock.dwell_count = 0;
      carriedOver = true;
      tickEvents = advanceTicks(clock, actor, 1);
    }

    const warnSensory = !carriedOver && clock.dwell_count >= C.DWELL_WARN_COUNT;
    return {
      carriedOver,
      warnSensory,
      staminaCost,
      dwellCount: clock.dwell_count,
      ...tickEvents,
    };
  }

  /**
   * 3. PersonaLedger Schema
   */
  function createDefaultFatedNpcs() {
    return {
      sun_baicao: {
        id: 'sun_baicao',
        name: '孙百草',
        title: '暴躁老郎中',
        domain: 'medicine',
        node: 'herb_hut',
        debt: 0,
        ethos: 0,
        stage: 0,
        shared_imprints: [],
      },
      tie_huzi: {
        id: 'tie_huzi',
        name: '铁胡子',
        title: '断指铁匠',
        domain: 'smith',
        node: 'smithy',
        debt: 0,
        ethos: 0,
        stage: 0,
        shared_imprints: [],
      },
      zhao_si: {
        id: 'zhao_si',
        name: '赵四',
        title: '油滑捕快',
        domain: 'intel',
        node: 'teahouse',
        debt: 0,
        ethos: 0,
        stage: 0,
        shared_imprints: [],
      },
      a_ruo: {
        id: 'a_ruo',
        name: '阿箬',
        title: '落魄船娘',
        domain: 'ferry',
        node: 'dock',
        debt: 0,
        ethos: 0,
        stage: 0,
        shared_imprints: [],
      },
    };
  }

  function createDefaultReputationSources(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    return {
      官府邸报: Array.isArray(src.官府邸报) ? deepClone(src.官府邸报).slice(-8) : [],
      瓦舍说书: Array.isArray(src.瓦舍说书) ? deepClone(src.瓦舍说书).slice(-8) : [],
      牙行内参: Array.isArray(src.牙行内参) ? deepClone(src.牙行内参).slice(-8) : [],
      门派恩仇录: Array.isArray(src.门派恩仇录) ? deepClone(src.门派恩仇录).slice(-8) : [],
    };
  }

  function recordReputationEntry(ledger, sourceKey, text) {
    if (!ledger) return false;
    if (!ledger.reputation_sources) {
      ledger.reputation_sources = createDefaultReputationSources();
    }
    const list = ledger.reputation_sources[sourceKey];
    if (!Array.isArray(list) || !text) return false;
    if (list[list.length - 1] !== text) {
      list.push(String(text));
      if (list.length > 8) list.shift();
    }
    return true;
  }

  function validateActorName(rawName) {
    const trimmed = String(rawName == null ? '' : rawName).trim();
    if (!/^[\u4e00-\u9fa5]{2,8}$/.test(trimmed) || /你/.test(trimmed)) {
      return {
        ok: false,
        reason: '江湖姓名须为二至八个纯汉字，且不可含第二人称字眼',
      };
    }
    return { ok: true, name: trimmed };
  }

  function createPersonaLedger(opts) {
    const o = opts || {};
    return {
      active_persona_id: o.active_persona_id || 'true_self',
      personas: Object.assign(
        {
          true_self: {
            persona_id: 'true_self',
            display_name: '本名真身',
            public_signatures: [],
          },
        },
        deepClone(o.personas || {})
      ),
      official_heat: Object.assign(
        {
          qingxi: { true_self: 0 },
          linjiang: { true_self: 0 },
        },
        deepClone(o.official_heat || {})
      ),
      reputation_sources: createDefaultReputationSources(o.reputation_sources),
      status_titles: Array.isArray(o.status_titles) ? deepClone(o.status_titles) : [],
      fated_npcs: o.fated_npcs ? deepClone(o.fated_npcs) : createDefaultFatedNpcs(),
      rumor_queue: Array.isArray(o.rumor_queue) ? deepClone(o.rumor_queue) : [],
    };
  }

  function getOfficialHeat(ledger, regionId, personaId) {
    const r = regionId || 'qingxi';
    const p = personaId || ledger.active_persona_id || 'true_self';
    if (!ledger.official_heat[r]) return 0;
    return clamp(ledger.official_heat[r][p] || 0, 0, 100);
  }

  function getHeatBucket(heat) {
    if (heat >= C.HEAT_TIER_THRESHOLDS[3]) return { tier: 3, code: 'imperial_redline', label: '重兵围捕' };
    if (heat >= C.HEAT_TIER_THRESHOLDS[2]) return { tier: 2, code: 'prefecture_arrest', label: '州府通缉' };
    if (heat >= C.HEAT_TIER_THRESHOLDS[1]) return { tier: 1, code: 'county_warrant', label: '本县追查' };
    return { tier: 0, code: 'market_ripple', label: '风平浪静' };
  }

  function hasValidLicenseImmunity(ledger, regionId, personaId, currentHeat) {
    const r = regionId || 'qingxi';
    const p = personaId || ledger.active_persona_id || 'true_self';
    const heat = currentHeat != null ? currentHeat : getOfficialHeat(ledger, r, p);
    if (heat > C.LICENSE_IMMUNITY_CAP) return false;
    return ledger.status_titles.some(
      (t) => t.issuer_region === r && t.persona_id === p && !t.revoked && (t.immunity_cap || C.LICENSE_IMMUNITY_CAP) >= heat
    );
  }

  /**
   * Witness -> Identify -> Report causal chain for official_heat!
   * Without witness_alive && identified && reported_to_yamen (unless redline=true), heat does NOT rise.
   */
  function applyCrimeHeatChain(ledger, event) {
    const region = event.region_id || 'qingxi';
    const persona = event.persona_id || ledger.active_persona_id || 'true_self';
    if (!ledger.official_heat[region]) ledger.official_heat[region] = {};
    if (ledger.official_heat[region][persona] == null) ledger.official_heat[region][persona] = 0;

    if (event.redline) {
      ledger.official_heat[region][persona] = 100;
      ledger.official_heat[region].true_self = Math.max(ledger.official_heat[region].true_self || 0, 50);
      ledger.status_titles.forEach((t) => {
        if (t.issuer_region === region) t.revoked = true;
      });
      recordReputationEntry(ledger, '官府邸报', '急递红签：逆案震动州县，沿途军马奉檄合围');
      return { changed: true, heat: 100, bucket: getHeatBucket(100) };
    }

    if (!event.witness_alive || !event.identified || !event.reported) {
      return {
        changed: false,
        heat: ledger.official_heat[region][persona],
        bucket: getHeatBucket(ledger.official_heat[region][persona]),
      };
    }

    const prevHeat = ledger.official_heat[region][persona] || 0;
    const nextHeat = clamp(prevHeat + (event.delta || 0), 0, 100);
    ledger.official_heat[region][persona] = nextHeat;
    if (prevHeat < 70 && nextHeat >= 70) {
      ledger.status_titles.forEach((t) => {
        if (t.issuer_region === region && t.persona_id === persona) t.revoked = true;
      });
      recordReputationEntry(ledger, '官府邸报', '州府下发海捕文书，严令津渡盘查形迹');
    } else if (prevHeat < 30 && nextHeat >= 30) {
      recordReputationEntry(ledger, '官府邸报', '县衙张贴协查拘票，坊市捕快按册寻人');
    }
    return {
      changed: true,
      heat: nextHeat,
      bucket: getHeatBucket(nextHeat),
    };
  }

  /**
   * Top-5 Ring Buffer for NPC shared_imprints with salience weights [100, 70, 40].
   */
  function recordNpcImprint(ledger, npcId, imprint, debtDelta, ethosDelta, currentTick) {
    const npc = ledger.fated_npcs[npcId];
    if (!npc) return null;
    if (typeof debtDelta === 'number') {
      npc.debt = clamp(npc.debt + debtDelta, -100, 100);
    }
    if (typeof ethosDelta === 'number') {
      npc.ethos = clamp(npc.ethos + ethosDelta, -100, 100);
    }
    if (imprint && imprint.tag) {
      const weight = C.IMPRINT_TOP_K_WEIGHTS.includes(imprint.weight)
        ? imprint.weight
        : (imprint.weight >= 90 ? 100 : imprint.weight >= 60 ? 70 : 40);
      const entry = {
        id: imprint.id || ('imp_' + npcId + '_' + (currentTick || 0)),
        tag: imprint.tag,
        detail: imprint.detail || imprint.tag,
        weight,
        tick: currentTick || 0,
      };
      // Deduplicate by tag
      const existingIdx = npc.shared_imprints.findIndex((x) => x.tag === entry.tag);
      if (existingIdx >= 0) {
        npc.shared_imprints[existingIdx] = entry;
      } else {
        npc.shared_imprints.push(entry);
      }
      npc.shared_imprints.sort((a, b) => (b.weight - a.weight) || (b.tick - a.tick));
      if (npc.shared_imprints.length > C.IMPRINT_RING_CAPACITY) {
        npc.shared_imprints.length = C.IMPRINT_RING_CAPACITY;
      }
    }
    return npc;
  }

  function canEnterSettleGear(clock, actor, ledger) {
    if (clock.ferry_lock_hours_left > 0 && clock.decade_index === 1 && actor.sprain_active) {
      return { ok: false, reason: '渡口还在封航，右脚踝也没消肿，暂时没法安心闭关十日' };
    }
    if (actor.sprain_active) {
      return { ok: false, reason: '右脚踝扭伤还没好，先花 25 文买跌打敷药或歇满 3 天再闭关' };
    }
    if (actor.acute_poison) {
      return { ok: false, reason: '体内余毒未清，强行闭关会加重伤势' };
    }
    const heat = getOfficialHeat(ledger, clock.current_region, ledger.active_persona_id);
    if (heat >= 30) {
      return { ok: false, reason: '县衙捕快正在到处追查（风声 ≥ 30），得先连夜逃去外地才能安心闭关' };
    }
    return { ok: true };
  }

  /**
   * 4. DelayedTriggerQueue Schema
   */
  function isGcExemptCategory(category) {
    return C.GC_EXEMPT_TAGS.some((tag) => category === tag || String(category || '').startsWith(tag));
  }

  function createDelayedTriggerQueue(items) {
    return Array.isArray(items) ? deepClone(items) : [];
  }

  function enqueueDelayedTrigger(queue, item, currentDecade) {
    const category = item.category || 'trivial_scrape';
    const exempt = Boolean(item.gc_exempt) || isGcExemptCategory(category);
    const entry = {
      id: item.id || ('dt_' + (queue.length + 1) + '_' + (item.trigger_decade || currentDecade || 1)),
      category,
      hidden_flaw_tag: item.hidden_flaw_tag || category,
      surface_grade: item.surface_grade || '表面平顺',
      created_decade: item.created_decade != null ? item.created_decade : (currentDecade || 1),
      trigger_decade: item.trigger_decade != null ? item.trigger_decade : ((currentDecade || 1) + 3),
      trigger_tick: item.trigger_tick != null ? item.trigger_tick : null,
      gc_exempt: exempt,
      resolved: false,
      target_npc: item.target_npc || null,
      region_id: item.region_id || 'qingxi',
      payload: item.payload ? deepClone(item.payload) : {},
    };
    queue.push(entry);
    return entry;
  }

  function collectDueTriggers(queue, currentDecade, currentTick, trivialCooldownLeft) {
    const due = [];
    for (let i = 0; i < queue.length; i++) {
      const item = queue[i];
      if (item.resolved) continue;
      const timeReached = (item.trigger_tick != null && currentTick >= item.trigger_tick) ||
        (item.trigger_decade != null && currentDecade >= item.trigger_decade);
      if (!timeReached) continue;

      if (!item.gc_exempt && trivialCooldownLeft > 0) {
        // Trivial items wait out cooldown; lethal / gc_exempt bypass cooldown!
        continue;
      }
      item.resolved = true;
      due.push(item);
    }
    return due;
  }

  function runCausalGC(queue, ledger, currentDecade) {
    const kept = [];
    let removedTriggers = 0;
    for (let i = 0; i < queue.length; i++) {
      const item = queue[i];
      if (item.gc_exempt) {
        if (!item.resolved) kept.push(item);
        continue;
      }
      const age = currentDecade - (item.created_decade || 1);
      if (!item.resolved && age <= C.TRIVIAL_TRIGGER_GC_DECADES) {
        kept.push(item);
      } else {
        removedTriggers += 1;
      }
    }
    queue.length = 0;
    kept.forEach((x) => queue.push(x));

    let removedRumors = 0;
    if (ledger && Array.isArray(ledger.rumor_queue)) {
      const before = ledger.rumor_queue.length;
      ledger.rumor_queue = ledger.rumor_queue.filter((r) => {
        if (r.major) return true;
        return (currentDecade - (r.created_decade || 1)) <= C.RUMOR_TRIVIAL_TTL_DECADES;
      });
      removedRumors = before - ledger.rumor_queue.length;
    }

    return { removedTriggers, removedRumors };
  }

  /**
   * 5. SaveEnvelope Schema & Serialization
   */
  function createSaveEnvelope(opts) {
    const o = opts || {};
    const seed = PRNG.normalizeSeed(o.world_seed != null ? o.world_seed : 0x7a3f91);
    const cursor = Math.max(0, Math.floor(Number(o.prng_cursor) || 0));

    return {
      schema_version: '2.1.0',
      world_seed: seed,
      prng_cursor: cursor,
      casual_backup_mode: Boolean(o.casual_backup_mode),
      in_encounter_lock: Boolean(o.in_encounter_lock),
      actor: o.actor ? createActorSheet(o.actor) : createActorSheet(),
      clock: o.clock ? createWorldClock(o.clock) : createWorldClock(),
      ledger: o.ledger ? createPersonaLedger(o.ledger) : createPersonaLedger(),
      delayed_queue: createDelayedTriggerQueue(o.delayed_queue),
      active_encounter: o.active_encounter ? deepClone(o.active_encounter) : null,
      completed_encounters: Array.isArray(o.completed_encounters) ? deepClone(o.completed_encounters) : [],
      lru_leads: Array.isArray(o.lru_leads) ? deepClone(o.lru_leads).slice(-15) : [],
      last_cadence: o.last_cadence || null,
      pending_inscription: o.pending_inscription ? deepClone(o.pending_inscription) : null,
      pending_crisis: o.pending_crisis ? deepClone(o.pending_crisis) : null,
      game_over: o.game_over ? deepClone(o.game_over) : null,
      story_log: Array.isArray(o.story_log) ? deepClone(o.story_log).slice(-40) : [],
    };
  }

  function serializeSaveEnvelope(envelope) {
    return JSON.stringify(envelope);
  }

  function deserializeSaveEnvelope(jsonStr) {
    const parsed = typeof jsonStr === 'string' ? JSON.parse(jsonStr) : jsonStr;
    if (!parsed || parsed.schema_version !== '2.1.0') {
      throw new Error('存档版本不兼容或数据已损毁');
    }
    return createSaveEnvelope(parsed);
  }

  return {
    clamp,
    deepClone,
    createActorSheet,
    getMindSlotCapacity,
    getComposureResistBonus,
    getSkillSlotCost,
    getMindSlotsUsed,
    getDomainMastery,
    getDomainActiveSkill,
    hasMountedOperator,
    getEffectiveEye,
    isFastTrackUnlocked,
    forgetLowTierSkill,
    mountOperatorToSkill,
    addDrawerItem,
    removeDrawerItem,
    setPrimaryPendant,
    pruneExpiredIntel,
    createWorldClock,
    getClockBreakdown,
    advanceTicks,
    stepDwellClock,
    createPersonaLedger,
    recordReputationEntry,
    validateActorName,
    getOfficialHeat,
    getHeatBucket,
    hasValidLicenseImmunity,
    applyCrimeHeatChain,
    recordNpcImprint,
    canEnterSettleGear,
    isGcExemptCategory,
    createDelayedTriggerQueue,
    enqueueDelayedTrigger,
    collectDueTriggers,
    runCausalGC,
    createSaveEnvelope,
    serializeSaveEnvelope,
    deserializeSaveEnvelope,
  };
});

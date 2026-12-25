(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(
      require('./constants'),
      require('./schemas'),
      require('./text_bank')
    );
  } else {
    root.Jianghu = root.Jianghu || {};
    Object.assign(root.Jianghu, factory(root.Jianghu, root.Jianghu, root.Jianghu));
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (C, S, TB) {
  'use strict';

  function findClauseById(clauseId) {
    const domains = Object.keys(TB.LENS_CLAUSES);
    for (let i = 0; i < domains.length; i++) {
      const list = TB.LENS_CLAUSES[domains[i]];
      const hit = list.find((c) => c.id === clauseId);
      if (hit) return hit;
    }
    const illDomains = Object.keys(TB.ILLUSION_CLAUSES);
    for (let i = 0; i < illDomains.length; i++) {
      const list = TB.ILLUSION_CLAUSES[illDomains[i]];
      const hit = list.find((c) => c.id === clauseId);
      if (hit) return hit;
    }
    return null;
  }

  /**
   * Style Guard: First-person "我", ZERO second-person "你", and ZERO banned obscure words!
   * Clear Arabic numerals are allowed and encouraged for readability.
   */
  function checkNarrativeStyle(text) {
    const str = String(text || '');
    const hasSecondPerson = /你/.test(str);
    const bannedWords = (C.BANNED_OBSCURE_WORDS || []).filter((w) => str.includes(w));
    return {
      valid: !hasSecondPerson && bannedWords.length === 0,
      hasSecondPerson,
      bannedWords,
    };
  }

  /**
   * LRU(15) + Cadence Alternator for Layer 1 Sensory Leads
   */
  function selectSensoryLead(clock, lruLeads, lastCadence, opts) {
    const options = opts || {};
    const breakdown = S.getClockBreakdown(clock);
    const recent = Array.isArray(lruLeads) ? lruLeads.slice(-15) : [];

    let pool;
    if (options.urgentManeuver) {
      pool = TB.URGENT_MANEUVER_LEADS;
    } else if (options.warnDwell) {
      pool = TB.DWELL_WARNING_LEADS.filter((x) => x.timeBand === breakdown.timeBand);
      if (pool.length === 0) pool = TB.DWELL_WARNING_LEADS;
    } else {
      pool = TB.SENSORY_LEADS.filter(
        (x) => x.season === breakdown.seasonBucket && x.timeBand === breakdown.timeBand && x.node === clock.current_node
      );
      if (pool.length === 0) {
        pool = TB.SENSORY_LEADS.filter((x) => x.node === clock.current_node);
      }
      if (pool.length === 0) {
        pool = TB.SENSORY_LEADS;
      }
    }

    // Filter out LRU(15) & enforce cadence alternation; widen pool gracefully when tight sub-bucket is exhausted
    let filtered = pool.filter((x) => !recent.includes(x.id) && (!lastCadence || x.cadence !== lastCadence));
    if (filtered.length === 0 && !options.urgentManeuver && !options.warnDwell) {
      const nodePool = TB.SENSORY_LEADS.filter((x) => x.node === clock.current_node);
      filtered = nodePool.filter((x) => !recent.includes(x.id) && (!lastCadence || x.cadence !== lastCadence));
    }
    if (filtered.length === 0 && !options.urgentManeuver && !options.warnDwell) {
      filtered = TB.SENSORY_LEADS.filter((x) => !recent.includes(x.id) && (!lastCadence || x.cadence !== lastCadence));
    }
    if (filtered.length === 0) {
      filtered = pool.filter((x) => !lastCadence || x.cadence !== lastCadence);
    }
    if (filtered.length === 0) {
      filtered = pool.filter((x) => !recent.includes(x.id));
    }
    if (filtered.length === 0) {
      filtered = pool;
    }

    const pickIdx = options.seedOffset != null
      ? Math.abs(options.seedOffset) % filtered.length
      : (clock.tick + clock.dwell_total_steps) % filtered.length;
    const chosen = filtered[pickIdx];

    const nextLru = recent.concat([chosen.id]).slice(-15);
    return {
      lead: chosen,
      nextLru,
      nextCadence: chosen.cadence,
    };
  }

  /**
   * Pure Function: LensProjector(hiddenState, observer) -> PerceivedFacts
   * Air-gaps hidden truth (true_cause T, S_max, enemy secret move, unspotted disguise) from the observer!
   */
  function LensProjector(hiddenState, observer, opts) {
    const options = opts || {};
    const actor = observer && observer.actor ? observer.actor : observer;
    const ledger = observer && observer.ledger ? observer.ledger : null;
    const fastTrack = Boolean(options.fastTrack != null ? options.fastTrack : (actor && actor.fast_track_enabled && options.inFastTrackContext));

    const perceived = {
      target_name: hiddenState && hiddenState.name ? hiddenState.name : null,
      domain_observations: [],
      fuzzy_band: null,
      pruned_clues: [],
      tendency_hint: null,
      imprint_tail: null,
    };

    // 1. Project multi-domain features through Effective Eye vs Disguise
    if (hiddenState && Array.isArray(hiddenState.features)) {
      for (let i = 0; i < hiddenState.features.length; i++) {
        const feat = hiddenState.features[i];
        const eye = S.getEffectiveEye(actor, feat.domain, { fastTrack });
        const pierced = eye >= feat.disguise;
        const clauseId = pierced ? feat.true_clause_id : feat.illusion_clause_id;
        const clause = findClauseById(clauseId);
        perceived.domain_observations.push({
          domain: feat.domain,
          pierced,
          text: clause ? clause.text : (pierced ? (feat.true_text || '') : (feat.illusion_text || '')),
          tag: pierced ? (clause ? clause.tag : feat.tag) : 'disguised_surface',
        });
      }
    }

    // 2. Project Prototype C Hidden S_max into a non-leaky fuzzy perception band (never exposes raw S_max!)
    if (hiddenState && typeof hiddenState.s_max === 'number' && typeof hiddenState.current_stress === 'number') {
      const domain = hiddenState.domain || 'smith';
      const hasOp05 = !fastTrack && S.hasMountedOperator(actor, domain, 'OP-05');
      const halfBand = hasOp05
        ? Math.round(C.PROTO_C_BASE_BAND * (1 - C.OP05_BAND_NARROW_RATIO)) // 20 * 0.3 = 6
        : C.PROTO_C_BASE_BAND;                                             // 20
      // Anchor band center deterministically without revealing exact s_max
      const offset = ((hiddenState.band_offset != null ? hiddenState.band_offset : 3) % (halfBand + 1));
      const estLow = Math.max(40, hiddenState.s_max - halfBand + Math.floor(offset / 2));
      const estHigh = estLow + halfBand * 2;
      const ratio = hiddenState.current_stress / hiddenState.s_max;

      let stressSign = '火候还稳，受力均匀';
      let riskLevel = 'safe';
      let riskLabel = '安全';
      if (ratio >= 0.90) {
        riskLevel = 'critical';
        riskLabel = '快翻车了！';
        stressSign = domain === 'ferry'
          ? '船舵嘎吱作响、底板剧烈发抖，再硬闯就要翻船了！'
          : '铁坯烧得刺眼发白、嗡嗡直颤，再猛砸一锤就要炸裂！';
      } else if (ratio >= 0.72) {
        riskLevel = 'high';
        riskLabel = '偏高';
        stressSign = domain === 'ferry'
          ? '船板开始渗水，急流拍得船帮砰砰乱响。'
          : '刀背浮起细密红纹，炉温已经逼近极限。';
      } else if (ratio >= 0.50) {
        riskLevel = 'warm';
        riskLabel = '适中';
        stressSign = domain === 'ferry'
          ? '船身吃水变深，水流拽得木桨有些发沉。'
          : '铁块烧得通红，锤子砸下去正好出劲。';
      }

      let marginAdvice = null;
      if (hasOp05) {
        const safeHeadroom = estLow - hiddenState.current_stress;
        if (safeHeadroom >= 36) {
          marginAdvice = domain === 'ferry'
            ? '听微知著：船身还很稳妥，猛撑一次没问题'
            : '听微知著：炉火还很稳妥，猛锤一次没问题';
        } else if (safeHeadroom >= 20) {
          marginAdvice = domain === 'ferry'
            ? '听微知著：水势偏紧，稳撑可进，猛闯怕翻船'
            : '听微知著：火候偏紧，温锤稳进，猛锤怕炸炉';
        } else {
          marginAdvice = domain === 'ferry'
            ? '听微知著：快翻船了，赶紧收篙卸力或见好就收！'
            : '听微知著：快炸炉了，赶紧浸水降温或见好就收！';
        }
      }

      perceived.fuzzy_band = {
        halfWidth: halfBand,
        estLow,
        estHigh,
        narrowedByOp05: hasOp05,
        riskLevel,
        riskLabel,
        stressSign,
        marginAdvice,
      };
    }

    // 3. Project Fated NPC Imprint Tail
    const npcId = hiddenState && hiddenState.npc_id;
    if (npcId && ledger && ledger.fated_npcs && ledger.fated_npcs[npcId]) {
      perceived.imprint_tail = buildNpcImprintTail(ledger.fated_npcs[npcId]);
    }

    return perceived;
  }

  function buildNpcImprintTail(npcState) {
    const tpl = TB.FATED_NPCS_DATA[npcState.id];
    if (!tpl) return null;
    const hasImprints = Array.isArray(npcState.shared_imprints) && npcState.shared_imprints.length > 0;
    if (!hasImprints && npcState.debt === 0 && npcState.ethos === 0) {
      return tpl.imprint_tails.neutral;
    }
    if (npcState.debt <= -30 || npcState.ethos <= -40) {
      return tpl.imprint_tails.hostile;
    }
    if (npcState.debt >= 20 && npcState.ethos >= 10) {
      return tpl.imprint_tails.high_positive;
    }
    if (npcState.debt >= 15 && npcState.ethos < 0) {
      return tpl.imprint_tails.mixed_rival;
    }
    if (hasImprints) {
      const top = npcState.shared_imprints[0];
      if (npcState.debt >= 0) {
        return tpl.imprint_tails.high_positive + (top.detail ? '（旧印：' + top.detail + '）' : '');
      }
      return tpl.imprint_tails.mixed_rival;
    }
    return tpl.imprint_tails.neutral;
  }

  /**
   * Assemble Tier-0 Three-Layer Sandwich Prose
   */
  function assembleSandwichScene(stateEnvelope, opts) {
    const options = opts || {};
    const leadRes = selectSensoryLead(
      stateEnvelope.clock,
      stateEnvelope.lru_leads,
      stateEnvelope.last_cadence,
      {
        warnDwell: Boolean(options.warnDwell),
        urgentManeuver: Boolean(options.urgentManeuver),
        seedOffset: options.seedOffset,
      }
    );
    stateEnvelope.lru_leads = leadRes.nextLru;
    stateEnvelope.last_cadence = leadRes.nextCadence;

    const parts = [leadRes.lead.text];

    if (options.hiddenTarget) {
      const proj = LensProjector(options.hiddenTarget, stateEnvelope, options);
      proj.domain_observations.forEach((obs) => {
        if (obs.text) parts.push(obs.text);
      });
      if (options.bodyText) parts.push(options.bodyText);
      if (proj.imprint_tail) parts.push(proj.imprint_tail);
    } else if (options.bodyText) {
      parts.push(options.bodyText);
    }

    return parts.join('');
  }

  /**
   * Build Clear Status Summary Strip (Plain Wuxia + Readable Numbers)
   */
  function buildStatusStrip(actor, clock, ledger) {
    const bd = S.getClockBreakdown(clock);
    const loc = TB.LOCATIONS[clock.current_node] || { shortName: '青溪渡' };
    const heat = S.getOfficialHeat(ledger, clock.current_region, ledger.active_persona_id);
    const heatBucket = S.getHeatBucket(heat);
    const ferryDays = Math.ceil((clock.ferry_lock_hours_left || 0) / 12);
    const ferryHint = clock.ferry_lock_hours_left > 0 ? (' · 封渡剩 ' + ferryDays + ' 日') : ' · 渡船已通';
    const injuryText = actor.sprain_active ? '右踝扭伤' : (actor.internal_trauma >= 30 ? '身带内伤' : '身体康健');

    return [
      '第 ' + bd.dayNumber + ' 日 · ' + bd.shichenName + ' · ' + (clock.weather || '阴天'),
      loc.shortName + ferryHint,
      '铜钱 ' + actor.wen + ' 文',
      '气血 ' + actor.hp + '/' + actor.max_hp + ' · 精力 ' + actor.stamina + '/10 · ' + injuryText,
      heatBucket.label,
    ].join(' ｜ ');
  }

  /**
   * Clear TTL label for 4-slot Intel Bag
   */
  function getIntelFuzzyTtlLabel(entry, currentTick) {
    if (!entry || entry.expire_tick == null) return '长期有效';
    const left = Math.max(0, entry.expire_tick - currentTick);
    if (left <= 4) return '快过期（剩 ' + left + ' 时辰）';
    if (left <= 24) return '消息新鲜（剩 ' + left + ' 时辰）';
    return '长期把柄（剩 ' + Math.ceil(left / 12) + ' 天）';
  }

  return {
    findClauseById,
    checkNarrativeStyle,
    selectSensoryLead,
    LensProjector,
    buildNpcImprintTail,
    assembleSandwichScene,
    buildStatusStrip,
    getIntelFuzzyTtlLabel,
  };
});

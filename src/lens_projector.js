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
   * Style Guard: Narrative prose & HUD must NEVER contain second-person "你" or Arabic numerals [0-9]!
   */
  function checkNarrativeStyle(text) {
    const str = String(text || '');
    const hasSecondPerson = /你/.test(str);
    const hasArabicDigits = /[0-9]/.test(str);
    return {
      valid: !hasSecondPerson && !hasArabicDigits,
      hasSecondPerson,
      hasArabicDigits,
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

      let stressSign = '火候尚稳，器胎受劲匀称';
      if (ratio >= 0.92) {
        stressSign = domain === 'ferry'
          ? '舵栓吱嘎欲裂，底舱樟木板剧烈震颤，已在倾覆边缘！'
          : '铁胎白炽刺目、蜂鸣发颤，再添一锤恐立时崩裂！';
      } else if (ratio >= 0.78) {
        stressSign = domain === 'ferry'
          ? '灰缝汩汩渗水，横流拍得船舷脆响连连'
          : '刃脊浮现细密火纹，风箱热浪已逼近临界';
      } else if (ratio >= 0.55) {
        stressSign = domain === 'ferry'
          ? '吃水渐沉，暗流拽着木橹微微发紧'
          : '铁坯由暗红转亮赤，锤下回弹渐生韧劲';
      }

      let marginAdvice = null;
      if (hasOp05) {
        const safeHeadroom = estLow - hiddenState.current_stress;
        if (safeHeadroom >= 36) {
          marginAdvice = domain === 'ferry'
            ? '听微知著：船骨余力尚宽，猛催抢渡亦裕如无虞'
            : '听微知著：炉温余量尚宽，猛催重锤亦裕如无虞';
        } else if (safeHeadroom >= 20) {
          marginAdvice = domain === 'ferry'
            ? '听微知著：暗流渐紧，温催尚可稳进，猛催恐致崩裂'
            : '听微知著：火候渐紧，温催尚可稳进，猛催恐致炸炉';
        } else {
          marginAdvice = domain === 'ferry'
            ? '听微知著：已抵极境边缘，宜速折篙泄压或见好收手'
            : '听微知著：已抵极境边缘，宜速淬水泄压或见好收手';
        }
      }

      perceived.fuzzy_band = {
        halfWidth: halfBand,
        estLow,
        estHigh,
        narrowedByOp05: hasOp05,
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
   * Build Bottom Zero-Spoiler Classical Single-Line Status Strip (ZERO Arabic numerals!)
   * Example: 孟秋·申时·秋雨 ｜ 窄栈码头 ｜ 钱四十二文 ｜ 气血微损·精力尚匀·右踝肿痛 ｜ 坊市微澜
   */
  function buildStatusStrip(actor, clock, ledger) {
    const bd = S.getClockBreakdown(clock);
    const loc = TB.LOCATIONS[clock.current_node] || { shortName: '青溪荒岸' };
    const moneyText = '钱' + C.formatClassicalSilver(actor.wen);

    // Body & Stamina qualitative descriptions (zero digits)
    const hpRatio = actor.hp / Math.max(1, actor.max_hp);
    let hpWord = '气血充盈';
    if (hpRatio <= 0.25) hpWord = '气血垂危';
    else if (hpRatio <= 0.55) hpWord = '气血亏虚';
    else if (hpRatio < 0.9) hpWord = '气血微损';

    let stamWord = '神完气足';
    if (actor.stamina <= 1) stamWord = '困顿欲倒';
    else if (actor.stamina <= 3) stamWord = '神思疲敝';
    else if (actor.stamina <= 7) stamWord = '精力尚匀';

    const bodyTags = [hpWord, stamWord];
    if (actor.sprain_active) bodyTags.push('右踝肿痛');
    if (actor.internal_trauma >= 60) bodyTags.push('脏腑重瘀');
    else if (actor.internal_trauma >= 25) bodyTags.push('内息微滞');

    const heat = S.getOfficialHeat(ledger, clock.current_region, ledger.active_persona_id);
    const heatBucket = S.getHeatBucket(heat);

    const ferryHint = clock.ferry_lock_hours_left > 0 ? '·封渡戒严' : '·江津已通';
    const fastHint = actor.fast_track_enabled ? ' ｜ 快意行活' : '';

    return [
      bd.seasonName + '·' + bd.shichenName + '·' + (clock.weather || '阴云'),
      loc.shortName + ferryHint,
      moneyText,
      bodyTags.join('·'),
      heatBucket.label,
    ].join(' ｜ ') + fastHint;
  }

  /**
   * Fuzzy TTL word for 4-slot Intel Mind-Box (Zero exact countdown digits!)
   */
  function getIntelFuzzyTtlLabel(entry, currentTick) {
    if (!entry || entry.expire_tick == null) return '连旬把柄';
    const left = entry.expire_tick - currentTick;
    if (left <= 4) return '将散之言';
    if (left <= 24) return '尚鲜活';
    return '连旬把柄';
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

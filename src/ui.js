(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(
      require('./constants'),
      require('./schemas'),
      require('./text_bank'),
      require('./lens_projector'),
      require('./encounters_data'),
      require('./mechanics'),
      require('./engine')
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
})(typeof globalThis !== 'undefined' ? globalThis : this, function (C, S, TB, LP, ED, M, ENG) {
  'use strict';

  const STORAGE_KEY = 'jianghu_qingxidu_v2_1_autosave';
  const MANUAL_SAVE_KEY = 'jianghu_qingxidu_v2_1_manual';
  const SEAL_DIGITS = ['壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖'];
  const DOMAIN_LABELS = {
    martial: '武道拆招',
    medicine: '杏林岐黄',
    smith: '炉冶百锻',
    ferry: '弄潮舟楫',
    intel: '市井耳目',
  };

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function bootBrowserUI() {
    if (typeof document === 'undefined') return null;

    let currentEnvelope = null;
    let currentGearView = 'dwell'; // 'dwell' | 'maneuver' | 'settle'
    let activeDrawerTab = 'bag';   // 'bag' | 'mind' | 'save'
    let currentActions = [];
    let toastTimer = null;

    const els = {
      narrativeScroll: document.getElementById('narrative-scroll'),
      encounterBanner: document.getElementById('encounter-banner'),
      gearTabs: document.getElementById('gear-tabs'),
      actionList: document.getElementById('action-list'),
      statusStripBar: document.getElementById('status-strip-bar'),
      statusStripText: document.getElementById('status-strip-text'),
      btnFastTrack: document.getElementById('btn-fast-track'),
      btnOpenMind: document.getElementById('btn-open-mind'),
      btnOpenSave: document.getElementById('btn-open-save'),
      btnNewLife: document.getElementById('btn-new-life'),
      drawerBackdrop: document.getElementById('drawer-backdrop'),
      drawerBody: document.getElementById('drawer-body'),
      btnCloseDrawer: document.getElementById('btn-close-drawer'),
      preludeModal: document.getElementById('prelude-modal'),
      preludeForm: document.getElementById('prelude-form'),
      inscriptionModal: document.getElementById('inscription-modal'),
      insTitle: document.getElementById('ins-title'),
      insNameInput: document.getElementById('ins-name-input'),
      insMottoInput: document.getElementById('ins-motto-input'),
      btnInsRandom: document.getElementById('btn-ins-random'),
      btnInsConfirm: document.getElementById('btn-ins-confirm'),
      toastBanner: document.getElementById('toast-banner'),
    };

    function showToast(msg) {
      if (!els.toastBanner) return;
      els.toastBanner.textContent = msg;
      els.toastBanner.classList.remove('hidden');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        els.toastBanner.classList.add('hidden');
      }, 2400);
    }

    function autoPersist() {
      if (!currentEnvelope) return;
      try {
        localStorage.setItem(STORAGE_KEY, ENG.exportSaveString(currentEnvelope));
      } catch (_) {
        // Ignore storage quota errors in restricted file:// contexts
      }
    }

    function populatePreludeModal() {
      const trace1Sel = document.getElementById('prelude-trace-one');
      const trace2Sel = document.getElementById('prelude-trace-two');
      const dilemmaSel = document.getElementById('prelude-dilemma');

      trace1Sel.innerHTML = '';
      TB.PRELUDE_TRACES[0].choices.forEach((c) => {
        const opt = document.createElement('option');
        opt.value = c.id;
        opt.textContent = c.label + ' —— ' + c.desc;
        trace1Sel.appendChild(opt);
      });

      trace2Sel.innerHTML = '';
      TB.PRELUDE_TRACES[1].choices.forEach((c) => {
        const opt = document.createElement('option');
        opt.value = c.id;
        opt.textContent = c.label + ' —— ' + c.desc;
        trace2Sel.appendChild(opt);
      });

      dilemmaSel.innerHTML = '';
      const randOpt = document.createElement('option');
      randOpt.value = '';
      randOpt.textContent = '随缘抽选青溪渡切身困局';
      dilemmaSel.appendChild(randOpt);
      TB.OPENING_DILEMMAS.forEach((d) => {
        const opt = document.createElement('option');
        opt.value = d.id;
        opt.textContent = d.title;
        dilemmaSel.appendChild(opt);
      });
    }

    function openPreludeModal() {
      populatePreludeModal();
      els.preludeModal.classList.remove('hidden');
    }

    function checkPendingInscription() {
      if (!currentEnvelope || !currentEnvelope.pending_inscription) {
        els.inscriptionModal.classList.add('hidden');
        return;
      }
      const p = currentEnvelope.pending_inscription;
      els.insTitle.textContent = p.kind === 'forged_weapon' ? '新刃出炉 · 落款铭刻' : '草莽自悟 · 赐名立意';
      els.insNameInput.value = p.default_name || '';
      els.insMottoInput.value = p.default_motto || '';
      els.inscriptionModal.classList.remove('hidden');
    }

    function buildEncounterBannerHtml(enc) {
      if (!enc) return '';
      if (enc.type === 'A') {
        const distWords = ['贴身肉搏', '近身寸险', '中距相持', '远距遥峙'];
        const dWord = distWords[S.clamp(enc.distance, 0, 3)];
        const rWord = enc.retreat <= 0 ? '背水无退' : ('退路余' + C.intToClassical(enc.retreat) + '步');
        const qiWord = enc.qi >= 5 ? '气机充沛如虹' : enc.qi >= 3 ? '气机流转渐盛' : '气机初凝';
        const enemyFlawWord = enc.enemy.flaw >= 2 ? '敌门户已乱（破绽' + C.intToClassical(enc.enemy.flaw) + '处）' : enc.enemy.flaw === 1 ? '敌微露一隙破绽' : '敌架势严密';
        const op05Line = enc.op05_hint ? '<div class="encounter-banner-sub">' + escapeHtml(enc.op05_hint) + '</div>' : '';
        return (
          '<div class="encounter-banner-head"><span>【双盲拆招】' + escapeHtml(enc.title) + ' · 对手：' + escapeHtml(enc.enemy.name) + '</span><span>' + dWord + ' ｜ ' + rWord + '</span></div>' +
          '<div class="encounter-banner-sub">' + qiWord + ' ｜ ' + enemyFlawWord + ' ｜ 我方破绽' + C.intToClassical(enc.self_flaw) + '处</div>' +
          op05Line
        );
      }
      if (enc.type === 'B') {
        const wWord = '剩余容错' + C.intToClassical(enc.window_left) + '机';
        const candCount = C.intToClassical(enc.remaining_candidate_ids.length);
        return (
          '<div class="encounter-banner-head"><span>【黑箱排错】' + escapeHtml(enc.title) + '</span><span>' + wWord + '</span></div>' +
          '<div class="encounter-banner-sub">疑似症结尚存' + candCount + '端，可先低耗探查或轻剂试药剪除伪支</div>'
        );
      }
      if (enc.type === 'C') {
        const proj = LP.LensProjector(
          {
            domain: enc.domain,
            s_max: enc.s_max,
            current_stress: enc.stress,
            band_offset: enc.band_offset,
          },
          currentEnvelope
        );
        const qState = enc.quality >= enc.master_q ? '已臻绝品火候' : enc.quality >= enc.target_q ? '已过合格成色' : '成色尚待催进';
        const reliefLeft = C.intToClassical(Math.max(0, C.PROTO_C_RELIEF_MAX_USES - enc.relief_used));
        const marginLine = proj.fuzzy_band && proj.fuzzy_band.narrowedByOp05 && proj.fuzzy_band.marginAdvice
          ? '<div class="encounter-banner-sub">' + escapeHtml(proj.fuzzy_band.marginAdvice) + '</div>'
          : '';
        return (
          '<div class="encounter-banner-head"><span>【阈值逼近】' + escapeHtml(enc.title) + '</span><span>' + qState + '</span></div>' +
          '<div class="encounter-banner-sub">' + escapeHtml(proj.fuzzy_band ? proj.fuzzy_band.stressSign : '') + ' ｜ 泄压尚余' + reliefLeft + '次</div>' +
          marginLine
        );
      }
      if (enc.type === 'D') {
        const tagSummary = enc.parties.map((p) => escapeHtml(p.name) + '「' + escapeHtml(p.demand_tag) + '」').join(' · ');
        return (
          '<div class="encounter-banner-head"><span>【多方盘道】' + escapeHtml(enc.title) + '</span><span>底牌博弈</span></div>' +
          '<div class="encounter-banner-sub">在场诉求：' + tagSummary + '（可点底部态势条随时查验心记匣）</div>'
        );
      }
      return '';
    }

    function renderStoryAndBanner() {
      if (!currentEnvelope) return;
      els.narrativeScroll.innerHTML = '';

      const logs = currentEnvelope.story_log.slice(-14);
      logs.forEach((entryText) => {
        const div = document.createElement('div');
        div.className = 'story-entry' + (/【宿因爆雷】|【暗账翻船】|【断刃寻仇】|【血债登门】|【市井列传】/.test(entryText) ? ' alert-entry' : '');
        div.textContent = entryText;
        els.narrativeScroll.appendChild(div);
      });

      if (currentEnvelope.active_encounter) {
        const enc = currentEnvelope.active_encounter;
        const latestEncLog = enc.log[enc.log.length - 1];
        if (latestEncLog && logs[logs.length - 1] !== latestEncLog) {
          const encDiv = document.createElement('div');
          encDiv.className = 'story-entry';
          encDiv.textContent = latestEncLog;
          els.narrativeScroll.appendChild(encDiv);
        }
        els.encounterBanner.innerHTML = buildEncounterBannerHtml(enc);
        els.encounterBanner.classList.remove('hidden');
      } else {
        els.encounterBanner.innerHTML = '';
        els.encounterBanner.classList.add('hidden');
      }

      els.narrativeScroll.scrollTop = els.narrativeScroll.scrollHeight;

      // Update Status Strip
      els.statusStripText.textContent = LP.buildStatusStrip(
        currentEnvelope.actor,
        currentEnvelope.clock,
        currentEnvelope.ledger
      );

      // Update Fast-Track Button visibility & state
      const anyFastUnlocked = C.DOMAINS.some((d) => S.isFastTrackUnlocked(currentEnvelope.actor, d, 0));
      if (anyFastUnlocked) {
        els.btnFastTrack.classList.remove('hidden');
        els.btnFastTrack.textContent = currentEnvelope.actor.fast_track_enabled ? '快意行活：启' : '快意行活：闭';
        els.btnFastTrack.classList.toggle('active-cinnabar', Boolean(currentEnvelope.actor.fast_track_enabled));
      } else {
        els.btnFastTrack.classList.add('hidden');
      }
    }

    function buildAvailableActions() {
      const actions = [];
      if (!currentEnvelope) return actions;

      if (currentEnvelope.game_over) {
        actions.push({
          label: '掩卷重开 · 再入青溪秋雨',
          sub: '前尘已定，另起一局新命途',
          run: () => openPreludeModal(),
        });
        return actions;
      }

      const actor = currentEnvelope.actor;
      const clock = currentEnvelope.clock;
      const enc = currentEnvelope.active_encounter;

      // Active Encounter Actions!
      if (enc) {
        els.gearTabs.classList.add('hidden');
        if (enc.type === 'A') {
          if (enc.crisis_prompt) {
            actions.push({
              label: '认栽求活 · 弃财滚水保命',
              sub: '折损半数钱财并留脏腑暗伤，保住性命留待来日',
              run: () => stepAndRefresh(() => M.stepProtoA(currentEnvelope, 'yield_survive')),
            });
            actions.push({
              label: '死战到底 · 宁折不弯',
              sub: '赌上性命最后一搏，若败则立入市井列传',
              danger: true,
              run: () => stepAndRefresh(() => M.stepProtoA(currentEnvelope, 'fight_to_death')),
            });
            return actions;
          }

          if (M.isCliffFinisherReady(actor, enc)) {
            actions.push({
              label: '【断崖终结】欺身雷霆破局',
              sub: '敌破绽已开且气机充盈，一击定鼎胜负',
              danger: true,
              run: () => stepAndRefresh(() => M.stepProtoA(currentEnvelope, 'cliff_finish')),
            });
          }
          actions.push({
            label: '莽扑抢攻',
            sub: '欺近一步专破虚晃变招，畏惧沉稳封架',
            run: () => stepAndRefresh(() => M.stepProtoA(currentEnvelope, 'rush')),
          });
          actions.push({
            label: '横刃硬架',
            sub: '蓄养气机专克莽扑抢攻，顺势借力可反震敌刃',
            run: () => stepAndRefresh(() => M.stepProtoA(currentEnvelope, 'parry')),
          });
          actions.push({
            label: '诈退变招',
            sub: '蓄养气机专破死板封架，藏锋示弱可诱敌失措',
            run: () => stepAndRefresh(() => M.stepProtoA(currentEnvelope, 'feint')),
          });
          actions.push({
            label: '抽步抢位',
            sub: '耗退路拉开距离并平复一处自身破绽',
            disabled: enc.retreat <= 0 && enc.distance >= 3,
            run: () => stepAndRefresh(() => M.stepProtoA(currentEnvelope, 'reposition')),
          });
          if (S.hasMountedOperator(actor, 'martial', 'OP-04')) {
            actions.push({
              label: '【孤注破釜】封退路倍力抢劈',
              sub: enc.qi >= C.OP04_MIN_QI ? '气机已足，未终结则反噬两重破绽' : '气机未盈暂不可发',
              disabled: enc.qi < C.OP04_MIN_QI || enc.retreat < 1,
              danger: true,
              run: () => stepAndRefresh(() => M.stepProtoA(currentEnvelope, 'op04_all_in')),
            });
          }
          if (actor.drawer.pendants.length >= 2) {
            actions.push({
              label: '探手换刃',
              sub: '切换备用佩兵，耗整拍并自露一重破绽',
              run: () => stepAndRefresh(() => M.stepProtoA(currentEnvelope, 'swap_weapon')),
            });
          }
          if (enc.stakes_tier <= 2) {
            actions.push({
              label: enc.stakes_tier === 1 ? '破财退让息事' : '弃财滚水认栽脱身',
              sub: '趁尚未力竭提前抽身保命',
              run: () => stepAndRefresh(() => M.stepProtoA(currentEnvelope, 'yield_survive')),
            });
          }
          return actions;
        }

        if (enc.type === 'B') {
          const tpl = ED.getEncounterById(enc.encounter_id);
          actions.push({
            label: '低耗望闻细察',
            sub: '耗一机容错，凭行当眼力剪除伪支表象',
            disabled: enc.window_left <= 0 || enc.probed,
            run: () => stepAndRefresh(() => M.stepProtoB(currentEnvelope, 'probe')),
          });
          actions.push({
            label: '轻剂试探观效',
            sub: '耗一机容错并推演三时辰，锁定唯一真因',
            disabled: enc.window_left <= 0 || enc.dosed,
            run: () => stepAndRefresh(() => M.stepProtoB(currentEnvelope, 'mild_dose')),
          });
          tpl.candidates
            .filter((c) => enc.remaining_candidate_ids.includes(c.id))
            .forEach((cand) => {
              actions.push({
                label: '【去根正治】' + cand.cure_label,
                sub: '针对「' + cand.label + '」彻底除患',
                run: () => stepAndRefresh(() => M.stepProtoB(currentEnvelope, 'root_cure', cand.id)),
              });
            });
          actions.push({
            label: '【压症暗门】' + tpl.dark_door.label,
            sub: '赚取丰厚快钱即刻脱身，埋下跨季长尾隐患',
            danger: true,
            run: () => stepAndRefresh(() => M.stepProtoB(currentEnvelope, 'dark_door')),
          });
          return actions;
        }

        if (enc.type === 'C') {
          const tpl = ED.getEncounterById(enc.encounter_id);
          actions.push({
            label: enc.domain === 'ferry' ? '顺流稳推木橹' : '匀拉风箱温催',
            sub: '成色与器胎张力稳步同升',
            run: () => stepAndRefresh(() => M.stepProtoC(currentEnvelope, 'gentle_push')),
          });
          actions.push({
            label: enc.domain === 'ferry' ? '满帆硬闯漩口' : '烈炭重锤猛催',
            sub: '成色暴涨而张力急剧逼近极限',
            danger: true,
            run: () => stepAndRefresh(() => M.stepProtoC(currentEnvelope, 'fierce_push')),
          });
          actions.push({
            label: enc.domain === 'ferry' ? '折篙擦湾卸力' : '蘸泥淬水泄压',
            sub: '回落少许张力，单局至多施展两回',
            disabled: enc.relief_used >= C.PROTO_C_RELIEF_MAX_USES,
            run: () => stepAndRefresh(() => M.stepProtoC(currentEnvelope, 'relief')),
          });
          if (S.hasMountedOperator(actor, enc.domain, 'OP-01') && !enc.op01_used) {
            actions.push({
              label: '【顺势借力】借流推升成色',
              sub: '不耗半分蛮劲，低张力稳推火候',
              run: () => stepAndRefresh(() => M.stepProtoC(currentEnvelope, 'op01_flow')),
            });
          }
          if (S.hasMountedOperator(actor, enc.domain, 'OP-04') && !enc.op04_used) {
            actions.push({
              label: '【孤注破釜】背水强冲绝品',
              sub: '猛催成色冲顶，越界则器毁伤身',
              danger: true,
              run: () => stepAndRefresh(() => M.stepProtoC(currentEnvelope, 'op04_surge')),
            });
          }
          actions.push({
            label: '见好收手 · 落锤定音',
            sub: '趁器胎未裂稳妥结清成色',
            run: () => stepAndRefresh(() => M.stepProtoC(currentEnvelope, 'stop_collect')),
          });
          if (tpl.allows_heirloom_flaw && enc.quality >= enc.target_q) {
            actions.push({
              label: '暗留冷隔瑕疵交货牟利',
              sub: '额外套取厚银，埋下断刃寻仇暗门',
              danger: true,
              run: () => stepAndRefresh(() => M.stepProtoC(currentEnvelope, 'stop_collect', { buryHeirloomFlaw: true })),
            });
          }
          return actions;
        }

        if (enc.type === 'D') {
          actions.push({
            label: '敬茶探底 · 暗记把柄入匣',
            sub: '摸清三方底牌并将密信收入四格心记匣',
            disabled: enc.probed,
            run: () => stepAndRefresh(() => M.stepProtoD(currentEnvelope, 'probe_motive')),
          });
          actions.push({
            label: '居中说合 · 守口如瓶',
            sub: '稳赚公道牙钱，不留活口怨怼，官面热度不增',
            run: () => stepAndRefresh(() => M.stepProtoD(currentEnvelope, 'clean_broker')),
          });
          actions.push({
            label: '顺水护持宿命故交',
            sub: '少取银钱，换取青溪渡宿命人物深厚恩义烙印',
            run: () => stepAndRefresh(() => M.stepProtoD(currentEnvelope, 'favor_npc')),
          });
          actions.push({
            label: '【藏锋哭穷】两头做局套取巨利',
            sub: '套取纹银二两暴利，埋下十八旬对质爆雷死账',
            disabled: !S.hasMountedOperator(actor, 'intel', 'OP-02') && S.getEffectiveEye(actor, 'intel') < 8,
            danger: true,
            run: () => stepAndRefresh(() => M.stepProtoD(currentEnvelope, 'op02_bluff')),
          });
          actions.push({
            label: '一信二卖 · 折价四成险中夺银',
            sub: '极高败露风险，一旦苦主报官立遭本县追缉',
            danger: true,
            run: () => stepAndRefresh(() => M.stepProtoD(currentEnvelope, 'double_sell')),
          });
          return actions;
        }
      }

      // World Exploration Mode -> Show 3-Gear Tabs!
      els.gearTabs.classList.remove('hidden');

      if (currentGearView === 'dwell') {
        // 1. Node Encounters available here
        const nodeEncs = ED.getEncountersByNode(clock.current_node);
        nodeEncs.forEach((e) => {
          const doneTag = currentEnvelope.completed_encounters.includes(e.id) ? '（重历）' : '';
          const canFast = e.type !== 'A' && actor.fast_track_enabled && S.isFastTrackUnlocked(actor, e.domain, e.difficulty);
          actions.push({
            label: (canFast ? '【快意】' : '【入局】') + e.title + doneTag,
            sub: canFast ? '随手一拍速结行活' : DOMAIN_LABELS[e.domain] + '博弈',
            run: () => {
              if (canFast) {
                stepAndRefresh(() => M.resolveFastTrackEncounter(currentEnvelope, e.id));
              } else {
                stepAndRefresh(() => M.startEncounter(currentEnvelope, e.id));
              }
            },
          });
        });

        // 2. Inspect targets at current node
        Object.values(TB.INSPECT_TARGETS)
          .filter((t) => t.nodes.includes(clock.current_node))
          .forEach((t) => {
            actions.push({
              label: '凝神审视 · ' + t.name,
              sub: '驻足层半刻 · 耗少许心神折射行当底细',
              run: () => stepAndRefresh(() => ENG.inspectWorldTarget(currentEnvelope, t.id)),
            });
          });

        // 3. Move to other Qingxidu nodes
        Object.values(TB.LOCATIONS)
          .filter((loc) => loc.id !== clock.current_node)
          .forEach((loc) => {
            actions.push({
              label: '移步前往 · ' + loc.shortName,
              sub: '驻足层闲逛 · 同辰六步内不进时辰',
              run: () => stepAndRefresh(() => ENG.moveOrStrollNode(currentEnvelope, loc.id)),
            });
          });

        if (clock.current_node === 'reed_market') {
          actions.push({
            label: '苇荡夜潜听风',
            sub: '驻足层潜行 · 探听私船暗哨风声入匣',
            run: () => stepAndRefresh(() => ENG.nightStealthReed(currentEnvelope)),
          });
        }
      } else if (currentGearView === 'maneuver') {
        // 0-Wen Survival Guarantees!
        actions.push({
          label: '破庙桥洞蜷宿（分文不取）',
          sub: '推进三时辰恢复精力，偶感江风微寒',
          run: () => stepAndRefresh(() => ENG.slumCurlUpSleep(currentEnvelope)),
        });
        actions.push({
          label: '码头扛包抵食（零本求活）',
          sub: '推进两时辰耗力气换取热汤与散碎铜钱',
          run: () => stepAndRefresh(() => ENG.dockCarrySacks(currentEnvelope)),
        });

        // Key Price Table Purchases by context (never silently overwrite slot 0!)
        const shopKeys = ['coarse_cake', 'hot_noodles', 'bruise_plaster', 'coarse_chopper', 'coarse_grind', 'inn_bunk', 'cleanse_decoction', 'standard_saber', 'broker_license'];
        shopKeys.forEach((k) => {
          const item = C.PRICE_TABLE[k];
          actions.push({
            label: '置办 · ' + item.name,
            sub: '市价' + C.formatClassicalSilver(item.wen),
            run: () => stepAndRefresh(() => ENG.buyFromPriceTable(currentEnvelope, k)),
          });
        });

        // Orthodox Skill Apprenticeship at current node!
        Object.values(TB.ORTHODOX_SKILLS).forEach((sk) => {
          const npcTpl = TB.FATED_NPCS_DATA[sk.teacher_npc];
          if (npcTpl && npcTpl.node === clock.current_node && !actor.skills.some((s) => s.id === sk.id)) {
            actions.push({
              label: '拜学正统 · 《' + sk.name + '》',
              sub: '向' + npcTpl.name + '奉束脩求授正法（占两格心神）',
              run: () => stepAndRefresh(() => ENG.learnOrthodoxSkill(currentEnvelope, sk.id)),
            });
          }
        });

        const curHeat = S.getOfficialHeat(currentEnvelope.ledger, clock.current_region, currentEnvelope.ledger.active_persona_id);
        if (curHeat >= 30) {
          actions.push({
            label: '趁夜弃摊 · 跨州远遁临江镇',
            sub: '本县拘票高悬，连夜翻岭耗时四日换地新生',
            danger: true,
            run: () => stepAndRefresh(() => ENG.fleeCrossRegion(currentEnvelope, 'linjiang')),
          });
        }
      } else if (currentGearView === 'settle') {
        const settleCheck = S.canEnterSettleGear(clock, actor, currentEnvelope.ledger);
        const upkeepWord = clock.upkeep_tier === 2 ? '安身档·每旬五两纹银' : '糊口档·每旬一两纹银';
        ['martial', 'medicine', 'smith', 'ferry', 'intel'].forEach((dom) => {
          actions.push({
            label: '闭关沉淀一旬 · 专精' + DOMAIN_LABELS[dom],
            sub: settleCheck.ok ? upkeepWord + '（单步推演十日）' : settleCheck.reason,
            disabled: !settleCheck.ok,
            run: () => stepAndRefresh(() => ENG.stepSettleDecade(currentEnvelope, dom)),
          });
        });
        actions.push({
          label: clock.upkeep_tier === 1 ? '升立二档【安身堂口】' : '退回一档【市井糊口】',
          sub: '安身档可收亲传学徒助研，但绝不代修兵刃磨损',
          run: () => stepAndRefresh(() => ENG.setUpkeepTier(currentEnvelope, clock.upkeep_tier === 1 ? 2 : 1)),
        });
        if (clock.upkeep_tier === 2 && actor.disciples.length < C.SETTLE_UPKEEP.anshen.maxDisciples) {
          actions.push({
            label: '开堂收录亲传学徒',
            sub: '分担筛药拉风杂务，提升沉淀研习进境',
            run: () => stepAndRefresh(() => ENG.recruitDisciple(currentEnvelope)),
          });
        }
      }

      return actions;
    }

    function renderActions() {
      currentActions = buildAvailableActions();
      els.actionList.innerHTML = '';

      currentActions.forEach((act, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'action-choice-btn' + (act.danger ? ' danger-choice' : '');
        btn.disabled = Boolean(act.disabled);

        const seal = document.createElement('span');
        seal.className = 'seal-index';
        seal.textContent = idx < SEAL_DIGITS.length ? SEAL_DIGITS[idx] : '·';

        const wrap = document.createElement('span');
        const mainText = document.createElement('span');
        mainText.textContent = act.label;
        wrap.appendChild(mainText);

        if (act.sub) {
          const sub = document.createElement('span');
          sub.className = 'choice-sub';
          sub.textContent = act.sub;
          wrap.appendChild(sub);
        }

        btn.appendChild(seal);
        btn.appendChild(wrap);
        btn.addEventListener('click', () => {
          if (!act.disabled) act.run();
        });
        els.actionList.appendChild(btn);
      });

      // Gear tab active highlight
      document.querySelectorAll('.gear-tab').forEach((tab) => {
        tab.classList.toggle('active', tab.dataset.gear === currentGearView);
      });
    }

    function stepAndRefresh(fn) {
      const res = fn();
      if (res && !res.ok && res.reason) {
        showToast(res.reason);
      }
      autoPersist();
      renderAll();
      checkPendingInscription();
    }

    function renderDrawerContent() {
      if (!currentEnvelope || els.drawerBackdrop.classList.contains('hidden')) return;
      const actor = currentEnvelope.actor;
      const clock = currentEnvelope.clock;
      const ledger = currentEnvelope.ledger;

      document.querySelectorAll('.drawer-tab-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.dtab === activeDrawerTab);
      });

      if (activeDrawerTab === 'bag') {
        let html = '';
        const inCombatLock = Boolean(currentEnvelope.in_encounter_lock || currentEnvelope.active_encounter);

        // If inside Prototype D, show Party Demand Tags (<=6 chars) right at top!
        if (currentEnvelope.active_encounter && currentEnvelope.active_encounter.type === 'D') {
          const parties = currentEnvelope.active_encounter.parties || [];
          html += '<div class="drawer-section"><h3>盘道在场各方诉求签</h3><div class="party-tags-row">';
          parties.forEach((p) => {
            html += '<span class="party-demand-chip">' + escapeHtml(p.name) + '：<strong>' + escapeHtml(p.demand_tag) + '</strong></span>';
          });
          html += '</div></div>';
        }

        // 2 Pendant Slots
        html += '<div class="drawer-section"><h3>随身佩挂（二格）</h3><div class="slot-grid">';
        for (let i = 0; i < C.DRAWER_SLOTS_2_5_4[0]; i++) {
          const p = actor.drawer.pendants[i];
          if (!p) {
            html += '<div class="slot-card empty-slot">空置腰挂格</div>';
          } else {
            const wear = p.edge_wear || 0;
            const wearText = wear >= 85 ? '崩裂待淬' : wear >= 40 ? '刃口微卷' : '寒锋完好';
            const primaryBtn = i > 0
              ? '<button type="button" class="ink-pill-btn pendant-primary-btn" data-idx="' + i + '"' +
                (inCombatLock ? ' disabled title="局内换刃须耗一拍"' : '') + '>' +
                (inCombatLock ? '设为主佩（局内换刃耗一拍）' : '设为主佩') + '</button>'
              : '';
            const discardBtn = '<button type="button" class="ink-pill-btn drawer-discard-btn" data-bucket="pendants" data-idx="' + i + '"' +
              (inCombatLock ? ' disabled' : '') + '>弃置</button>';
            html += '<div class="slot-card"><div class="slot-title">' + escapeHtml(p.name) + (i === 0 ? '（主佩）' : '（副佩）') + '</div>' +
              '<div>器况：' + wearText + (p.motto ? ' · 「' + escapeHtml(p.motto) + '」' : '') + '</div>' +
              '<div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap;">' + primaryBtn + discardBtn + '</div></div>';
          }
        }
        html += '</div></div>';

        // 5 Pack Slots
        html += '<div class="drawer-section"><h3>随身行囊（五格）</h3><div class="slot-grid">';
        for (let i = 0; i < C.DRAWER_SLOTS_2_5_4[1]; i++) {
          const item = actor.drawer.pack[i];
          if (!item) {
            html += '<div class="slot-card empty-slot">空置行囊格</div>';
          } else {
            html += '<div class="slot-card"><div class="slot-title">' + escapeHtml(item.name) + '</div>' +
              '<div>' + escapeHtml(item.desc || '随身行囊杂物') + '</div>' +
              '<div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap;">' +
              '<button type="button" class="ink-pill-btn pack-use-btn" data-idx="' + i + '">取用或兑钱</button>' +
              '<button type="button" class="ink-pill-btn drawer-discard-btn" data-bucket="pack" data-idx="' + i + '">弃置</button>' +
              '</div></div>';
          }
        }
        html += '</div></div>';

        // 4 Intel Mind-Box Slots
        html += '<div class="drawer-section"><h3>耳目心记匣（四格）</h3><div class="slot-grid">';
        for (let i = 0; i < C.DRAWER_SLOTS_2_5_4[2]; i++) {
          const card = actor.drawer.intel[i];
          if (!card) {
            html += '<div class="slot-card empty-slot">空置心记格</div>';
          } else {
            const ttlWord = LP.getIntelFuzzyTtlLabel(card, clock.tick);
            const soldOnce = (card.sold_count || 0) >= 1;
            html += '<div class="slot-card"><div class="slot-title">' + escapeHtml(card.title) + ' · 【' + escapeHtml(ttlWord) + '】</div>' +
              '<div>' + escapeHtml(card.summary) + '</div>' +
              (soldOnce ? '<div class="high-risk-stamp">[已售一次·再售败露高危]</div>' : '') +
              '<div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap;">' +
              '<button type="button" class="ink-pill-btn intel-sell-btn" data-idx="' + i + '">' +
              (soldOnce ? '四成折价险售二家' : '暗处独家脱手换银') + '</button>' +
              '<button type="button" class="ink-pill-btn drawer-discard-btn" data-bucket="intel" data-idx="' + i + '">弃置</button>' +
              '</div></div>';
          }
        }
        html += '</div></div>';

        els.drawerBody.innerHTML = html;

        els.drawerBody.querySelectorAll('.pendant-primary-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            const idx = Number(btn.dataset.idx);
            const res = ENG.setPrimaryPendantInBag(currentEnvelope, idx);
            if (!res.ok) showToast(res.reason);
            else showToast('已将【' + res.primary.name + '】移作主佩');
            autoPersist();
            renderAll();
            renderDrawerContent();
          });
        });

        els.drawerBody.querySelectorAll('.drawer-discard-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            const bucket = btn.dataset.bucket;
            const idx = Number(btn.dataset.idx);
            const res = ENG.discardDrawerItem(currentEnvelope, bucket, idx);
            if (!res.ok) showToast(res.reason);
            else showToast('已弃置旧物，腾出随身格位');
            autoPersist();
            renderAll();
            renderDrawerContent();
          });
        });

        els.drawerBody.querySelectorAll('.pack-use-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            const idx = Number(btn.dataset.idx);
            const res = ENG.usePackSlotItem(currentEnvelope, idx);
            if (!res.ok) showToast(res.reason);
            autoPersist();
            renderAll();
            renderDrawerContent();
          });
        });

        els.drawerBody.querySelectorAll('.intel-sell-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            const idx = Number(btn.dataset.idx);
            const res = M.sellDrawerIntelCard(currentEnvelope, idx);
            if (!res.ok) showToast(res.reason);
            autoPersist();
            renderAll();
            renderDrawerContent();
          });
        });
        return;
      }

      if (activeDrawerTab === 'mind') {
        const cap = S.getMindSlotCapacity(actor);
        const used = S.getMindSlotsUsed(actor);
        const oddNote = (actor.dingli % 2 === 1) ? '（奇数定力额外赋予半分定境抗诱之功）' : '';

        let html = '<div class="drawer-section"><h3>先天命格与心神容量</h3>' +
          '<div>姓名：<strong>' + escapeHtml(actor.name) + '</strong> ｜ 筋骨：' + C.intToClassical(actor.jingu) +
          ' · 灵觉：' + C.intToClassical(actor.lingjue) + ' · 定力：' + C.intToClassical(actor.dingli) + oddNote + '</div>' +
          '<div>心神负荷：已占' + C.intToClassical(used) + '槽 ／ 共' + C.intToClassical(cap) + '槽' +
          (actor.disciples.length > 0 ? ' ｜ 亲传学徒：' + actor.disciples.map((d) => escapeHtml(d.name)).join('、') : '') + '</div></div>';

        html += '<div class="drawer-section"><h3>已习之【术】与跨界【理】装配</h3><div class="slot-grid">';
        if (actor.skills.length === 0) {
          html += '<div class="slot-card empty-slot">白身未立寸术（于生死试错或拜师求教中领悟）</div>';
        } else {
          actor.skills.forEach((sk) => {
            const tierWord = sk.tier === 0 ? '野路子初术（占一槽）' : ('正统' + C.intToClassical(sk.tier) + '阶（占两槽）');
            const flawHtml = sk.flaw_label ? '<div class="high-risk-stamp">瑕疵：' + escapeHtml(sk.flaw_label) + '</div>' : '';
            let opSelectHtml = '<div style="margin-top:6px;"><select class="ink-select op-mount-sel" data-skid="' + escapeHtml(sk.id) + '"><option value="">未挂载元算子</option>';
            actor.unlocked_operators.forEach((opId) => {
              const opMeta = TB.OPERATORS_CATALOG[opId];
              const sel = sk.mounted_operator === opId ? ' selected' : '';
              opSelectHtml += '<option value="' + escapeHtml(opId) + '"' + sel + '>挂载【' + escapeHtml(opMeta ? opMeta.name : opId) + '】（加一槽）</option>';
            });
            opSelectHtml += '</select></div>';

            const forgetBtn = sk.tier <= 2
              ? '<button type="button" class="ink-pill-btn forget-skill-btn" data-skid="' + escapeHtml(sk.id) + '" style="margin-top:6px;">荒疏忘却（退还槽位）</button>'
              : '';

            html += '<div class="slot-card"><div class="slot-title">《' + escapeHtml(sk.name) + '》 · ' + escapeHtml(DOMAIN_LABELS[sk.domain] || '') + '</div>' +
              '<div>' + tierWord + '</div>' +
              '<div style="font-size:0.8rem;color:var(--ink-muted);">「' + escapeHtml(sk.motto || '') + '」</div>' +
              flawHtml + opSelectHtml + forgetBtn + '</div>';
          });
        }
        html += '</div></div>';

        // Fated NPCs Dual-Axis & Top-5 Shared Imprints
        html += '<div class="drawer-section"><h3>青溪渡宿命人物志</h3><div class="slot-grid">';
        Object.values(ledger.fated_npcs).forEach((npc) => {
          const impText = npc.shared_imprints.length > 0
            ? npc.shared_imprints.map((x) => escapeHtml(x.tag)).join('、')
            : '尚无深交旧印';
          const relWord = npc.debt >= 20 ? '恩义深重' : npc.debt <= -20 ? '结怨生隙' : '萍水相逢';
          html += '<div class="slot-card"><div class="slot-title">' + escapeHtml(npc.title) + ' · ' + escapeHtml(npc.name) + '</div>' +
            '<div>交情：' + relWord + '</div>' +
            '<div style="font-size:0.8rem;color:var(--ink-muted);">宿命烙印：' + impText + '</div></div>';
        });
        html += '</div></div>';

        // Four-Source Reputation Ledger (官府邸报 / 瓦舍说书 / 牙行内参 / 门派恩仇录)
        const repSources = ledger.reputation_sources || {};
        html += '<div class="drawer-section"><h3>四源江湖风闻账本（真身马甲）</h3><div class="slot-grid">';
        ['官府邸报', '瓦舍说书', '牙行内参', '门派恩仇录'].forEach((srcKey) => {
          const items = Array.isArray(repSources[srcKey]) ? repSources[srcKey] : [];
          const bodyText = items.length > 0
            ? items.map((line) => '· ' + escapeHtml(line)).join('<br/>')
            : '尚无记载流传';
          html += '<div class="slot-card"><div class="slot-title">' + escapeHtml(srcKey) + '</div>' +
            '<div style="font-size:0.82rem;color:var(--ink-muted);">' + bodyText + '</div></div>';
        });
        html += '</div></div>';

        els.drawerBody.innerHTML = html;

        els.drawerBody.querySelectorAll('.op-mount-sel').forEach((sel) => {
          sel.addEventListener('change', () => {
            const skId = sel.dataset.skid;
            const opId = sel.value || null;
            const res = S.mountOperatorToSkill(actor, skId, opId);
            if (!res.ok) showToast(res.reason);
            autoPersist();
            renderAll();
            renderDrawerContent();
          });
        });

        els.drawerBody.querySelectorAll('.forget-skill-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            const skId = btn.dataset.skid;
            const res = S.forgetLowTierSkill(actor, skId);
            if (!res.ok) showToast(res.reason);
            else showToast('已荒疏《' + res.skillName + '》，心神重归澄明');
            autoPersist();
            renderAll();
            renderDrawerContent();
          });
        });
        return;
      }

      if (activeDrawerTab === 'save') {
        const lockNote = currentEnvelope.in_encounter_lock && !currentEnvelope.casual_backup_mode
          ? '当前正处博弈对局之中，铁律模式下已锁定中途悔棋读档。'
          : '当前可自由封存或读取卷宗。';
        els.drawerBody.innerHTML =
          '<div class="drawer-section"><h3>防悔种子锁与卷宗备份</h3>' +
          '<p style="margin-bottom:10px;">' + lockNote + '</p>' +
          '<label style="display:flex;align-items:center;gap:8px;margin-bottom:14px;cursor:pointer;">' +
          '<input type="checkbox" id="chk-casual-mode"' + (currentEnvelope.casual_backup_mode ? ' checked' : '') + ' />' +
          '<span>开启「说书演义休闲备份模式」（允许局内随时读档回退）</span></label>' +
          '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px;">' +
          '<button type="button" class="ink-pill-btn" id="btn-manual-save">封存手札存档</button>' +
          '<button type="button" class="ink-pill-btn" id="btn-manual-load">展读手札存档</button>' +
          '<a href="legacy/index.html" class="ink-pill-btn" style="text-decoration:none;">前往旧版归档（legacy）</a>' +
          '</div></div>';

        const chk = document.getElementById('chk-casual-mode');
        chk.addEventListener('change', () => {
          currentEnvelope.casual_backup_mode = chk.checked;
          autoPersist();
          renderDrawerContent();
        });

        document.getElementById('btn-manual-save').addEventListener('click', () => {
          try {
            localStorage.setItem(MANUAL_SAVE_KEY, ENG.exportSaveString(currentEnvelope));
            showToast('已将当前江湖卷宗封存妥当');
          } catch (_) {
            showToast('浏览器本地存储受限，未能写入');
          }
        });

        document.getElementById('btn-manual-load').addEventListener('click', () => {
          let saved = null;
          try {
            saved = localStorage.getItem(MANUAL_SAVE_KEY);
          } catch (_) {}
          if (!saved) {
            showToast('尚未寻见已封存的手札卷宗');
            return;
          }
          const res = ENG.importSaveString(currentEnvelope, saved);
          if (!res.ok) {
            showToast(res.reason);
            return;
          }
          currentEnvelope = res.envelope;
          showToast('已展读旧存卷宗');
          renderAll();
          renderDrawerContent();
        });
      }
    }

    function renderAll() {
      renderStoryAndBanner();
      renderActions();
    }

    // Event bindings
    els.statusStripBar.addEventListener('click', () => {
      activeDrawerTab = 'bag';
      els.drawerBackdrop.classList.remove('hidden');
      renderDrawerContent();
    });

    els.btnOpenMind.addEventListener('click', () => {
      activeDrawerTab = 'mind';
      els.drawerBackdrop.classList.remove('hidden');
      renderDrawerContent();
    });

    els.btnOpenSave.addEventListener('click', () => {
      activeDrawerTab = 'save';
      els.drawerBackdrop.classList.remove('hidden');
      renderDrawerContent();
    });

    els.btnNewLife.addEventListener('click', () => {
      openPreludeModal();
    });

    els.btnFastTrack.addEventListener('click', () => {
      if (!currentEnvelope) return;
      const res = ENG.toggleFastTrackMode(currentEnvelope, !currentEnvelope.actor.fast_track_enabled);
      if (!res.ok) showToast(res.reason);
      else showToast(res.enabled ? '已开启【快意行活】：熟手活计一拍速结，唯须留心暗藏奇症' : '已收起【快意行活】，恢复步步审慎掌眼');
      autoPersist();
      renderAll();
    });

    els.btnCloseDrawer.addEventListener('click', () => {
      els.drawerBackdrop.classList.add('hidden');
    });

    els.drawerBackdrop.addEventListener('click', (ev) => {
      if (ev.target === els.drawerBackdrop) {
        els.drawerBackdrop.classList.add('hidden');
      }
    });

    document.querySelectorAll('.drawer-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeDrawerTab = btn.dataset.dtab;
        renderDrawerContent();
      });
    });

    document.querySelectorAll('.gear-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        currentGearView = tab.dataset.gear;
        renderActions();
      });
    });

    // Prelude creation submit (validate 2~8 Hanzi & zero second-person)
    els.preludeForm.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const rawInput = document.getElementById('prelude-name').value;
      const checkName = S.validateActorName(rawInput);
      if (!checkName.ok) {
        showToast(checkName.reason);
        return;
      }
      const nameVal = checkName.name;
      const t1 = document.getElementById('prelude-trace-one').value;
      const t2 = document.getElementById('prelude-trace-two').value;
      const dil = document.getElementById('prelude-dilemma').value || undefined;
      const casual = document.getElementById('prelude-casual').checked;
      const seedVal = Date.now() ^ Math.floor(Math.random() * 0xffffff);

      currentEnvelope = ENG.createNewGame({
        seed: seedVal,
        actorName: nameVal,
        trace1Id: t1,
        trace2Id: t2,
        dilemmaId: dil,
        casualBackupMode: casual,
      });
      currentGearView = 'dwell';
      els.preludeModal.classList.add('hidden');
      autoPersist();
      renderAll();
    });

    // Inscription Modal buttons
    els.btnInsRandom.addEventListener('click', () => {
      if (!currentEnvelope || !currentEnvelope.pending_inscription) return;
      const pool = currentEnvelope.pending_inscription.random_names || ['秋水破浪式', '寒芦听风诀'];
      const pick = pool[Math.floor(Math.random() * pool.length)];
      els.insNameInput.value = pick;
    });

    els.btnInsConfirm.addEventListener('click', () => {
      if (!currentEnvelope || !currentEnvelope.pending_inscription) return;
      const res = M.validateAndApplyInscription(
        currentEnvelope,
        els.insNameInput.value,
        els.insMottoInput.value
      );
      if (!res.ok) {
        showToast(res.reason);
        return;
      }
      showToast('已落款铭刻：《' + res.name + '》');
      els.inscriptionModal.classList.add('hidden');
      autoPersist();
      renderAll();
    });

    // Keyboard shortcuts 1~9 for quick selection!
    document.addEventListener('keydown', (ev) => {
      const tag = ev.target && ev.target.tagName ? ev.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (!els.preludeModal.classList.contains('hidden')) return;
      if (!els.inscriptionModal.classList.contains('hidden')) return;

      if (ev.key === 'Escape' && !els.drawerBackdrop.classList.contains('hidden')) {
        els.drawerBackdrop.classList.add('hidden');
        return;
      }
      if (!els.drawerBackdrop.classList.contains('hidden')) return;

      let num = 0;
      if (ev.code && ev.code.startsWith('Digit')) num = Number(ev.code.slice(5));
      else if (ev.code && ev.code.startsWith('Numpad')) num = Number(ev.code.slice(6));

      if (num >= 1 && num <= 9) {
        const act = currentActions[num - 1];
        if (act && !act.disabled) {
          ev.preventDefault();
          act.run();
        }
      }
    });

    // Restore autosave if present, otherwise open Prelude creation!
    let restored = null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) restored = S.deserializeSaveEnvelope(raw);
    } catch (_) {}

    if (restored) {
      currentEnvelope = restored;
      renderAll();
      checkPendingInscription();
    } else {
      currentEnvelope = ENG.createNewGame({ seed: 0x51a9c3, dilemmaId: 'rain_ferry_sprain' });
      renderAll();
      openPreludeModal();
    }

    return {
      getEnvelope: () => currentEnvelope,
    };
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', bootBrowserUI);
    } else {
      bootBrowserUI();
    }
  }

  return {
    SEAL_DIGITS,
    DOMAIN_LABELS,
    escapeHtml,
    bootBrowserUI,
  };
});

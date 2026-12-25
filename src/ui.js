(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(
      require('./constants'),
      require('./schemas'),
      require('./text_bank'),
      require('./lens_projector'),
      require('./encounters_data'),
      require('./mechanics'),
      require('./engine'),
      require('./icons')
    );
  } else {
    root.Jianghu = root.Jianghu || {};
    const api = factory(
      root.Jianghu,
      root.Jianghu,
      root.Jianghu,
      root.Jianghu,
      root.Jianghu,
      root.Jianghu,
      root.Jianghu,
      root.Jianghu
    );
    Object.assign(root.Jianghu, api);
    if (typeof document !== 'undefined') {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', api.bootBrowserUI);
      } else {
        api.bootBrowserUI();
      }
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (C, S, TB, LP, ED, M, ENG, IC) {
  'use strict';

  const STORAGE_KEY = 'jianghu_qingxidu_v2_1_autosave';
  const SLOT_KEY_PREFIX = 'jianghu_qingxidu_v2_1_slot_';
  const SOUND_KEY = 'jianghu_qingxidu_v2_1_sound';

  const RANDOM_HERO_NAMES = ['沈孤舟', '陆断蓬', '顾青衣', '秦铁衣', '苏夜阑', '林归雁', '陈破浪', '叶听雨'];
  const CORNERS = '<i class="corner"></i><i class="corner"></i><i class="corner"></i><i class="corner"></i>';

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function getActorTitle(actor) {
    if (!actor || !Array.isArray(actor.skills) || actor.skills.length === 0) {
      return '落难过客';
    }
    const best = [...actor.skills].sort((a, b) => (b.tier || 0) - (a.tier || 0))[0];
    const map = {
      martial: best.tier >= 2 ? '镇渡刀客' : '渡口武夫',
      medicine: best.tier >= 2 ? '青囊良医' : '药庐学徒',
      smith: best.tier >= 2 ? '百炼良匠' : '铁棚学徒',
      ferry: best.tier >= 2 ? '破浪把头' : '渡船水手',
      intel: best.tier >= 2 ? '八面灵通' : '茶馆耳目',
    };
    return map[best.domain] || '江湖散人';
  }

  function getFerryLockDaysLeft(clock) {
    if (!clock || !(clock.ferry_lock_hours_left > 0)) return 0;
    return Math.max(1, Math.ceil(clock.ferry_lock_hours_left / C.SHICHEN_PER_DAY));
  }

  function buildPlainTaskGuidance(env) {
    const actor = env.actor;
    const clock = env.clock;
    const ledger = env.ledger;
    const curHeat = S.getOfficialHeat(ledger, clock.current_region, ledger.active_persona_id);
    const ferryDaysLeft = getFerryLockDaysLeft(clock);

    if (env.game_over) {
      return ['命途终局', '此番青溪渡经历已定，可点右上设置重新开局'];
    }
    if (curHeat >= 30) {
      return ['衙门追查', '本地官府风声过紧（' + curHeat + '），快点【打工休整】选「连夜跨州逃往临江镇」避祸！'];
    }
    if (actor.stamina <= 2) {
      return ['精力见底', '当前精力只剩 ' + actor.stamina + ' 点，先点下方【打工休整】选「破庙歇脚（免费回精力）」或住客栈'];
    }
    if (actor.wen < 35) {
      return ['手头缺钱', '身上只剩 ' + actor.wen + ' 文铜钱，先点【打工休整】去码头扛包赚饭钱，或接稳妥差事'];
    }
    if (actor.sprain_active && actor.wen >= 80) {
      return ['脚伤可治', '铜钱已够 80 文！点下方【铺子买卖】买「跌打散瘀敷药」可立刻治好右脚踝扭伤'];
    }
    if (actor.drawer.pendants.length === 0 && actor.wen >= 90) {
      return ['添置兵刃', '手头无趁手家伙，可点【铺子买卖】花 90 文买把「粗铁柴刀」防身过招'];
    }
    const settleCheck = S.canEnterSettleGear(clock, actor, ledger);
    if (settleCheck.ok) {
      return ['十日潜修', '封渡已解且盘缠充足，可点【闭关苦练】闭关十日大幅精进技艺，或继续在五处地点接活'];
    }
    if (ferryDaysLeft > 0) {
      const sprainHint = actor.sprain_active ? '脚踝扭伤且缺钱，先点【打工休整】扛包赚饭钱，或' : '';
      return [
        '封渡还剩 ' + ferryDaysLeft + ' 天',
        sprainHint + '点下方【事件差事】接活练手艺，也可点右上【切换地点】去药庐、铁棚、茶馆看看',
      ];
    }
    return ['闯荡青溪', '渡口已恢复通航，攒够 1000 文并养好伤即可开启【闭关苦练】，也可去【拜师】求学正统技艺'];
  }

  function bootBrowserUI() {
    if (typeof document === 'undefined') return null;
    const rootEl = document.getElementById('game');
    const modalEl = document.getElementById('popup');
    const toastEl = document.getElementById('toast');
    if (!rootEl || !modalEl || !toastEl) return null;

    const icon = IC.icon;
    let currentEnvelope = null;
    let saveFailed = false;
    let soundOn = true;
    let audioCtx = null;
    let toastTimer = null;

    // UI view states
    let activePanel = ''; // '' | 'prelude' | 'skills' | 'schools' | 'bag' | 'profile' | 'map' | 'history' | 'save' | 'settings' | 'inscription'
    let subMenu = '';     // '' | 'jobs' | 'inspect' | 'rest' | 'shop' | 'settle'
    let bagTab = 'items'; // 'items' | 'shop'
    let skillDomainFilter = '';

    // Prelude draft state
    let draftFace = 0;
    let draftName = '沈孤舟';
    let draftTrace1 = TB.PRELUDE_TRACES[0].choices[0].id;
    let draftTrace2 = TB.PRELUDE_TRACES[1].choices[0].id;
    let draftDilemma = TB.OPENING_DILEMMAS[0].id;
    let draftCasual = false;
    let profileFaceDraft = 0;

    try {
      soundOn = localStorage.getItem(SOUND_KEY) !== 'off';
    } catch (_) {}

    function beep(up) {
      if (!soundOn || typeof window === 'undefined' || !window.AudioContext) return;
      try {
        if (!audioCtx) audioCtx = new window.AudioContext();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        const t = audioCtx.currentTime;
        osc.type = 'triangle';
        osc.frequency.value = up ? 660 : 440;
        osc.frequency.setValueAtTime(up ? 880 : 330, t + 0.045);
        gain.gain.value = 0.06;
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(t + 0.17);
      } catch (_) {}
    }

    function showToast(msg) {
      const target = modalEl.open && modalEl.querySelector('[role="status"]')
        ? modalEl.querySelector('[role="status"]')
        : toastEl;
      if (!target) return;
      target.textContent = msg;
      target.className = 'show';
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        target.className = '';
      }, 2300);
    }

    function autoSave() {
      if (!currentEnvelope) return;
      try {
        localStorage.setItem(STORAGE_KEY, ENG.exportSaveString(currentEnvelope));
        saveFailed = false;
      } catch (_) {
        saveFailed = true;
      }
    }

    function readSlotMeta(slotIdx) {
      try {
        const raw = localStorage.getItem(SLOT_KEY_PREFIX + slotIdx);
        if (!raw) return null;
        return S.deserializeSaveEnvelope(raw);
      } catch (_) {
        return null;
      }
    }

    function btn(action, html, cls, disabled, tip) {
      const c = cls ? ' class="' + cls + '"' : '';
      const d = disabled ? ' disabled' : '';
      const t = tip ? ' title="' + escapeHtml(tip) + '" aria-label="' + escapeHtml(tip) + '"' : '';
      return '<button type="button" data-a="' + escapeHtml(action) + '"' + c + d + t + '>' + html + '</button>';
    }

    function bar(icoName, label, cur, max, extraClass) {
      const safeMax = Math.max(1, max);
      const pct = S.clamp((cur * 100) / safeMax, 0, 100);
      return (
        '<div class="meter ' + icoName + 'bar ' + (extraClass || '') + '">' +
        '<div>' + icon(icoName === 'green' ? 'star' : icoName) + escapeHtml(label) +
        '<span>' + cur + ' <small>/ ' + max + '</small></span></div>' +
        '<div class="track"><i style="width:' + pct.toFixed(1) + '%"></i></div></div>'
      );
    }

    function row(titleHtml, descHtml, actionsHtml) {
      return (
        '<div class="row"><div><b>' + titleHtml + '</b>' +
        (descHtml ? '<small>' + descHtml + '</small>' : '') +
        '</div>' + (actionsHtml || '') + '</div>'
      );
    }

    function pic(faceIdx) {
      const f = S.clamp(Number(faceIdx || 0), 0, 3);
      return '<span class="portrait p' + f + '"></span>';
    }

    function formatStoryLine(text, locShortName) {
      let safe = escapeHtml(text);
      if (locShortName) {
        safe = safe.split(escapeHtml(locShortName)).join('<mark>' + escapeHtml(locShortName) + '</mark>');
      }
      safe = safe.replace(/【([^】]+)】/g, '<mark>【$1】</mark>');
      let cls = '';
      if (/【血债登门】|【宿因爆雷】|【暗账翻船】|【断刃寻仇】|受创|折损|剧痛|炸炉|覆舟|败露/.test(text)) {
        cls = 'bad-line bad';
      } else if (/领悟|得手|痊愈|消去|大喜|赏钱|诊金|工钱/.test(text)) {
        cls = 'good';
      }
      return '<p class="' + cls + '">' + safe + '</p>';
    }

    function renderHeader() {
      const actor = currentEnvelope.actor;
      const unread = actor.unread_insights || 0;
      const tabs = [
        ['home', 'house', '江湖', 0],
        ['skills', 'book', '技艺', unread],
        ['schools', 'sword', '拜师', 0],
        ['bag', 'bag', '行囊', 0],
        ['profile', 'paper', '人物', 0],
      ];
      const navHtml = tabs
        .map(([id, ic, label, badge]) => {
          const active = (activePanel || 'home') === id ? 'active' : '';
          const sup = badge > 0 ? '<sup>' + badge + '</sup>' : '';
          return btn('nav:' + id, icon(ic) + label + sup, 'tab ' + active);
        })
        .join('');

      return (
        '<header><img class="brand" src="assets/logo.png" alt="江湖行">' +
        '<nav>' + navHtml + '</nav>' +
        '<div class="tools">' +
        btn('sound', icon(soundOn ? 'sound' : 'mute'), 'tool', false, soundOn ? '关闭按键音效' : '开启按键音效') +
        btn('nav:save', icon('save'), 'tool', false, '存档与读档') +
        btn('nav:settings', icon('gear'), 'tool', false, '游戏设置与重开') +
        '</div></header>'
      );
    }

    function renderSidebar() {
      const actor = currentEnvelope.actor;
      const clock = currentEnvelope.clock;
      const ledger = currentEnvelope.ledger;
      const maxSlots = S.getMindSlotCapacity(actor);
      const usedSlots = S.getMindSlotsUsed(actor);
      const curHeat = S.getOfficialHeat(ledger, clock.current_region, ledger.active_persona_id);
      const heatInfo = S.getHeatBucket(curHeat);
      const wp = M.getEquippedWeapon(actor);

      let injuryText = '<b class="good">身体康健</b>';
      if (actor.sprain_active) {
        const remHr = Math.max(1, C.SPRAIN_AUTO_HEAL_HR - (actor.sprain_hours_elapsed || 0));
        injuryText = '<b class="bad">右踝扭伤（' + remHr + '时辰愈）</b>';
      } else if (actor.acute_poison) {
        injuryText = '<b class="bad">奇毒缠身（需汤药解毒）</b>';
      } else if (actor.internal_trauma >= 25) {
        injuryText = '<b class="bad">内伤偏重（' + actor.internal_trauma + '）</b>';
      }

      const wpText = wp.isBare
        ? '<b>赤手空拳</b>'
        : '<b>' + escapeHtml(wp.name) + '（损' + (wp.edge_wear || 0) + '%）</b>';

      const badgeRight = ledger.status_titles.length > 0
        ? ledger.status_titles[0].title
        : '初涉青溪';

      return (
        '<aside class="frame">' + CORNERS +
        btn(
          'nav:profile',
          '<span class="portraitrow">' + icon('cloud') + pic(actor.face) + icon('cloud') + '</span>' +
          '<span class="name">' + escapeHtml(actor.name) + icon('edit') + '</span>' +
          '<span class="rank"><b>' + escapeHtml(getActorTitle(actor)) + '</b><em></em>' + escapeHtml(badgeRight) + '</span>',
          'identity',
          false,
          '查看人物、头像姓名与宿命关系'
        ) +
        '<div class="meters">' +
        bar('heart', '气血', actor.hp, actor.max_hp) +
        bar('drop', '精力', actor.stamina, 10) +
        bar('star', '心神槽', usedSlots, maxSlots) +
        '</div>' +
        '<div class="rule"></div>' +
        btn(
          'nav:profile',
          '<span>筋骨<b>' + actor.jingu + '</b></span>' +
          '<span>灵觉<b>' + actor.lingjue + '</b></span>' +
          '<span>定力<b>' + actor.dingli + '</b></span>' +
          '<span>内伤<b>' + actor.internal_trauma + '</b></span>',
          'attributes',
          false,
          '查看属性详情'
        ) +
        '<div class="rule"></div>' +
        '<div class="status-box">' +
        '<div class="status-line"><span>兵刃</span>' + wpText + '</div>' +
        '<div class="status-line"><span>伤病</span>' + injuryText + '</div>' +
        '</div>' +
        '<div class="wealth">' +
        '<div>' + icon('coin') + '铜钱<b>' + actor.wen + ' 文</b></div>' +
        '<div class="' + (curHeat >= 30 ? 'heat-warn' : '') + '">' + icon('shield') + '风声<b>' + escapeHtml(heatInfo.label) + ' (' + curHeat + ')</b></div>' +
        '</div>' +
        btn('nav:bag', '随身行囊（' + actor.drawer.pendants.length + '佩·' + actor.drawer.pack.length + '囊·' + actor.drawer.intel.length + '信）' + icon('arrow'), 'profilebtn') +
        '</aside>'
      );
    }

    function renderEncounterOverlay(enc) {
      const actor = currentEnvelope.actor;
      if (enc.type === 'A') {
        const distLabels = ['贴身（0步）', '近身（1步）', '中距（2步）', '远距（3步）'];
        const dText = distLabels[S.clamp(enc.distance, 0, 3)];
        const wp = M.getEquippedWeapon(actor);
        const alertMsg = enc.intent_warning || '对手正盯着我的步位蓄力试探，稳守或变招皆可应对。';
        const op05Text = enc.op05_hint ? ' · ' + enc.op05_hint : '';
        return (
          '<div class="opponent">' +
          '<div class="opp-head"><b>' + escapeHtml(enc.enemy.name) + '</b>' +
          '<span>' + dText + ' · 身后退路 ' + enc.retreat + ' 步</span></div>' +
          bar('heart', '对手气血', enc.enemy.hp, enc.enemy.max_hp) +
          '<div class="intent-alert"><strong>起手预警：</strong>' + escapeHtml(alertMsg + op05Text) + '</div>' +
          '<div class="opp-chips">' +
          '<span class="opp-chip ' + (enc.qi >= 4 ? 'good-chip' : '') + '">我方气势：' + enc.qi + '</span>' +
          '<span class="opp-chip ' + (enc.enemy.flaw >= 2 ? 'good-chip' : '') + '">对手破绽：' + enc.enemy.flaw + '</span>' +
          '<span class="opp-chip ' + (enc.self_flaw >= 2 ? 'warn' : '') + '">我方破绽：' + enc.self_flaw + '</span>' +
          '<span class="opp-chip">兵刃：' + escapeHtml(wp.name) + '</span>' +
          '</div></div>'
        );
      }

      if (enc.type === 'B') {
        const tpl = ED.getEncounterById(enc.encounter_id);
        const total = tpl ? tpl.candidates.length : 4;
        const rem = enc.remaining_candidate_ids.length;
        const progress = Math.max(1, total - rem + 1);
        const advice = rem === 1
          ? '已排除全部假象锁定唯一真因！直接点下方【去根正治】即可稳拿全额诊金。'
          : '还有 ' + rem + ' 种疑似原因，先点【问诊细查】或【轻剂试药】缩小范围最稳妥。';
        return (
          '<div class="opponent">' +
          '<div class="opp-head"><b>' + escapeHtml(enc.title) + '</b>' +
          '<span>剩余排查次数：' + enc.window_left + ' 次</span></div>' +
          bar('green', '排查锁定进度（剩 ' + rem + ' 种疑似原因）', progress, total, 'greenbar') +
          '<div class="intent-alert calm">' + escapeHtml(advice) + '</div>' +
          '</div>'
        );
      }

      if (enc.type === 'C') {
        const proj = LP.LensProjector(
          { domain: enc.domain, s_max: enc.s_max, current_stress: enc.stress, band_offset: enc.band_offset },
          currentEnvelope
        );
        const fb = proj.fuzzy_band || { riskLevel: 0, riskLabel: '安全', stressSign: '状态平稳', narrowedByOp05: false, marginAdvice: '' };
        const reliefLeft = Math.max(0, C.PROTO_C_RELIEF_MAX_USES - enc.relief_used);
        const tipText = fb.narrowedByOp05 && fb.marginAdvice ? fb.marginAdvice : fb.stressSign;
        const calmCls = fb.riskLevel <= 1 ? 'calm' : '';
        return (
          '<div class="opponent">' +
          '<div class="opp-head"><b>' + escapeHtml(enc.title) + '</b>' +
          '<span>降温泄压还剩：' + reliefLeft + ' 次</span></div>' +
          bar('star', '当前完成度（' + enc.target_q + '% 合格 · ' + enc.master_q + '% 精品）', Math.min(100, enc.quality), 100) +
          '<div class="intent-alert ' + calmCls + '"><strong>当前风险：' + escapeHtml(fb.riskLabel) + '</strong> · ' + escapeHtml(tipText) + '</div>' +
          '</div>'
        );
      }

      if (enc.type === 'D') {
        const chips = (enc.parties || [])
          .map((p) => '<span class="opp-chip">' + escapeHtml(p.name) + '：<b>' + escapeHtml(p.demand_tag) + '</b>（出价 ' + p.offer_wen + ' 文）</span>')
          .join('');
        return (
          '<div class="opponent">' +
          '<div class="opp-head"><b>' + escapeHtml(enc.title) + '</b>' +
          '<span>' + (enc.probed ? '各方底牌已探明' : '可先敬茶摸清底牌') + '</span></div>' +
          '<div class="opp-chips">' + chips + '</div>' +
          '<div class="intent-alert calm">提示：居中说合或独卖一方稳赚干净钱；两头通吃虽有暴利，败露会招来官差或仇家清算。</div>' +
          '</div>'
        );
      }
      return '';
    }

    function renderScene() {
      const clock = currentEnvelope.clock;
      const actor = currentEnvelope.actor;
      const bd = S.getClockBreakdown(clock);
      const loc = TB.LOCATIONS[clock.current_node] || TB.LOCATIONS.dock;
      const enc = currentEnvelope.active_encounter;
      const shichenName = bd.shichenName || '申时';
      const isNight = bd.shichenIndex >= 10 || bd.shichenIndex <= 2;
      const isDusk = bd.shichenIndex === 9 || bd.shichenIndex === 3;
      const timeTint = isNight ? 'scene-night' : isDusk ? 'scene-dusk' : '';
      const areaCls = 'area' + (loc.sceneArea != null ? loc.sceneArea : 0);

      const anyFastUnlocked = C.DOMAINS.some((d) => S.isFastTrackUnlocked(actor, d, 0));
      const fastBtn = anyFastUnlocked
        ? btn(
            'toggleFast',
            icon('qi') + (actor.fast_track_enabled ? '熟手秒结：已开' : '熟手秒结：关闭'),
            'visit ' + (actor.fast_track_enabled ? 'fast-on' : ''),
            false,
            '技艺比差事难度高2阶时可一键秒结日常活计（极少数奇症暗藏风险）'
          )
        : '';

      const ferryDaysLeft = getFerryLockDaysLeft(clock);
      const lockTag = ferryDaysLeft > 0
        ? '<span class="threat risk2">封渡还剩 ' + ferryDaysLeft + ' 天</span>'
        : '<span class="threat risk0">渡船已通航</span>';

      const freeStepsLeft = Math.max(0, C.SUBSTEP_FREE_PER_SHICHEN - clock.dwell_count);

      return (
        '<section class="scene frame ' + areaCls + ' ' + timeTint + ' ' + (enc ? 'fighting' : '') + '">' + CORNERS +
        '<div class="scene-left-tools">' +
        btn('submenu:inspect', icon('eye') + '观察四周人物', 'visit', false, '打量在场人物与环境细节') +
        fastBtn +
        '</div>' +
        '<span class="time">' + icon(isNight ? 'moon' : 'sun') + '第 ' + bd.dayNumber + ' 日 <em></em> ' + shichenName + ' · ' + escapeHtml(clock.weather) + '</span>' +
        '<div class="location">' + icon('pin') + escapeHtml(loc.shortName) + lockTag + '</div>' +
        btn('nav:map', icon('map') + '切换地点（免耗步数 ' + freeStepsLeft + '）', 'mapbtn') +
        (enc ? renderEncounterOverlay(enc) : '') +
        '</section>'
      );
    }

    function renderJournal() {
      const clock = currentEnvelope.clock;
      const loc = TB.LOCATIONS[clock.current_node] || TB.LOCATIONS.dock;
      const enc = currentEnvelope.active_encounter;

      let title = '江湖见闻';
      if (enc) {
        const typeNames = { A: '交手过招', B: '看诊查案', C: '手艺差事', D: '茶馆周旋' };
        title = (typeNames[enc.type] || '事件对局') + ' · ' + escapeHtml(enc.title);
      }

      const rawLines = [];
      const baseSlice = currentEnvelope.story_log.slice(-(enc ? 2 : 4));
      baseSlice.forEach((s) => rawLines.push(s));
      if (enc && Array.isArray(enc.log) && enc.log.length > 0) {
        enc.log.slice(-3).forEach((s) => {
          if (rawLines[rawLines.length - 1] !== s) rawLines.push(s);
        });
      }
      const displayLines = rawLines.slice(-4);

      const insBtn = currentEnvelope.pending_inscription
        ? btn('nav:inscription', icon('feather') + '新领悟招式待赐名！', 'invitation')
        : '';

      const [guideTag, guideDesc] = buildPlainTaskGuidance(currentEnvelope);
      const taskHtml = !enc
        ? btn(
            'nav:map',
            '<span class="tag">当前处境</span><b>' + escapeHtml(guideTag) + '</b><em></em>' +
            '<span class="task-text">' + escapeHtml(guideDesc) + '</span>' + icon('arrow'),
            'task'
          )
        : '';

      return (
        '<section class="journal frame">' + CORNERS +
        '<div class="heading"><h2>' + icon(enc ? 'sword' : 'feather') + title + '</h2>' +
        '<div class="journaltools">' + insBtn + btn('nav:history', icon('clock') + '历史记录', 'history') + '</div></div>' +
        '<div class="lines" aria-live="polite">' +
        displayLines.map((l) => formatStoryLine(l, loc.shortName)).join('') +
        '</div>' +
        taskHtml +
        '</section>'
      );
    }

    function renderActionsSection() {
      const actor = currentEnvelope.actor;
      const clock = currentEnvelope.clock;
      const enc = currentEnvelope.active_encounter;

      if (currentEnvelope.game_over) {
        return (
          '<section class="actions">' +
          btn('nav:prelude', icon('sword') + '重新踏入青溪渡', 'action main') +
          '</section>'
        );
      }

      // 1. Inside an active A/B/C/D encounter -> direct plain-spoken move buttons!
      if (enc) {
        const items = [];
        if (enc.type === 'A') {
          if (enc.crisis_prompt) {
            items.push(btn('encA:yield_survive', '<b>弃财认栽保命</b><small>丢下一半铜钱、受点内伤，保住性命撤退</small>', 'action move main'));
            items.push(btn('encA:fight_to_death', '<b>拼死血战到底</b><small>绝不低头！一旦落败将当场身死收场</small>', 'action move danger-btn'));
            return '<section class="actions combat">' + items.join('') + '</section>';
          }
          if (M.isCliffFinisherReady(actor, enc)) {
            items.push(btn('encA:cliff_finish', '<b>破绽绝杀一击！</b><small>对手空门大开且我方气势已足，直接一招制胜</small>', 'action move main'));
          }
          items.push(btn('encA:rush', '<b>猛扑抢攻</b><small>拉近 1 步重击 · 克【虚晃】，怕【格挡】</small>', 'action move ' + (items.length === 0 ? 'main' : '')));
          items.push(btn('encA:parry', '<b>横刀格挡</b><small>稳守攒气势 +1 · 克【猛攻】，怕【虚晃】</small>', 'action move'));
          items.push(btn('encA:feint', '<b>虚晃变招</b><small>假动作骗防守（气势+1）· 克【格挡】，怕【猛攻】</small>', 'action move'));
          items.push(
            btn(
              'encA:reposition',
              '<b>调整步位</b><small>后撤拉开 1 步距离，消除自身 1 层破绽</small>',
              'action move',
              enc.retreat <= 0 && enc.distance >= 3
            )
          );
          if (S.hasMountedOperator(actor, 'martial', 'OP-04')) {
            const canOp04 = enc.qi >= C.OP04_MIN_QI && enc.retreat >= 1;
            items.push(
              btn(
                'encA:op04_all_in',
                '<b>孤注破釜重劈</b><small>' + (canOp04 ? '耗 1 步退路翻倍猛劈，未击倒则我方破绽+2' : '需气势达到 5 且有退路才可施展') + '</small>',
                'action move danger-btn',
                !canOp04
              )
            );
          }
          if (actor.drawer.pendants.length >= 2) {
            items.push(
              btn(
                'encA:swap_weapon',
                '<b>切换备用兵刃</b><small>换上【' + escapeHtml(actor.drawer.pendants[1].name) + '】，耗 1 回合且破绽+1</small>',
                'action move'
              )
            );
          }
          if (enc.stakes_tier <= 2) {
            items.push(
              btn(
                'encA:yield_survive',
                '<b>' + (enc.stakes_tier === 1 ? '破点小财撤退' : '弃财脱身保命') + '</b><small>' +
                (enc.stakes_tier === 1 ? '花最多 18 文铜钱平息冲突' : '舍弃半数铜钱忍痛撤离险境') + '</small>',
                'action move'
              )
            );
          }
          return '<section class="actions combat">' + items.join('') + '</section>';
        }

        if (enc.type === 'B') {
          const tpl = ED.getEncounterById(enc.encounter_id);
          items.push(
            btn(
              'encB:probe',
              '<b>问诊搭脉细查</b><small>耗 1 次排查机会，凭医术眼力排除假病因</small>',
              'action move main',
              enc.window_left <= 0 || enc.probed
            )
          );
          items.push(
            btn(
              'encB:mild_dose',
              '<b>轻剂试药探底</b><small>耗 1 次排查与 3 时辰观察反应，直接锁定真病因</small>',
              'action move',
              enc.window_left <= 0 || enc.dosed
            )
          );
          tpl.candidates
            .filter((c) => enc.remaining_candidate_ids.includes(c.id))
            .forEach((cand) => {
              items.push(
                btn(
                  'encB:root_cure:' + cand.id,
                  '<b>去根正治：' + escapeHtml(cand.cure_label) + '</b><small>针对「' + escapeHtml(cand.label) + '」开方除根，稳拿诊金与口碑</small>',
                  'action move ' + (enc.remaining_candidate_ids.length === 1 ? 'main' : '')
                )
              );
            });
          items.push(
            btn(
              'encB:dark_door',
              '<b>猛药压症赚快钱</b><small>' + escapeHtml(tpl.dark_door.label) + ' · 眼下多赚黑心钱，数旬后病发会找上门</small>',
              'action move danger-btn'
            )
          );
          return '<section class="actions combat">' + items.join('') + '</section>';
        }

        if (enc.type === 'C') {
          const tpl = ED.getEncounterById(enc.encounter_id);
          const isFerry = enc.domain === 'ferry';
          items.push(
            btn(
              'encC:gentle_push',
              '<b>' + (isFerry ? '稳摇木橹慢渡' : '稳火慢锤推进') + '</b><small>完成度稳步上升，风险增长较小</small>',
              'action move main'
            )
          );
          items.push(
            btn(
              'encC:fierce_push',
              '<b>' + (isFerry ? '抢风猛撑冲滩' : '烈火重锤猛砸') + '</b><small>完成度大幅飙升，但翻车风险也会猛涨</small>',
              'action move danger-btn'
            )
          );
          items.push(
            btn(
              'encC:relief',
              '<b>' + (isFerry ? '折篙卸力稳船' : '浸水降温泄压') + '</b><small>降低当前风险（本局还剩 ' + Math.max(0, C.PROTO_C_RELIEF_MAX_USES - enc.relief_used) + ' 次）</small>',
              'action move',
              enc.relief_used >= C.PROTO_C_RELIEF_MAX_USES
            )
          );
          if (S.hasMountedOperator(actor, enc.domain, 'OP-01') && !enc.op01_used) {
            items.push(btn('encC:op01_flow', '<b>顺势借力巧推</b><small>靠巧劲推高完成度，几乎不增加风险（限1次）</small>', 'action move'));
          }
          if (S.hasMountedOperator(actor, enc.domain, 'OP-04') && !enc.op04_used) {
            items.push(btn('encC:op04_surge', '<b>孤注破釜冲精品</b><small>强行冲刺精品完成度，超限则炸炉或翻船</small>', 'action move danger-btn'));
          }
          items.push(
            btn(
              'encC:stop_collect',
              '<b>见好就收交差</b><small>当前完成度 ' + enc.quality + '%（满 ' + enc.target_q + '% 即算合格拿赏钱）</small>',
              'action move ' + (enc.quality >= enc.target_q ? 'main' : '')
            )
          );
          if (tpl.allows_heirloom_flaw && enc.quality >= enc.target_q) {
            items.push(
              btn(
                'encC:heirloom_flaw',
                '<b>掩盖暗裂多要钱</b><small>表面光鲜多捞一笔银钱，日后断刀买主必来寻仇</small>',
                'action move danger-btn'
              )
            );
          }
          return '<section class="actions combat">' + items.join('') + '</section>';
        }

        if (enc.type === 'D') {
          items.push(
            btn(
              'encD:probe_motive',
              '<b>敬茶套话摸底牌</b><small>摸清三方底细，并把机密消息记入随身消息匣</small>',
              'action move main',
              enc.probed
            )
          );
          items.push(btn('encD:clean_broker', '<b>居中撮合赚净钱</b><small>公道说合拿佣金，不结仇、不涨官府风声</small>', 'action move'));
          items.push(btn('encD:favor_npc', '<b>帮衬熟人攒人情</b><small>少拿点铜钱，大幅提升青溪渡熟人的好感与信任</small>', 'action move'));
          const canBluff = S.hasMountedOperator(actor, 'intel', 'OP-02') || S.getEffectiveEye(actor, 'intel') >= 8;
          items.push(
            btn(
              'encD:op02_bluff',
              '<b>藏锋装穷两头吃</b><small>' + (canBluff ? '暴赚 2000 文大钱！但 18 旬后东窗事发会有大麻烦' : '需茶馆眼力满 8 或装上【藏锋示弱】诀窍') + '</small>',
              'action move danger-btn',
              !canBluff
            )
          );
          items.push(btn('encD:double_sell', '<b>一信两卖捞偏财</b><small>强行卖给两家换快钱，极易败露引来衙门追查</small>', 'action move danger-btn'));
          return '<section class="actions combat">' + items.join('') + '</section>';
        }
      }

      // 2. Out of encounter: Submenu open!
      if (subMenu === 'jobs') {
        const nodeEncs = ED.getEncountersByNode(clock.current_node);
        const cards = nodeEncs.map((e, idx) => {
          const done = currentEnvelope.completed_encounters.includes(e.id);
          const canFast = e.type !== 'A' && actor.fast_track_enabled && S.isFastTrackUnlocked(actor, e.domain, e.difficulty);
          const domName = C.DOMAIN_NAMES[e.domain] || '江湖差事';
          const tag = canFast ? '【熟手秒结】' : '【' + domName + '】';
          return btn(
            'startEnc:' + e.id,
            '<b>' + tag + escapeHtml(e.title) + (done ? '（可重做）' : '') + '</b>' +
            '<small>预期赏钱约 ' + (e.reward_wen || 120) + ' 文 · ' + (canFast ? '技艺高超一键结算' : '进入实况过招或手艺博弈') + '</small>',
            'action choice ' + (idx === 0 ? 'main' : '')
          );
        });
        if (clock.current_node === 'reed_market') {
          cards.push(
            btn(
              'nightStealth',
              '<b>芦苇荡夜探听风</b><small>耗 1 点精力探听走私船暗哨消息，记入消息匣卖钱</small>',
              'action choice'
            )
          );
        }
        cards.push(btn('submenu:', '<b>返回主菜单</b><small>按 Esc 键也可返回上一层</small>', 'action choice'));
        return '<section class="actions submenu-grid">' + cards.join('') + '</section>';
      }

      if (subMenu === 'inspect') {
        const targets = Object.values(TB.INSPECT_TARGETS).filter((t) => t.nodes.includes(clock.current_node));
        const cards = targets.map((t, idx) =>
          btn(
            'inspect:' + t.id,
            '<b>打量 · ' + escapeHtml(t.name) + '</b><small>耗 1 点精力仔细观察，用已学行当眼力看穿底细</small>',
            'action choice ' + (idx === 0 ? 'main' : '')
          )
        );
        cards.push(btn('submenu:', '<b>返回主菜单</b><small>按 Esc 键也可返回上一层</small>', 'action choice'));
        return '<section class="actions submenu-grid">' + cards.join('') + '</section>';
      }

      if (subMenu === 'rest') {
        const curHeat = S.getOfficialHeat(currentEnvelope.ledger, clock.current_region, currentEnvelope.ledger.active_persona_id);
        const cards = [
          btn('carrySacks', '<b>码头扛包赚饭钱</b><small>耗时 2 时辰 · 免费管饱并赚约 22~30 文铜钱（耗力气）</small>', 'action choice main'),
          btn('slumSleep', '<b>破庙蜷宿歇脚</b><small>耗时 3 时辰 · 分文不花，精力恢复至 8 点（偶感风寒）</small>', 'action choice'),
          btn('buy:inn_bunk', '<b>客栈通铺睡一觉</b><small>花费 40 文 · 睡 3 时辰，精力回满至 10 点并回气血</small>', 'action choice', actor.wen < 40),
          btn('buy:bruise_plaster', '<b>敷跌打膏药治脚伤</b><small>花费 80 文 · 立刻治好右脚踝扭伤，恢复 12 点气血</small>', 'action choice', !actor.sprain_active || actor.wen < 80),
          btn('buy:cleanse_decoction', '<b>喝祛瘀清肺汤疗内伤</b><small>花费 110 文 · 消除 20 点内伤并化解奇毒</small>', 'action choice', (actor.internal_trauma <= 0 && !actor.acute_poison) || actor.wen < 110),
        ];
        if (curHeat >= 30) {
          cards.push(btn('fleeRegion', '<b>连夜跨州逃往临江镇</b><small>耗时 4 天逃离本县追捕，换个地界重新安身</small>', 'action choice danger-btn'));
        }
        cards.push(btn('submenu:', '<b>返回主菜单</b><small>按 Esc 键也可返回上一层</small>', 'action choice'));
        return '<section class="actions submenu-grid">' + cards.join('') + '</section>';
      }

      if (subMenu === 'shop') {
        const quickKeys = ['coarse_cake', 'hot_noodles', 'bruise_plaster', 'coarse_chopper', 'coarse_grind', 'standard_saber', 'broker_license'];
        const cards = quickKeys.map((k, idx) => {
          const item = C.PRICE_TABLE[k];
          return btn(
            'buy:' + k,
            '<b>' + escapeHtml(item.name) + ' · ' + item.wen + ' 文</b><small>' + escapeHtml(item.desc) + '</small>',
            'action choice ' + (idx === 0 ? 'main' : ''),
            actor.wen < item.wen
          );
        });
        cards.push(btn('nav:bagShop', '<b>打开完整行囊与铺子</b><small>管理随身兵刃、吃干粮、卖消息</small>', 'action choice'));
        cards.push(btn('submenu:', '<b>返回主菜单</b><small>按 Esc 键也可返回上一层</small>', 'action choice'));
        return '<section class="actions submenu-grid">' + cards.join('') + '</section>';
      }

      if (subMenu === 'settle') {
        const settleCheck = S.canEnterSettleGear(clock, actor, currentEnvelope.ledger);
        const upkeepCost = clock.upkeep_tier === 2 ? 5000 : 1000;
        const cards = C.DOMAINS.map((dom, idx) =>
          btn(
            'settle:' + dom,
            '<b>十日苦练 · ' + escapeHtml(C.DOMAIN_NAMES[dom]) + '</b>' +
            '<small>' + (settleCheck.ok ? '花费 ' + upkeepCost + ' 文生活费，闭关十天大幅提升熟练度' : escapeHtml(settleCheck.reason)) + '</small>',
            'action choice ' + (idx === 0 && settleCheck.ok ? 'main' : ''),
            !settleCheck.ok
          )
        );
        cards.push(
          btn(
            'toggleUpkeep',
            '<b>切换生活档次（当前：' + (clock.upkeep_tier === 2 ? '安身堂口 5000文/十日' : '普通糊口 1000文/十日') + '）</b>' +
            '<small>安身档可收学徒加快修行，但不会自动修理磨损兵刃</small>',
            'action choice'
          )
        );
        if (clock.upkeep_tier === 2 && actor.disciples.length < C.SETTLE_UPKEEP.anshen.maxDisciples) {
          cards.push(btn('recruitDisciple', '<b>招收亲传小学徒</b><small>帮忙打杂拉风箱，提升每次闭关十日的进境</small>', 'action choice'));
        }
        cards.push(btn('submenu:', '<b>返回主菜单</b><small>按 Esc 键也可返回上一层</small>', 'action choice'));
        return '<section class="actions submenu-grid">' + cards.join('') + '</section>';
      }

      // 3. Default 4 Gilded Big-Icon Main Buttons!
      const nodeEncCount = ED.getEncountersByNode(clock.current_node).length;
      const settleCheck = S.canEnterSettleGear(clock, actor, currentEnvelope.ledger);
      return (
        '<section class="actions">' +
        btn(
          'submenu:jobs',
          icon('sword') + '<span class="action-label"><span>事件差事</span><small>' + nodeEncCount + ' 桩活计可接</small></span>',
          'action main'
        ) +
        btn(
          'submenu:rest',
          icon('lotus') + '<span class="action-label"><span>打工休整</span><small>扛包·歇脚治伤</small></span>',
          'action'
        ) +
        btn(
          'submenu:shop',
          icon('shop') + '<span class="action-label"><span>铺子买卖</span><small>买刀·修刃买药</small></span>',
          'action'
        ) +
        btn(
          'submenu:settle',
          icon('book') + '<span class="action-label"><span>闭关苦练</span><small>' +
          (settleCheck.ok ? '十日潜修精进' : '查看闭关条件') + '</small></span>',
          'action'
        ) +
        '</section>'
      );
    }

    function renderModalContent() {
      const actor = currentEnvelope.actor;
      const clock = currentEnvelope.clock;
      const ledger = currentEnvelope.ledger;
      const inCombatLock = Boolean(currentEnvelope.in_encounter_lock || currentEnvelope.active_encounter);

      if (activePanel === 'prelude') {
        const t1Choice = TB.PRELUDE_TRACES[0].choices.find((c) => c.id === draftTrace1) || TB.PRELUDE_TRACES[0].choices[0];
        const t2Choice = TB.PRELUDE_TRACES[1].choices.find((c) => c.id === draftTrace2) || TB.PRELUDE_TRACES[1].choices[0];
        const jg = S.clamp(5 + (t1Choice.delta.jingu || 0) + (t2Choice.delta.jingu || 0), 1, 10);
        const lj = S.clamp(5 + (t1Choice.delta.lingjue || 0) + (t2Choice.delta.lingjue || 0), 1, 10);
        const dl = S.clamp(5 + (t1Choice.delta.dingli || 0) + (t2Choice.delta.dingli || 0), 1, 10);
        const hpMax = 70 + jg * 6;
        const mindMax = 4 + Math.floor(dl / 2);

        const portraitsHtml = [0, 1, 2, 3]
          .map((i) =>
            btn(
              'draftFace:' + i,
              pic(i) + '<small>侠客形象 ' + (i + 1) + '</small>',
              draftFace === i ? 'chosen' : ''
            )
          )
          .join('');

        const t1Html = TB.PRELUDE_TRACES[0].choices
          .map((c) =>
            btn(
              'draftT1:' + c.id,
              '<b>' + escapeHtml(c.label) + '</b><small>' + escapeHtml(c.desc) + '</small>',
              'pill-opt ' + (draftTrace1 === c.id ? 'chosen' : '')
            )
          )
          .join('');

        const t2Html = TB.PRELUDE_TRACES[1].choices
          .map((c) =>
            btn(
              'draftT2:' + c.id,
              '<b>' + escapeHtml(c.label) + '</b><small>' + escapeHtml(c.desc) + '</small>',
              'pill-opt ' + (draftTrace2 === c.id ? 'chosen' : '')
            )
          )
          .join('');

        const dilHtml = TB.OPENING_DILEMMAS
          .map((d) =>
            btn(
              'draftDil:' + d.id,
              '<b>' + escapeHtml(d.title) + '</b><small>' + escapeHtml(d.openingProse.slice(0, 44)) + '…</small>',
              'pill-opt ' + (draftDilemma === d.id ? 'chosen' : '')
            )
          )
          .join('');

        return [
          '创建角色 · 踏入青溪渡',
          '<p>选好头像、名字与早年经历即可开玩（初始属性预览：<b>筋骨 ' + jg + ' · 灵觉 ' + lj + ' · 定力 ' + dl + '</b> ｜ 气血上限 ' + hpMax + ' · 心神槽 ' + mindMax + ' 格）。</p>' +
          '<div class="portraits">' + portraitsHtml + '</div>' +
          '<div class="editname">' +
          '<input id="prelude-name-input" aria-label="江湖姓名" maxlength="8" value="' + escapeHtml(draftName) + '" placeholder="输入2至8个汉字姓名">' +
          btn('randDraftName', '随机姓名') +
          '</div>' +
          '<h3>1. 早年家乡营生</h3><div class="choice-pills">' + t1Html + '</div>' +
          '<h3>2. 南下途中变故</h3><div class="choice-pills">' + t2Html + '</div>' +
          '<h3>3. 开局处境（渡口封航 3 天）</h3><div class="choice-pills">' + dilHtml + '</div>' +
          row(
            '休闲存档模式',
            '开启后允许在对局中途随时读档回退（默认关闭，对局落子无悔）',
            btn('toggleDraftCasual', draftCasual ? '已开启' : '已关闭', draftCasual ? 'lit' : '')
          ) +
          btn('confirmStart', icon('sword') + '踏入江湖', 'wide lit'),
        ];
      }

      if (activePanel === 'map') {
        const freeStepsLeft = Math.max(0, C.SUBSTEP_FREE_PER_SHICHEN - clock.dwell_count);
        const cards = Object.values(TB.LOCATIONS)
          .map((loc) => {
            const here = loc.id === clock.current_node;
            const encCount = ED.getEncountersByNode(loc.id).length;
            const areaCls = 'area' + (loc.sceneArea != null ? loc.sceneArea : 0);
            return btn(
              here ? 'close' : 'move:' + loc.id,
              '<span class="region-info">' +
              '<span class="region-title"><b>' + escapeHtml(loc.shortName) + '</b>' +
              (here ? '<mark>当前所在</mark>' : '') +
              '<span class="threat risk0">' + encCount + ' 桩差事</span></span>' +
              '<span>' + escapeHtml(loc.whatToDo) + '</span>' +
              '<small>' + escapeHtml(loc.atmosphere) + '</small>' +
              '</span><span class="travel">' + (here ? '留在此处' : '动身前往') + icon('arrow') + '</span>',
              'region ' + areaCls + (here ? ' current' : ''),
              inCombatLock
            );
          })
          .join('');

        return [
          '青溪渡 · 五处地点',
          '<p class="mapintro">本时辰还剩 <b>' + freeStepsLeft + ' / ' + C.SUBSTEP_FREE_PER_SHICHEN + '</b> 次免费走动（走满 7 次推进 1 个时辰）。点击目的地即可动身：</p>' +
          (inCombatLock ? '<p class="bad">正在事件对局中，请先处理完眼前的事再换地方。</p>' : '') +
          cards,
        ];
      }

      if (activePanel === 'skills') {
        actor.unread_insights = 0;
        const maxSlots = S.getMindSlotCapacity(actor);
        const usedSlots = S.getMindSlotsUsed(actor);
        const oddNote = actor.dingli % 2 === 1 ? ' · 奇数定力抗干扰 +5%' : '';

        const filterButtons = [['', '全部'], ...C.DOMAINS.map((d) => [d, C.DOMAIN_NAMES[d]])]
          .map(([k, label]) => btn('skFilter:' + k, label, skillDomainFilter === k ? 'lit' : ''))
          .join('');

        const filteredSkills = actor.skills.filter((sk) => !skillDomainFilter || sk.domain === skillDomainFilter);
        const skillsHtml = filteredSkills.length === 0
          ? '<p>暂未习得此类技艺。多接几次差事可在实战中自己琢磨出【野路子招式】，也可点顶部【拜师】向青溪渡名家求学正统手艺。</p>'
          : filteredSkills
              .map((sk) => {
                const slotCost = S.getSkillSlotCost(sk);
                const tierLabel = sk.tier === 0 ? '野路子初学' : '正统 ' + sk.tier + ' 阶';
                const flawNote = sk.flaw_label ? ' · <span class="bad">毛病：' + escapeHtml(sk.flaw_label) + '（' + escapeHtml(sk.flaw_desc || '') + '）</span>' : '';
                const mountedOp = sk.mounted_operator ? TB.OPERATORS_CATALOG[sk.mounted_operator] : null;
                const opLine = mountedOp
                  ? '<br><mark>已嫁接诀窍：【' + escapeHtml(mountedOp.name) + '】</mark>（' + escapeHtml(mountedOp.desc) + '）'
                  : '';

                const opButtons = actor.unlocked_operators
                  .map((opId) => {
                    const meta = TB.OPERATORS_CATALOG[opId];
                    const isMounted = sk.mounted_operator === opId;
                    return btn(
                      'mountOp:' + sk.id + ':' + (isMounted ? '' : opId),
                      isMounted ? '卸下' + meta.name : '装上' + meta.name + '(+1槽)',
                      isMounted ? 'lit' : '',
                      inCombatLock
                    );
                  })
                  .join('');

                const forgetBtn = sk.tier <= 2
                  ? btn('forgetSk:' + sk.id, '遗忘腾槽', '', inCombatLock, '忘掉这门低阶手艺，退还占用的心神槽')
                  : '';

                return row(
                  '《' + escapeHtml(sk.name) + '》 · ' + escapeHtml(C.DOMAIN_NAMES[sk.domain] || '') + '（' + tierLabel + ' · 占 ' + slotCost + ' 槽）',
                  '立意：「' + escapeHtml(sk.motto || '熟能生巧') + '」 · 有效眼力：' + S.getEffectiveEye(actor, sk.domain) + flawNote + opLine,
                  '<div class="pair">' + opButtons + forgetBtn + '</div>'
                );
              })
              .join('');

        const unlockedOpsHtml = actor.unlocked_operators.length === 0
          ? '<p>尚未领悟跨行当诀窍。把任意一门正统手艺练到 2 阶，即可领悟【顺势借力 / 藏锋示弱 / 孤注破釜 / 听微知著】，嫁接到其他行当招式上！</p>'
          : actor.unlocked_operators
              .map((opId) => {
                const op = TB.OPERATORS_CATALOG[opId];
                return row('诀窍 · 【' + escapeHtml(op.name) + '】', escapeHtml(op.desc), '<mark>可装配</mark>');
              })
              .join('');

        return [
          '已学技艺与跨行当诀窍',
          '<p>心神槽容量：<b>已用 ' + usedSlots + ' / ' + maxSlots + ' 槽</b>（定力越高槽位越多' + oddNote + '）。野路子占 1 槽，正统技艺占 2~3 槽，加装诀窍多占 1 槽。</p>' +
          '<div class="filters">' + filterButtons + '</div>' +
          skillsHtml +
          '<h3>已领悟的跨行当通用诀窍</h3>' +
          unlockedOpsHtml,
        ];
      }

      if (activePanel === 'schools') {
        const cards = Object.values(TB.ORTHODOX_SKILLS)
          .map((sk) => {
            const npc = TB.FATED_NPCS_DATA[sk.teacher_npc];
            const loc = npc ? TB.LOCATIONS[npc.node] : TB.LOCATIONS.dock;
            const areaCls = 'area' + (loc && loc.sceneArea != null ? loc.sceneArea : 0);
            const learned = actor.skills.some((s) => s.id === sk.id);
            const atTeacherNode = npc && clock.current_node === npc.node;
            const cost = sk.tuitionWen || 400;

            let actionBtn = '';
            if (learned) {
              actionBtn = btn('nav:skills', '已学会 · 去技艺页查看', 'wide');
            } else if (!atTeacherNode) {
              actionBtn = btn('moveAndSchools:' + npc.node, '先动身前往【' + escapeHtml(loc.shortName) + '】找' + escapeHtml(npc.name), 'wide', inCombatLock);
            } else {
              actionBtn = btn(
                'learnSk:' + sk.id,
                '奉上 ' + cost + ' 文束脩拜师学《' + escapeHtml(sk.name) + '》',
                'wide lit',
                inCombatLock || actor.wen < cost
              );
            }

            return (
              '<section class="school-card ' + areaCls + '">' +
              '<div class="teacher"><b>《' + escapeHtml(sk.name) + '》 · ' + escapeHtml(C.DOMAIN_NAMES[sk.domain]) + '</b>' +
              '<span>传授人：' + escapeHtml(npc ? npc.title + '·' + npc.name : '') + '（' + escapeHtml(loc.shortName) + '）</span></div>' +
              '<small>' + escapeHtml(sk.desc) + '<br>学费：<b>' + cost + ' 文铜钱</b> · 占用 2 格心神槽</small>' +
              actionBtn +
              '</section>'
            );
          })
          .join('');

        return [
          '青溪渡拜师求艺',
          '<p>青溪渡四位熟人各自掌握真传手艺，不限门派可自由交学费请教（需预留 2 格空闲心神槽）：</p><div class="school-grid">' + cards + '</div>',
        ];
      }

      if (activePanel === 'bag') {
        const tabRow =
          '<div class="filters">' +
          btn('bagTab:items', '随身行囊（2佩·5囊·4信）', bagTab === 'items' ? 'lit' : '') +
          btn('bagTab:shop', '本地铺子买卖与修刀', bagTab === 'shop' ? 'lit' : '') +
          '</div>';

        if (bagTab === 'shop') {
          const shopRows = Object.entries(C.PRICE_TABLE)
            .map(([k, item]) =>
              row(
                escapeHtml(item.name) + ' · ' + item.wen + ' 文',
                escapeHtml(item.desc),
                btn('buy:' + k, '购买', actor.wen >= item.wen ? 'lit' : '', inCombatLock || actor.wen < item.wen)
              )
            )
            .join('');
          return [
            '随身行囊与本地铺子',
            tabRow + '<h3>' + icon('coin') + '当前铜钱：' + actor.wen + ' 文</h3>' + shopRows,
          ];
        }

        // Bag Items View (2 Pendants + 5 Pack + 4 Intel)
        let pendantsHtml = '';
        for (let i = 0; i < C.DRAWER_SLOTS_2_5_4[0]; i++) {
          const p = actor.drawer.pendants[i];
          if (!p) {
            pendantsHtml += row('腰间佩挂槽 ' + (i + 1) + '（空）', '可挂趁手兵刃，满槽买新刀不会吞旧刀');
          } else {
            const swapBtn = i > 0
              ? btn('setPrimary:' + i, inCombatLock ? '局内换刀耗1回合' : '设为主手', 'lit', inCombatLock)
              : '<mark>当前主手</mark>';
            const discBtn = btn('discard:pendants:' + i, '丢弃', '', inCombatLock);
            pendantsHtml += row(
              escapeHtml(p.name) + (i === 0 ? '（主手兵刃）' : '（备用兵刃）'),
              '承受劲力上限：' + (p.maxLoad || 20) + ' · 当前磨损：' + (p.edge_wear || 0) + '%' + (p.motto ? ' · 「' + escapeHtml(p.motto) + '」' : ''),
              '<div class="pair">' + swapBtn + discBtn + '</div>'
            );
          }
        }

        let packHtml = '';
        for (let i = 0; i < C.DRAWER_SLOTS_2_5_4[1]; i++) {
          const it = actor.drawer.pack[i];
          if (!it) {
            packHtml += row('行囊格子 ' + (i + 1) + '（空）', '可放干粮、草药或杂物');
          } else {
            packHtml += row(
              escapeHtml(it.name),
              escapeHtml(it.desc || '随身物品'),
              '<div class="pair">' +
              btn('usePack:' + i, '使用或换钱', 'lit', inCombatLock) +
              btn('discard:pack:' + i, '丢弃', '', inCombatLock) +
              '</div>'
            );
          }
        }

        let intelHtml = '';
        for (let i = 0; i < C.DRAWER_SLOTS_2_5_4[2]; i++) {
          const card = actor.drawer.intel[i];
          if (!card) {
            intelHtml += row('随身消息匣 ' + (i + 1) + '（空）', '茶馆探底或芦苇荡夜探所得风声会记在这里');
          } else {
            const ttlLabel = LP.getIntelFuzzyTtlLabel(card, clock.tick);
            const soldOnce = (card.sold_count || 0) >= 1;
            const riskWarn = soldOnce ? ' · <span class="bad">[已卖过1次·再卖只值4成且75%败露]</span>' : '';
            intelHtml += row(
              escapeHtml(card.title) + ' · 【' + escapeHtml(ttlLabel) + '】',
              escapeHtml(card.summary) + riskWarn,
              '<div class="pair">' +
              btn('sellIntel:' + i, soldOnce ? '冒险二卖' : '卖消息换钱', soldOnce ? '' : 'lit', inCombatLock) +
              btn('discard:intel:' + i, '销毁', '', inCombatLock) +
              '</div>'
            );
          }
        }

        return [
          '随身行囊（2佩 · 5囊 · 4消息）',
          tabRow +
          '<h3>腰间兵刃（2 格 · 平时换主手不耗时）</h3>' + pendantsHtml +
          '<h3>背囊物品（5 格）</h3>' + packHtml +
          '<h3>探听到的消息（4 格）</h3>' + intelHtml,
        ];
      }

      if (activePanel === 'profile') {
        const curHeat = S.getOfficialHeat(ledger, clock.current_region, ledger.active_persona_id);
        const heatInfo = S.getHeatBucket(curHeat);
        const titlesText = ledger.status_titles.length > 0
          ? ledger.status_titles.map((t) => escapeHtml(t.title)).join('、')
          : '暂无官面凭据（可在铺子花 380 文办官发牙帖免小盘问）';

        const portraitsHtml = [0, 1, 2, 3]
          .map((i) => btn('profFace:' + i, pic(i), profileFaceDraft === i ? 'chosen' : ''))
          .join('');

        const npcsHtml = Object.values(ledger.fated_npcs)
          .map((npc) => {
            const rel = npc.debt >= 20 ? '患难之交' : npc.debt <= -20 ? '结下梁子' : '点头熟识';
            const imps = npc.shared_imprints.length > 0
              ? npc.shared_imprints.map((x) => escapeHtml(x.tag)).join('、')
              : '暂无深刻往来';
            return row(
              escapeHtml(npc.title) + ' · ' + escapeHtml(npc.name) + '（好感 ' + (npc.debt || 0) + ' · 同道 ' + (npc.ethos || 0) + '）',
              '关系：' + rel + ' ｜ 共同经历：' + imps
            );
          })
          .join('');

        const repSources = ledger.reputation_sources || {};
        const repHtml = ['官府邸报', '瓦舍说书', '牙行内参', '门派恩仇录']
          .map((srcKey) => {
            const arr = Array.isArray(repSources[srcKey]) ? repSources[srcKey] : [];
            return row(
              escapeHtml(srcKey),
              arr.length > 0 ? arr.map((x) => escapeHtml(x)).join('；') : '暂无相关传闻'
            );
          })
          .join('');

        return [
          '人物详情 · 名声与宿命交情',
          '<div class="portraits">' + portraitsHtml + '</div>' +
          '<div class="editname">' +
          '<input id="profile-name-input" aria-label="修改姓名" maxlength="8" value="' + escapeHtml(actor.name) + '">' +
          btn('saveProfile', '保存头像与姓名', 'lit') +
          '</div>' +
          row('当前身份与官面凭据', '身份：真身闯荡 ｜ 凭据：' + titlesText) +
          row('本地官府风声：' + curHeat + ' / 100（' + escapeHtml(heatInfo.label) + '）', '风声满 30 会被县衙追查锁定十日闭关，需连夜跨州躲避风头') +
          (actor.disciples.length > 0
            ? row('门下学徒', actor.disciples.map((d) => escapeHtml(d.name)).join('、'))
            : '') +
          '<h3>青溪渡四位熟人交情</h3>' + npcsHtml +
          '<h3>四方江湖传闻记录</h3>' + repHtml,
        ];
      }

      if (activePanel === 'inscription') {
        const p = currentEnvelope.pending_inscription || {
          kind: 'wild_skill',
          default_name: '野路拼命刀',
          default_motto: '宁崩半寸刃，不退脚下一步',
        };
        const title = p.kind === 'forged_weapon' ? '新刀出炉 · 刻字留名' : '实战领悟新招 · 给招式起名';
        return [
          title,
          '<p>在实战摸爬滚打中领悟了新路数！起个顺口响亮的名字吧（2~8个汉字，口诀不超过20字，只作展示铭牌不影响威力）：</p>' +
          '<div class="editname"><input id="ins-name-input" maxlength="8" value="' + escapeHtml(p.default_name || '') + '" placeholder="招式或宝刀名称（2~8汉字）">' +
          btn('randInsName', '随机好名') + '</div>' +
          '<div class="editname"><input id="ins-motto-input" maxlength="20" value="' + escapeHtml(p.default_motto || '') + '" placeholder="一句顺口心得（20字以内）"></div>' +
          btn('confirmIns', icon('feather') + '确认刻名', 'wide lit'),
        ];
      }

      if (activePanel === 'history') {
        const loc = TB.LOCATIONS[clock.current_node] || TB.LOCATIONS.dock;
        const allLines = currentEnvelope.story_log.slice(-40).map((l) => formatStoryLine(l, loc.shortName)).join('');
        return ['江湖经历回顾', '<div class="lines">' + allLines + '</div>'];
      }

      if (activePanel === 'save') {
        const lockWarn = inCombatLock && !currentEnvelope.casual_backup_mode
          ? '<p class="bad">当前正在对局中途，默认模式下禁止中途读档悔棋（可在设置中开启休闲存档模式）。</p>'
          : '<p>每次行动都会自动保存。也可以存放在下方 3 个手动存档位中：</p>';

        const slotsHtml = [1, 2, 3]
          .map((idx) => {
            const envMeta = readSlotMeta(idx);
            const desc = envMeta
              ? escapeHtml(envMeta.actor.name) + ' · 第 ' + S.getClockBreakdown(envMeta.clock).dayNumber + ' 日 · 铜钱 ' + envMeta.actor.wen + ' 文'
              : '空存档位';
            return row(
              '手动存档 ' + idx,
              desc,
              '<div class="pair">' +
              btn('saveSlot:' + idx, '保存', 'lit') +
              btn('loadSlot:' + idx, '读取', '', !envMeta || (inCombatLock && !currentEnvelope.casual_backup_mode)) +
              '</div>'
            );
          })
          .join('');

        return ['存档与读档管理', lockWarn + slotsHtml];
      }

      if (activePanel === 'settings') {
        const anyFastUnlocked = C.DOMAINS.some((d) => S.isFastTrackUnlocked(actor, d, 0));
        return [
          '游戏设置与玩法指南',
          row('按键与行动音效', '本地合成清脆武侠音效', btn('sound', soundOn ? '已开启' : '已关闭', soundOn ? 'lit' : '')) +
          row(
            '休闲存档模式',
            '允许在交手或做活中途读取存档回退',
            btn('toggleCasual', currentEnvelope.casual_backup_mode ? '已开启' : '已关闭', currentEnvelope.casual_backup_mode ? 'lit' : '')
          ) +
          row(
            '熟手秒结日常差事',
            anyFastUnlocked ? '已解锁：手艺高出差事难度 2 阶时一键结算' : '把任意一门手艺练到 2 阶以上即可解锁',
            btn('toggleFast', actor.fast_track_enabled ? '已开启' : '已关闭', actor.fast_track_enabled ? 'lit' : '', !anyFastUnlocked)
          ) +
          '<h3>三句话玩转《青溪渡》</h3>' +
          '<p>1. <b>先活下来</b>：开局脚踝扭伤且封渡 3 天，没钱没体力时点【打工休整】去码头扛包赚钱、破庙免费睡觉，攒够 80 文买膏药治好脚伤、90 文买把柴刀防身。</p>' +
          '<p>2. <b>五大行当都能成材</b>：武艺交手看准对手预警出招克制；看病先排查剩 1 种原因再开方；打铁撑船看准风险条见好就收；茶馆周旋可赚干净佣金或冒险倒卖消息。</p>' +
          '<p>3. <b>拜师与嫁接诀窍</b>：实战摸爬会领悟【野路子招式】，攒够钱可点【拜师】学正统手艺；把正统手艺练到 2 阶还能领悟通用诀窍，装到别的招式上威力倍增！</p>' +
          '<p><a href="legacy/index.html" style="color:var(--gold)">点击此处可打开初版《江湖行·四方印》归档版</a></p>' +
          btn('nav:prelude', '重新创建角色开新局', 'wide danger-btn'),
        ];
      }

      return ['', ''];
    }

    function drawModal() {
      if (!activePanel) {
        if (modalEl.open) modalEl.close();
        modalEl.innerHTML = '';
        return;
      }
      modalEl.classList.toggle('atlas', activePanel === 'map');
      modalEl.classList.toggle('wide-modal', activePanel === 'prelude' || activePanel === 'schools' || activePanel === 'bag');
      const prevScroll = modalEl.querySelector('.content') ? modalEl.querySelector('.content').scrollTop : 0;
      const [title, bodyHtml] = renderModalContent();
      const closeBtn = activePanel === 'inscription'
        ? ''
        : btn('close', icon('close'), 'tool', false, '关闭窗口');

      modalEl.innerHTML =
        '<div class="heading"><h2>' + escapeHtml(title) + '</h2>' + closeBtn + '</div>' +
        '<div class="content">' + bodyHtml + '</div>' +
        '<div role="status"></div>';

      if (!modalEl.open && typeof modalEl.showModal === 'function') {
        modalEl.showModal();
      }
      const box = modalEl.querySelector('.content');
      if (box) {
        box.scrollTop = activePanel === 'history' ? box.scrollHeight : prevScroll;
      }
    }

    function render() {
      if (!currentEnvelope) return;
      if (currentEnvelope.pending_inscription && activePanel !== 'prelude') {
        activePanel = 'inscription';
      }
      const actionBtnCount = rootEl.querySelectorAll ? 9 : 4;
      rootEl.innerHTML =
        renderHeader() +
        '<main>' +
        renderSidebar() +
        '<article>' +
        renderScene() +
        renderJournal() +
        renderActionsSection() +
        '</article>' +
        '</main>' +
        '<footer>' +
        '<span>' + (saveFailed ? '浏览器限制了本地存档' : '进度已自动保存') + '</span>' +
        '<span>数字键 1–' + actionBtnCount + ' 快捷选择行动 · Esc 返回</span>' +
        '</footer>';

      const actualCount = rootEl.querySelectorAll('.actions button').length || 4;
      const footHint = rootEl.querySelector('footer span:last-child');
      if (footHint) {
        footHint.textContent = '数字键 1–' + Math.min(9, actualCount) + ' 快捷选择行动 · Esc 返回';
      }

      drawModal();
    }

    function runStep(fn, rewardSound) {
      const res = fn();
      if (res && !res.ok) {
        beep(false);
        if (res.reason) showToast(res.reason);
      } else {
        beep(Boolean(rewardSound));
      }
      autoSave();
      render();
      return res;
    }

    function handleAction(raw) {
      const parts = raw.split(':');
      const cmd = parts[0];
      const arg1 = parts[1] || '';
      const arg2 = parts[2] || '';

      if (cmd === 'close') {
        beep(false);
        activePanel = '';
        drawModal();
        render();
        return;
      }

      if (cmd === 'nav') {
        beep(false);
        if (arg1 === 'home') {
          activePanel = '';
          subMenu = '';
        } else if (arg1 === 'bagShop') {
          activePanel = 'bag';
          bagTab = 'shop';
        } else {
          if (arg1 === 'profile') profileFaceDraft = currentEnvelope.actor.face || 0;
          if (arg1 === 'prelude') {
            draftFace = currentEnvelope.actor.face || 0;
            draftName = currentEnvelope.actor.name || '沈孤舟';
          }
          activePanel = arg1;
        }
        render();
        return;
      }

      if (cmd === 'submenu') {
        beep(false);
        subMenu = arg1;
        render();
        return;
      }

      if (cmd === 'sound') {
        soundOn = !soundOn;
        try {
          localStorage.setItem(SOUND_KEY, soundOn ? 'on' : 'off');
        } catch (_) {}
        if (soundOn) beep(true);
        render();
        return;
      }

      // Prelude modal draft actions
      if (cmd === 'draftFace') {
        const nameInput = document.getElementById('prelude-name-input');
        if (nameInput) draftName = nameInput.value;
        draftFace = S.clamp(Number(arg1), 0, 3);
        beep(false);
        drawModal();
        return;
      }
      if (cmd === 'randDraftName') {
        draftName = RANDOM_HERO_NAMES[Math.floor(Math.random() * RANDOM_HERO_NAMES.length)];
        beep(true);
        drawModal();
        return;
      }
      if (cmd === 'draftT1') {
        const nameInput = document.getElementById('prelude-name-input');
        if (nameInput) draftName = nameInput.value;
        draftTrace1 = arg1;
        beep(false);
        drawModal();
        return;
      }
      if (cmd === 'draftT2') {
        const nameInput = document.getElementById('prelude-name-input');
        if (nameInput) draftName = nameInput.value;
        draftTrace2 = arg1;
        beep(false);
        drawModal();
        return;
      }
      if (cmd === 'draftDil') {
        const nameInput = document.getElementById('prelude-name-input');
        if (nameInput) draftName = nameInput.value;
        draftDilemma = arg1;
        beep(false);
        drawModal();
        return;
      }
      if (cmd === 'toggleDraftCasual') {
        const nameInput = document.getElementById('prelude-name-input');
        if (nameInput) draftName = nameInput.value;
        draftCasual = !draftCasual;
        beep(false);
        drawModal();
        return;
      }
      if (cmd === 'confirmStart') {
        const nameInput = document.getElementById('prelude-name-input');
        const rawName = nameInput ? nameInput.value : draftName;
        const chk = S.validateActorName(rawName);
        if (!chk.ok) {
          beep(false);
          showToast(chk.reason);
          return;
        }
        const seedVal = Date.now() ^ Math.floor(Math.random() * 0xffffff);
        currentEnvelope = ENG.createNewGame({
          seed: seedVal,
          actorName: chk.name,
          face: draftFace,
          trace1Id: draftTrace1,
          trace2Id: draftTrace2,
          dilemmaId: draftDilemma,
          casualBackupMode: draftCasual,
        });
        activePanel = '';
        subMenu = '';
        beep(true);
        autoSave();
        render();
        showToast('踏入青溪渡！先看看见闻提示，找条活路安身吧');
        return;
      }

      // Profile edit actions
      if (cmd === 'profFace') {
        profileFaceDraft = S.clamp(Number(arg1), 0, 3);
        beep(false);
        drawModal();
        return;
      }
      if (cmd === 'saveProfile') {
        const inp = document.getElementById('profile-name-input');
        const chk = S.validateActorName(inp ? inp.value : currentEnvelope.actor.name);
        if (!chk.ok) {
          beep(false);
          showToast(chk.reason);
          return;
        }
        currentEnvelope.actor.name = chk.name;
        currentEnvelope.actor.face = profileFaceDraft;
        beep(true);
        autoSave();
        render();
        showToast('头像与姓名已更新');
        return;
      }

      // Inscription actions
      if (cmd === 'randInsName') {
        const p = currentEnvelope.pending_inscription;
        const pool = (p && p.random_names) || ['断浪一刀', '听风辨草手', '烈火开山锤'];
        const nameInp = document.getElementById('ins-name-input');
        if (nameInp) nameInp.value = pool[Math.floor(Math.random() * pool.length)];
        beep(false);
        return;
      }
      if (cmd === 'confirmIns') {
        const nameInp = document.getElementById('ins-name-input');
        const mottoInp = document.getElementById('ins-motto-input');
        const res = M.validateAndApplyInscription(
          currentEnvelope,
          nameInp ? nameInp.value : '',
          mottoInp ? mottoInp.value : ''
        );
        if (!res.ok) {
          beep(false);
          showToast(res.reason);
          return;
        }
        activePanel = '';
        beep(true);
        autoSave();
        render();
        showToast('已刻下名号：《' + res.name + '》');
        return;
      }

      // Bag & Skill modal actions
      if (cmd === 'bagTab') {
        bagTab = arg1;
        beep(false);
        drawModal();
        return;
      }
      if (cmd === 'skFilter') {
        skillDomainFilter = arg1;
        beep(false);
        drawModal();
        return;
      }
      if (cmd === 'setPrimary') {
        runStep(() => ENG.setPrimaryPendantInBag(currentEnvelope, Number(arg1)), true);
        return;
      }
      if (cmd === 'discard') {
        runStep(() => ENG.discardDrawerItem(currentEnvelope, arg1, Number(arg2)), false);
        return;
      }
      if (cmd === 'usePack') {
        runStep(() => ENG.usePackSlotItem(currentEnvelope, Number(arg1)), true);
        return;
      }
      if (cmd === 'sellIntel') {
        runStep(() => M.sellDrawerIntelCard(currentEnvelope, Number(arg1)), true);
        return;
      }
      if (cmd === 'mountOp') {
        runStep(() => S.mountOperatorToSkill(currentEnvelope.actor, arg1, arg2 || null), true);
        return;
      }
      if (cmd === 'forgetSk') {
        const res = runStep(() => S.forgetLowTierSkill(currentEnvelope.actor, arg1), false);
        if (res && res.ok) showToast('已忘掉《' + res.skillName + '》，腾出心神槽位');
        return;
      }
      if (cmd === 'learnSk') {
        const res = runStep(() => ENG.learnOrthodoxSkill(currentEnvelope, arg1), true);
        if (res && res.ok) showToast('拜师学艺成功！可在【技艺】页查看');
        return;
      }
      if (cmd === 'moveAndSchools') {
        const res = ENG.moveOrStrollNode(currentEnvelope, arg1);
        if (!res.ok) showToast(res.reason);
        beep(false);
        autoSave();
        render();
        return;
      }

      // Map movement & world actions
      if (cmd === 'move') {
        activePanel = '';
        subMenu = '';
        runStep(() => ENG.moveOrStrollNode(currentEnvelope, arg1), false);
        return;
      }
      if (cmd === 'inspect') {
        subMenu = '';
        runStep(() => ENG.inspectWorldTarget(currentEnvelope, arg1), false);
        return;
      }
      if (cmd === 'nightStealth') {
        subMenu = '';
        runStep(() => ENG.nightStealthReed(currentEnvelope), true);
        return;
      }
      if (cmd === 'carrySacks') {
        subMenu = '';
        runStep(() => ENG.dockCarrySacks(currentEnvelope), true);
        return;
      }
      if (cmd === 'slumSleep') {
        subMenu = '';
        runStep(() => ENG.slumCurlUpSleep(currentEnvelope), false);
        return;
      }
      if (cmd === 'fleeRegion') {
        subMenu = '';
        runStep(() => ENG.fleeCrossRegion(currentEnvelope, 'linjiang'), true);
        return;
      }
      if (cmd === 'buy') {
        const res = runStep(() => ENG.buyFromPriceTable(currentEnvelope, arg1), true);
        if (res && res.ok) showToast('已置办妥当！');
        return;
      }
      if (cmd === 'settle') {
        runStep(() => ENG.stepSettleDecade(currentEnvelope, arg1), true);
        return;
      }
      if (cmd === 'toggleUpkeep') {
        const nextTier = currentEnvelope.clock.upkeep_tier === 1 ? 2 : 1;
        runStep(() => ENG.setUpkeepTier(currentEnvelope, nextTier), false);
        return;
      }
      if (cmd === 'recruitDisciple') {
        runStep(() => ENG.recruitDisciple(currentEnvelope), true);
        return;
      }
      if (cmd === 'toggleFast') {
        const res = runStep(() => ENG.toggleFastTrackMode(currentEnvelope, !currentEnvelope.actor.fast_track_enabled), false);
        if (res && res.ok) {
          showToast(res.enabled ? '已开启熟手秒结模式' : '已关闭熟手秒结模式');
        }
        return;
      }
      if (cmd === 'toggleCasual') {
        currentEnvelope.casual_backup_mode = !currentEnvelope.casual_backup_mode;
        beep(false);
        autoSave();
        render();
        return;
      }

      // Save / Load slots
      if (cmd === 'saveSlot') {
        try {
          localStorage.setItem(SLOT_KEY_PREFIX + arg1, ENG.exportSaveString(currentEnvelope));
          beep(true);
          drawModal();
          showToast('已存入手动存档 ' + arg1);
        } catch (_) {
          showToast('浏览器限制了本地存储');
        }
        return;
      }
      if (cmd === 'loadSlot') {
        try {
          const raw = localStorage.getItem(SLOT_KEY_PREFIX + arg1);
          if (!raw) return;
          const res = ENG.importSaveString(currentEnvelope, raw);
          if (!res.ok) {
            beep(false);
            showToast(res.reason);
            return;
          }
          currentEnvelope = res.envelope;
          activePanel = '';
          subMenu = '';
          beep(true);
          autoSave();
          render();
          showToast('已读取手动存档 ' + arg1);
        } catch (_) {
          showToast('读取存档失败');
        }
        return;
      }

      // Start or Fast-Track Encounter
      if (cmd === 'startEnc') {
        const tpl = ED.getEncounterById(arg1);
        if (!tpl) return;
        subMenu = '';
        const canFast = tpl.type !== 'A' && currentEnvelope.actor.fast_track_enabled && S.isFastTrackUnlocked(currentEnvelope.actor, tpl.domain, tpl.difficulty);
        if (canFast) {
          runStep(() => M.resolveFastTrackEncounter(currentEnvelope, arg1), true);
        } else {
          runStep(() => M.startEncounter(currentEnvelope, arg1), false);
        }
        return;
      }

      // Encounter A/B/C/D moves
      if (cmd === 'encA') {
        runStep(() => M.stepProtoA(currentEnvelope, arg1), arg1 === 'cliff_finish');
        return;
      }
      if (cmd === 'encB') {
        runStep(() => M.stepProtoB(currentEnvelope, arg1, arg2 || undefined), arg1 === 'root_cure');
        return;
      }
      if (cmd === 'encC') {
        if (arg1 === 'heirloom_flaw') {
          runStep(() => M.stepProtoC(currentEnvelope, 'stop_collect', { buryHeirloomFlaw: true }), true);
        } else {
          runStep(() => M.stepProtoC(currentEnvelope, arg1), arg1 === 'stop_collect');
        }
        return;
      }
      if (cmd === 'encD') {
        runStep(() => M.stepProtoD(currentEnvelope, arg1), arg1 !== 'probe_motive');
      }
    }

    // Boot initial game state from localStorage or open Prelude on top of preview state
    let loadedSave = null;
    try {
      const savedRaw = localStorage.getItem(STORAGE_KEY);
      if (savedRaw) loadedSave = S.deserializeSaveEnvelope(savedRaw);
    } catch (_) {}

    if (loadedSave) {
      currentEnvelope = loadedSave;
      activePanel = '';
    } else {
      currentEnvelope = ENG.createNewGame({
        seed: Date.now() ^ 0x5f3759df,
        actorName: draftName,
        face: draftFace,
        trace1Id: draftTrace1,
        trace2Id: draftTrace2,
        dilemmaId: draftDilemma,
      });
      activePanel = 'prelude';
    }

    document.addEventListener('click', (ev) => {
      const button = ev.target.closest('button[data-a]');
      if (button && !button.disabled) {
        handleAction(button.dataset.a);
        return;
      }
      if (ev.target === modalEl && activePanel && activePanel !== 'inscription' && modalEl.getBoundingClientRect) {
        const r = modalEl.getBoundingClientRect();
        if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) {
          handleAction('close');
        }
      }
    });

    modalEl.addEventListener('cancel', (ev) => {
      ev.preventDefault();
      if (activePanel !== 'inscription') {
        handleAction('close');
      }
    });

    document.addEventListener('keydown', (ev) => {
      if (ev.repeat || ev.altKey || ev.ctrlKey || ev.metaKey) return;
      const tag = ev.target && ev.target.tagName ? ev.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select') {
        if (ev.key === 'Enter' && activePanel === 'prelude') {
          ev.preventDefault();
          handleAction('confirmStart');
        }
        return;
      }
      if (ev.key === 'Escape') {
        if (activePanel && activePanel !== 'inscription') {
          handleAction('close');
        } else if (subMenu && !currentEnvelope.active_encounter) {
          handleAction('submenu:');
        }
        return;
      }
      if (activePanel) return;
      if (/^[1-9]$/.test(ev.key)) {
        const idx = Number(ev.key) - 1;
        const buttons = rootEl.querySelectorAll('.actions button:not(:disabled)');
        if (buttons[idx]) buttons[idx].click();
      }
    });

    render();
    return { render, handleAction };
  }

  return {
    escapeHtml,
    bootBrowserUI,
  };
});

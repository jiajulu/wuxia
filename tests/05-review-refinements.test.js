'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const C = require('../src/constants');
const S = require('../src/schemas');
const LP = require('../src/lens_projector');
const M = require('../src/mechanics');
const ENG = require('../src/engine');
const UI = require('../src/ui');

test('Review Fix 1: CommonJS & UI export symmetry for resolveFastTrackEncounter', () => {
  assert.equal(typeof M.resolveFastTrackEncounter, 'function');
  assert.equal(typeof ENG.resolveFastTrackEncounter, 'function');
  assert.strictEqual(ENG.resolveFastTrackEncounter, M.resolveFastTrackEncounter);

  const env = ENG.createNewGame({ seed: 0x3311aa, dilemmaId: 'damp_herb_basket', face: 2 });
  assert.equal(env.actor.face, 2);
  env.actor.skills.push({
    id: 'sk_qingnang_mai',
    name: '青囊脉案',
    motto: '寸关尺里辨生死',
    domain: 'medicine',
    tier: 3,
    xp: 100,
    equipped: true,
    mounted_operator: null,
  });
  env.actor.fast_track_enabled = true;

  const res = ENG.resolveFastTrackEncounter(env, 'B01');
  assert.equal(res.ok, true);
  assert.equal(res.fastTracked, true);
  assert.equal(res._internal_silent_miss, false);
  assert.equal(LP.checkNarrativeStyle(res.prose).valid, true);
});

test('Review Fix 2: UI escapeHtml & Prelude Actor Name validation guardrails', () => {
  assert.equal(typeof UI.escapeHtml, 'function');
  const dirty = '<img src=x onerror="alert(\'xss\')">&';
  const clean = UI.escapeHtml(dirty);
  assert.equal(clean, '&lt;img src=x onerror=&quot;alert(&apos;xss&apos;)&quot;&gt;&amp;');
  assert.ok(!/[<>"]/.test(clean));

  // Prelude name validation: 2~8 pure Chinese characters, zero "你"
  assert.equal(S.validateActorName('沈孤舟').ok, true);
  assert.equal(S.validateActorName('沈').ok, false, 'Single char rejected');
  assert.equal(S.validateActorName('一二三四五六七八九').ok, false, '9 chars rejected');
  assert.equal(S.validateActorName('沈A孤').ok, false, 'ASCII letters rejected');
  assert.equal(S.validateActorName('<script>').ok, false, 'HTML tags rejected');
  const secondPersonCheck = S.validateActorName('任你行');
  assert.equal(secondPersonCheck.ok, false, 'Second-person character rejected');
  assert.ok(!/你/.test(secondPersonCheck.reason), 'Error reason itself must not contain second-person char');
});

test('Review Fix 3: Full pendant non-overwrite on purchase + zero-time primary swap & discard', () => {
  const env = ENG.createNewGame({ seed: 0x778899, dilemmaId: 'rain_ferry_sprain' });
  env.actor.wen = 3000;

  // Buy expensive standard saber into slot 0, and coarse chopper into slot 1
  const r1 = ENG.buyFromPriceTable(env, 'standard_saber');
  assert.equal(r1.ok, true);
  const r2 = ENG.buyFromPriceTable(env, 'coarse_chopper');
  assert.equal(r2.ok, true);
  assert.equal(env.actor.drawer.pendants.length, 2);
  assert.equal(env.actor.drawer.pendants[0].name, '凡铁制式腰刀');

  // Attempting to buy another weapon WITHOUT replaceSlotIdx must fail safely & keep 800-wen saber intact!
  const r3 = ENG.buyFromPriceTable(env, 'coarse_chopper');
  assert.equal(r3.ok, false);
  assert.equal(env.actor.drawer.pendants[0].name, '凡铁制式腰刀', 'Must never silently overwrite primary slot 0');

  // Zero-time setPrimaryPendantInBag outside combat swaps slot 1 to slot 0 without advancing clock
  const tickBefore = env.clock.tick;
  const dwellBefore = env.clock.dwell_count;
  const swapRes = ENG.setPrimaryPendantInBag(env, 1);
  assert.equal(swapRes.ok, true);
  assert.equal(env.actor.drawer.pendants[0].name, '粗铁柴刀');
  assert.equal(env.actor.drawer.pendants[1].name, '凡铁制式腰刀');
  assert.equal(env.clock.tick, tickBefore, 'Zero-time swap must not advance tick');
  assert.equal(env.clock.dwell_count, dwellBefore, 'Zero-time swap must not advance dwell_count');

  // During active encounter lock, bag zero-time weapon swap and weapon discard are blocked!
  const startA = M.startEncounter(env, 'A01');
  assert.equal(startA.ok, true);
  assert.equal(env.in_encounter_lock, true);
  const blockedSwap = ENG.setPrimaryPendantInBag(env, 1);
  assert.equal(blockedSwap.ok, false);
  const blockedDiscard = ENG.discardDrawerItem(env, 'pendants', 1);
  assert.equal(blockedDiscard.ok, false);

  // Cleanly end encounter lock for discard verification
  env.in_encounter_lock = false;
  env.active_encounter = null;
  const discRes = ENG.discardDrawerItem(env, 'pendants', 0);
  assert.equal(discRes.ok, true);
  assert.equal(env.actor.drawer.pendants.length, 1);
  assert.equal(env.actor.drawer.pendants[0].name, '凡铁制式腰刀');

  // Now buying coarse_chopper succeeds again!
  const r4 = ENG.buyFromPriceTable(env, 'coarse_chopper');
  assert.equal(r4.ok, true);
  assert.equal(env.actor.drawer.pendants.length, 2);
});

test('Review Fix 4: Plain-spoken Prototype C OP-05 marginAdvice, Prototype A intent_warning, & 4-source reputation_sources', () => {
  const env = ENG.createNewGame({ seed: 0x55aa11, dilemmaId: 'friend_debt_note' });
  env.actor.unlocked_operators.push('OP-05');
  env.actor.skills.push({
    id: 'smith_temper_eye',
    name: '观火辨色锤法',
    motto: '炉青火白',
    domain: 'smith',
    tier: 2,
    xp: 100,
    equipped: true,
    mounted_operator: 'OP-05',
  });

  // Tier 1: Plentiful margin (estLow - current_stress >= 36)
  const pSafe = LP.LensProjector({ domain: 'smith', s_max: 82, current_stress: 20, band_offset: 0 }, env);
  assert.equal(pSafe.fuzzy_band.narrowedByOp05, true);
  assert.equal(pSafe.fuzzy_band.riskLabel, '安全');
  assert.ok(pSafe.fuzzy_band.marginAdvice.includes('猛锤一次没问题'));

  // Tier 2: Caution margin (20 <= estLow - current_stress < 36)
  const pMid = LP.LensProjector({ domain: 'smith', s_max: 82, current_stress: 50, band_offset: 0 }, env);
  assert.ok(pMid.fuzzy_band.marginAdvice.includes('温锤稳进，猛锤怕炸炉'));

  // Tier 3: Critical margin (estLow - current_stress < 20)
  const pCrit = LP.LensProjector({ domain: 'smith', s_max: 82, current_stress: 64, band_offset: 0 }, env);
  assert.ok(pCrit.fuzzy_band.marginAdvice.includes('快炸炉了，赶紧浸水降温或见好就收'));

  // Style check: zero "你" and zero banned obscure words across all 3 marginAdvice strings
  for (const adv of [pSafe.fuzzy_band.marginAdvice, pMid.fuzzy_band.marginAdvice, pCrit.fuzzy_band.marginAdvice]) {
    assert.equal(LP.checkNarrativeStyle(adv).valid, true);
  }

  // Prototype A plain counter intent_warning check
  const startA = M.startEncounter(env, 'A01');
  assert.equal(startA.ok, true);
  assert.ok(typeof env.active_encounter.intent_warning === 'string' && env.active_encounter.intent_warning.length > 5);
  assert.equal(LP.checkNarrativeStyle(env.active_encounter.intent_warning).valid, true);
  env.in_encounter_lock = false;
  env.active_encounter = null;

  // Verify 4-source reputation_sources schema & population
  const rep = env.ledger.reputation_sources;
  assert.ok(rep && typeof rep === 'object');
  assert.deepEqual(Object.keys(rep), ['官府邸报', '瓦舍说书', '牙行内参', '门派恩仇录']);

  env.actor.wen = 2000;
  ENG.buyFromPriceTable(env, 'broker_license');
  assert.ok(rep['官府邸报'].length >= 1);
  assert.ok(rep['牙行内参'].length >= 1);

  ENG.learnOrthodoxSkill(env, 'sk_qingnang_mai');
  assert.ok(rep['门派恩仇录'].length >= 1);

  S.recordReputationEntry(env.ledger, '瓦舍说书', '青溪秋夜有人独立寒江渡船头');
  assert.ok(rep['瓦舍说书'].length >= 1);

  // Verify serialization preserves reputation_sources & passes plain style check
  const roundtrip = S.deserializeSaveEnvelope(S.serializeSaveEnvelope(env));
  assert.deepEqual(roundtrip.ledger.reputation_sources, rep);
  for (const k of Object.keys(rep)) {
    for (const entry of rep[k]) {
      assert.equal(LP.checkNarrativeStyle(entry).valid, true);
    }
  }
});

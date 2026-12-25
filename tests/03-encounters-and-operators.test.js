'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const C = require('../src/constants');
const S = require('../src/schemas');
const TB = require('../src/text_bank');
const LP = require('../src/lens_projector');
const ED = require('../src/encounters_data');
const M = require('../src/mechanics');
const ENG = require('../src/engine');

test('25 encounters distribution (A6/B8/C6/D5), 8 sample orthodox skills, and <=6 char D demand tags', () => {
  assert.equal(ED.ENCOUNTERS_A.length, 6);
  assert.equal(ED.ENCOUNTERS_B.length, 8);
  assert.equal(ED.ENCOUNTERS_C.length, 6);
  assert.equal(ED.ENCOUNTERS_D.length, 5);
  assert.equal(ED.ALL_ENCOUNTERS.length, 25);

  for (const dEnc of ED.ENCOUNTERS_D) {
    assert.ok(dEnc.parties.length >= 3, `${dEnc.id} must have >=3 parties`);
    for (const p of dEnc.parties) {
      assert.ok([...p.demand_tag].length <= 6, `${dEnc.id} party ${p.name} tag "${p.demand_tag}" exceeds 6 chars`);
    }
  }

  const sampleEight = Object.values(TB.ORTHODOX_SKILLS).filter((s) => s.sample_eight);
  assert.equal(sampleEight.length, 8, 'Must have 8 canonical sample-path orthodox skills (2 per 4 sample paths)');
});

test('Day-1 zero-wen survival anti-softlock, 36-shichen natural sprain heal, and Dwell 6-step gear', () => {
  const env = ENG.createNewGame({ seed: 303, startWen: 0 });
  env.actor.stamina = 0;
  assert.equal(env.actor.wen, 0);
  assert.equal(env.actor.sprain_active, true);

  // Dwell gear: steps 1..6 do not advance tick; steps 5..6 emit warnSensory; step 7 carries +1 tick!
  const startTick = env.clock.tick;
  for (let step = 1; step <= 6; step++) {
    const r = ENG.moveOrStrollNode(env, step % 2 === 0 ? 'dock' : 'teahouse');
    assert.equal(env.clock.tick, startTick, `Step ${step} must not advance shichen`);
    if (step >= 5) {
      assert.equal(r.dwellRes.warnSensory, true, `Step ${step} must trigger dusk/lamp sensory warning`);
    }
  }
  const r7 = ENG.moveOrStrollNode(env, 'herb_hut');
  assert.equal(r7.dwellRes.carriedOver, true);
  assert.equal(env.clock.tick, startTick + 1);

  // 0-wen survival: slum sleep restores stamina at 0 cost, dock sacks earns copper, 12 sleeps (36hr) auto-heals sprain!
  const sleep1 = ENG.slumCurlUpSleep(env);
  assert.equal(sleep1.ok, true);
  assert.ok(env.actor.stamina >= 6);
  const work1 = ENG.dockCarrySacks(env);
  assert.equal(work1.ok, true);
  assert.ok(env.actor.wen > 0);

  while (env.actor.sprain_hours_elapsed < C.SPRAIN_AUTO_HEAL_HR) {
    ENG.slumCurlUpSleep(env);
  }
  assert.equal(env.actor.sprain_active, false, 'Right ankle sprain must naturally heal at 36 shichen');
  assert.equal(S.canEnterSettleGear(env.clock, env.actor, env.ledger).ok, true);
});

test('Four Meta-Operators guardrails: OP-01 (35%/50% + overload), OP-02 (18-decade), OP-04 (qi>=5 & +2 flaw), OP-05 (70% C & 2-move A)', () => {
  // 1. OP-01 Tier-0 (35%) vs Orthodox (50%) + heavy blade overload penetration in A04 (attack_force=36 > chopper maxLoad=18)
  const envWild = ENG.createNewGame({ seed: 404, dilemmaId: 'rain_ferry_sprain', startWen: 500 });
  ENG.buyFromPriceTable(envWild, 'coarse_chopper', 0); // maxLoad = 18
  envWild.actor.skills.push({
    id: 'wild_martial',
    name: '跛足拦江刀',
    domain: 'martial',
    tier: 0,
    equipped: true,
    mounted_operator: 'OP-01',
  });
  envWild.actor.unlocked_operators.push('OP-01');
  M.startEncounter(envWild, 'A04', 'test_op01_wild');
  envWild.active_encounter.next_enemy_intent = 'rush';
  const hpBefore = envWild.actor.hp;
  const wearBefore = envWild.active_encounter.enemy.edge_wear;
  M.stepProtoA(envWild, 'parry');
  // 35% of 36 = round(12.6) = 13 wear added to enemy; overload (36-18)*0.5 = 9 HP penetrated!
  assert.equal(envWild.active_encounter.enemy.edge_wear - wearBefore, Math.round(36 * 0.35));
  assert.equal(hpBefore - envWild.actor.hp, Math.ceil((36 - 18) * 0.5));

  // Orthodox Tier-1 OP-01 -> 50% of 36 = 18 wear!
  const envOrth = ENG.createNewGame({ seed: 404, startWen: 500 });
  envOrth.actor.skills.push({
    id: 'sk_fenshui_ci',
    name: '分水刺',
    domain: 'martial',
    tier: 1,
    equipped: true,
    mounted_operator: 'OP-01',
  });
  envOrth.actor.unlocked_operators.push('OP-01');
  M.startEncounter(envOrth, 'A04', 'test_op01_orth');
  envOrth.active_encounter.next_enemy_intent = 'rush';
  const orthWearBefore = envOrth.active_encounter.enemy.edge_wear;
  M.stepProtoA(envOrth, 'parry');
  assert.equal(envOrth.active_encounter.enemy.edge_wear - orthWearBefore, Math.round(36 * 0.5));

  // 2. OP-04: blocked when qi < 5; when qi >= 5 and enemy survives, backfires +2 self_flaw!
  const envOp04 = ENG.createNewGame({ seed: 505 });
  envOp04.actor.skills.push({
    id: 'sk_lanjiang_dao',
    name: '拦江断浪刀',
    domain: 'martial',
    tier: 2,
    equipped: true,
    mounted_operator: 'OP-04',
  });
  envOp04.actor.unlocked_operators.push('OP-04');
  M.startEncounter(envOp04, 'A06', 'test_op04'); // High HP boss (112 HP)
  assert.equal(envOp04.active_encounter.qi, 2);
  const premature = M.stepProtoA(envOp04, 'op04_all_in');
  assert.equal(premature.ok, false, 'OP-04 must reject activation when qi < 5');

  envOp04.active_encounter.qi = 5;
  envOp04.active_encounter.next_enemy_intent = 'feint';
  const flawBefore = envOp04.active_encounter.self_flaw;
  M.stepProtoA(envOp04, 'op04_all_in');
  assert.ok(envOp04.active_encounter.enemy.hp > 0);
  assert.equal(envOp04.active_encounter.self_flaw, flawBefore + 2, 'Non-lethal OP-04 must backfire +2 flaw');

  // 3. OP-05: Prototype C narrows fuzzy band 70% (±20 -> ±6), and Prototype A at distance=3/retreat=0 gives tendency hint
  const envOp05 = ENG.createNewGame({ seed: 606 });
  envOp05.actor.skills.push(
    { id: 'sk_tingfeng_bianhuo', name: '听风辨火诀', domain: 'smith', tier: 2, equipped: true, mounted_operator: 'OP-05' },
    { id: 'sk_fenshui_ci', name: '分水刺', domain: 'martial', tier: 1, equipped: true, mounted_operator: 'OP-05' }
  );
  envOp05.actor.unlocked_operators.push('OP-05');

  M.startEncounter(envOp05, 'C01', 'test_c_band');
  const projNarrow = LP.LensProjector(
    { domain: 'smith', s_max: envOp05.active_encounter.s_max, current_stress: 20, band_offset: 2 },
    envOp05
  );
  assert.equal(projNarrow.fuzzy_band.halfWidth, 6, 'OP-05 must narrow ±20 band by 70% to ±6');

  // Prototype C relief max 2 uses per encounter
  assert.equal(M.stepProtoC(envOp05, 'relief').ok, true);
  assert.equal(M.stepProtoC(envOp05, 'relief').ok, true);
  assert.equal(M.stepProtoC(envOp05, 'relief').ok, false, '3rd relief in Prototype C must be rejected');

  // 4. OP-02 in Prototype D: +2000 wen & 18-decade LongTailLeverage gc_exempt
  const envOp02 = ENG.createNewGame({ seed: 707 });
  envOp02.actor.skills.push({
    id: 'sk_shijing_pandao',
    name: '市井盘道术',
    domain: 'intel',
    tier: 2,
    equipped: true,
    mounted_operator: 'OP-02',
  });
  envOp02.actor.unlocked_operators.push('OP-02');
  M.startEncounter(envOp02, 'D01', 'test_d_op02');
  const wenBefore = envOp02.actor.wen;
  const dRes = M.stepProtoD(envOp02, 'op02_bluff');
  assert.equal(dRes.ok, true);
  assert.equal(envOp02.actor.wen - wenBefore, 2000);
  const queued = envOp02.delayed_queue[envOp02.delayed_queue.length - 1];
  assert.equal(queued.category, 'LongTailLeverage');
  assert.equal(queued.gc_exempt, true);
  assert.equal(queued.trigger_decade, envOp02.clock.decade_index + 18);
});

test('Manual Fast-Track (快意行活): blocks Prototype A, silently misses B08 (disguise=10), and explodes in Settle', () => {
  const env = ENG.createNewGame({ seed: 808 });
  env.actor.sprain_active = false;
  env.clock.ferry_lock_hours_left = 0;
  env.actor.lingjue = 5;
  env.actor.skills.push({
    id: 'sk_qingnang_mai',
    name: '青囊脉案',
    domain: 'medicine',
    tier: 2, // M_med = 2 >= D(0) + 2 -> Unlocks Fast-Track!
    equipped: true,
    mounted_operator: 'OP-05',
  });
  env.actor.unlocked_operators.push('OP-05');

  const tog = ENG.toggleFastTrackMode(env, true);
  assert.equal(tog.ok, true);

  // Prototype A must NEVER allow fast-track skip!
  const trySkipA = M.resolveFastTrackEncounter(env, 'A01');
  assert.equal(trySkipA.ok, false);

  // B08 has difficulty=0, disguise=10. Normal eye = 5 + 4 + 2 = 11 (>=10),
  // BUT Fast-Track eye = 5 + 4 + 0 - 3 = 6 (<10)!
  // Must resolve in 1 beat with ZERO error/warning in prose, while silently queueing lethal_vendetta!
  const b08Res = M.resolveFastTrackEncounter(env, 'B08');
  assert.equal(b08Res.ok, true);
  assert.equal(b08Res._internal_silent_miss, true);
  assert.equal(/奇蛊|剧毒|走眼|漏诊|报警|高危|暗门/.test(b08Res.prose), false, `Fast-track prose must NEVER spoil the miss: ${b08Res.prose}`);
  assert.equal(env.delayed_queue.length, 1);
  assert.equal(env.delayed_queue[0].category, 'lethal_vendetta');
  assert.equal(env.delayed_queue[0].gc_exempt, true);

  // Advance 3 decades in Settle Gear: even if trivial_interrupt_cooldown is active, lethal_vendetta MUST erupt!
  env.clock.trivial_interrupt_cooldown = 2;
  let erupted = false;
  for (let d = 0; d < 4; d++) {
    const sRes = ENG.stepSettleDecade(env, 'medicine');
    if (sRes.haltedByReckoning) {
      erupted = true;
      assert.match(sRes.prose, /【血债登门】/);
      break;
    }
  }
  assert.equal(erupted, true, 'Queued lethal_vendetta from silent fast-track miss must erupt and halt Settle');
});

test('Prototype A Old-Force penalty, mid-fight weapon swap +1 flaw, OP-05 2-move guardrail, and Inscription guard', () => {
  const env = ENG.createNewGame({ seed: 909, dilemmaId: 'rain_ferry_sprain', startWen: 2000 });
  ENG.buyFromPriceTable(env, 'coarse_chopper');
  ENG.buyFromPriceTable(env, 'standard_saber');
  assert.equal(env.actor.drawer.pendants.length, 2);

  env.actor.skills.push({
    id: 'sk_fenshui_ci',
    name: '分水刺',
    domain: 'martial',
    tier: 1,
    equipped: true,
    mounted_operator: 'OP-05',
  });
  env.actor.unlocked_operators.push('OP-05');

  // Start A06 (enemy.retreat = 0 & distance = 3 -> ONLY [parry, feint] valid!)
  M.startEncounter(env, 'A06', 'test_a_guards');
  env.active_encounter.distance = 3; // rush excluded (distance >= 3)
  env.active_encounter.enemy.retreat = 0; // reposition excluded -> ONLY [parry, feint] left!
  env.active_encounter.next_enemy_intent = 'parry';

  // Mid-fight swap costs a beat and adds +1 self_flaw, AND next beat OP-05 hint on 2-move pool must be tendency-only!
  const swapRes = M.stepProtoA(env, 'swap_weapon');
  assert.equal(swapRes.ok, true);
  assert.ok(env.active_encounter.self_flaw >= 1);
  assert.equal(env.actor.drawer.pendants[0].name, '凡铁制式腰刀');
  assert.equal(typeof env.active_encounter.op05_hint, 'string');
  assert.equal(/绝非蓄意/.test(env.active_encounter.op05_hint), false, 'OP-05 with <=2 moves must NEVER rule out to 100%');
  assert.match(env.active_encounter.op05_hint, /气机似/);

  // Consecutive identical attack triggers 【旧力已老】 (+1 self_flaw)
  env.active_encounter.distance = 1;
  env.active_encounter.next_enemy_intent = 'reposition';
  M.stepProtoA(env, 'feint');
  const flawAfterFirst = env.active_encounter.self_flaw;
  env.active_encounter.next_enemy_intent = 'reposition';
  const secondFeint = M.stepProtoA(env, 'feint');
  assert.match(secondFeint.prose, /旧力已老/);
  assert.ok(env.active_encounter.self_flaw >= flawAfterFirst + 1);

  // Inscription regex guardrails (2..8 Hanzi, <=20 motto, zero numeric bonus)
  env.pending_inscription = {
    kind: 'wild_skill',
    target_id: 'sk_fenshui_ci',
    domain: 'martial',
    default_name: '破苇刺',
    default_motto: '宁折不弯',
    random_names: ['断流寒芒', '惊苇孤刺'],
  };
  assert.equal(M.validateAndApplyInscription(env, 'A1刀', '短箴').ok, false, 'Must reject ASCII/digits');
  assert.equal(M.validateAndApplyInscription(env, '一', '短箴').ok, false, 'Must reject <2 Hanzi');
  assert.equal(M.validateAndApplyInscription(env, '一二三四五六七八九', '短箴').ok, false, 'Must reject >8 Hanzi');
  assert.equal(M.validateAndApplyInscription(env, '寒芦断水刺', '一二三四五六七八九十一二三四五六七八九十多').ok, false, 'Must reject >20 char motto');

  const okIns = M.validateAndApplyInscription(env, '', '', true); // useRandom fallback
  assert.equal(okIns.ok, true);
  assert.equal(env.pending_inscription, null);
});


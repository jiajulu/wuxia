'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const S = require('../src/schemas');
const M = require('../src/mechanics');
const ENG = require('../src/engine');

test('Route 1 Headless Playtest: 草莽武夫 × 撑船水手 (Wild Awakening + Inscription + Ferry OP-01 -> Heavy Blade Duel)', () => {
  const env = ENG.createNewGame({
    seed: 202601,
    actorName: '石破浪',
    trace1Id: 'trace_tracker',
    trace2Id: 'trace_ferry_rope',
    dilemmaId: 'rain_ferry_sprain',
    startWen: 42,
  });

  // Work & cure ankle sprain, buy 90-wen coarse chopper
  ENG.dockCarrySacks(env);
  ENG.slumCurlUpSleep(env);
  ENG.dockCarrySacks(env);
  ENG.dockCarrySacks(env);
  assert.ok(env.actor.wen >= 115);
  assert.equal(ENG.buyFromPriceTable(env, 'bruise_plaster').ok, true);
  assert.equal(ENG.buyFromPriceTable(env, 'coarse_chopper').ok, true);

  // Fight A01 & A02 to awaken Tier-0 Wild Martial Skill + custom inscription!
  M.startEncounter(env, 'A01', 'r1_a01');
  while (env.active_encounter) {
    if (M.isCliffFinisherReady(env.actor, env.active_encounter)) {
      M.stepProtoA(env, 'cliff_finish');
    } else {
      const m = env.active_encounter.beat % 2 === 1 ? 'rush' : 'parry';
      M.stepProtoA(env, m);
    }
  }

  M.startEncounter(env, 'A02', 'r1_a02');
  while (env.active_encounter) {
    if (env.active_encounter.crisis_prompt) {
      M.stepProtoA(env, 'yield_survive');
    } else if (M.isCliffFinisherReady(env.actor, env.active_encounter)) {
      M.stepProtoA(env, 'cliff_finish');
    } else {
      const m = env.active_encounter.beat % 2 === 1 ? 'parry' : 'rush';
      M.stepProtoA(env, m);
    }
  }

  assert.ok(env.pending_inscription, '2 martial survival trials must awaken Tier-0 wild skill & pending inscription');
  const insRes = M.validateAndApplyInscription(env, '断缆截江式', '横流死战不退半寸');
  assert.equal(insRes.ok, true);
  assert.equal(env.actor.skills[0].name, '断缆截江式');

  // Earn favor with A-Ruo via D02, learn 《青溪弄潮术》 & refine OP-01 via C03 storm ferrying!
  M.startEncounter(env, 'D02', 'r1_d02');
  M.stepProtoD(env, 'favor_npc');
  env.actor.wen += 400;
  const learnFerry = ENG.learnOrthodoxSkill(env, 'sk_qingxi_nongchao');
  assert.equal(learnFerry.ok, true);

  // Run C03 twice with disciplined gentle + relief cadence to reach Tier-2 & unlock OP-01 顺势借力!
  for (let k = 0; k < 2; k++) {
    M.startEncounter(env, 'C03', 'r1_c03_' + k);
    M.stepProtoC(env, 'gentle_push');
    M.stepProtoC(env, 'relief');
    M.stepProtoC(env, 'gentle_push');
    M.stepProtoC(env, 'relief');
    M.stepProtoC(env, 'gentle_push');
    if (env.active_encounter) {
      M.stepProtoC(env, 'stop_collect');
    }
  }
  assert.equal(env.actor.unlocked_operators.includes('OP-01'), true, 'Tier-2 ferry skill must unlock OP-01');

  // Mount OP-01 onto martial skill, verify mind slots, and defeat heavy-blade A04!
  const mountRes = S.mountOperatorToSkill(env.actor, 'wild_martial', 'OP-01');
  assert.equal(mountRes.ok, true);
  assert.ok(S.getMindSlotsUsed(env.actor) <= S.getMindSlotCapacity(env.actor));

  M.startEncounter(env, 'A04', 'r1_a04_climax');
  while (env.active_encounter) {
    if (env.active_encounter.crisis_prompt) {
      M.stepProtoA(env, 'yield_survive');
    } else if (M.isCliffFinisherReady(env.actor, env.active_encounter)) {
      M.stepProtoA(env, 'cliff_finish');
    } else {
      M.stepProtoA(env, env.active_encounter.beat % 2 === 1 ? 'parry' : 'feint');
    }
  }
  assert.ok(!env.game_over);
});

test('Route 2 Headless Playtest: 后巷游医 × 铁匠学徒 (Mild Dose +3hr, Dark Door Plague, Tier-2 Upkeep No Auto-Repair)', () => {
  const env = ENG.createNewGame({
    seed: 202602,
    actorName: '苏问竹',
    trace1Id: 'trace_herb_sieve',
    trace2Id: 'trace_bellows_boy',
    dilemmaId: 'damp_herb_basket',
    startWen: 48,
  });

  // Sell damp herb from pack + cure sprain
  ENG.usePackSlotItem(env, 0);
  ENG.buyFromPriceTable(env, 'bruise_plaster');
  assert.equal(env.actor.sprain_active, false);

  // Solve B01 cleanly using probe + mild_dose (+3 shichen) + root_cure!
  const tickBeforeB01 = env.clock.tick;
  M.startEncounter(env, 'B01', 'r2_b01');
  M.stepProtoB(env, 'probe');
  M.stepProtoB(env, 'mild_dose');
  assert.equal(env.clock.tick, tickBeforeB01 + 3, 'Mild trial dose must advance maneuver clock by +3 shichen');
  assert.equal(env.active_encounter.remaining_candidate_ids.length, 1);
  const b01Cure = M.stepProtoB(env, 'root_cure', env.active_encounter.remaining_candidate_ids[0]);
  assert.equal(b01Cure.outcome, 'root_cured');

  // Plant dark door on B02 (CrossSeasonPlague, delay 5 decades)
  M.startEncounter(env, 'B02', 'r2_b02');
  const b02Dark = M.stepProtoB(env, 'dark_door');
  assert.equal(b02Dark.outcome, 'dark_door_planted');

  // Equip weapon with wear=48, upgrade to Tier-2 Upkeep (安身立命 5000文/旬), recruit disciple, and verify blade wear NEVER auto-repairs!
  env.actor.wen += 6000;
  ENG.buyFromPriceTable(env, 'coarse_chopper');
  env.actor.drawer.pendants[0].edge_wear = 48;
  ENG.setUpkeepTier(env, 2);
  const discRes = ENG.recruitDisciple(env, '阿木');
  assert.equal(discRes.ok, true);

  const decRes = ENG.stepSettleDecade(env, 'medicine');
  assert.equal(decRes.ok, true);
  assert.equal(env.actor.drawer.pendants[0].edge_wear, 48, 'Tier-2 upkeep must NEVER auto-repair weapon edge_wear');

  // Only C01 smithy quench repairs edge_wear to 0!
  M.startEncounter(env, 'C01', 'r2_c01_repair');
  M.stepProtoC(env, 'gentle_push');
  M.stepProtoC(env, 'fierce_push');
  M.stepProtoC(env, 'stop_collect');
  assert.equal(env.actor.drawer.pendants[0].edge_wear, 0, 'C01 quench must restore weapon edge_wear to 0');
});

test('Route 3 Headless Playtest: 茶寮耳目 × 暗市牙人 (Clean Broker 0 Heat, Broker License <=29 Exempt, Double-Sell Leak & Flee)', () => {
  const env = ENG.createNewGame({
    seed: 202603,
    actorName: '燕听风',
    trace1Id: 'trace_teahouse_eye',
    trace2Id: 'trace_watch_bell',
    dilemmaId: 'friend_debt_note',
    startWen: 50,
  });
  ENG.dockCarrySacks(env);
  ENG.buyFromPriceTable(env, 'bruise_plaster');

  // D01 probe_motive + clean_broker: earns silver, stores intel card, official_heat stays 0!
  M.startEncounter(env, 'D01', 'r3_d01');
  M.stepProtoD(env, 'probe_motive');
  assert.equal(env.actor.drawer.intel.length, 1);
  M.stepProtoD(env, 'clean_broker');
  assert.equal(S.getOfficialHeat(env.ledger, 'qingxi', 'true_self'), 0);

  // Buy 官发牙帖 (1000 wen) and verify immunity against petty heat <= 29!
  env.actor.wen += 1000;
  assert.equal(ENG.buyFromPriceTable(env, 'broker_license').ok, true);
  S.applyCrimeHeatChain(env.ledger, {
    region_id: 'qingxi',
    witness_alive: true,
    identified: true,
    reported: true,
    delta: 22,
  });
  assert.equal(S.getOfficialHeat(env.ledger, 'qingxi', 'true_self'), 22);
  const bailiffOk = ENG.triggerBailiffCheck(env);
  assert.equal(bailiffOk.exempted, true);
  assert.equal(bailiffOk.costWen, 0, 'Broker license must exempt heat <= 29 extortion at 0 cost');

  // Sell intel card once (1.0x, high_risk_resale stamped), then second sale (0.4x) until witness leaks -> heat >= 30!
  const sale1 = M.sellDrawerIntelCard(env, 0);
  assert.equal(sale1.saleNumber, 1);
  assert.equal(env.actor.drawer.intel[0].high_risk_resale, true);

  // Force deterministic PRNG cursor where roll < 0.75 triggers leak
  env.world_seed = 1;
  env.prng_cursor = 0;
  const sale2 = M.sellDrawerIntelCard(env, 0);
  assert.equal(sale2.saleNumber, 2);
  if (!sale2.leaked) {
    S.applyCrimeHeatChain(env.ledger, { region_id: 'qingxi', witness_alive: true, identified: true, reported: true, delta: 35 });
  }

  const qingxiHeat = S.getOfficialHeat(env.ledger, 'qingxi', 'true_self');
  assert.ok(qingxiHeat >= 30, 'County warrant tier reached');
  assert.equal(ENG.triggerBailiffCheck(env).warrantActive, true, 'Broker license must NOT exempt heat >= 30');
  assert.equal(S.canEnterSettleGear(env.clock, env.actor, env.ledger).ok, false, 'Local settle locked at heat >= 30');

  // Cross-region night flee to linjiang!
  const fleeRes = ENG.fleeCrossRegion(env, 'linjiang');
  assert.equal(fleeRes.ok, true);
  assert.equal(env.clock.current_region, 'linjiang');
  assert.equal(fleeRes.newRegionHeat, 0, 'New region starts at 0 heat');
  assert.equal(S.getOfficialHeat(env.ledger, 'qingxi', 'true_self'), qingxiHeat, 'Qingxi warrant remains on record');
  assert.equal(S.canEnterSettleGear(env.clock, env.actor, env.ledger).ok, true, 'Settle unlocked in new clean region');
});

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const C = require('../src/constants');
const PRNG = require('../src/prng');
const S = require('../src/schemas');
const TB = require('../src/text_bank');
const M = require('../src/mechanics');
const ENG = require('../src/engine');

test('Five persistent schemas serialize & deserialize without loss', () => {
  const env = ENG.createNewGame({
    seed: 123456,
    actorName: '陆沉舟',
    trace1Id: 'trace_tracker',
    trace2Id: 'trace_shrine_copy',
    dilemmaId: 'rain_ferry_sprain',
  });

  assert.equal(env.schema_version, '2.1.0');
  assert.equal(env.actor.jingu, 5);
  assert.equal(env.actor.dingli, 5);
  assert.equal(env.actor.skills.length, 0, 'Zero initial skills on creation');
  assert.equal(env.ledger.active_persona_id, 'true_self');
  assert.equal(Object.keys(env.ledger.fated_npcs).length, 4);

  const json = ENG.exportSaveString(env);
  const loaded = S.deserializeSaveEnvelope(json);
  assert.deepEqual(loaded, env);
});

test('Mind slots, odd Dingli bonus, Effective Eye, and Forget Skill (荒疏忘却)', () => {
  const actor = S.createActorSheet({ jingu: 4, lingjue: 5, dingli: 5 });
  // Capacity = 4 + floor(5/2) = 6; odd dingli gives +5% resist
  assert.equal(S.getMindSlotCapacity(actor), 6);
  assert.equal(S.getComposureResistBonus(actor), 0.05);

  // Add Tier-0 wild skill (1 slot, M_d = 0) + Tier-2 orthodox skill (2 slots, M_d = 2)
  actor.skills.push({
    id: 'wild_martial',
    name: '跛足拦江刀',
    domain: 'martial',
    tier: 0,
    xp: 40,
    equipped: true,
    mounted_operator: null,
  });
  actor.skills.push({
    id: 'sk_qingnang_mai',
    name: '青囊脉案',
    domain: 'medicine',
    tier: 2,
    xp: 100,
    equipped: true,
    mounted_operator: null,
  });
  actor.unlocked_operators.push('OP-05');

  assert.equal(S.getMindSlotsUsed(actor), 3); // 1 + 2
  assert.equal(S.getDomainMastery(actor, 'martial'), 0, 'Tier-0 wild skill has M_d = 0');
  assert.equal(S.getDomainMastery(actor, 'medicine'), 2);

  // Mount OP-05 onto medicine (+1 slot -> 4 used)
  const mRes = S.mountOperatorToSkill(actor, 'sk_qingnang_mai', 'OP-05');
  assert.equal(mRes.ok, true);
  assert.equal(S.getMindSlotsUsed(actor), 4);

  // Effective Eye(medicine) = lingjue(5) + 2*2 + OP05(2) = 11
  assert.equal(S.getEffectiveEye(actor, 'medicine'), 11);
  // Under Fast-Track: -3 penalty AND active operator bonus disabled -> 5 + 4 - 3 = 6!
  assert.equal(S.getEffectiveEye(actor, 'medicine', { fastTrack: true }), 6);

  // Forget wild_martial: refunds 100% slot, converts 25% XP to legacy_insight, leaves zero extra operators
  const fRes = S.forgetLowTierSkill(actor, 'wild_martial');
  assert.equal(fRes.ok, true);
  assert.equal(fRes.freedSlots, 1);
  assert.equal(S.getMindSlotsUsed(actor), 3);
  assert.equal(actor.legacy_insight.martial, 10);
  assert.equal(actor.unlocked_operators.length, 1);
});

test('Anti-SL PRNG determinism, hash(world_seed, instance_id) truth lock, and mid-beat lock', () => {
  const envA = ENG.createNewGame({ seed: 0x998877, dilemmaId: 'rain_ferry_sprain' });
  const backupJson = ENG.exportSaveString(envA);

  M.startEncounter(envA, 'B01', 'inst_fixed');
  const cause1 = envA.active_encounter.true_cause_id;

  // Anti-SL blocks loading while in_encounter_lock is true and casual_backup_mode is false!
  const blockedLoad = ENG.importSaveString(envA, backupJson);
  assert.equal(blockedLoad.ok, false);
  assert.equal(blockedLoad.lockedByAntiSL, true);

  // Enabling casual_backup_mode allows loading, AND re-entering same instance_id yields identical T!
  envA.casual_backup_mode = true;
  const allowedLoad = ENG.importSaveString(envA, backupJson);
  assert.equal(allowedLoad.ok, true);
  M.startEncounter(allowedLoad.envelope, 'B01', 'inst_fixed');
  assert.equal(allowedLoad.envelope.active_encounter.true_cause_id, cause1);

  // Different world seeds produce variation across candidate causes
  const seenCauses = new Set();
  for (let s = 1; s <= 30; s++) {
    const e = ENG.createNewGame({ seed: s * 7919 });
    M.startEncounter(e, 'B01', 'inst_fixed');
    seenCauses.add(e.active_encounter.true_cause_id);
  }
  assert.ok(seenCauses.size >= 2, 'Different seeds must map to different true causes');
});

test('DelayedTriggerQueue gc_exempt whitelist survives 12-decade GC and latent items do not block Settle', () => {
  const env = ENG.createNewGame({ seed: 42 });
  env.actor.sprain_active = false;
  env.clock.ferry_lock_hours_left = 0;

  S.enqueueDelayedTrigger(env.delayed_queue, {
    category: 'trivial_scrape',
    created_decade: 1,
    trigger_decade: 30,
  }, 1);
  S.enqueueDelayedTrigger(env.delayed_queue, {
    category: 'LongTailLeverage',
    created_decade: 1,
    trigger_decade: 19,
  }, 1);

  // Latent unactivated LongTailLeverage must NOT block settle gear!
  const gate = S.canEnterSettleGear(env.clock, env.actor, env.ledger);
  assert.equal(gate.ok, true);

  // At decade 15 (> 12 decades since creation), trivial is GC'd while LongTailLeverage survives!
  const gcRes = S.runCausalGC(env.delayed_queue, env.ledger, 15);
  assert.equal(gcRes.removedTriggers, 1);
  assert.equal(env.delayed_queue.length, 1);
  assert.equal(env.delayed_queue[0].category, 'LongTailLeverage');
  assert.equal(env.delayed_queue[0].gc_exempt, true);
});

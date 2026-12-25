'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const C = require('../src/constants');
const S = require('../src/schemas');
const TB = require('../src/text_bank');
const LP = require('../src/lens_projector');
const ED = require('../src/encounters_data');
const ENG = require('../src/engine');

const ROOT = path.resolve(__dirname, '..');

function collectAllStrings(obj, out = []) {
  if (typeof obj === 'string') {
    out.push(obj);
  } else if (Array.isArray(obj)) {
    obj.forEach((item) => collectAllStrings(item, out));
  } else if (obj && typeof obj === 'object') {
    Object.values(obj).forEach((val) => collectAllStrings(val, out));
  }
  return out;
}

test('ZERO second-person "你" across entire text bank, encounters, engine prose, and index.html', () => {
  const allDataStrings = [
    ...collectAllStrings(TB),
    ...collectAllStrings(ED.ALL_ENCOUNTERS),
  ];
  const violations = allDataStrings.filter((s) => /你/.test(s));
  assert.deepEqual(violations, [], 'Found forbidden second-person 你 in data strings');

  const filesToCheck = [
    'index.html',
    'src/constants.js',
    'src/schemas.js',
    'src/text_bank.js',
    'src/lens_projector.js',
    'src/encounters_data.js',
    'src/mechanics.js',
    'src/engine.js',
    'src/icons.js',
    'src/ui.js',
  ];
  for (const rel of filesToCheck) {
    const raw = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const cleaned = raw
      .split('\n')
      .filter((line) => !line.trim().startsWith('//') && !line.trim().startsWith('*') && !line.includes('/你/'))
      .join('\n');
    assert.equal(/你/.test(cleaned), false, `Forbidden second-person "你" found in ${rel}`);
  }
});

test('Plain-spoken wuxia style: ZERO banned obscure/roundabout words across entire codebase & data', () => {
  assert.ok(Array.isArray(C.BANNED_OBSCURE_WORDS) && C.BANNED_OBSCURE_WORDS.length >= 20);
  assert.ok(TB.SENSORY_LEADS.length >= 64, `Expected >=64 sensory leads, got ${TB.SENSORY_LEADS.length}`);
  const totalTrueLens = Object.values(TB.LENS_CLAUSES).reduce((n, arr) => n + arr.length, 0);
  const totalIllusions = Object.values(TB.ILLUSION_CLAUSES).reduce((n, arr) => n + arr.length, 0);
  assert.ok(totalTrueLens >= 48, `Expected >=48 lens clauses, got ${totalTrueLens}`);
  assert.equal(totalIllusions, 16, 'Expected 16 disguise illusion clauses');

  for (const lead of TB.SENSORY_LEADS) {
    const chk = LP.checkNarrativeStyle(lead.text);
    assert.equal(chk.valid, true, `Obscure word or 你 in lead ${lead.id}: ${lead.text} (${chk.bannedWords.join(',')})`);
  }

  for (const list of Object.values(TB.LENS_CLAUSES)) {
    for (const item of list) {
      const chk = LP.checkNarrativeStyle(item.text);
      assert.equal(chk.valid, true, `Obscure word or 你 in ${item.id}: ${chk.bannedWords.join(',')}`);
    }
  }

  for (const enc of ED.ALL_ENCOUNTERS) {
    const chk = LP.checkNarrativeStyle(enc.intro_prose);
    assert.equal(chk.valid, true, `Obscure word or 你 in ${enc.id} intro_prose: ${chk.bannedWords.join(',')}`);
  }

  // Scan all runtime files (excluding BANNED_OBSCURE_WORDS list definition in constants.js)
  const filesToScan = [
    'index.html',
    'style.css',
    'src/schemas.js',
    'src/text_bank.js',
    'src/lens_projector.js',
    'src/encounters_data.js',
    'src/mechanics.js',
    'src/engine.js',
    'src/icons.js',
    'src/ui.js',
  ];
  for (const rel of filesToScan) {
    const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    for (const banned of C.BANNED_OBSCURE_WORDS) {
      assert.equal(text.includes(banned), false, `Banned obscure term "${banned}" found in ${rel}`);
    }
  }

  // Clear Arabic digits are explicitly allowed & present in status summary
  const env = ENG.createNewGame({ seed: 101, startWen: 1425 });
  const strip = LP.buildStatusStrip(env.actor, env.clock, env.ledger);
  assert.equal(LP.checkNarrativeStyle(strip).valid, true, `Status strip failed plain style check: ${strip}`);
  assert.ok(/1425/.test(strip), 'Plain status strip should display clear Arabic numbers');
});

test('LRU(15) deduplication, CadenceAlternator, and LensProjector domain refraction (医明匠盲)', () => {
  const env = ENG.createNewGame({ seed: 202 });
  let prevCadence = null;
  const seenIds = [];

  for (let i = 0; i < 12; i++) {
    const res = LP.selectSensoryLead(env.clock, env.lru_leads, env.last_cadence, { seedOffset: i });
    if (prevCadence && i < 4) {
      assert.notEqual(res.nextCadence, prevCadence, 'Back-to-back leads must alternate cadence when pool allows');
    }
    prevCadence = res.nextCadence;
    env.lru_leads = res.nextLru;
    env.last_cadence = res.nextCadence;
    seenIds.push(res.lead.id);
  }
  assert.ok(env.lru_leads.length <= 15);

  // Test cross-domain refraction on Zhao Si (medicine disguise=8, smith disguise=8)
  env.actor.lingjue = 5;
  env.actor.skills.push({
    id: 'sk_qingnang_mai',
    name: '青囊脉案',
    domain: 'medicine',
    tier: 2, // Eye(med) = 5 + 4 = 9 >= 8 (PIERCED!)
    equipped: true,
    mounted_operator: null,
  });
  // Smith unlearned -> Eye(smith) = 5 < 8 (ILLUSION!)
  const proj = LP.LensProjector(TB.INSPECT_TARGETS.zhao_si_patrol, env);
  const medObs = proj.domain_observations.find((o) => o.domain === 'medicine');
  const smiObs = proj.domain_observations.find((o) => o.domain === 'smith');
  assert.equal(medObs.pierced, true, 'High medicine mastery must pierce lung trauma disguise');
  assert.equal(smiObs.pierced, false, 'Zero smith mastery must NOT pierce saber cold-shut disguise');
  assert.equal(smiObs.tag, 'disguised_surface');
});

test('Offline file:// UMD bundle loads cleanly in simulated browser window & legacy/index.html is preserved', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.equal(/type\s*=\s*["']module["']/i.test(html), false, 'index.html must NOT use <script type="module">');
  assert.equal(fs.existsSync(path.join(ROOT, 'legacy', 'index.html')), true, 'legacy/index.html must exist');
  assert.equal(fs.existsSync(path.join(ROOT, '游戏总纲.md')), true, '游戏总纲.md must stay in root');

  const sandbox = { window: {}, globalThis: {} };
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;
  vm.createContext(sandbox);

  const scriptOrder = [
    'src/constants.js',
    'src/prng.js',
    'src/schemas.js',
    'src/text_bank.js',
    'src/lens_projector.js',
    'src/encounters_data.js',
    'src/mechanics.js',
    'src/engine.js',
    'src/icons.js',
    'src/ui.js',
  ];
  for (const rel of scriptOrder) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    vm.runInContext(code, sandbox, { filename: rel });
  }

  assert.equal(typeof sandbox.Jianghu.createNewGame, 'function');
  assert.equal(typeof sandbox.Jianghu.LensProjector, 'function');
  assert.equal(typeof sandbox.Jianghu.icon, 'function');
  assert.ok(sandbox.Jianghu.icon('sword').startsWith('<svg'));
  assert.equal(sandbox.Jianghu.ALL_ENCOUNTERS.length, 25);

  // Verify all 5 pixel art assets & dark-night gilded CSS classes exist
  const requiredPixelAssets = [
    'assets/logo.png',
    'assets/heroes.png',
    'assets/village.png',
    'assets/places.png',
    'assets/mist.png',
  ];
  for (const assetRel of requiredPixelAssets) {
    assert.equal(fs.existsSync(path.join(ROOT, assetRel)), true, `Missing pixel art asset ${assetRel}`);
  }
  const css = fs.readFileSync(path.join(ROOT, 'style.css'), 'utf8');
  for (const selector of ['#0b1020', 'assets/mist.png', 'assets/heroes.png', 'assets/village.png', '.frame', '.corner', '.opponent', '.task']) {
    assert.equal(css.includes(selector), true, `Missing dark-night gilded pixel selector "${selector}" in style.css`);
  }
  assert.equal(/@media\s*\(\s*max-width\s*:\s*800px\s*\)/.test(css), false, 'style.css must NOT stack into column layout at max-width:800px');
  assert.equal(css.includes('@media(max-width:599px)'), true, 'Mobile fallback must only trigger at max-width:599px');
  assert.equal(css.includes('height:min(100dvh,910px)'), true, 'Desktop/sidebar #game must enforce single-screen 100dvh fit');

  // Verify static root IDs exist in index.html & dynamic modal IDs are accounted for
  const uiSrc = fs.readFileSync(path.join(ROOT, 'src/ui.js'), 'utf8');
  const dynamicModalIds = new Set(['prelude-name-input', 'profile-name-input', 'ins-name-input', 'ins-motto-input']);
  const idMatches = [...uiSrc.matchAll(/getElementById\('([^']+)'\)/g)].map((m) => m[1]);
  for (const id of idMatches) {
    if (!dynamicModalIds.has(id)) {
      assert.equal(html.includes(`id="${id}"`), true, `Missing id="${id}" in index.html`);
    }
  }

  for (const relHtml of ['index.html', 'legacy/index.html']) {
    const dir = path.dirname(path.join(ROOT, relHtml));
    const content = fs.readFileSync(path.join(ROOT, relHtml), 'utf8');
    const assetRefs = [...content.matchAll(/(?:src|href)="([^"#?:]+)"/g)].map((m) => m[1]);
    for (const ref of assetRefs) {
      assert.equal(fs.existsSync(path.resolve(dir, ref)), true, `Broken relative asset "${ref}" in ${relHtml}`);
    }
  }
});

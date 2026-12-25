(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.Jianghu = root.Jianghu || {};
    Object.assign(root.Jianghu, factory());
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function fnv1a32(str) {
    let h = 0x811c9dc5;
    const s = String(str);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }

  function mix32(z) {
    let t = (z + 0x6d2b79f5) >>> 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  }

  function normalizeSeed(seed) {
    if (typeof seed === 'number' && Number.isFinite(seed)) {
      return (seed >>> 0) || 0x7a3f91;
    }
    if (typeof seed === 'string' && seed.trim().length > 0) {
      return fnv1a32(seed.trim()) || 0x7a3f91;
    }
    return 0x7a3f91;
  }

  /**
   * Deterministic hash pinning for encounter instances: hash(world_seed, instance_id)
   * Ensures Prototype B true cause T and Prototype C hidden limit S_max are immutable across reloads.
   */
  function hashInstance(worldSeed, instanceId, salt) {
    const base = normalizeSeed(worldSeed);
    const key = String(instanceId || 'default') + '::' + String(salt || '0');
    return mix32(base ^ fnv1a32(key));
  }

  function hashRangeInt(worldSeed, instanceId, minInclusive, maxInclusive, salt) {
    const lo = Math.ceil(Math.min(minInclusive, maxInclusive));
    const hi = Math.floor(Math.max(minInclusive, maxInclusive));
    if (hi <= lo) return lo;
    const h = hashInstance(worldSeed, instanceId, salt);
    return lo + (h % (hi - lo + 1));
  }

  function hashPick(worldSeed, instanceId, items, salt) {
    if (!Array.isArray(items) || items.length === 0) return null;
    const idx = hashRangeInt(worldSeed, instanceId, 0, items.length - 1, salt);
    return items[idx];
  }

  /**
   * Cursor-addressable deterministic PRNG so saving { world_seed, prng_cursor }
   * reproduces identical future rolls without storing internal mutable buffers.
   */
  function createPRNG(worldSeed, initialCursor) {
    let seed = normalizeSeed(worldSeed);
    let cursor = Math.max(0, Math.floor(Number(initialCursor) || 0));

    function nextUint32() {
      const combined = mix32((seed ^ Math.imul(cursor + 1, 0x9e3779b9)) >>> 0);
      cursor += 1;
      return combined;
    }

    function nextFloat() {
      return nextUint32() / 4294967296;
    }

    function nextInt(minInclusive, maxInclusive) {
      const lo = Math.ceil(Math.min(minInclusive, maxInclusive));
      const hi = Math.floor(Math.max(minInclusive, maxInclusive));
      if (hi <= lo) return lo;
      return lo + (nextUint32() % (hi - lo + 1));
    }

    function pick(arr) {
      if (!Array.isArray(arr) || arr.length === 0) return null;
      return arr[nextInt(0, arr.length - 1)];
    }

    function chance(probability) {
      if (probability <= 0) return false;
      if (probability >= 1) return true;
      return nextFloat() < probability;
    }

    function snapshot() {
      return { world_seed: seed, prng_cursor: cursor };
    }

    function restore(snap) {
      if (!snap || typeof snap !== 'object') return;
      seed = normalizeSeed(snap.world_seed);
      cursor = Math.max(0, Math.floor(Number(snap.prng_cursor) || 0));
    }

    return {
      get seed() { return seed; },
      get cursor() { return cursor; },
      getSeed() { return seed; },
      getCursor() { return cursor; },
      nextUint32,
      nextFloat,
      nextInt,
      pick,
      chance,
      snapshot,
      restore,
    };
  }

  return {
    fnv1a32,
    mix32,
    normalizeSeed,
    hashInstance,
    hashRangeInt,
    hashPick,
    createPRNG,
  };
});

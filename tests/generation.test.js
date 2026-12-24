import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_GENERATION_SEED, normalizeGenerationSeed } from '../src/generation-utils.js';

test('generation seed accepts explicit reproducible integer values', () => {
  assert.equal(normalizeGenerationSeed('0'), 0);
  assert.equal(normalizeGenerationSeed('42'), 42);
  assert.equal(normalizeGenerationSeed(String(MAX_GENERATION_SEED)), MAX_GENERATION_SEED);
});

test('generation seed uses a bounded random value when omitted', () => {
  assert.equal(normalizeGenerationSeed('', () => 0), 0);
  assert.equal(normalizeGenerationSeed(null, () => 0.5), Math.floor((MAX_GENERATION_SEED + 1) * 0.5));
  assert.equal(normalizeGenerationSeed(undefined, () => 0.999999), Math.floor(0.999999 * (MAX_GENERATION_SEED + 1)));
});

test('generation seed rejects invalid or out-of-range values', () => {
  for (const value of ['-1', '1.5', 'abc', '2147483648']) {
    assert.throws(() => normalizeGenerationSeed(value), /シード値/);
  }
});

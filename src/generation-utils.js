export const MAX_GENERATION_SEED = 0x7fffffff;

export function normalizeGenerationSeed(value, random = Math.random) {
  const text = String(value ?? '').trim();
  if (!text) {
    const generated = Math.floor(random() * (MAX_GENERATION_SEED + 1));
    return Math.max(0, Math.min(MAX_GENERATION_SEED, generated));
  }
  if (!/^\d+$/.test(text)) throw new Error('シード値は0〜2147483647の整数で入力してください。');
  const seed = Number(text);
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > MAX_GENERATION_SEED) {
    throw new Error('シード値は0〜2147483647の整数で入力してください。');
  }
  return seed;
}

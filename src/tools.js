const TOOL_REGISTRY = {
  calculator: {
    description: '安全な数式計算。四則演算、剰余、べき乗、括弧に対応。',
    execute: ({ expression }) => ({ expression, value: calculate(expression) })
  },
  datetime: {
    description: 'このブラウザ端末の現在日時とタイムゾーンを取得。',
    execute: () => {
      const now = new Date();
      return {
        iso: now.toISOString(),
        local: now.toLocaleString('ja-JP', { dateStyle: 'full', timeStyle: 'long' }),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || '不明',
        offsetMinutes: -now.getTimezoneOffset()
      };
    }
  }
};

export const TOOL_DEFINITIONS = [
  { name: 'calculator', description: TOOL_REGISTRY.calculator.description, parameters: { type: 'object', properties: { expression: { type: 'string', description: '計算する数式' } }, required: ['expression'], additionalProperties: false } },
  { name: 'datetime', description: TOOL_REGISTRY.datetime.description, parameters: { type: 'object', properties: {}, additionalProperties: false } }
];

function calculate(source) {
  if (typeof source !== 'string' || !source.trim() || source.length > 160) throw new Error('数式は1〜160文字で入力してください。');
  const compact = source.replace(/\s+/g, '');
  const tokens = compact.match(/(?:\d+(?:\.\d*)?|\.\d+|[()+\-*/%^])/g) || [];
  if (tokens.join('') !== compact) throw new Error('数式に使用できない文字が含まれています。');
  let index = 0;
  let operations = 0;
  const peek = () => tokens[index];
  const take = () => tokens[index++];
  const count = value => { operations += 1; if (operations > 80 || !Number.isFinite(value) || Math.abs(value) > 1e15) throw new Error('計算量または数値の上限を超えました。'); return value; };
  function primary() {
    if (peek() === '(') {
      take();
      const value = expression();
      if (take() !== ')') throw new Error('括弧の対応が正しくありません。');
      return value;
    }
    const token = take();
    if (token == null || !/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(token)) throw new Error('数式の形式が正しくありません。');
    return Number(token);
  }
  function power() {
    const left = primary();
    if (peek() === '^') { take(); return count(left ** unary()); }
    return left;
  }
  function unary() {
    if (peek() === '+') { take(); return unary(); }
    if (peek() === '-') { take(); return count(-unary()); }
    return power();
  }
  function term() {
    let value = unary();
    while (['*','/','%'].includes(peek())) {
      const operator = take();
      const right = unary();
      if ((operator === '/' || operator === '%') && right === 0) throw new Error('0で割ることはできません。');
      value = count(operator === '*' ? value * right : operator === '/' ? value / right : value % right);
    }
    return value;
  }
  function expression() {
    let value = term();
    while (peek() === '+' || peek() === '-') {
      const operator = take();
      const right = term();
      value = count(operator === '+' ? value + right : value - right);
    }
    return value;
  }
  const result = expression();
  if (index !== tokens.length) throw new Error('数式の末尾に不要な文字があります。');
  return result;
}

export function parseToolCall(text) {
  if (typeof text !== 'string') return null;
  const matches = [...text.matchAll(/<tool_call>\s*([\s\S]*?)\s*<\/tool_call>/g)];
  if (matches.length !== 1 || matches[0][0] !== text.trim()) return null;
  try {
    const call = JSON.parse(matches[0][1]);
    if (!call || typeof call !== 'object' || Array.isArray(call) || !Object.hasOwn(TOOL_REGISTRY, call.name)) return null;
    if (!call.arguments || typeof call.arguments !== 'object' || Array.isArray(call.arguments)) return null;
    return { name: call.name, arguments: call.arguments };
  } catch {
    return null;
  }
}

export async function executeTool(call) {
  if (!call || typeof call !== 'object' || !Object.hasOwn(TOOL_REGISTRY, call.name)) throw new Error('許可されていないツールです。');
  const args = call.arguments || {};
  if (call.name === 'calculator') {
    if (Object.keys(args).length !== 1 || typeof args.expression !== 'string') throw new Error('計算機の引数が正しくありません。');
  } else if (Object.keys(args).length !== 0) {
    throw new Error('日時取得に不要な引数が指定されています。');
  }
  return TOOL_REGISTRY[call.name].execute(args);
}

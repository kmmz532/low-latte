import { copyFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

const sourceDir = join(process.cwd(), 'node_modules', '@huggingface', 'transformers', 'dist');
const targetDir = join(process.cwd(), 'public', 'onnx-runtime');
const v4SourceDir = join(process.cwd(), 'node_modules', 'onnxruntime-web', 'dist');
const v4TargetDir = join(process.cwd(), 'public', 'onnx-runtime-v4');
const files = [
  'ort-wasm-simd-threaded.jsep.mjs',
  'ort-wasm-simd-threaded.jsep.wasm'
];

mkdirSync(targetDir, { recursive: true });
for (const file of files) {
  const source = join(sourceDir, file);
  const target = join(targetDir, file);
  if (!existsSync(source)) {
    throw new Error('Transformers.js付属のONNX Runtimeファイルが見つかりません: ' + source);
  }
  copyFileSync(source, target);
  console.log('ONNX Runtimeを配置しました: ' + target);
}

// Transformers.js v4のWebGPUビルドに含まれるAsyncify WASMは、
// GatherBlockQuantizedのCPUカーネルを含まないため、WASM fallback用に
// 同一バージョンの通常WASMランタイム一式も同梱する。
mkdirSync(v4TargetDir, { recursive: true });
for (const file of ['ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm', 'ort-wasm-simd-threaded.asyncify.mjs', 'ort-wasm-simd-threaded.asyncify.wasm']) {
  const source = join(v4SourceDir, file);
  const target = join(v4TargetDir, file);
  if (!existsSync(source)) {
    throw new Error('Transformers.js v4用の通常WASMランタイムが見つかりません: ' + source);
  }
  copyFileSync(source, target);
  console.log('Transformers.js v4用WASMを配置しました: ' + target);
}


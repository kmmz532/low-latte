import { copyFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

const sourceDir = join(process.cwd(), 'node_modules', '@huggingface', 'transformers', 'dist');
const targetDir = join(process.cwd(), 'public', 'onnx-runtime');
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


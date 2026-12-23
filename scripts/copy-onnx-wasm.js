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


// Transformers.js v4はv3と異なるONNX Runtime（asyncify版を含む）を使うため、
// v4付属のWASMを別ディレクトリへ配置し、実行時のバージョン混在を防ぐ。
const v4SourceDir = join(process.cwd(), 'node_modules', '@huggingface', 'transformers-v4', 'dist');
const v4TargetDir = join(process.cwd(), 'public', 'onnx-runtime-v4');
if (!existsSync(v4SourceDir)) {
  throw new Error('Transformers.js v4のdistが見つかりません: ' + v4SourceDir);
}
const v4Files = readdirSync(v4SourceDir).filter(file =>
  /^ort-wasm.*\\.(?:mjs|wasm)$/.test(file)
);
if (!v4Files.some(file => file.endsWith('.mjs')) || !v4Files.some(file => file.endsWith('.wasm'))) {
  throw new Error('Transformers.js v4付属のONNX Runtime WASMファイルが見つかりません: ' + v4SourceDir);
}
mkdirSync(v4TargetDir, { recursive: true });
for (const file of v4Files) {
  copyFileSync(join(v4SourceDir, file), join(v4TargetDir, file));
  console.log('ONNX Runtime v4を配置しました: ' + file);
}

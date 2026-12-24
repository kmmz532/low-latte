const tokenizerFiles = [
  /^tokenizer\.json$/i,
  /^tokenizer\.model$/i,
  /^spiece\.model$/i,
  /^sentencepiece\.bpe\.model$/i,
  /^vocab\.json$/i,
  /^vocab\.txt$/i
];
const modelWeights = [/\.onnx$/i, /\.safetensors$/i, /\.bin$/i, /\.gguf$/i];

export function getModelCheckProfile(modelId, taskId) {
  if (/makellm/i.test(modelId)) return { format: 'gguf' };
  if (['image-generate', 'video-generate', 'music-generate'].includes(taskId)) return { format: 'diffusers' };
  if (taskId === 'image-classify') return { format: 'vision-classification' };
  if (taskId === 'image-caption') return { format: 'vision-language' };
  if (taskId === 'audio-transcribe') return { format: 'audio' };
  return { format: 'transformers' };
}

export function inspectFiles(files, profile) {
  const names = new Set(files);
  const errors = [];
  const hasAny = patterns => [...names].some(name => patterns.some(pattern => pattern.test(name)));
  const requireFile = (name, label = name) => {
    if (!names.has(name)) errors.push(label);
  };
  const requireAny = (patterns, label) => {
    if (!hasAny(patterns)) errors.push(label);
  };

  switch (profile.format) {
    case 'gguf':
      requireAny([/\.gguf$/i], 'GGUF重み（*.gguf）');
      break;
    case 'diffusers':
      requireFile('model_index.json');
      requireAny(modelWeights, 'モデル重み（onnx / safetensors / bin / gguf）');
      break;
    case 'vision-classification':
      requireFile('config.json');
      requireFile('preprocessor_config.json');
      requireAny(modelWeights, 'モデル重み（onnx / safetensors / bin / gguf）');
      break;
    case 'vision-language':
      requireFile('config.json');
      requireFile('preprocessor_config.json');
      requireAny(tokenizerFiles, 'Tokenizerデータ');
      requireAny(modelWeights, 'モデル重み（onnx / safetensors / bin / gguf）');
      break;
    case 'audio':
      requireFile('config.json');
      requireFile('preprocessor_config.json');
      requireAny(tokenizerFiles, 'Tokenizerデータ');
      requireAny(modelWeights, 'モデル重み（onnx / safetensors / bin / gguf）');
      break;
    default:
      requireFile('config.json');
      requireAny(tokenizerFiles, 'Tokenizerデータ');
      requireAny(modelWeights, 'モデル重み（onnx / safetensors / bin / gguf）');
  }
  return errors;
}

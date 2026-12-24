import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getDeviceProfile,
  getModelParameterCountB,
  getModelRuntimeAdvice,
  getPreferredInferenceBackend,
  isWebGpuShaderF16Unsupported,
  probeWebGpuCompute,
  shouldUseWasmForLfm25
} from '../src/device-capabilities.js';

test('Galaxy-class Android device gets a bounded mobile inference profile', () => {
  const profile = getDeviceProfile({
    userAgent: 'Mozilla/5.0 (Linux; Android 10; SM-G991B) AppleWebKit/537.36 Chrome/159.0 Mobile Safari/537.36',
    deviceMemory: 8,
    hardwareConcurrency: 8,
    gpu: {}
  });
  assert.equal(profile.isMobile, true);
  assert.equal(profile.maxChatParametersB, 1);
  assert.equal(profile.maxCachedPipelines, 1);
  assert.equal(profile.webgpuAvailable, true);
});

test('unknown mobile memory uses a conservative model budget', () => {
  const profile = getDeviceProfile({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' });
  assert.equal(profile.maxChatParametersB, 0.4);
  assert.equal(getModelRuntimeAdvice('onnx-community/LFM2.5-350M-ONNX', profile).compatible, true);
  assert.equal(getModelRuntimeAdvice('onnx-community/Qwen2.5-0.5B-Instruct', profile).compatible, false);
});

test('Granite 4.0 350M requires WebGPU before it can be selected', () => {
  const withoutGpu = getDeviceProfile({ userAgent: 'Mozilla/5.0 (X11; Linux x86_64)', deviceMemory: 16 });
  const withGpu = getDeviceProfile({ userAgent: 'Mozilla/5.0 (X11; Linux x86_64)', deviceMemory: 16, gpu: {} });
  assert.equal(getModelRuntimeAdvice('onnx-community/granite-4.0-350m-ONNX-web', withoutGpu).compatible, false);
  assert.equal(getModelRuntimeAdvice('onnx-community/granite-4.0-350m-ONNX-web', withGpu).compatible, true);
});

test('small-memory mobile devices reject oversized chat models before download', () => {
  const profile = getDeviceProfile({ userAgent: 'Android', deviceMemory: 4, hardwareConcurrency: 8 });
  assert.equal(getModelRuntimeAdvice('onnx-community/LFM2.5-350M-ONNX', profile).compatible, true);
  assert.equal(getModelRuntimeAdvice('onnx-community/Qwen2.5-1.5B-Instruct', profile).compatible, false);
});

test('parameter counts parse billions and millions correctly', () => {
  assert.equal(getModelParameterCountB('onnx-community/LFM2.5-350M-ONNX'), 0.35);
  assert.equal(getModelParameterCountB('LiquidAI/LFM2.5-1.2B-JP-202606-ONNX'), 1.2);
  assert.equal(getModelParameterCountB('unknown-model'), null);
});

test('mobile devices with WebGPU available try GPU first in auto mode', () => {
  const profile = getDeviceProfile({ userAgent: 'Android', deviceMemory: 8, gpu: {} });
  assert.equal(getPreferredInferenceBackend('onnx-community/LFM2.5-350M-ONNX', profile, 'auto'), 'webgpu');
  assert.equal(getPreferredInferenceBackend('onnx-community/Qwen2.5-0.5B-Instruct', profile, 'auto'), 'webgpu');
  assert.equal(getPreferredInferenceBackend('onnx-community/LFM2.5-350M-ONNX', profile, 'webgpu'), 'webgpu');
});

test('desktop inference backend selection remains unchanged', () => {
  const profile = getDeviceProfile({ userAgent: 'Mozilla/5.0 (X11; Linux x86_64)', deviceMemory: 16, gpu: {} });
  assert.equal(profile.isMobile, false);
  assert.equal(getPreferredInferenceBackend('onnx-community/LFM2.5-350M-ONNX', profile, 'auto'), 'webgpu');
  assert.equal(getModelRuntimeAdvice('onnx-community/Qwen2.5-1.5B-Instruct', profile).compatible, true);
});


test('WebGPU probe verifies adapter, device and compute submission', async () => {
  const calls = [];
  const device = {
    lost: new Promise(() => {}),
    createShaderModule: descriptor => { calls.push('shader'); return descriptor; },
    createComputePipelineAsync: async descriptor => { calls.push('pipeline'); return descriptor; },
    createCommandEncoder: () => ({
      beginComputePass: () => ({
        setPipeline: () => calls.push('setPipeline'),
        dispatchWorkgroups: () => calls.push('dispatch'),
        end: () => calls.push('end')
      }),
      finish: () => ({})
    }),
    queue: {
      submit: () => calls.push('submit'),
      onSubmittedWorkDone: async () => calls.push('complete')
    },
    destroy: () => calls.push('destroy')
  };
  const result = await probeWebGpuCompute({
    gpu: { requestAdapter: async () => ({
      info: { vendor: 'test-gpu', architecture: 'test' },
      features: new Set(['shader-f16']),
      limits: { maxBufferSize: 1024 },
      requestDevice: async () => device
    }) }
  });
  assert.equal(result.supported, true);
  assert.equal(result.status, 'compute-ready');
  assert.equal(result.shaderF16Supported, true);
  assert.deepEqual(calls, ['shader', 'pipeline', 'setPipeline', 'dispatch', 'end', 'submit', 'complete', 'destroy']);
});


test('LFM2.5 routes to WASM before loading when the adapter lacks shader-f16', () => {
  const task = { id: 'chat', model: 'onnx-community/LFM2.5-350M-ONNX' };
  assert.equal(shouldUseWasmForLfm25(task, { supported: true, shaderF16Supported: false }), true);
  assert.equal(shouldUseWasmForLfm25(task, { supported: true, shaderF16Supported: true }), false);
  assert.equal(shouldUseWasmForLfm25({ ...task, id: 'summarize' }, { shaderF16Supported: false }), false);
  assert.equal(shouldUseWasmForLfm25({ id: 'chat', model: 'onnx-community/Qwen2.5-0.5B-Instruct' }, { shaderF16Supported: false }), false);
});

test('WebGPU FP16 shader errors are identified without matching unrelated failures', () => {
  assert.equal(isWebGpuShaderF16Unsupported(new Error('Program Sub requires f16 but the device does not support it.')), true);
  assert.equal(isWebGpuShaderF16Unsupported(new Error('device lost')), false);
  assert.equal(isWebGpuShaderF16Unsupported(new Error('wrapper', { cause: new Error('device does not support shader-f16') })), true);
});

test('WebGPU probe reports whether shader-f16 is available', async () => {
  const makeDevice = () => ({
    lost: new Promise(() => {}),
    createShaderModule: descriptor => descriptor,
    createComputePipelineAsync: async descriptor => descriptor,
    createCommandEncoder: () => ({
      beginComputePass: () => ({ setPipeline() {}, dispatchWorkgroups() {}, end() {} }),
      finish: () => ({})
    }),
    queue: { submit() {}, onSubmittedWorkDone: async () => {} },
    destroy() {}
  });
  const result = await probeWebGpuCompute({
    gpu: { requestAdapter: async () => ({
      features: new Set(),
      requestDevice: async () => makeDevice()
    }) }
  });
  assert.equal(result.supported, true);
  assert.equal(result.shaderF16Supported, false);
});

test('WebGPU probe reports unavailable adapter and destroys failed devices', async () => {
  const unavailable = await probeWebGpuCompute({ gpu: { requestAdapter: async () => null } });
  assert.equal(unavailable.supported, false);
  assert.equal(unavailable.status, 'adapter-unavailable');

  let destroyed = false;
  const failed = await probeWebGpuCompute({
    gpu: { requestAdapter: async () => ({
      requestDevice: async () => ({
        lost: new Promise(() => {}),
        createShaderModule: () => { throw new Error('shader failure'); },
        destroy: () => { destroyed = true; }
      })
    }) }
  });
  assert.equal(failed.supported, false);
  assert.equal(failed.status, 'compute-failed');
  assert.equal(destroyed, true);
});


test('makellm uses the GGUF runtime while unsupported Hourai Safetensors stays blocked', () => {
  const mobile = getDeviceProfile({ userAgent: 'Android', deviceMemory: 8, hardwareConcurrency: 8 });
  const makellm = getModelRuntimeAdvice('Sido/makellm-ja-spm-200m-2x-8k', mobile);
  assert.equal(makellm.compatible, true);
  assert.equal(makellm.runtime, 'wllama');
  assert.equal(makellm.level, 'caution');
  assert.match(makellm.reason, /SentencePiece/);
  const hourai = getModelRuntimeAdvice('WariHima/hourai2.5-90m-base-ja', mobile);
  assert.equal(hourai.compatible, false);
  assert.equal(hourai.level, 'unsupported');
  assert.match(hourai.reason, /Safetensors/);
  assert.equal(getModelRuntimeAdvice('Sido/makellm-ja-char-75m-chat', mobile).compatible, true);
  assert.equal(getModelRuntimeAdvice('onnx-community/llm-jp-3-150m-instruct3-ONNX', mobile).compatible, true);
});

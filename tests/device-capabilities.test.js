import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getDeviceProfile,
  getModelParameterCountB,
  getModelRuntimeAdvice,
  getPreferredInferenceBackend,
  probeWebGpuCompute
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
      limits: { maxBufferSize: 1024 },
      requestDevice: async () => device
    }) }
  });
  assert.equal(result.supported, true);
  assert.equal(result.status, 'compute-ready');
  assert.deepEqual(calls, ['shader', 'pipeline', 'setPipeline', 'dispatch', 'end', 'submit', 'complete', 'destroy']);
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

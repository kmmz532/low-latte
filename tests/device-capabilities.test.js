import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getDeviceProfile,
  getModelParameterCountB,
  getModelRuntimeAdvice,
  getPreferredInferenceBackend
} from '../src/device-capabilities.js';

test('Galaxy-class Android device gets a bounded mobile inference profile', () => {
  const profile = getDeviceProfile({
    userAgent: 'Mozilla/5.0 (Linux; Android 10; SM-G991B) AppleWebKit/537.36 Chrome/159.0 Mobile Safari/537.36',
    deviceMemory: 8,
    hardwareConcurrency: 8,
    gpu: {}
  });
  assert.equal(profile.isMobile, true);
  assert.equal(profile.maxChatParametersB, 1.2);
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
  assert.equal(getModelRuntimeAdvice('onnx-community/Qwen2.5-0.5B-Instruct', profile).compatible, false);
});

test('parameter counts parse billions and millions correctly', () => {
  assert.equal(getModelParameterCountB('onnx-community/LFM2.5-350M-ONNX'), 0.35);
  assert.equal(getModelParameterCountB('LiquidAI/LFM2.5-1.2B-JP-202606-ONNX'), 1.2);
  assert.equal(getModelParameterCountB('unknown-model'), null);
});

test('mobile LFM2.5 350M defaults to the isolated CPU runtime in auto mode', () => {
  const profile = getDeviceProfile({ userAgent: 'Android', deviceMemory: 8, gpu: {} });
  assert.equal(getPreferredInferenceBackend('onnx-community/LFM2.5-350M-ONNX', profile, 'auto'), 'wasm');
  assert.equal(getPreferredInferenceBackend('onnx-community/Qwen2.5-0.5B-Instruct', profile, 'auto'), 'webgpu');
  assert.equal(getPreferredInferenceBackend('onnx-community/LFM2.5-350M-ONNX', profile, 'webgpu'), 'webgpu');
});

test('desktop inference backend selection remains unchanged', () => {
  const profile = getDeviceProfile({ userAgent: 'Mozilla/5.0 (X11; Linux x86_64)', deviceMemory: 16, gpu: {} });
  assert.equal(profile.isMobile, false);
  assert.equal(getPreferredInferenceBackend('onnx-community/LFM2.5-350M-ONNX', profile, 'auto'), 'webgpu');
  assert.equal(getModelRuntimeAdvice('onnx-community/Qwen2.5-1.5B-Instruct', profile).compatible, true);
});

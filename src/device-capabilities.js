/**
 * Conservative runtime budgets for browser-based inference on mobile devices.
 * deviceMemory is an approximate browser hint, not the device's full physical RAM.
 */
export function getDeviceProfile(navigatorLike = {}) {
  const userAgent = navigatorLike.userAgent || '';
  const isMobile = /Android|iPhone|iPad|iPod/i.test(userAgent)
    || (navigatorLike.platform === 'MacIntel' && (navigatorLike.maxTouchPoints || 0) > 1);
  const rawMemory = Number(navigatorLike.deviceMemory);
  const deviceMemoryGB = Number.isFinite(rawMemory) && rawMemory > 0 ? rawMemory : null;
  const hardwareConcurrency = Number.isFinite(navigatorLike.hardwareConcurrency)
    ? navigatorLike.hardwareConcurrency : null;

  let maxChatParametersB = null;
  if (deviceMemoryGB != null) {
    maxChatParametersB = deviceMemoryGB <= 2 ? 0.25
      : deviceMemoryGB <= 4 ? 0.5
        : deviceMemoryGB <= 6 ? 0.8
          : deviceMemoryGB <= 8 ? 1 : 2;
  } else if (isMobile) {
    // Safari and some embedded browsers hide deviceMemory; stay conservative.
    maxChatParametersB = 0.4;
  }
  if (isMobile && hardwareConcurrency != null && hardwareConcurrency <= 4) {
    maxChatParametersB = Math.min(maxChatParametersB ?? 0.4, 0.5);
  }

  return {
    isMobile,
    deviceMemoryGB,
    hardwareConcurrency,
    webgpuAvailable: Boolean(navigatorLike.gpu),
    maxChatParametersB,
    maxCachedPipelines: isMobile ? 1 : 2
  };
}

export function getModelParameterCountB(modelId = '') {
  const match = String(modelId).match(/(\d+(?:\.\d+)?)([BM])/i);
  if (!match) return null;
  const amount = Number(match[1]);
  return match[2].toUpperCase() === 'M' ? amount / 1000 : amount;
}

export function getModelRuntimeAdvice(modelId, profile) {
  const parametersB = getModelParameterCountB(modelId);
  // GGUF models use the isolated wllama/llama.cpp runtime, not Transformers.js.
  if (/^Sido\/makellm-/i.test(modelId)) {
    const isSentencePiece = /makellm-ja-spm-/i.test(modelId);
    return {
      compatible: true,
      level: isSentencePiece ? 'caution' : 'recommended',
      parametersB,
      runtime: 'wllama',
      reason: isSentencePiece
        ? 'GGUF内蔵トークナイザーで実行します。作者の評価用SentencePiece経路とはトークン化が異なる可能性があります。'
        : 'GGUF内蔵の文字単位トークナイザーとチャットテンプレートを使用します。',
      maxChatParametersB: profile?.maxChatParametersB ?? null
    };
  }
  if (/^WariHima\/hourai2\.5-90m-base-ja$/i.test(modelId)) {
    return { compatible: false, level: 'unsupported', parametersB, reason: 'Safetensors形式のQwen3-Next Baseモデルです。現行ONNXランタイムでは実行できません。' };
  }
  if (!profile?.isMobile) return { compatible: true, level: 'normal', parametersB };
  if (parametersB == null || profile.maxChatParametersB == null) {
    return { compatible: true, level: 'caution', parametersB, reason: 'モデル規模または端末メモリを判定できません。' };
  }
  if (parametersB > profile.maxChatParametersB) {
    return {
      compatible: false,
      level: 'unsupported',
      parametersB,
      reason: 'この端末の推定メモリ枠では大きすぎるため、ダウンロードと推論を開始しません。',
      maxChatParametersB: profile.maxChatParametersB
    };
  }
  if (parametersB > profile.maxChatParametersB * 0.75) {
    return {
      compatible: true,
      level: 'caution',
      parametersB,
      reason: 'メモリに余裕が少ないため、他のアプリを閉じてから実行してください。',
      maxChatParametersB: profile.maxChatParametersB
    };
  }
  return { compatible: true, level: 'recommended', parametersB, maxChatParametersB: profile.maxChatParametersB };
}

export function getPreferredInferenceBackend(modelId, profile, requested = 'auto') {
  if (requested && requested !== 'auto') return requested;
  // Mobile is not a reason to disable WebGPU. Try the GPU whenever the API is
  // available; the worker performs a real compute preflight and model loading
  // before falling back to the isolated WASM runtime.
  return profile?.webgpuAvailable ? 'webgpu' : 'wasm';
}


/**
 * Tests a real, tiny WebGPU compute submission. API presence alone is not
 * enough: adapter/device creation and command execution can still fail.
 * This is a baseline capability probe, not a guarantee that a specific
 * ONNX model or operator set will run reliably.
 */
export async function probeWebGpuCompute(navigatorLike = {}) {
  const gpu = navigatorLike.gpu;
  if (!gpu?.requestAdapter) {
    return { supported: false, status: 'unavailable', reason: 'WebGPU APIがありません。' };
  }

  let device;
  try {
    const adapter = await gpu.requestAdapter({ powerPreference: 'low-power' });
    if (!adapter) {
      return { supported: false, status: 'adapter-unavailable', reason: 'GPUアダプターを取得できません。' };
    }
    device = await adapter.requestDevice();
    const lostPromise = device.lost;
    const shader = device.createShaderModule({
      code: '@compute @workgroup_size(1) fn main() {}'
    });
    const pipeline = await device.createComputePipelineAsync({
      layout: 'auto',
      compute: { module: shader, entryPoint: 'main' }
    });
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginComputePass();
    pass.setPipeline(pipeline);
    pass.dispatchWorkgroups(1);
    pass.end();
    device.queue.submit([encoder.finish()]);
    await device.queue.onSubmittedWorkDone();

    const lost = await Promise.race([
      lostPromise.then(info => ({ lost: true, info })),
      new Promise(resolve => setTimeout(() => resolve({ lost: false }), 0))
    ]);
    if (lost.lost) {
      return {
        supported: false,
        status: 'device-lost-during-probe',
        reason: lost.info?.message || 'GPUデバイスがテスト中に失われました。',
        adapterInfo: adapter.info ? {
          vendor: adapter.info.vendor || null,
          architecture: adapter.info.architecture || null,
          device: adapter.info.device || null,
          description: adapter.info.description || null
        } : null
      };
    }
    return {
      supported: true,
      status: 'compute-ready',
      adapterInfo: adapter.info ? {
        vendor: adapter.info.vendor || null,
        architecture: adapter.info.architecture || null,
        device: adapter.info.device || null,
        description: adapter.info.description || null
      } : null,
      limits: {
        maxBufferSize: adapter.limits?.maxBufferSize ?? null,
        maxStorageBufferBindingSize: adapter.limits?.maxStorageBufferBindingSize ?? null,
        maxComputeWorkgroupStorageSize: adapter.limits?.maxComputeWorkgroupStorageSize ?? null
      }
    };
  } catch (error) {
    return {
      supported: false,
      status: 'compute-failed',
      reason: error?.message || String(error),
      errorName: error?.name || null
    };
  } finally {
    try { device?.destroy?.(); } catch {}
  }
}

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
          : deviceMemoryGB <= 8 ? 1.2 : 2;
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
  // The compact LFM2.5 model has a CPU-compatible Q4 artifact. On phones,
  // prefer the isolated plain-WASM runtime to avoid fragile mobile GPU sessions.
  if (profile?.isMobile && /(?:onnx-community|LiquidAI)\/LFM2\.5-350M-ONNX/i.test(modelId)) return 'wasm';
  return profile?.webgpuAvailable ? 'webgpu' : 'wasm';
}

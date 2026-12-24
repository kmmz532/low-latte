const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);

function getRetryDelay(response, attempt) {
  const retryAfter = response?.headers?.get?.('retry-after');
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds)) return Math.min(10000, Math.max(0, seconds * 1000));
    const date = Date.parse(retryAfter);
    if (Number.isFinite(date)) return Math.min(10000, Math.max(0, date - Date.now()));
  }
  return Math.min(4000, 500 * (2 ** attempt));
}

/**
 * Retries transient model-file GET failures without buffering large model bodies.
 * Streaming-body failures after a Response has been returned are left untouched.
 */
export function createRetryingFetch(fetchImpl = globalThis.fetch, onRetry = () => {}, options = {}) {
  if (fetchImpl?.__lumoRetryingFetch) return fetchImpl;
  const maxRetries = Number.isInteger(options.maxRetries) ? Math.max(0, options.maxRetries) : 2;
  const wait = options.wait || (ms => new Promise(resolve => setTimeout(resolve, ms)));

  const retryingFetch = async (input, init = {}) => {
    const method = String(init.method || input?.method || 'GET').toUpperCase();
    if (method !== 'GET' && method !== 'HEAD') return fetchImpl(input, init);

    for (let attempt = 0; ; attempt++) {
      if (init.signal?.aborted) throw new DOMException('The operation was aborted', 'AbortError');
      try {
        const response = await fetchImpl(input, init);
        if (!RETRYABLE_STATUS.has(response.status) || attempt >= maxRetries) return response;
        const delay = getRetryDelay(response, attempt);
        try { await response.body?.cancel?.(); } catch {}
        onRetry({ attempt: attempt + 1, maxRetries, status: response.status, delay, url: String(input) });
        await wait(delay);
      } catch (error) {
        if (error?.name === 'AbortError' || attempt >= maxRetries) throw error;
        const delay = Math.min(4000, 500 * (2 ** attempt));
        onRetry({ attempt: attempt + 1, maxRetries, status: null, delay, url: String(input), error: error?.message || String(error) });
        await wait(delay);
      }
    }
  };
  Object.defineProperty(retryingFetch, '__lumoRetryingFetch', { value: true });
  return retryingFetch;
}

/** Identifies transport failures that must not trigger a backend fallback. */
export function isDownloadNetworkError(error) {
  if (!error || typeof error !== 'object') return false;
  const message = String(error.message || '').toLowerCase();
  return error.name === 'TypeError' && /network error|failed to fetch|load failed|networkerror/.test(message);
}

// Retry essential dependencies from a separate CDN when the original script did not initialize.
export async function ensureLibraries() {
  const libraries = [
    ['EasyMDE', 'https://cdnjs.cloudflare.com/ajax/libs/easymde/2.21.0/easymde.min.js'],
    ['bootstrap', 'https://cdnjs.cloudflare.com/ajax/libs/bootstrap/5.3.3/js/bootstrap.bundle.min.js'],
    ['marked', 'https://unpkg.com/marked@15.0.12/lib/marked.umd.js'],
    ['DOMPurify', 'https://unpkg.com/dompurify@3.5.1/dist/purify.min.js'],
    ['_', 'https://cdnjs.cloudflare.com/ajax/libs/lodash.js/4.17.21/lodash.min.js'],
    ['saveAs', 'https://cdn.jsdelivr.net/npm/file-saver@2.0.5/dist/FileSaver.min.js']
  ];
  return Promise.all(libraries.map(async ([name, src]) => {
    if (window[name]) return null;
    try {
      await new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = src;
        script.onload = resolve;
        script.onerror = reject;
        document.head.append(script);
      });
    } catch {}
    return window[name] ? null : name;
  })).then(results => results.filter(Boolean));
}

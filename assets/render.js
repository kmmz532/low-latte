export function render(markdown) {
  return DOMPurify.sanitize(marked.parse(markdown, { gfm: true }), {
    USE_PROFILES: { html: true },
    ALLOW_DATA_ATTR: false,
    FORBID_TAGS: ['style', 'form', 'iframe', 'object', 'embed'],
    FORBID_ATTR: ['style', 'srcset']
  });
}

let mermaidLibrary;
let diagramId = 0;
const loadMermaid = () => mermaidLibrary ||= import('https://cdn.jsdelivr.net/npm/mermaid@12.4.1/dist/mermaid.esm.min.mjs')
  .then(({ default: mermaid }) => {
    mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', htmlLabels: false, suppressErrorRendering: true });
    return mermaid;
  }).catch(error => { mermaidLibrary = null; throw error; });

export async function renderDocument(markdown) {
  const documentBody = document.createElement('article');
  documentBody.innerHTML = render(markdown);
  documentBody.querySelectorAll('pre code:not(.language-mermaid)').forEach(block => hljs.highlightElement(block));
  window.renderMathInElement?.(documentBody, {
    delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }],
    throwOnError: false, trust: false
  });
  const diagrams = documentBody.querySelectorAll('pre > code.language-mermaid');
  if (!diagrams.length) return documentBody;
  try {
    const mermaid = await loadMermaid();
    for (const code of diagrams) {
      try {
        const { svg } = await mermaid.render('diagram-' + ++diagramId, code.textContent);
        const img = document.createElement('img');
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
        img.alt = 'Mermaid diagram';
        img.className = 'd-block mx-auto';
        code.parentElement.replaceWith(img);
      } catch { /* Keep incomplete diagrams as source. */ }
    }
  } catch { /* Keep source when the optional library is unavailable. */ }
  return documentBody;
}

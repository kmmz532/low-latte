const sanitizeOptions = {
  USE_PROFILES: { html: true },
  ALLOW_DATA_ATTR: false,
  FORBID_TAGS: ['style', 'form', 'iframe', 'object', 'embed'],
  FORBID_ATTR: ['style', 'srcset']
};

const parse = markdown => marked.parse(markdown, { gfm: true });
export const render = markdown => DOMPurify.sanitize(parse(markdown), sanitizeOptions);

let mermaidLibrary;
let diagramId = 0;
const loadMermaid = () => mermaidLibrary ||= import('https://cdn.jsdelivr.net/npm/mermaid@12.4.1/dist/mermaid.esm.min.mjs')
  .then(({ default: mermaid }) => {
    mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', htmlLabels: false, suppressErrorRendering: true });
    return mermaid;
  }).catch(error => { mermaidLibrary = null; throw error; });

async function renderDiagram(mermaid, code) {
  try {
    const { svg } = await mermaid.render('diagram-' + ++diagramId, code.textContent);
    const img = document.createElement('img');
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    img.alt = 'Mermaid diagram';
    img.className = 'd-block mx-auto';
    code.parentElement.replaceWith(img);
  } catch { /* Keep incomplete diagrams as source. */ }
}

export async function renderDocument(markdown) {
  const body = document.createElement('article');
  body.append(DOMPurify.sanitize(parse(markdown), { ...sanitizeOptions, RETURN_DOM_FRAGMENT: true }));
  if (window.hljs) body.querySelectorAll('pre code:not(.language-mermaid)').forEach(block => hljs.highlightElement(block));
  window.renderMathInElement?.(body, {
    delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }],
    throwOnError: false, trust: false
  });
  const diagrams = body.querySelectorAll('pre > code.language-mermaid');
  if (diagrams.length) {
    try {
      const mermaid = await loadMermaid();
      for (const code of diagrams) await renderDiagram(mermaid, code);
    } catch { /* Keep source when the optional library is unavailable. */ }
  }
  return body;
}
